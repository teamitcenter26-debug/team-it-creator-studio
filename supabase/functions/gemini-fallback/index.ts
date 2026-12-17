// Team IT Creator Studio — gemini-fallback Edge Function (owner decision 2026-12-03 ~18:06: FALLBACK)
//
// WHAT IT IS
// When a paid-plan contributor's own Gemini key pool has failed with
// a daily-quota error (after the browser-side retries in
// src/lib/gemini.ts), generation tries the owner's paid Gemini key
// ONCE, server-side. (Restored 2026-12-08 — the trigger is
// daily-quota only; a per-minute rate limit, bad key, timeout or
// network failure is NOT rescued by this function.)
// The admin key lives in public.app_config as `gemini_api_key` and is
// read HERE with the service-role key — it NEVER reaches a
// contributor's browser, a response, an error message or a log line.
//
// WHAT IT DOES
//   POST /gemini-fallback  { instruction, image?, model? }
//     instruction: the generation instruction (string, required)
//     image: { mime, data } | null — the downscaled JPEG the studio
//       already prepared (same shape as the browser call)
//     model: optional, must be one of the two allowed models
//       (defaults to the primary). The caller never picks a model
//       outside this list.
//   Every call requires a signed-in user with an ACTIVE PAID plan
//   (same plan check as tracker-search; the owner account bypasses).
//   Free-plan callers are refused — the fallback spends the owner's
//   key/billing, so it is a paid-plan benefit only.
//   Every successful-or-failed Gemini attempt is logged to
//   public.gemini_fallback_usage (user, model, success, error code)
//   so the owner can see how much of his key is being spent.
//   A monthly cap (app_config gemini_fallback_monthly_cap, default
//   500 calls/month, set in /admin) is enforced BEFORE calling
//   Google: when the month's logged attempts reach the cap, the
//   function refuses with cap_exceeded. A cap of 0 switches the
//   fallback off entirely.
//   The response is ALWAYS HTTP 200 with a JSON envelope, so the
//   browser client never has to parse a failed fetch:
//     { ok: true,  status: 200, data: { text, model } }
//     { ok: false, status: <upstream status or 0>, error: "<code>",
//       detail?: "<short error text>" }
//   Error codes: not_signed_in, plan_not_active, key_not_set,
//   key_invalid, rate_limited, cap_exceeded, upstream_error,
//   upstream_timeout, bad_request, unreachable. `detail` carries a short error text
//   (never a credential).
//
// DEPLOY (needs a Supabase access token — see README.md next to this
// file; the function itself needs NO secrets set: SUPABASE_URL,
// SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are injected
// automatically by the Supabase Edge Functions runtime).
//
// ORDER — read before deploying anything:
//   1. Run supabase-gemini-fallback.sql in the SQL Editor FIRST
//      (creates the usage log table + the monthly cap row). The
//      gemini_api_key row + its owner-only policies are already live
//      (supabase-admin-gemini-key.sql ran 2026-12-03 ~18:10).
//   2. Deploy this function.
//   3. Deploy the rewired website code (the client fallback module +
//      MetadataStudio). Until then nothing calls this function.
//   Running the website code before the function is deployed only
//   makes the fallback report "unreachable" — the contributor's own
//   key still works exactly as before.
//
// RESTORED 2026-12-08 (owner order, voice call — reverses the Gate 2
// CH-54–CH-57 removal): the client calls this function again, for
// paid-plan contributors only, when their own key pool has failed
// with a daily-quota error. The cap is set back to 500 at go-live
// (it was set to 0 in CH-56). This function was DELETED from live
// on 2026-12-07 (A8) and must be REDEPLOYED before the website code
// goes live — until then the client reports "unreachable" and the
// contributor's own key still works exactly as before.
//
// SECURITY NOTES
//   - The admin key is read with the service-role client, which
//     bypasses RLS. The admin-gemini-key SQL keeps the key readable
//     only by the owner through the API — this function is the only
//     other reader.
//   - The cap counts LOGGED attempts (rows in gemini_fallback_usage
//     for the current UTC month). A refused call (no key, cap hit,
//     not paid) is NOT logged, so it does not consume budget. A
//     logged row is never removed by this function.
//   - If the usage table is missing (SQL not run), the cap cannot be
//     checked — the function refuses instead of spending uncounted.
//     That is the fail-closed signal that the deploy is incomplete.

/// <reference lib="deno.ns" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

const OWNER_EMAIL = "teamitcenter26@gmail.com";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";
/** Upstream Google call budget. 120 s fits the Supabase platform limit
 * (Free plan: 150 s wall clock / 150 s request idle timeout per
 * supabase.com/docs/guides/functions/limits), with headroom for the
 * auth + database checks that run before the Google call. It is
 * longer than the browser-side timeout (60 s) on purpose: the
 * fallback only rescues slow responses if the server waits longer
 * than the browser would. Raised from 60 s on 2026-12-06:
 * with both timeouts at 60 s the fallback could never rescue a slow
 * Google response. */
const UPSTREAM_TIMEOUT_MS = 120_000;

// Origins allowed to call this function from a browser. The site
// (Vercel) and the future custom domain, plus local development.
const ALLOWED_ORIGINS = new Set([
  "https://teamitcenter.com",
  "https://www.teamitcenter.com",
  "https://team-it-creator-studio.vercel.app",
  "https://creator.teamitcenter.org",
  "http://localhost:3000",
]);

/** Same models as the browser call (src/lib/gemini.ts). */
const PRIMARY_MODEL = "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";
const ALLOWED_MODELS = new Set([PRIMARY_MODEL, FALLBACK_MODEL]);

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
/** The studio's instruction is a few hundred words; 20k chars is far above anything real and stops abuse. */
const MAX_INSTRUCTION_CHARS = 20_000;
/** The studio downscales to at most 1024px JPEG (~a few hundred KB base64); 5M chars is far above that. */
const MAX_IMAGE_BASE64_CHARS = 5_000_000;

const FALLBACK_CAP_CONFIG = "gemini_fallback_monthly_cap";
/** Default monthly fallback budget when the row is missing or unparseable. The owner changes it in /admin. */
const FALLBACK_CAP_DEFAULT = 500;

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

/** First day of the current UTC month, as ISO — the cap window. */
function monthStartIso(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/** A short, safe error detail from an upstream JSON body (never a credential — Google error bodies carry none). */
function upstreamDetail(body: unknown): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const err = b.error as Record<string, unknown> | undefined;
    const d = err?.message ?? b.message;
    if (typeof d === "string" && d.length > 0) return d.slice(0, 200);
  }
  return "";
}

type GeminiCall =
  | { ok: true; text: string; model: string }
  | { ok: false; status: number; error: string; detail: string };

/**
 * One Gemini generateContent call with the admin key. On a 503
 * (model overloaded) the fallback model is tried once, same as the
 * browser pool does — a 503 is per-model capacity. Returns the raw
 * reply text, or a classified error. The key is only ever in the
 * request URL; it is never logged.
 */
async function callGemini(
  key: string,
  model: string,
  instruction: string,
  image: { mime: string; data: string } | null,
): Promise<GeminiCall> {
  const parts: unknown[] = [{ text: instruction }];
  if (image) parts.push({ inlineData: { mimeType: image.mime, data: image.data } });
  const models = model === PRIMARY_MODEL ? [PRIMARY_MODEL, FALLBACK_MODEL] : [model];
  let last503: GeminiCall | null = null;
  for (const m of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(
        `${GEMINI_API_URL}/${m}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
          }),
          signal: controller.signal,
        },
      );
    } catch {
      clearTimeout(timer);
      // The only thing that aborts this controller is the upstream
      // timeout above — a slow Google, not a transport failure. Kept
      // distinct from "unreachable" so the client never blames the
      // contributor's internet for Google being slow (2026-12-06).
      return controller.signal.aborted
        ? { ok: false, status: 0, error: "upstream_timeout", detail: "Google took too long to answer the admin key." }
        : { ok: false, status: 0, error: "unreachable", detail: "" };
    }
    clearTimeout(timer);
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (res.ok) {
      const data = body as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("")
        .trim();
      if (!text) {
        return { ok: false, status: res.status, error: "upstream_error", detail: "Google returned no text." };
      }
      return { ok: true, text, model: m };
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return { ok: false, status: res.status, error: "key_invalid", detail: upstreamDetail(body) };
    }
    if (res.status === 429) {
      return { ok: false, status: 429, error: "rate_limited", detail: upstreamDetail(body) };
    }
    if (res.status === 503) {
      last503 = { ok: false, status: 503, error: "upstream_error", detail: "Google says this model is overloaded right now." };
      continue;
    }
    return { ok: false, status: res.status, error: "upstream_error", detail: upstreamDetail(body) };
  }
  return last503 ?? { ok: false, status: 503, error: "upstream_error", detail: "" };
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

  // 1. Validate the request before any auth work: a malformed call
  //    is rejected without touching the key or the usage log.
  const instruction = typeof b.instruction === "string" ? b.instruction : "";
  if (!instruction.trim() || instruction.length > MAX_INSTRUCTION_CHARS) {
    return fail(origin, 400, "bad_request");
  }
  let image: { mime: string; data: string } | null = null;
  if (b.image !== null && b.image !== undefined) {
    const img = b.image as { mime?: unknown; data?: unknown };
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
  const model = typeof b.model === "string" && b.model ? b.model : PRIMARY_MODEL;
  if (!ALLOWED_MODELS.has(model)) {
    return fail(origin, 400, "bad_request");
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error("gemini-fallback: Supabase env vars missing");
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

  // 3. Paid-plan check (server-side enforcement: the fallback spends
  //    the owner's key/billing, so it is a paid-plan benefit only).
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
    // Owner rule (2026-12-12, audit 2026-12-17 M13): while the
    // pricing system is OFF, the owner's paid-key fallback is
    // OFF too — enforced here server-side, not only in the UI.
    const { data: pricingRow } = await serviceClient
      .from("app_config")
      .select("value")
      .eq("key", "pricing_system_enabled")
      .maybeSingle();
    const pricingOn =
      !!pricingRow &&
      ["true", "1", "on", "yes"].includes(
        String((pricingRow as { value?: unknown }).value ?? "").trim().toLowerCase(),
      );
    if (!pricingOn) return fail(origin, 403, "plan_not_active");
  }

  // 4. Read the admin key with the service-role key (bypasses RLS).
  //    The key is NEVER sent back to the caller.
  const { data: keyRow } = await serviceClient
    .from("app_config")
    .select("value")
    .eq("key", "gemini_api_key")
    .maybeSingle();
  const adminKey = String((keyRow as { value?: unknown } | null)?.value ?? "").trim();
  if (!adminKey) return fail(origin, 503, "key_not_set");

  // 5. Monthly cap, checked BEFORE calling Google: count this UTC
  //    month's logged attempts. A cap of 0 switches the fallback off.
  //    If the usage table is missing (SQL not run), the cap cannot be
  //    checked — refuse instead of spending uncounted (fail closed).
  const { data: capRow } = await serviceClient
    .from("app_config")
    .select("value")
    .eq("key", FALLBACK_CAP_CONFIG)
    .maybeSingle();
  const parsedCap = parseInt(String((capRow as { value?: unknown } | null)?.value ?? "").trim(), 10);
  const cap = Number.isFinite(parsedCap) && parsedCap >= 0 ? parsedCap : FALLBACK_CAP_DEFAULT;
  // Atomic reservation (security fix 2026-12-11): one RPC locks,
  // checks the monthly cap AND a per-user sub-cap, and inserts the
  // usage row BEFORE Google is called — parallel bursts can no
  // longer slip past the cap, and one user cannot burn the whole
  // budget. Until supabase-security-fixes-2026-12-11.sql runs, the
  // RPC is missing and we fall back to the old counting.
  const PER_USER_MONTHLY_CAP = 100;
  let reservationId: string | null = null;
  const reserve = await serviceClient.rpc("reserve_gemini_fallback", {
    p_user_id: user.id,
    p_model: model,
    p_cap: cap,
    p_user_cap: PER_USER_MONTHLY_CAP,
  });
  if (!reserve.error) {
    if (!reserve.data) {
      return fail(
        origin,
        429,
        "cap_exceeded",
        `The monthly fallback budget (${cap} calls, max ${PER_USER_MONTHLY_CAP} per user) is used up. Ask the owner to raise it in the Admin panel.`,
      );
    }
    reservationId = String(reserve.data);
  } else {
    const { count, error: countError } = await serviceClient
      .from("gemini_fallback_usage")
      .select("id", { count: "exact", head: true })
      .gte("created_at", monthStartIso());
    if (countError || typeof count !== "number") {
      console.error("gemini-fallback: usage count failed", countError?.message ?? "no count");
      return fail(origin, 503, "upstream_error", "The fallback usage log is not set up yet — run supabase-gemini-fallback.sql.");
    }
    if (count >= cap) {
      return fail(
        origin,
        429,
        "cap_exceeded",
        `The monthly fallback budget (${cap} calls) is used up. Ask the owner to raise it in the Admin panel.`,
      );
    }
    console.log(`gemini-fallback user=${user.id} model=${model} used_this_month=${count}/${cap} (pre-reservation counting)`);
  }

  // 6. Call Google with the admin key, then log the attempt
  //    (success or failure) so the owner can see the spend. A
  //    failed log insert never fails the generation itself — the
  //    spend already happened, and failing the response would only
  //    punish the contributor twice.
  const result = await callGemini(adminKey, model, instruction, image);
  if (reservationId) {
    // The reservation row already counts against the budget; just
    // stamp the outcome on it.
    const { error: logError } = await serviceClient
      .from("gemini_fallback_usage")
      .update({
        model: result.ok ? result.model : model,
        success: result.ok,
        error_code: result.ok ? null : result.error,
      })
      .eq("id", reservationId);
    if (logError) {
      console.error("gemini-fallback: usage log update failed", logError.message);
    }
  } else {
    const { error: logError } = await serviceClient.from("gemini_fallback_usage").insert({
      user_id: user.id,
      model: result.ok ? result.model : model,
      success: result.ok,
      error_code: result.ok ? null : result.error,
    });
    if (logError) {
      console.error("gemini-fallback: usage log insert failed", logError.message);
    }
  }

  if (!result.ok) {
    if (result.error === "rate_limited") {
      return fail(origin, 429, "rate_limited", "The admin key is being rate-limited by Google right now. Wait a little and try again.");
    }
    if (result.error === "key_invalid") {
      return fail(origin, 502, "key_invalid", result.detail || "Google rejected the admin key — ask the owner to check it in the Admin panel.");
    }
    if (result.error === "unreachable") {
      return fail(origin, 502, "unreachable", result.detail);
    }
    if (result.error === "upstream_timeout") {
      return fail(origin, 504, "upstream_timeout", result.detail || "Google took too long to answer the admin key.");
    }
    return fail(origin, result.status || 502, "upstream_error", result.detail);
  }
  return json(origin, { ok: true, status: 200, data: { text: result.text, model: result.model } });
});
