import { NextRequest, NextResponse } from "next/server";
import type { Session } from "@supabase/supabase-js";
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
 * Same-origin BFF proxy for Supabase (audit 2026-12-17, M9
 * completion — true HttpOnly session).
 *
 * The browser supabase-js client points at {origin}/api/sb.
 * This route forwards rest/v1, auth/v1, storage/v1 and
 * functions/v1 to the real Supabase project, injecting the
 * REAL access token from the HttpOnly session cookies
 * server-side (anon key when signed out). The browser's own
 * Authorization header is always discarded.
 *
 * Auth endpoints that return a session (password/id-token
 * sign-in, signup, OTP verify, MFA verify) are intercepted:
 * the real session is stored in HttpOnly cookies via the
 * @supabase/ssr server client and the browser receives a
 * redacted session (synthetic-claims JWT + inert refresh
 * token). Refresh-token grants are served from the cookies —
 * the placeholder refresh token the browser sends is ignored.
 * Logout forwards to Supabase (revoking the refresh token)
 * and clears the cookies.
 *
 * Token refresh: the server client's getSession() refreshes an
 * expired access token before forwarding; a 401 from upstream
 * triggers one forced refresh + retry, then the cookies are
 * cleared (dead session).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_PREFIXES = ["rest/v1", "auth/v1", "storage/v1", "functions/v1"];

const HOP_BY_HOP = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "authorization",
  "cookie",
  "content-length",
  "x-sb-force-anon",
]);

const RESPONSE_DROP = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-encoding",
  "content-length",
  "set-cookie",
]);

function jsonError(status: number, message: string): NextResponse {
  return NextResponse.json({ message }, { status });
}

function buildResponse(
  status: number,
  headers: Headers,
  body: ArrayBuffer | null,
  pending: PendingCookie[],
): NextResponse {
  const res = new NextResponse(body, { status, headers });
  applyPendingCookies(res.cookies, pending);
  return res;
}

function copyResponseHeaders(upstream: Response): Headers {
  const headers = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!RESPONSE_DROP.has(key.toLowerCase())) headers.set(key, value);
  });
  return headers;
}

function forwardHeaders(req: NextRequest, anonKey: string, bearer: string): Headers {
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP_BY_HOP.has(key.toLowerCase())) headers.set(key, value);
  });
  headers.set("apikey", anonKey);
  headers.set("Authorization", `Bearer ${bearer}`);
  return headers;
}

type SessionJson = {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  expires_at?: unknown;
  token_type?: unknown;
  user?: unknown;
  session?: SessionJson | null;
};

function asSession(value: SessionJson | null | undefined): Session | null {
  if (!value) return null;
  if (typeof value.access_token !== "string" || typeof value.refresh_token !== "string") return null;
  if (!value.user || typeof value.user !== "object") return null;
  return value as unknown as Session;
}

/**
 * Store a freshly issued real session in HttpOnly cookies and
 * return the redacted body for the browser. Handles both the
 * flat token response and the { user, session } signup shape.
 */
async function interceptSessionResponse(
  upstream: Response,
  server: ReturnType<typeof createServerSupabase>,
): Promise<{ status: number; body: ArrayBuffer; contentType: string }> {
  const text = await upstream.text();
  const contentType = upstream.headers.get("content-type") || "application/json";
  if (!upstream.ok || !server) {
    return { status: upstream.status, body: new TextEncoder().encode(text).buffer as ArrayBuffer, contentType };
  }
  let parsed: SessionJson | null = null;
  try {
    parsed = JSON.parse(text) as SessionJson;
  } catch {
    return { status: upstream.status, body: new TextEncoder().encode(text).buffer as ArrayBuffer, contentType };
  }
  const flat = asSession(parsed);
  const nested = asSession(parsed?.session);
  const session = flat ?? nested;
  if (!session) {
    return { status: upstream.status, body: new TextEncoder().encode(text).buffer as ArrayBuffer, contentType };
  }
  const { error } = await server.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (error) {
    console.error("[sb-proxy] setSession failed after auth response", error.message);
  }
  const redacted = redactSession(session);
  const out = flat ? { ...parsed, ...redacted } : { ...parsed, session: redacted };
  return {
    status: upstream.status,
    body: new TextEncoder().encode(JSON.stringify(out)).buffer as ArrayBuffer,
    contentType: "application/json",
  };
}

async function handler(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }): Promise<NextResponse> {
  if (isCrossSiteMutation(req)) return NextResponse.json({ error: "Cross-site request blocked." }, { status: 403 });
  const env = supabaseEnv();
  if (!env) return jsonError(503, "Supabase is not configured");

  const { path: segments } = await ctx.params;
  const path = (segments ?? []).join("/");
  if (segments?.some((s) => s === ".." || s === ".")) return jsonError(400, "Bad path");
  const prefix = ALLOWED_PREFIXES.find((p) => path === p || path.startsWith(`${p}/`));
  if (!prefix) return jsonError(404, "Not found");
  // The Auth admin API needs a service-role key; never proxy it.
  if (path.startsWith("auth/v1/admin")) return jsonError(404, "Not found");

  // Studio tool Edge Functions (owner access model, 2026-12-20):
  // gemini-fallback (owner paid key) and provider-proxy (stored
  // contributor keys) run Studio tools server-side, so they need a
  // REAL signed-in session — the anon bearer the proxy would
  // otherwise inject is rejected here with a clean 401 the tool UI
  // turns into the free sign-in prompt. Fail closed: no server
  // client or no session = 401. Other functions (certificate
  // lookup) keep their own credential checks and are untouched.
  const STUDIO_TOOL_FUNCTIONS = ["functions/v1/gemini-fallback", "functions/v1/provider-proxy"];
  if (STUDIO_TOOL_FUNCTIONS.some((p) => path === p || path.startsWith(`${p}/`))) {
    const pendingGate: PendingCookie[] = [];
    const gateServer = createServerSupabase(() => req.cookies.getAll(), pendingGate);
    const { data } = gateServer ? await gateServer.auth.getSession() : { data: { session: null } };
    if (!data.session) {
      const res = NextResponse.json(
        { message: "Sign in free to use this tool.", code: "sign_in_required" },
        { status: 401 },
      );
      applyPendingCookies(res.cookies, pendingGate);
      return res;
    }
  }

  const pending: PendingCookie[] = [];
  const server = createServerSupabase(() => req.cookies.getAll(), pending);
  const storageKey = authStorageKey(env.url);
  const target = `${env.url}/${path}${req.nextUrl.search}`;
  const method = req.method.toUpperCase();
  const forceAnon = req.headers.get("x-sb-force-anon") === "1";

  const readBody = async (): Promise<ArrayBuffer | undefined> => {
    if (method === "GET" || method === "HEAD") return undefined;
    const buf = await req.arrayBuffer();
    return buf.byteLength > 0 ? buf : undefined;
  };

  // ---- Auth endpoints with special handling -------------------------
  if (prefix === "auth/v1") {
    const sub = path.slice("auth/v1/".length);

    // OAuth authorize: plain redirect passthrough (anon).
    if (sub === "authorize" && method === "GET") {
      const upstream = await fetch(target, {
        headers: forwardHeaders(req, env.anonKey, env.anonKey),
        redirect: "manual",
      });
      const headers = copyResponseHeaders(upstream);
      const body = upstream.status >= 300 && upstream.status < 400 ? null : await upstream.arrayBuffer();
      return buildResponse(upstream.status, headers, body, pending);
    }

    // Refresh-token grant: served from the HttpOnly cookies; the
    // placeholder token from the browser is ignored.
    if (sub === "token" && req.nextUrl.searchParams.get("grant_type") === "refresh_token") {
      if (!server) return jsonError(503, "Supabase is not configured");
      const { data, error } = await server.auth.refreshSession();
      if (error || !data.session) {
        expireSessionCookies(req.cookies.getAll().map((c) => c.name), storageKey, pending);
        return buildResponse(
          400,
          new Headers({ "content-type": "application/json" }),
          new TextEncoder().encode(
            JSON.stringify({ error: "invalid_grant", error_description: "Invalid Refresh Token: Refresh Token Not Found" }),
          ).buffer as ArrayBuffer,
          pending,
        );
      }
      return buildResponse(
        200,
        new Headers({ "content-type": "application/json" }),
        new TextEncoder().encode(JSON.stringify(redactSession(data.session))).buffer as ArrayBuffer,
        pending,
      );
    }

    // Logout: revoke upstream with the real token, then clear cookies.
    if (sub === "logout") {
      let bearer = env.anonKey;
      if (server) {
        const { data } = await server.auth.getSession();
        if (data.session) bearer = data.session.access_token;
      }
      const upstream = await fetch(target, {
        method,
        headers: forwardHeaders(req, env.anonKey, bearer),
        body: await readBody(),
      }).catch(() => null);
      expireSessionCookies(req.cookies.getAll().map((c) => c.name), storageKey, pending);
      pending.push({
        name: RECOVERY_COOKIE_NAME,
        value: "",
        options: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 },
      });
      const status = upstream?.status ?? 204;
      const body = upstream ? await upstream.arrayBuffer() : null;
      return buildResponse(status, upstream ? copyResponseHeaders(upstream) : new Headers(), body, pending);
    }

    // Session-establishing endpoints: forward, store, redact.
    const isTokenGrant = sub === "token";
    const isSignup = sub === "signup";
    const isVerify = sub === "verify" && method === "POST";
    const isMfaVerify = /^factors\/[^/]+\/verify$/.test(sub);
    if (isTokenGrant || isSignup || isVerify || isMfaVerify) {
      let bearer = env.anonKey;
      if (isMfaVerify && server) {
        const { data } = await server.auth.getSession();
        if (data.session) bearer = data.session.access_token;
      }
      const upstream = await fetch(target, {
        method,
        headers: forwardHeaders(req, env.anonKey, bearer),
        body: await readBody(),
      });
      const intercepted = await interceptSessionResponse(upstream, server);
      const headers = new Headers({ "content-type": intercepted.contentType });
      return buildResponse(intercepted.status, headers, intercepted.body, pending);
    }

    // Everything else under auth/v1 (user, factors enroll/challenge/
    // unenroll, recover, resend, …): forward with the real token.
    let bearer = env.anonKey;
    if (server && !forceAnon) {
      const { data } = await server.auth.getSession();
      if (data.session) bearer = data.session.access_token;
    }
    const body = await readBody();
    const upstream = await fetch(target, {
      method,
      headers: forwardHeaders(req, env.anonKey, bearer),
      body,
    });
    // A password change ends the recovery window.
    if (sub === "user" && method === "PUT" && body) {
      try {
        const parsed = JSON.parse(new TextDecoder().decode(body)) as { password?: unknown };
        if (typeof parsed.password === "string" && parsed.password) {
          pending.push({
            name: RECOVERY_COOKIE_NAME,
            value: "",
            options: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 },
          });
        }
      } catch { /* not JSON — nothing to do */ }
    }
    return buildResponse(upstream.status, copyResponseHeaders(upstream), await upstream.arrayBuffer(), pending);
  }

  // ---- Data endpoints (rest / storage / functions) ------------------
  let bearer = env.anonKey;
  let hadSession = false;
  if (server && !forceAnon) {
    const { data } = await server.auth.getSession();
    if (data.session) {
      bearer = data.session.access_token;
      hadSession = true;
    }
  }
  const body = await readBody();
  const doFetch = (token: string) =>
    fetch(target, { method, headers: forwardHeaders(req, env.anonKey, token), body });

  let upstream = await doFetch(bearer);
  if (upstream.status === 401 && hadSession && server) {
    // One forced refresh + retry; a second 401 means the session
    // is dead (revoked) — clear the cookies.
    const { data, error } = await server.auth.refreshSession();
    if (!error && data.session) {
      upstream = await doFetch(data.session.access_token);
    }
    if (upstream.status === 401) {
      expireSessionCookies(req.cookies.getAll().map((c) => c.name), storageKey, pending);
    }
  }
  return buildResponse(upstream.status, copyResponseHeaders(upstream), await upstream.arrayBuffer(), pending);
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
export async function HEAD(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
export async function OPTIONS(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
