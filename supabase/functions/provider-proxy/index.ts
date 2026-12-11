// Team IT Creator Studio — provider-proxy Edge Function (CH-11, Gate 1 / P5).
//
// WHAT IT IS
// The backend half of the contributor's-own-key design (R4): the
// browser sends `{ provider, payload }` with its Supabase JWT — never
// a key — and this function attaches the caller's own stored key
// server-side, calls Gemini / Mistral / OpenAI, and returns the
// reply. The key never reaches a browser, a response, an error
// message or a log line.
//
// WHAT IT DOES
//   POST /provider-proxy  { provider, payload }
//     provider: "gemini" | "mistral" | "openai"
//     payload: { instruction, image?, model? } — instruction is
//       required; image is { mime, data } | null; model must be one
//       of the allowed models for that provider (defaults to the
//       provider's primary model).
//   Every call requires a signed-in user (401 without a valid JWT)
//   with an ACTIVE plan (403 for plan-less users — the Free plan
//   counts: the proxy spends the caller's own key, not the owner's,
//   and the tools that call it (Metadata Generator, Image to Prompt)
//   are Free-allowed; the owner account bypasses, same as elsewhere).
//   The caller's key is loaded by JWT `sub` ONLY — service role,
//   `contributor_api_keys` where user_id = the caller and provider =
//   the requested provider — decrypted in memory and never stored,
//   logged or returned. A missing key fails closed (401 key_not_set).
//   Upstream calls: 60 s timeout, retry with backoff 2 s → 4 s → 8 s
//   (max 3 attempts), honouring Retry-After up to 30 s. The key is
//   sent as an `x-goog-api-key` header (Gemini) or an `Authorization:
//   Bearer` header (Mistral / OpenAI) — never in a URL query string.
//   The response is returned verbatim minus any substring of the key.
//   Only `{ provider, userId, timestamp, status, errorCode }` is
//   logged, to `provider_proxy_usage` (audit table, CH-12).
//   Per-user rate cap: 30 calls/min (starting value — to be tuned,
//   U-18); calls beyond the cap return 429 and are not charged.
//   Function timeout: 120 s (Supabase platform limit headroom — the
//   upstream budget is 60 s per attempt with bounded retries).
//
// GATE 2 STATUS (2026-12-07): Gate 2 is APPROVED (A6 — deploy this
// function, after A5 + A18). This code was verified complete and
// correct in Gate 2 and is READY TO DEPLOY — but it has NOT been
// deployed: this VM has no Supabase CLI and no access token, so it
// must be deployed from the Supabase dashboard (Edge Functions) or
// by the owner/an agent with dashboard access, AFTER the SQL file
// (supabase/contributor-api-keys.sql) is run (A5) and the Vault
// master key is created (A18). Until then this file is inert code:
// the browser client falls back to the interim direct path.
//
// ENCRYPTION — FAIL CLOSED, PENDING A18.
// `key_encrypted` holds base64(iv || ciphertext), AES-256-GCM. The
// master key is referenced BY NAME ONLY here — Vault secret
// `provider_proxy_master_key` — and is read from Supabase Vault
// (`vault.decrypted_secrets`) with the service-role client. NO secret
// is created by this file and none is hardcoded. If the Vault secret
// is absent, or the encryption mechanism is not the Vault variant
// the owner confirms under A18, the function refuses with 503
// `key_store_not_ready` instead of guessing — fail closed.
//
// SECURITY NOTES
//   - The service-role client bypasses RLS; the key lookup is scoped
//     by user_id = JWT sub in the query itself, so one contributor
//     can never load another's key (T-SEC-1/2/11).
//   - If the usage table is missing (SQL not run), the rate cap
//     cannot be checked — the function refuses instead of serving
//     uncounted calls (fail closed, same as gemini-fallback).
//   - The response envelope is ALWAYS HTTP 200 with a JSON envelope,
//     so the browser client never has to parse a failed fetch:
//       { ok: true,  status: 200, data: { text, model, provider } }
//       { ok: false, status: <upstream status or 0>, error: "<code>",
//         detail?: "<short error text>" }
//     Error codes: not_signed_in, plan_not_active, key_not_set,
//     key_store_not_ready, key_invalid, rate_limited, billing,
//     cap_exceeded, upstream_error, upstream_timeout, bad_request,
//     unreachable. `detail` carries a short error text (never a
//     credential, never a key substring).

/// <reference lib="deno.ns" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

const OWNER_EMAIL = "teamitcenter26@gmail.com";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";
const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
/** Upstream call budget per attempt. 120 s fits the Supabase platform
 * limit with headroom for the auth + database checks that run first. */
const UPSTREAM_TIMEOUT_MS = 60_000;
/** Retry backoff (2 s → 4 s → 8 s), max 3 attempts; Retry-After honoured up to 30 s. */
const RETRY_DELAYS_MS = [2000, 4000, 8000];
const MAX_RETRY_AFTER_MS = 30_000;
/** Per-user rate cap — starting value, to be tuned (U-18). */
const RATE_LIMIT_PER_MINUTE = 30;
/** Vault secret name for the master key — referenced by name only; never created here (Gate 2, A18). */
const VAULT_MASTER_KEY_NAME = "provider_proxy_master_key";

// Origins allowed to call this function from a browser. The site
// (Vercel) and the future custom domain, plus local development.
const ALLOWED_ORIGINS = new Set([
  "https://teamitcenter.com",
  "https://www.teamitcenter.com",
  "https://team-it-creator-studio.vercel.app",
  "https://creator.teamitcenter.org",
  "http://localhost:3000",
]);

const GEMINI_PRIMARY_MODEL = "gemini-3.8-flash";
const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const MISTRAL_MODEL = "mistral-medium-3";
const OPENAI_MODEL = "gpt-4o-mini";
const ALLOWED_MODELS: Record<string, Set<string>> = {
  gemini: new Set([GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL]),
  mistral: new Set([MISTRAL_MODEL]),
  openai: new Set([OPENAI_MODEL]),
};

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
/** The studio's instruction is a few hundred words; 20k chars is far above anything real and stops abuse. */
const MAX_INSTRUCTION_CHARS = 20_000;
/** The studio downscales to at most 1024px JPEG (~a few hundred KB base64); 5M chars is far above that. */
const MAX_IMAGE_BASE64_CHARS = 5_000_000;

type Envelope =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; error: string; detail?: string };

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

/** One minute ago, as ISO — the rate-limit window. */
function minuteAgoIso(now: Date = new Date()): string {
  return new Date(now.getTime() - 60_000).toISOString();
}

/** A short, safe error detail from an upstream JSON body — never a credential. */
function upstreamDetail(body: unknown): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const err = b.error as Record<string, unknown> | undefined;
    const d = err?.message ?? b.message;
    if (typeof d === "string" && d.length > 0) return d.slice(0, 200);
  }
  return "";
}

function parseRetryAfterMs(value: string | null): number | null {
  if (value === null || value === undefined) return null;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Decrypts a `key_encrypted` value — base64(iv || ciphertext),
 * AES-256-GCM. The master key comes from Supabase Vault by name
 * (`provider_proxy_master_key`); if the Vault secret is absent the
 * function fails closed — it never falls back to a plaintext or
 * env-var key. Encryption mechanism confirmed under Gate 2 (A18).
 */
async function decryptStoredKey(
  encryptedB64: string,
  // deno-lint-ignore no-explicit-any
  serviceClient: any,
): Promise<{ ok: true; key: string } | { ok: false; error: string }> {
  const { data: secretRow, error: secretError } = await serviceClient
    .from("vault.decrypted_secrets")
    .select("decrypted_secret")
    .eq("name", VAULT_MASTER_KEY_NAME)
    .maybeSingle();
  const masterB64 = String(
    (secretRow as { decrypted_secret?: unknown } | null)?.decrypted_secret ?? "",
  ).trim();
  if (secretError || !masterB64) {
    return { ok: false, error: "key_store_not_ready" };
  }
  try {
    const masterBytes = base64ToBytes(masterB64);
    const packed = base64ToBytes(encryptedB64);
    const iv = packed.slice(0, 12);
    const ciphertext = packed.slice(12);
    const cryptoKey = await crypto.subtle.importKey("raw", masterBytes, { name: "AES-GCM" }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cryptoKey, ciphertext);
    return { ok: true, key: new TextDecoder().decode(plain) };
  } catch {
    return { ok: false, error: "key_store_not_ready" };
  }
}

type ProviderCall =
  | { ok: true; text: string; model: string }
  | { ok: false; status: number; error: string; detail: string };

/**
 * One upstream provider call with the caller's own key, with
 * retry/backoff (2 s → 4 s → 8 s, max 3 attempts) on 429 / 503 /
 * timeout, honouring Retry-After up to 30 s. The key travels as a
 * header only — `x-goog-api-key` (Gemini) or `Authorization: Bearer`
 * (Mistral / OpenAI) — never in a URL query string. The reply text
 * is returned with any key substring stripped.
 */
async function callProvider(
  provider: string,
  key: string,
  model: string,
  instruction: string,
  image: { mime: string; data: string } | null,
): Promise<ProviderCall> {
  const stripKey = (text: string): string =>
    key ? text.split(key).join("[redacted]") : text;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    let res: Response;
    try {
      if (provider === "gemini") {
        const parts: unknown[] = [{ text: instruction }];
        if (image) parts.push({ inlineData: { mimeType: image.mime, data: image.data } });
        res = await fetch(`${GEMINI_API_URL}/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
          }),
          signal: controller.signal,
        });
      } else {
        const content: unknown[] = [{ type: "text", text: instruction }];
        if (image) {
          content.push({ type: "image_url", image_url: { url: `data:${image.mime};base64,${image.data}` } });
        }
        res = await fetch(provider === "mistral" ? MISTRAL_API_URL : OPENAI_API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content }],
            temperature: 0.7,
            max_tokens: 1200,
          }),
          signal: controller.signal,
        });
      }
    } catch {
      clearTimeout(timer);
      if (controller.signal.aborted) {
        if (attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt]!);
          continue;
        }
        return { ok: false, status: 0, error: "upstream_timeout", detail: "The provider took too long to answer." };
      }
      return { ok: false, status: 0, error: "unreachable", detail: "" };
    }
    clearTimeout(timer);
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (res.ok) {
      let text = "";
      if (provider === "gemini") {
        const data = body as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
      } else {
        const data = body as { choices?: { message?: { content?: string } }[] };
        const raw = data.choices?.[0]?.message?.content ?? "";
        text = (typeof raw === "string" ? raw : "").trim();
      }
      if (!text) {
        return { ok: false, status: res.status, error: "upstream_error", detail: "The provider returned no text." };
      }
      return { ok: true, text: stripKey(text), model };
    }
    const retryAfter = parseRetryAfterMs(res.headers.get("Retry-After"));
    const detail = stripKey(upstreamDetail(body));
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return { ok: false, status: res.status, error: "key_invalid", detail };
    }
    if (res.status === 402) {
      return { ok: false, status: res.status, error: "billing", detail };
    }
    if (res.status === 429 || res.status === 503) {
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(retryAfter ?? RETRY_DELAYS_MS[attempt]!);
        continue;
      }
      return {
        ok: false,
        status: res.status,
        error: "rate_limited",
        detail: detail || "The provider is limiting how fast this key can be used right now.",
      };
    }
    return { ok: false, status: res.status, error: "upstream_error", detail };
  }
  return { ok: false, status: 503, error: "upstream_error", detail: "" };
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

  // 1. Validate the request before any auth work.
  const provider = typeof b.provider === "string" ? b.provider : "";
  if (provider !== "gemini" && provider !== "mistral" && provider !== "openai") {
    return fail(origin, 400, "bad_request");
  }
  const payload = (b.payload ?? {}) as Record<string, unknown>;
  const instruction = typeof payload.instruction === "string" ? payload.instruction : "";
  if (!instruction.trim() || instruction.length > MAX_INSTRUCTION_CHARS) {
    return fail(origin, 400, "bad_request");
  }
  let image: { mime: string; data: string } | null = null;
  if (payload.image !== null && payload.image !== undefined) {
    const img = payload.image as { mime?: unknown; data?: unknown };
    if (
      typeof img?.mime !== "string" ||
      !ALLOWED_IMAGE_MIMES.has(img.mime) ||
      typeof img?.data !== "string" ||
      img.data.length === 0 ||
      img.data.length > MAX_IMAGE_BASE64_CHARS
    ) {
      return fail(origin, 400, "bad_request");
    }
    image = { mime: img.mime, data: img.data };
  }
  const model =
    typeof payload.model === "string" && payload.model
      ? payload.model
      : provider === "gemini"
        ? GEMINI_PRIMARY_MODEL
        : provider === "mistral"
          ? MISTRAL_MODEL
          : OPENAI_MODEL;
  if (!ALLOWED_MODELS[provider]!.has(model)) {
    return fail(origin, 400, "bad_request");
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error("provider-proxy: Supabase env vars missing");
    return fail(origin, 500, "upstream_error");
  }

  // 2. Authenticate the caller from their own JWT. Never trust a
  //    client-supplied user id.
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return fail(origin, 401, "not_signed_in");
  const anonClient = createClient(supabaseUrl, anonKey);
  const { data: userData, error: userError } = await anonClient.auth.getUser(token);
  const user = userData?.user ?? null;
  if (userError || !user) return fail(origin, 401, "not_signed_in");

  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 3. Plan gate (server-side): the proxy spends the contributor's
  //    own key, not the owner's — so ANY active plan counts, Free
  //    included (M3, 2026-12-07: the tools that call this proxy,
  //    Metadata Generator and Image to Prompt, are Free-allowed, and
  //    refusing Free callers here locked them out of their own-key
  //    tools). Only a plan-less caller is refused: no plan row, an
  //    empty plan, or plan_active = false. A paid plan past its
  //    expiry reads as Free (same rule as getEffectivePlan), which
  //    is still an active plan — so no expiry check is needed here.
  //    Owner email bypasses, same as elsewhere.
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
    const active = !!p && !!p.plan && p.plan_active === true;
    if (!active) return fail(origin, 403, "plan_not_active");
  }

  // 4. Per-user rate cap (30 calls/min, starting value — U-18).
  //    Counted from the audit table; if the table is missing (SQL not
  //    run) the cap cannot be checked — refuse instead of serving
  //    uncounted (fail closed).
  // Atomic reservation (security fix 2026-12-11): lock + count +
  // insert before the provider call, so parallel bursts cannot
  // slip past the per-minute cap. Falls back to the old counting
  // until supabase-security-fixes-2026-12-11.sql runs.
  let reservationId: string | null = null;
  const reserve = await serviceClient.rpc("reserve_provider_proxy_call", {
    p_user_id: user.id,
    p_provider: provider,
    p_limit: RATE_LIMIT_PER_MINUTE,
  });
  if (!reserve.error) {
    if (!reserve.data) {
      return fail(origin, 429, "cap_exceeded", `Rate limit: ${RATE_LIMIT_PER_MINUTE} provider calls per minute. Wait a little and try again.`);
    }
    reservationId = String(reserve.data);
  } else {
    const { count, error: countError } = await serviceClient
      .from("provider_proxy_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", minuteAgoIso());
    if (countError || typeof count !== "number") {
      console.error("provider-proxy: usage count failed", countError?.message ?? "no count");
      return fail(origin, 503, "upstream_error", "The provider-proxy usage log is not set up yet — run supabase/contributor-api-keys.sql.");
    }
    if (count >= RATE_LIMIT_PER_MINUTE) {
      return fail(origin, 429, "cap_exceeded", `Rate limit: ${RATE_LIMIT_PER_MINUTE} provider calls per minute. Wait a little and try again.`);
    }
  }

  // 5. Load ONLY the caller's key for the requested provider, by JWT
  //    sub. Service role bypasses RLS, so the query itself scopes by
  //    user_id — one contributor can never load another's key.
  const { data: keyRow, error: keyError } = await serviceClient
    .from("contributor_api_keys")
    .select("key_encrypted, status")
    .eq("user_id", user.id)
    .eq("provider", provider)
    .maybeSingle();
  const row = keyRow as { key_encrypted?: unknown; status?: unknown } | null;
  if (keyError || !row || typeof row.key_encrypted !== "string" || !row.key_encrypted) {
    return fail(origin, 401, "key_not_set", "No key is saved for this provider yet. Add one in Dashboard → API Key Settings.");
  }
  // A key whose last test failed is not used (audit 2026-12-11).
  if (row.status === "failed") {
    return fail(origin, 401, "key_invalid", "The saved key failed its last test. Check it in Dashboard → API Key Settings.");
  }
  const decrypted = await decryptStoredKey(row.key_encrypted, serviceClient);
  if (!decrypted.ok) {
    return fail(origin, 503, decrypted.error, "Encrypted key storage is not ready yet — the owner is setting it up.");
  }
  const callerKey = decrypted.key;

  // 6. Call the provider with the caller's own key, then audit-log
  //    ONLY { provider, userId, timestamp, status, errorCode }.
  //    Never the request body, the decrypted key, or the full reply.
  const result = await callProvider(provider, callerKey, model, instruction, image);
  if (reservationId) {
    const { error: logError } = await serviceClient
      .from("provider_proxy_usage")
      .update({ status: result.ok ? "ok" : "error", error_code: result.ok ? null : result.error })
      .eq("id", reservationId);
    if (logError) {
      console.error("provider-proxy: usage log update failed", logError.message);
    }
  } else {
    const { error: logError } = await serviceClient.from("provider_proxy_usage").insert({
      user_id: user.id,
      provider,
      status: result.ok ? "ok" : "error",
      error_code: result.ok ? null : result.error,
    });
    if (logError) {
      console.error("provider-proxy: usage log insert failed", logError.message);
    }
  }

  if (!result.ok) {
    if (result.error === "rate_limited") {
      return fail(origin, 429, "rate_limited", result.detail || "The provider is limiting how fast this key can be used right now.");
    }
    if (result.error === "key_invalid") {
      return fail(origin, 502, "key_invalid", result.detail || "The provider rejected the saved key — check it in Dashboard → API Key Settings.");
    }
    if (result.error === "billing") {
      return fail(origin, 402, "billing", result.detail || "This provider account is out of credits.");
    }
    if (result.error === "unreachable") {
      return fail(origin, 502, "unreachable", result.detail);
    }
    if (result.error === "upstream_timeout") {
      return fail(origin, 504, "upstream_timeout", result.detail || "The provider took too long to answer.");
    }
    return fail(origin, result.status || 502, "upstream_error", result.detail);
  }
  return json(origin, { ok: true, status: 200, data: { text: result.text, model: result.model, provider } });
});
