import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

/**
 * Paid-only tool gate + admin gate, server-side (M1/M8/M10).
 *
 * HttpOnly BFF (audit 2026-12-17, M9 completion): the session
 * now lives in HttpOnly cookies written by the @supabase/ssr
 * server client (src/lib/supabase/server.ts). This middleware
 * reads that session directly — the old ti_session mirror
 * cookie (a JS-readable copy of the access token) is gone.
 * getUser() validates the token against Supabase Auth on every
 * gated request, exactly as the previous fetchAuthUser check
 * did; refreshed session cookies are written back on the
 * response.
 *
 * SCOPE (matcher below): /admin plus the paid-only tools —
 * /video-studio, /ip-risk-checker, /metadata-remover — and
 * /vector-scripts, which opens for any signed-in user with an
 * active plan (Free included; owner, 2026-12-10). Everything
 * else is untouched.
 *
 * DECISIONS (fail closed, mirroring ToolGate paidOnly):
 * - /admin: no valid session, non-owner email, or (when
 *   OWNER_MFA_REQUIRED=1) a session below aal2 → /login?next=/admin.
 * - Pricing OFF (owner access model, 2026-12-20): Studio tools
 *   are FREE but require an email sign-in to RUN. The tool
 *   pages themselves stay public (SEO + marketing copy), so
 *   this middleware lets the page render and ToolGate shows
 *   the free sign-in prompt; the server-side enforcement for
 *   running tools lives in the BFF Edge-Function guard
 *   (src/app/api/sb/[...path]/route.ts) and the scripts/PDF
 *   RLS policies (ACCESS-MODEL-SQL.sql). The admin gate always
 *   applies.
 * - No session / invalid token → /login?next=<path>.
 * - Owner (teamitcenter26@gmail.com) → through.
 * - Profile row unreadable / missing → /pricing.
 * - Effective plan Free (including a paid plan past its expiry)
 *   → /pricing; /vector-scripts opens for any plan_active user.
 * - Paid plan, active, not expired → through.
 * - Supabase env vars unset → through (site not configured yet).
 *
 * OWNER_EMAIL is inlined here — keep in sync with src/lib/site.ts.
 */

const OWNER_EMAIL = "teamitcenter26@gmail.com";

export const config = {
  matcher: [
    "/admin/:path*",
    "/video-studio/:path*",
    "/ip-risk-checker/:path*",
    "/metadata-remover/:path*",
    "/vector-scripts/:path*",
    "/blog/:path*",
    "/free-design-downloads/:path*",
    "/api/design-download",
    "/api/design-search-index",
  ],
};

type ProfileRow = {
  plan: string | null;
  plan_active: boolean | null;
  plan_expires_at: string | null;
};

function redirectToLogin(req: NextRequest, pending: { name: string; value: string; options: CookieOptions }[]): NextResponse {
  const login = new URL("/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname);
  const res = NextResponse.redirect(login);
  for (const c of pending) res.cookies.set(c.name, c.value, c.options);
  return res;
}

/** Pricing toggle cache (owner, 2026-12-12): one app_config read
 *  per edge isolate per 30s is plenty for a manual admin switch. */
let pricingCache: { value: boolean; at: number } | null = null;

/**
 * Is the pricing system ON? A successful read with a missing row
 * reads as OFF (owner default). A FAILED read is different
 * (audit 2026-12-17, M1): failing open would silently re-open
 * paid tools the day pricing switches ON, so on error we keep
 * the last known value, and with no known value we fail CLOSED
 * (gate applies) and log it.
 */
async function pricingEnabled(supabaseUrl: string, anonKey: string): Promise<boolean> {
  if (pricingCache && Date.now() - pricingCache.at < 30_000) return pricingCache.value;
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/app_config?select=value&key=eq.pricing_system_enabled`,
      { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` } },
    );
    if (!res.ok) throw new Error(`app_config read ${res.status}`);
    const rows = (await res.json()) as { value?: unknown }[];
    const raw = Array.isArray(rows) && rows.length > 0 ? String(rows[0]?.value ?? "") : "";
    const value = ["true", "1", "on", "yes"].includes(raw.trim().toLowerCase());
    pricingCache = { value, at: Date.now() };
    return value;
  } catch (err) {
    console.error("[middleware] pricing toggle read failed; failing closed", err);
    if (pricingCache) return pricingCache.value;
    return true;
  }
}

/** Category name → slug for legacy ?category= redirects.
 *  Inlined (keep in sync with CATEGORY_SLUGS in
 *  src/lib/designSeo.ts): importing that module would pull the
 *  whole design catalog into the edge middleware bundle. */
const CATEGORY_SLUGS: Record<string, string> = {
  "Awareness & Events": "awareness-events",
  Christmas: "christmas",
  "New Year 2027": "new-year-2027",
  "Sale Posters": "sale-posters",
  Calendar: "calendar",
  "Cybersecurity & Technology": "cybersecurity-technology",
  "Medical & Anatomy": "medical-anatomy",
  "Business & Infographics": "business-infographics",
};

/**
 * Legacy listing URLs → path pagination (ISR plan,
 * owner-approved prep 2026-12-22). The listing routes no
 * longer read searchParams (that is what made them dynamic),
 * so old ?page=N / ?category= links are redirected here,
 * BEFORE the cached page is served — and only after the
 * country lock below has passed, so a BD visitor is still
 * sent home first. ?q= is NOT redirected: search is
 * client-side and ?q= (with optional category/page) stays a
 * shareable URL the browser filters itself.
 * Returns null when no redirect applies.
 */
function legacyListingRedirect(req: NextRequest): NextResponse | null {
  const { pathname, searchParams } = req.nextUrl;
  const redirect = (path: string) =>
    NextResponse.redirect(new URL(path, req.url), 308);

  if (pathname === "/blog/page") return redirect("/blog");
  if (pathname === "/free-design-downloads/page") {
    return redirect("/free-design-downloads");
  }
  // Canonical pagination paths: page 1 lives at the listing
  // root, leading zeros collapse, and a non-numeric page is a
  // plain 404 (the streamed page would otherwise soft-404).
  const paginated = pathname.match(/^(\/blog|\/free-design-downloads)\/page\/(.+)$/);
  if (paginated) {
    const [, base, raw] = paginated;
    if (!/^\d+$/.test(raw)) {
      return new NextResponse("Not Found", { status: 404 });
    }
    const page = Number.parseInt(raw, 10);
    if (page <= 1) return redirect(base);
    if (String(page) !== raw) return redirect(`${base}/page/${page}`);
    return null;
  }

  if (pathname === "/blog" && searchParams.has("page")) {
    const page = Number.parseInt(searchParams.get("page") ?? "", 10);
    return redirect(Number.isFinite(page) && page > 1 ? `/blog/page/${page}` : "/blog");
  }

  if (pathname === "/free-design-downloads") {
    // Search present: the client handles q/category/page.
    if (searchParams.get("q")) return null;
    const category = searchParams.get("category") ?? "";
    if (category && CATEGORY_SLUGS[category]) {
      return redirect(`/free-design-downloads/category/${CATEGORY_SLUGS[category]}`);
    }
    if (searchParams.has("page")) {
      const page = Number.parseInt(searchParams.get("page") ?? "", 10);
      return redirect(
        Number.isFinite(page) && page > 1
          ? `/free-design-downloads/page/${page}`
          : "/free-design-downloads",
      );
    }
    if (category) return redirect("/free-design-downloads");
  }

  return null;
}

export async function middleware(req: NextRequest): Promise<NextResponse> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    // Unconfigured (local/preview): the country lock cannot
    // verify the owner, so it stays open exactly as before;
    // legacy listing redirects still apply for non-BD traffic.
    const country = (req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
    if (country !== "BD") {
      const legacy = legacyListingRedirect(req);
      if (legacy) return legacy;
    }
    return NextResponse.next();
  }

  const pending: { name: string; value: string; options: CookieOptions }[] = [];
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookieOptions,
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const c of cookiesToSet) {
          pending.push({ name: c.name, value: c.value, options: { ...cookieOptions, ...c.options, httpOnly: true } });
        }
      },
    },
  });
  const through = (): NextResponse => {
    const res = NextResponse.next();
    for (const c of pending) res.cookies.set(c.name, c.value, c.options);
    return res;
  };

  // Country lock (owner, 2026-12-20): Creator Blog and Free
  // Design Download are the US-audience panels — visitors from
  // Bangladesh are sent to the institute homepage instead (the
  // admissions funnel is the BD business). The owner keeps
  // access from Bangladesh by signing in with the admin email;
  // the session check runs only for BD requests, so US traffic
  // pays nothing. Country comes from Vercel's edge header;
  // unknown country (local dev, header absent) stays open.
  // Googlebot crawls from US addresses, so indexing is
  // unaffected (researched 2026-12-20). This is a noise/copying
  // filter, not a hacker perimeter — VPNs bypass it; real
  // protection stays MFA + RLS + rate limits.
  const pathname = req.nextUrl.pathname;
  const usPanel =
    pathname === "/blog" ||
    pathname.startsWith("/blog/") ||
    pathname === "/free-design-downloads" ||
    pathname.startsWith("/free-design-downloads/") ||
    pathname === "/api/design-download" ||
    pathname === "/api/design-search-index";
  if (usPanel) {
    const country = (req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
    if (country === "BD") {
      const { data: userData } = await supabase.auth.getUser();
      const email = userData.user?.email?.toLowerCase() ?? "";
      if (email !== OWNER_EMAIL) {
        if (pathname.startsWith("/api/")) {
          return NextResponse.json({ error: "unavailable_in_region" }, { status: 403 });
        }
        const res = NextResponse.redirect(new URL("/", req.url));
        for (const c of pending) res.cookies.set(c.name, c.value, c.options);
        return res;
      }
    }
    // Country lock passed (non-BD, or the signed-in owner):
    // only now may a legacy ?page=/?category= URL redirect to
    // its path form, before the ISR-cached page is served.
    const legacy = legacyListingRedirect(req);
    if (legacy) return legacy;
    return through();
  }

  // Admin gate (audit 2026-12-17, M8): /admin requires a
  // server-validated owner session before any admin HTML
  // ships. The client-side getUser() gate stays as a second
  // layer. Pricing state does not affect this.
  if (req.nextUrl.pathname === "/admin" || req.nextUrl.pathname.startsWith("/admin/")) {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user || !user.email || user.email.toLowerCase() !== OWNER_EMAIL) {
      return redirectToLogin(req, pending);
    }
    // Owner MFA (audit 2026-12-17, M10): once the owner has
    // enrolled an authenticator and OWNER_MFA_REQUIRED=1 is set
    // in Vercel env, /admin also requires an aal2 session (the
    // second factor was completed at sign-in). The aal claim
    // is read from the real access token in the HttpOnly
    // session cookie — getUser() above already validated it.
    if (process.env.OWNER_MFA_REQUIRED === "1") {
      const { data: sessionData } = await supabase.auth.getSession();
      let aal = "";
      const token = sessionData.session?.access_token;
      if (token) {
        try {
          const payload = JSON.parse(
            atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
          ) as { aal?: unknown };
          aal = typeof payload.aal === "string" ? payload.aal : "";
        } catch { aal = ""; }
      }
      if (aal !== "aal2") return redirectToLogin(req, pending);
    }
    return through();
  }

  // Pricing OFF (owner access model, 2026-12-20): tools are free
  // with an email sign-in. The page still renders publicly
  // (ToolGate shows the sign-in prompt instead of the tool);
  // server-side run enforcement is in the BFF function guard +
  // RLS. Pricing ON restores the paid-only gate below exactly.
  if (!(await pricingEnabled(supabaseUrl, anonKey))) {
    return through();
  }

  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return redirectToLogin(req, pending);

  // Owner bypass (same exemption as ToolGate and the quota hooks).
  if (user.email && user.email.toLowerCase() === OWNER_EMAIL) {
    return through();
  }

  // Read the caller's own profile plan columns (RLS: own row only).
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan,plan_active,plan_expires_at")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();
  if (!profile) {
    const res = NextResponse.redirect(new URL("/pricing", req.url));
    for (const c of pending) res.cookies.set(c.name, c.value, c.options);
    return res;
  }

  // Script Collection (owner, 2026-12-10): /vector-scripts opens
  // for any signed-in user with an active plan, Free included.
  // Free users only ever receive free rows because the scripts
  // SELECT policy only lets plan_active users read is_free rows
  // (supabase-scripts-free.sql); paid rows stay hidden from them.
  // The other three tools stay paid-only.
  if (
    req.nextUrl.pathname === "/vector-scripts" ||
    req.nextUrl.pathname.startsWith("/vector-scripts/")
  ) {
    if (profile.plan_active === true) return through();
    const res = NextResponse.redirect(new URL("/pricing", req.url));
    for (const c of pending) res.cookies.set(c.name, c.value, c.options);
    return res;
  }

  // Paid plan, active, not expired — mirrors getEffectivePlan()
  // (src/lib/plan.ts): a paid plan past its expiry reads as Free,
  // and Free cannot open a paid-only tool.
  const paid =
    !!profile.plan &&
    profile.plan !== "Free" &&
    profile.plan_active === true &&
    (!profile.plan_expires_at || new Date(profile.plan_expires_at).getTime() > Date.now());
  if (!paid) {
    const res = NextResponse.redirect(new URL("/pricing", req.url));
    for (const c of pending) res.cookies.set(c.name, c.value, c.options);
    return res;
  }

  return through();
}
