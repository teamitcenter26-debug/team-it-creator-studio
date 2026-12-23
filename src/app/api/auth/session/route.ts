import { NextRequest, NextResponse } from "next/server";
import {
  RECOVERY_COOKIE_NAME,
  applyPendingCookies,
  authStorageKey,
  createServerSupabase,
  expireSessionCookies,
  redactSession,
  supabaseEnv,
  type PendingCookie,
} from "@/lib/supabase/server";
import { isCrossSiteMutation } from "@/lib/originGuard";

/**
 * Browser session bootstrap for the HttpOnly BFF.
 *
 * GET    → { session: <redacted session|null>, recovery: bool }
 *          The browser client's storage adapter reads the
 *          redacted session from here (the real tokens stay in
 *          HttpOnly cookies). Reading also refreshes an expired
 *          access token server-side. `recovery` tells the
 *          reset-password page the session came from a recovery
 *          link (ti_recovery cookie set by /auth/callback).
 * DELETE → clears the session cookies (belt-and-braces for
 *          local-scope sign-outs that skip the logout call).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const pending: PendingCookie[] = [];
  const server = createServerSupabase(() => req.cookies.getAll(), pending);
  let session = null;
  if (server) {
    const { data } = await server.auth.getSession();
    if (data.session) session = redactSession(data.session);
  }
  const recovery = req.cookies.get(RECOVERY_COOKIE_NAME)?.value === "1";
  const res = NextResponse.json({ session, recovery });
  res.headers.set("cache-control", "no-store");
  applyPendingCookies(res.cookies, pending);
  return res;
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  if (isCrossSiteMutation(req)) return NextResponse.json({ error: "Cross-site request blocked." }, { status: 403 });
  const env = supabaseEnv();
  const pending: PendingCookie[] = [];
  if (env) {
    expireSessionCookies(req.cookies.getAll().map((c) => c.name), authStorageKey(env.url), pending);
  }
  pending.push({
    name: RECOVERY_COOKIE_NAME,
    value: "",
    options: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 },
  });
  const res = NextResponse.json({ ok: true });
  applyPendingCookies(res.cookies, pending);
  return res;
}
