import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Paid-only tool gate, server-side (M1, 2026-12-07 audit).
 * /vector-scripts is the exception: any signed-in user with an
 * active plan opens it, Free included (owner, 2026-12-10 — some
 * scripts moved to the Free plan). Free users only ever receive
 * free rows because the scripts SELECT policy
 * (supabase-scripts-free.sql) only lets plan_active users read
 * is_free rows; paid rows stay owner-or-paid-only.
 *
 * The client-side ToolGate alone can be bypassed (it runs in the
 * browser), so this middleware re-checks the plan on the server
 * before a paid-only tool page is served. The client ToolGate stays
 * as well — defence in depth.
 *
 * HOW IT SEES THE SESSION: the browser Supabase client keeps its
 * session in localStorage, which Edge middleware cannot read. The
 * app therefore mirrors the current access token into a plain
 * `ti_session` cookie (src/lib/sessionCookie.ts, kept in step by
 * SessionCookieSync in the root layout + written directly on
 * sign-in). This middleware validates that token against Supabase
 * Auth and reads the profile plan through PostgREST with the
 * caller's own JWT (RLS applies — the caller can only ever read
 * their own profile row). The cookie itself grants nothing: a
 * forged value fails the Auth check and is redirected to /login.
 *
 * SCOPE (matcher below): the three paid-only tools —
 * /video-studio, /ip-risk-checker, /metadata-remover — plus
 * /vector-scripts, which opens for any signed-in user with an
 * active plan (Free included; owner, 2026-12-10). Everything else
 * is untouched: public pages, /login, /signup, /pricing, /pay,
 * /admission/apply, /certificate, /auth/callback, API routes and
 * static assets never reach this code.
 *
 * DECISIONS (fail closed, mirroring ToolGate paidOnly):
 * - No session cookie, or the token fails the Auth check → /login?next=<path>
 *   (the login page sends a signed-in user straight on to the
 *   destination, so a refreshed session self-heals this redirect).
 * - Owner (teamitcenter26@gmail.com) → through (same exemption as ToolGate).
 * - Profile row unreadable / missing → /pricing (no provable paid plan).
 * - Effective plan Free (including a paid plan past its expiry, which
 *   reads as Free — same rule as getEffectivePlan in src/lib/plan.ts)
 *   → /pricing. Exception: /vector-scripts opens for any
 *   plan_active user, Free included — Free users only ever
 *   receive free rows because the scripts SELECT policy only lets
 *   plan_active users read is_free rows (supabase-scripts-free.sql).
 * - Paid plan, active, not expired → through.
 * - Supabase env vars unset → through (the site is not configured yet;
 *   same fail-open-during-setup as getSupabase() returning null).
 *
 * Kept dependency-free (raw fetch only) so the Edge bundle has no
 * Node-only imports. OWNER_EMAIL and SESSION_COOKIE_NAME are inlined
 * here — keep them in sync with src/lib/site.ts and
 * src/lib/sessionCookie.ts.
 */

const OWNER_EMAIL = "teamitcenter26@gmail.com";
const SESSION_COOKIE_NAME = "ti_session";

export const config = {
  matcher: [
    "/admin/:path*",
    "/video-studio/:path*",
    "/ip-risk-checker/:path*",
    "/metadata-remover/:path*",
    "/vector-scripts/:path*",
  ],
};

type ProfileRow = {
  plan: string | null;
  plan_active: boolean | null;
  plan_expires_at: string | null;
};

/** Validate the access token with Supabase Auth; null when invalid/unreachable. */
async function fetchAuthUser(
  supabaseUrl: string,
  anonKey: string,
  token: string,
): Promise<{ id: string; email?: string | null } | null> {
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { id?: unknown; email?: unknown };
    if (typeof user.id !== "string" || !user.id) return null;
    return { id: user.id, email: typeof user.email === "string" ? user.email : null };
  } catch {
    return null;
  }
}

/** Read the caller's own profile plan columns via PostgREST (RLS: own row only). */
async function fetchProfile(
  supabaseUrl: string,
  anonKey: string,
  token: string,
  userId: string,
): Promise<ProfileRow | null> {
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/profiles?select=plan,plan_active,plan_expires_at&id=eq.${encodeURIComponent(userId)}`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as ProfileRow[];
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

function redirectToLogin(req: NextRequest): NextResponse {
  const login = new URL("/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname);
  return NextResponse.redirect(login);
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

export async function middleware(req: NextRequest): Promise<NextResponse> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return NextResponse.next();

  // Admin gate (audit 2026-12-17, M8): /admin requires a
  // server-validated owner session at the edge, before any
  // admin HTML ships. The client-side getUser() gate stays as
  // a second layer. Pricing state does not affect this.
  if (req.nextUrl.pathname === "/admin" || req.nextUrl.pathname.startsWith("/admin/")) {
    const adminToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!adminToken) return redirectToLogin(req);
    const adminUser = await fetchAuthUser(supabaseUrl, anonKey, adminToken);
    if (!adminUser || !adminUser.email || adminUser.email.toLowerCase() !== OWNER_EMAIL) {
      return redirectToLogin(req);
    }
    // Owner MFA (audit 2026-12-17, M10): once the owner has
    // enrolled an authenticator and OWNER_MFA_REQUIRED=1 is set
    // in Vercel env, /admin also requires an aal2 session (the
    // second factor was completed at sign-in). The aal claim
    // rides in the access token the Auth API just validated.
    if (process.env.OWNER_MFA_REQUIRED === "1") {
      let aal = "";
      try {
        const payload = JSON.parse(
          atob(adminToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
        ) as { aal?: unknown };
        aal = typeof payload.aal === "string" ? payload.aal : "";
      } catch { aal = ""; }
      if (aal !== "aal2") return redirectToLogin(req);
    }
    return NextResponse.next();
  }

  // Pricing OFF (owner, 2026-12-12): Studio tools are free with no
  // sign-in at all — no session or plan check. Pricing ON restores
  // the paid-only gate below exactly as before.
  if (!(await pricingEnabled(supabaseUrl, anonKey))) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return redirectToLogin(req);

  const user = await fetchAuthUser(supabaseUrl, anonKey, token);
  if (!user) return redirectToLogin(req);

  // Owner bypass (same exemption as ToolGate and the quota hooks).
  if (user.email && user.email.toLowerCase() === OWNER_EMAIL) {
    return NextResponse.next();
  }

  const profile = await fetchProfile(supabaseUrl, anonKey, token, user.id);
  if (!profile) {
    return NextResponse.redirect(new URL("/pricing", req.url));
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
    if (profile.plan_active === true) return NextResponse.next();
    return NextResponse.redirect(new URL("/pricing", req.url));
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
    return NextResponse.redirect(new URL("/pricing", req.url));
  }

  return NextResponse.next();
}
