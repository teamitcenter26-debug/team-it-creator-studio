// Team IT Creator Studio — tracker-search Edge Function (N2 fix, 2026-12-02)
//
/// <reference lib="deno.ns" />
// WHAT IT IS
// A server-side proxy for the two stock trackers. The shared Adobe API
// key and Shutterstock API token live in public.app_config and are read
// HERE with the service-role key — they NEVER reach a contributor's
// browser again. Before this fix, the trackers fetched Adobe /
// Shutterstock directly from the browser with the key in the request
// headers, and anyone signed out could read both keys from app_config
// through the public SELECT policy (finding N2).
//
// WHAT IT DOES
//   POST /tracker-search  { provider, action?, query?, contributorId? }
//     provider: "adobe" | "shutterstock"
//     action:   "search" (default) | "contributor" (Shutterstock only:
//               GET /contributors/{id} for the View Portfolio link) |
//               "status" (returns only whether each key is set — no key
//               values ever leave this function)
//     query:    the URL query string the tracker already built
//               (e.g. "search_parameters[words]=christmas&...").
//   Every call requires a signed-in user whose plan is active (paid
//   plan, or the owner account) — the trackers are paid-only, and this
//   is the server-side enforcement of that rule (the page-level
//   ToolGate is only the first layer).
//   Every parameter is validated against an allow-list before it is
//   forwarded; numeric values are clamped. A client-supplied key or
//   token is NEVER accepted or used.
//   The response is ALWAYS HTTP 200 with a JSON envelope, so the
//   browser client never has to parse a failed fetch:
//     { ok: true,  status: 200, data: <upstream JSON> }
//     { ok: false, status: <upstream status or 0>, error: "<code>",
//       detail?: "<short upstream error text>" }
//   Error codes: not_signed_in, plan_not_active, key_not_set,
//   key_invalid, token_invalid, rate_limited, upstream_error,
//   bad_request, unreachable. `detail` carries the provider's own
//   short error text when it has one (never a credential).
//
// DEPLOY (needs a Supabase access token — see README.md next to this
// file; the function itself needs NO secrets set: SUPABASE_URL,
// SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are injected
// automatically by the Supabase Edge Functions runtime).
//
// SECURITY NOTES
//   - The keys are read with the service-role client, which bypasses
//     RLS. The lockdown SQL (supabase-tracker-keys-lockdown.sql) keeps
//     the keys readable only by the owner through the API — this
//     function is the only other reader.
//   - No per-user rate limit is enforced here yet: abuse through the
//     proxy is attributable (the user id is logged with every call),
//     and the owner can rotate the key or disable the function.
//     A durable per-user daily search cap is a follow-up if abuse
//     ever appears.
//   - Upstream responses are passed through verbatim (the trackers
//     parse Adobe's { nb_results, files } and Shutterstock's
//     { total_count, data } shapes). No key, token or credential ever
//     appears in a response, an error message or a log line.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

const OWNER_EMAIL = "teamitcenter26@gmail.com";
const ADOBE_API_URL = "https://stock.adobe.io/Rest/Media/1/Search/Files";
const SHUTTERSTOCK_API_URL = "https://api.shutterstock.com/v2";
const X_PRODUCT = "TeamITCreatorStudio/1.0";
const UPSTREAM_TIMEOUT_MS = 30_000;

// Origins allowed to call this function from a browser. The site
// (Vercel) and the future custom domain, plus local development.
const ALLOWED_ORIGINS = new Set([
  "https://team-it-creator-studio.vercel.app",
  "https://creator.teamitcenter.org",
  "http://localhost:3000",
]);

type Provider = "adobe" | "shutterstock";
type Action = "search" | "contributor" | "status";

type Envelope =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; error: string };

const ADOBE_ORDER = new Set(["relevance", "creation", "featured", "undiscovered"]);
const ADOBE_RESULT_COLUMNS = new Set([
  "id", "title", "creator_name", "creator_id", "keywords", "category",
  "content_type", "media_type_id", "thumbnail_url", "thumbnail_500_url",
  "thumbnail_1000_url", "details_url", "is_gentech",
]);
const ADOBE_PARAM_KEYS = new Set([
  "locale",
  "search_parameters[words]",
  "search_parameters[creator_id]",
  "search_parameters[limit]",
  "search_parameters[offset]",
  "search_parameters[order]",
  "search_parameters[thumbnail_size]",
  "search_parameters[filters][premium]",
  "search_parameters[filters][content_type:photo]",
  "search_parameters[filters][content_type:vector]",
  "search_parameters[filters][content_type:illustration]",
  "search_parameters[filters][content_type:video]",
  "search_parameters[filters][orientation]",
  "search_parameters[filters][gentech]",
  "result_columns[]",
]);

const SHUTTERSTOCK_SORTS = new Set(["relevance", "newest", "popular", "random"]);
const SHUTTERSTOCK_PARAM_KEYS = new Set([
  "query", "contributor", "page", "per_page", "sort", "view", "safe",
  "orientation", "image_type",
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.has(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(origin: string | null, body: Envelope, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

function fail(origin: string | null, status: number, error: string, detail = ""): Response {
  return json(origin, {
    ok: false,
    status,
    error,
    ...(detail ? { detail } : {}),
  });
}

/** A short, safe error detail from an upstream JSON body (Adobe sends
 *  { error }, Shutterstock sends { message } or { error }). The key
 *  itself never appears here — upstream bodies carry no credential. */
function upstreamDetail(body: unknown): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const d = b.error ?? b.message;
    if (typeof d === "string" && d.length > 0) return d.slice(0, 200);
  }
  return "";
}

function clampInt(raw: string, min: number, max: number, fallback: number): number {
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isSafeValue(value: string): boolean {
  return value.length <= 200 && !/[\u0000-\u001f\u007f]/.test(value);
}

/** Validate the tracker's query string and rebuild a clean one. */
function cleanAdobeQuery(raw: string): URLSearchParams | null {
  const incoming = new URLSearchParams(raw);
  const out = new URLSearchParams();
  for (const [key, value] of incoming.entries()) {
    if (!ADOBE_PARAM_KEYS.has(key) || !isSafeValue(value)) return null;
    switch (key) {
      case "search_parameters[limit]":
        out.set(key, String(clampInt(value, 1, 100, 24)));
        break;
      case "search_parameters[offset]":
        out.set(key, String(clampInt(value, 0, 100000, 0)));
        break;
      case "search_parameters[order]":
        if (!ADOBE_ORDER.has(value)) return null;
        out.set(key, value);
        break;
      case "search_parameters[thumbnail_size]":
        if (!["110", "160", "500", "1000"].includes(value)) return null;
        out.set(key, value);
        break;
      case "search_parameters[filters][premium]":
      case "search_parameters[filters][gentech]":
        if (!["all", "0", "1"].includes(value)) return null;
        out.set(key, value);
        break;
      case "search_parameters[filters][orientation]":
        if (!["all", "horizontal", "vertical", "square", "panoramic"].includes(value)) return null;
        out.set(key, value);
        break;
      case "result_columns[]":
        if (!ADOBE_RESULT_COLUMNS.has(value)) return null;
        out.append(key, value);
        break;
      default:
        out.set(key, value);
    }
  }
  return out;
}

function cleanShutterstockQuery(raw: string): URLSearchParams | null {
  const incoming = new URLSearchParams(raw);
  const out = new URLSearchParams();
  for (const [key, value] of incoming.entries()) {
    if (!SHUTTERSTOCK_PARAM_KEYS.has(key) || !isSafeValue(value)) return null;
    switch (key) {
      case "page":
        out.set(key, String(clampInt(value, 1, 1000, 1)));
        break;
      case "per_page":
        out.set(key, String(clampInt(value, 1, 100, 24)));
        break;
      case "sort":
        if (!SHUTTERSTOCK_SORTS.has(value)) return null;
        out.set(key, value);
        break;
      case "view":
        if (value !== "full") return null;
        out.set(key, value);
        break;
      case "safe":
        if (value !== "true" && value !== "false") return null;
        out.set(key, value);
        break;
      case "orientation":
        if (!["horizontal", "vertical"].includes(value)) return null;
        out.set(key, value);
        break;
      case "image_type":
        if (!["photo", "vector", "illustration"].includes(value)) return null;
        out.set(key, value);
        break;
      default:
        out.set(key, value);
    }
  }
  return out;
}

async function fetchUpstream(
  url: string,
  headers: Record<string, string>,
): Promise<{ status: number; json: unknown } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { status: res.status, json: body };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return fail(origin, 405, "bad_request");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(origin, 400, "bad_request");
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const provider = b.provider as Provider;
  const action = ((b.action as Action) ?? "search") as Action;
  if (provider !== "adobe" && provider !== "shutterstock") {
    return fail(origin, 400, "bad_request");
  }
  if (action !== "search" && action !== "contributor" && action !== "status") {
    return fail(origin, 400, "bad_request");
  }
  if (action === "contributor" && provider !== "shutterstock") {
    return fail(origin, 400, "bad_request");
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error("tracker-search: Supabase env vars missing");
    return fail(origin, 500, "upstream_error");
  }

  // 1. Authenticate the caller from their own JWT. Never trust a
  //    client-supplied user id.
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return fail(origin, 401, "not_signed_in");
  const anonClient = createClient(supabaseUrl, anonKey);
  const { data: userData, error: userError } = await anonClient.auth.getUser(token);
  const user = userData?.user ?? null;
  if (userError || !user) return fail(origin, 401, "not_signed_in");

  // 2. Paid-plan check (server-side enforcement of the paid-only
  //    tracker rule; the page-level ToolGate is only the first layer).
  //    Owner email bypasses, same as everywhere else.
  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const email = (user.email ?? "").toLowerCase();
  const isOwner = email === OWNER_EMAIL;
  if (!isOwner) {
    const { data: profile } = await serviceClient
      .from("profiles")
      .select("plan, plan_active, plan_expires_at")
      .eq("id", user.id)
      .maybeSingle();
    const p = profile as
      | { plan?: string | null; plan_active?: boolean | null; plan_expires_at?: string | null }
      | null;
    const paid =
      !!p &&
      !!p.plan &&
      p.plan !== "Free" &&
      p.plan_active === true &&
      (!p.plan_expires_at || new Date(p.plan_expires_at).getTime() > Date.now());
    if (!paid) return fail(origin, 403, "plan_not_active");
  }

  // 3. Read the shared keys with the service-role key (bypasses RLS).
  //    The keys are NEVER sent back to the caller.
  async function readKey(key: string): Promise<string | null> {
    const { data } = await serviceClient
      .from("app_config")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    const value = String((data as { value?: unknown } | null)?.value ?? "").trim();
    return value ? value : null;
  }

  // "status" tells the tracker UI only whether each key is set, so it
  // can show the same honest "ask the owner" notice as before — the
  // key values themselves never leave this function.
  if (action === "status") {
    const [adobe, shutterstock] = await Promise.all([
      readKey("adobe_api_key"),
      readKey("shutterstock_api_token"),
    ]);
    return json(origin, {
      ok: true,
      status: 200,
      data: { adobeKeySet: adobe !== null, shutterstockTokenSet: shutterstock !== null },
    });
  }

  console.log(
    `tracker-search user=${user.id} provider=${provider} action=${action}`,
  );

  // 4. Forward the validated request upstream with the server-held key.
  if (provider === "adobe") {
    const key = await readKey("adobe_api_key");
    if (!key) return fail(origin, 503, "key_not_set");
    const query = cleanAdobeQuery(typeof b.query === "string" ? b.query : "");
    if (!query) return fail(origin, 400, "bad_request");
    const upstream = await fetchUpstream(`${ADOBE_API_URL}?${query.toString()}`, {
      "x-Product": X_PRODUCT,
      "x-api-key": key,
    });
    if (!upstream) return fail(origin, 0, "unreachable");
    if (upstream.status === 403) {
      const detail = upstreamDetail(upstream.json);
      return detail
        ? fail(origin, 403, "upstream_error", detail)
        : fail(origin, 403, "key_invalid");
    }
    if (upstream.status === 429) return fail(origin, 429, "rate_limited");
    if (upstream.status < 200 || upstream.status >= 300) {
      return fail(origin, upstream.status, "upstream_error", upstreamDetail(upstream.json));
    }
    return json(origin, { ok: true, status: upstream.status, data: upstream.json });
  }

  // Shutterstock.
  const shutterstockToken = await readKey("shutterstock_api_token");
  if (!shutterstockToken) return fail(origin, 503, "key_not_set");
  if (action === "contributor") {
    const cid = typeof b.contributorId === "string" ? b.contributorId : "";
    if (!/^\d+$/.test(cid)) return fail(origin, 400, "bad_request");
    const upstream = await fetchUpstream(
      `${SHUTTERSTOCK_API_URL}/contributors/${encodeURIComponent(cid)}`,
      { Authorization: `Bearer ${shutterstockToken}` },
    );
    if (!upstream) return fail(origin, 0, "unreachable");
    if (upstream.status === 401 || upstream.status === 403) {
      const detail = upstreamDetail(upstream.json);
      return detail
        ? fail(origin, upstream.status, "upstream_error", detail)
        : fail(origin, upstream.status, "token_invalid");
    }
    if (upstream.status === 429) return fail(origin, 429, "rate_limited");
    if (upstream.status < 200 || upstream.status >= 300) {
      return fail(origin, upstream.status, "upstream_error", upstreamDetail(upstream.json));
    }
    return json(origin, { ok: true, status: upstream.status, data: upstream.json });
  }

  const query = cleanShutterstockQuery(typeof b.query === "string" ? b.query : "");
  if (!query) return fail(origin, 400, "bad_request");
  // The caller tells us which endpoint it needs (its Type pill);
  // the query string itself carries no such marker.
  const isVideo = b.isVideo === true;
  const finalEndpoint = isVideo ? "/videos/search" : "/images/search";
  const upstream = await fetchUpstream(
    `${SHUTTERSTOCK_API_URL}${finalEndpoint}?${query.toString()}`,
    { Authorization: `Bearer ${shutterstockToken}` },
  );
  if (!upstream) return fail(origin, 0, "unreachable");
  if (upstream.status === 401 || upstream.status === 403) {
    const detail = upstreamDetail(upstream.json);
    return detail
      ? fail(origin, upstream.status, "upstream_error", detail)
      : fail(origin, upstream.status, "token_invalid");
  }
  if (upstream.status === 429) return fail(origin, 429, "rate_limited");
  if (upstream.status < 200 || upstream.status >= 300) {
    return fail(origin, upstream.status, "upstream_error", upstreamDetail(upstream.json));
  }
  return json(origin, { ok: true, status: upstream.status, data: upstream.json });
});
