import { NextRequest, NextResponse } from "next/server";
import {
  RECOVERY_COOKIE_NAME,
  applyPendingCookies,
  authStorageKey,
  createServerSupabase,
  sessionIsRecovery,
  supabaseEnv,
  type PendingCookie,
} from "@/lib/supabase/server";
import { OWNER_EMAIL } from "@/lib/site";

/**
 * Auth return handler (Google sign-in, email confirmation,
 * password recovery — HttpOnly BFF, audit 2026-12-17 M9).
 *
 * The ?code= is exchanged for a session SERVER-side; the real
 * tokens land in HttpOnly cookies and never touch browser JS.
 * Routing matches the old client callback page exactly:
 * owner → ?next= or /admin; a contributor with no active plan
 * is granted the Contributor Free Plan, then → ?next= or
 * /dashboard. A recovery code additionally sets the short-lived
 * ti_recovery cookie so /reset-password can tell a recovery
 * session from a plain signed-in visit.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Only same-site paths may be used as a return destination. */
function safeNext(raw: string | null, origin: string): string {
  if (!raw) return "";
  // Backslashes too: "/\evil.com" normalises to "//evil.com" in
  // some URL parsers (open-redirect edge, audit 2026-12-11).
  // Control characters (tab/newline/CR) can smuggle a protocol-relative
  // URL past the prefix check under WHATWG parsing ("/<TAB>/evil.com"
  // resolves off-site) — reject them outright (audit 2026-12-17, L1).
  if (/[\u0000-\u001f\u007f]/.test(raw)) return "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "";
  // Final gate: the value must resolve to this origin.
  try {
    if (new URL(raw, origin).origin !== origin) return "";
  } catch { return ""; }
  if (raw === "/login" || raw === "/signup" || raw.startsWith("/login?") || raw.startsWith("/signup?")) return "";
  return raw;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const origin = req.nextUrl.origin;
  const next = safeNext(req.nextUrl.searchParams.get("next"), origin);
  const code = req.nextUrl.searchParams.get("code");
  const pending: PendingCookie[] = [];

  const redirect = (path: string): NextResponse => {
    const res = NextResponse.redirect(new URL(path, origin));
    applyPendingCookies(res.cookies, pending);
    return res;
  };

  const server = createServerSupabase(() => req.cookies.getAll(), pending);
  if (!server || !code) {
    return redirect("/login?error=google-signin");
  }

  const { data, error } = await server.auth.exchangeCodeForSession(code);
  // The one-time PKCE verifier cookie is spent either way.
  const env = supabaseEnv();
  if (env) {
    pending.push({
      name: `${authStorageKey(env.url)}-code-verifier`,
      value: "",
      options: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 },
    });
  }
  if (error || !data.session || !data.user) {
    return redirect("/login?error=google-signin");
  }

  const user = data.user;
  if (sessionIsRecovery(data.session)) {
    pending.push({
      name: RECOVERY_COOKIE_NAME,
      value: "1",
      options: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 },
    });
    return redirect(next || "/reset-password");
  }

  if (user.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
    return redirect(next || "/admin");
  }

  // Grant the Free Plan if this account has no active plan yet.
  // Through claim_free_plan() (SECURITY DEFINER, own row only —
  // direct profile writes are closed to the authenticated role,
  // finding F4, owner 2026-11-30). The database trigger also
  // grants the Free Plan at sign-up, so this is a second path.
  const { data: profile } = await server
    .from("profiles")
    .select("plan_active")
    .eq("id", user.id)
    .single();
  if (!profile?.plan_active) {
    const { error: rpcError } = await server.rpc("claim_free_plan");
    if (rpcError) {
      await server
        .from("profiles")
        .upsert({ id: user.id, plan: "Free", plan_active: true }, { onConflict: "id" });
    }
  }
  return redirect(next || "/dashboard");
}
