import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { Session, SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-side Supabase session handling for the HttpOnly BFF
 * (audit 2026-12-17, M9 completion).
 *
 * The REAL Supabase session (access + refresh tokens) lives only
 * in HttpOnly cookies written by @supabase/ssr's server client.
 * Browser JavaScript never sees a usable token: the BFF proxy
 * (src/app/api/sb/[...path]/route.ts) injects the real access
 * token server-side and returns a REDACTED session to the
 * browser (see redactSession below).
 *
 * Cookie plumbing: route handlers collect the cookies @supabase/ssr
 * wants to write (setAll) and apply them to the outgoing
 * response; middleware does the same on its response.
 */

export type PendingCookie = { name: string; value: string; options: CookieOptions };

export const RECOVERY_COOKIE_NAME = "ti_recovery";

export function supabaseEnv(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

/** Storage key shared by the browser client, the server client
 *  and the PKCE code-verifier cookie (sb-<ref>-auth-token). */
export function authStorageKey(supabaseUrl: string): string {
  let ref = "supabase";
  try {
    ref = new URL(supabaseUrl).hostname.split(".")[0] || ref;
  } catch { /* keep default */ }
  return `sb-${ref}-auth-token`;
}

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/**
 * Create a server Supabase client bound to a cookie jar.
 * `getAll` reads the request cookies; every cookie the client
 * writes (session set/refresh/clear, PKCE verifier cleanup) is
 * collected into `pending` for the caller to apply to the
 * response. All session cookies are HttpOnly.
 */
export function createServerSupabase(
  getAll: () => { name: string; value: string }[],
  pending: PendingCookie[],
): SupabaseClient | null {
  const env = supabaseEnv();
  if (!env) return null;
  const client = createServerClient(env.url, env.anonKey, {
    cookieOptions,
    cookies: {
      getAll,
      setAll(cookiesToSet) {
        for (const c of cookiesToSet) {
          pending.push({ name: c.name, value: c.value, options: { ...cookieOptions, ...c.options, httpOnly: true } });
        }
      },
    },
  });
  return client as unknown as SupabaseClient;
}

/** Apply collected cookies to a NextResponse-like cookie jar. */
export function applyPendingCookies(
  jar: { set: (name: string, value: string, options?: CookieOptions) => void },
  pending: PendingCookie[],
): void {
  for (const c of pending) jar.set(c.name, c.value, c.options);
}

/** Expire every session cookie present on the request (sign-out). */
export function expireSessionCookies(
  requestCookieNames: string[],
  storageKey: string,
  pending: PendingCookie[],
): void {
  for (const name of requestCookieNames) {
    if (name === storageKey || name.startsWith(`${storageKey}.`)) {
      pending.push({ name, value: "", options: { ...cookieOptions, maxAge: 0 } });
    }
  }
}

function base64UrlEncode(text: string): string {
  return Buffer.from(text, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const payload = JSON.parse(json) as unknown;
    return payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Synthetic access token for the browser: the REAL JWT payload
 * (sub, email, aal, amr, exp, …) with an inert signature. The
 * browser only ever decodes claims from it (supabase-js computes
 * the MFA assurance level locally), and the BFF proxy ignores
 * any Authorization header the browser sends, so this token
 * grants nothing if copied elsewhere — PostgREST/Auth would
 * reject its signature.
 */
export function syntheticAccessToken(realAccessToken: string): string {
  const payload = decodeJwtPayload(realAccessToken);
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload ?? {}));
  return `${header}.${body}.${base64UrlEncode("httponly-session-placeholder")}`;
}

export type RedactedSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at: number;
  token_type: string;
  user: Session["user"];
};

/** Replace the usable tokens in a session with inert placeholders. */
export function redactSession(session: Session): RedactedSession {
  return {
    access_token: syntheticAccessToken(session.access_token),
    refresh_token: "httponly-session",
    expires_in: session.expires_in,
    expires_at: session.expires_at ?? Math.floor(Date.now() / 1000) + session.expires_in,
    token_type: session.token_type || "bearer",
    user: session.user,
  };
}

/** True when the session was established through a password-recovery link. */
export function sessionIsRecovery(session: Session): boolean {
  const payload = decodeJwtPayload(session.access_token);
  const amr = payload?.amr;
  if (!Array.isArray(amr)) return false;
  return amr.some((entry) => {
    if (typeof entry === "string") return entry === "recovery";
    if (entry && typeof entry === "object") {
      return (entry as { method?: unknown }).method === "recovery";
    }
    return false;
  });
}

/** aal claim of a real access token (server-side only). */
export function accessTokenAal(accessToken: string): string {
  const payload = decodeJwtPayload(accessToken);
  return typeof payload?.aal === "string" ? payload.aal : "";
}
