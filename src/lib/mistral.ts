/**
 * Mistral as a working provider alongside Gemini (owner, 2026-11-30).
 * Same pattern as src/lib/gemini.ts: the contributor's own Mistral
 * API key(s) live in apiKeyStore (the single source of truth).
 *
 * CH-41 (Gate 1 / P5 — P0 DECISION): Mistral's official docs forbid
 * browser keys ("your API key must never reach the browser"), so
 * calls go through the provider proxy (src/lib/providerProxy.ts +
 * supabase/functions/provider-proxy), which attaches the key
 * server-side. The direct browser-to-Mistral call below stays ONLY
 * as a labelled interim fallback until the proxy is deployed
 * (Gate 2, A6), and the code prefers the proxy whenever it is
 * available. Generation in the Metadata + Prompts studios uses the
 * SELECTED provider's active key (see callWithProvider). The IP Risk
 * Checker stays Gemini-only.
 *
 * Model: mistral-medium-3 (Mistral Medium 3) — multimodal, it
 * accepts text AND image input, so the same model serves both the
 * text-only and the image-analysis calls. Endpoint: Mistral's
 * OpenAI-compatible chat completions API.
 */

import {
  API_TIMEOUT_MS,
  callGeminiWithPool,
  callGeminiWithPoolAndFallback,
  callGeminiWithPoolOnly,
  geminiRetryDelayMs,
  getKeyCooldownUntil,
  maskKey,
  parseRetryAfterMs,
  setKeyCooldown,
  sleepWithSignal,
  GEMINI_MAX_RETRIES,
  GEMINI_RETRY_MAX_MS,
  type ApiImage,
  type GeminiQuotaKind,
  type PoolKey,
  type PoolResult,
} from "./gemini";

import { MISTRAL_POOL_STORAGE, readKeyPool } from "./apiKeyStore";
import { callProviderViaProxy, tryProxyThen } from "./providerProxy";

export type AiProvider = "gemini" | "mistral";

/** Selected provider, persisted in the browser (see useActiveProvider in StudioControls). */
export const PROVIDER_STORAGE = "itcs_active_provider";

/** Mistral key pool storage — owned by apiKeyStore (the single source of truth); kept as a re-export for existing importers. */
export const MISTRAL_KEYS_STORAGE = MISTRAL_POOL_STORAGE;

/** Vision-capable chat model (Mistral Medium 3). */
export const MISTRAL_MODEL = "mistral-medium-3";

export class MistralQuotaError extends Error {
  /** Mistral's 429s do not reliably say per-minute vs per-day, so they are treated as the retryable rate limit (see callMistralWithPool). */
  kind: GeminiQuotaKind;
  /** How long Mistral asked us to wait (Retry-After), in ms — null when Mistral gave none. */
  retryAfterMs: number | null;
  constructor(message: string, kind: GeminiQuotaKind = "rate-limit", retryAfterMs: number | null = null) {
    super(message);
    this.name = "MistralQuotaError";
    this.kind = kind;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Thrown when one attempt runs past the timeout — retryable: the pool tries the next key. */
export class MistralTimeoutError extends Error {}

/** Thrown on HTTP 503 (service overloaded) — retryable: the pool tries the next key. */
export class MistralOverloadError extends Error {
  /** How long Mistral asked us to wait (Retry-After), in ms — null when Mistral gave none. */
  retryAfterMs: number | null;
  constructor(message: string, retryAfterMs: number | null = null) {
    super(message);
    this.name = "MistralOverloadError";
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Sends one instruction (+ optionally one image) to Mistral and
 * returns the raw reply text. PROXY FIRST (CH-41, P0 decision):
 * the call goes through the provider proxy, which attaches the
 * contributor's own key server-side — the key never reaches the
 * browser on this path. Only when the proxy is unavailable (not
 * deployed yet — Gate 2, A6) does it fall back to the interim
 * direct call below. Pass image as null for a text-only call.
 * Throws plain-language errors for bad keys (401), quota/rate limit
 * (429, as MistralQuotaError), overload (503, as
 * MistralOverloadError), out of credits (402) and other Mistral
 * errors. A call that runs past API_TIMEOUT_MS throws
 * MistralTimeoutError. Network failures surface as TypeError for the
 * caller to translate.
 */
export async function callMistralText(
  key: string,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<string> {
  const { result } = await tryProxyThen(
    () =>
      callProviderViaProxy(
        "mistral",
        { instruction, image: image ? { mime: image.mime, data: image.data } : null, model: MISTRAL_MODEL },
        signal,
      ),
    () => callMistralTextDirect(key, instruction, image, signal),
  );
  return result;
}

/**
 * INTERIM DIRECT PATH — labelled fallback only, until the provider
 * proxy is deployed (Gate 2, A6). This direct browser-to-Mistral
 * call MUST NOT SHIP as the live path: Mistral's official docs
 * forbid browser keys. Same behaviour as callMistralText above.
 */
export async function callMistralTextDirect(
  key: string,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<string> {
  const content: (
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  )[] = [{ type: "text", text: instruction }];
  if (image) {
    content.push({
      type: "image_url",
      image_url: { url: `data:${image.mime};base64,${image.data}` },
    });
  }
  // The caller's signal (user Cancel) and the timeout both abort the
  // request; the timeout only fires when the caller has not cancelled.
  const timeoutSignal = AbortSignal.timeout(API_TIMEOUT_MS);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  let res: Response;
  try {
    res = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: MISTRAL_MODEL,
        messages: [{ role: "user", content }],
        temperature: 0.7,
        max_tokens: 1200,
      }),
      signal: combinedSignal,
    });
  } catch (e) {
    // AbortSignal.timeout() aborts with DOMException "TimeoutError"
    // ("signal timed out") — NOT "AbortError", which is only the user
    // Cancel. Both names must be caught here or a real timeout escapes
    // as raw browser text and is never retried or rotated (same bug
    // as in src/lib/gemini.ts, 2026-12-06 batch failure).
    if (e instanceof DOMException && (e.name === "AbortError" || e.name === "TimeoutError")) {
      if (signal?.aborted) throw e; // the user cancelled — not a timeout.
      if (timeoutSignal.aborted || e.name === "TimeoutError") {
        throw new MistralTimeoutError("Mistral took too long to answer. Try again.");
      }
      throw e;
    }
    throw e;
  }
  if (!res.ok) {
    let detail = "";
    try {
      const errBody = (await res.json()) as {
        message?: string;
        error?: { message?: string } | string;
      };
      detail =
        errBody?.message ??
        (typeof errBody?.error === "string" ? errBody.error : errBody?.error?.message) ??
        "";
    } catch {
      detail = "";
    }
    if (res.status === 401) {
      throw new Error(
        "Mistral rejected this API key. Check the key you pasted — it should be a Mistral API key from console.mistral.ai — and try again." +
          (detail ? ` (${detail})` : ""),
      );
    }
    if (res.status === 429) {
      throw new MistralQuotaError(
        "Mistral is limiting how fast this key can be used right now (rate limit). Wait about a minute and try again, or use another key.",
        "rate-limit",
        parseRetryAfterMs(res.headers.get("Retry-After")),
      );
    }
    if (res.status === 503) {
      throw new MistralOverloadError(
        "Mistral says this service is overloaded right now. Please wait a little and try again." +
          (detail ? ` (${detail})` : ""),
        parseRetryAfterMs(res.headers.get("Retry-After")),
      );
    }
    if (res.status === 402) {
      throw new Error(
        "Mistral says this account is out of credits. Top up the account at console.mistral.ai, or use another key." +
          (detail ? ` (${detail})` : ""),
      );
    }
    throw new Error(`Mistral returned an error (${res.status}). ${detail}`.trim());
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[];
  };
  const raw = data.choices?.[0]?.message?.content ?? "";
  const text = (
    typeof raw === "string"
      ? raw
      : raw.map((p) => p.text ?? "").join("")
  ).trim();
  if (!text) {
    throw new Error(
      image ? "Mistral returned no text. Try the image again." : "Mistral returned no text. Try again.",
    );
  }
  return text;
}

/**
 * Reads the contributor's saved Mistral key pool through apiKeyStore
 * (the single source of truth), so a check always uses the latest
 * keys. Returns an empty pool when nothing is saved.
 */
export function readMistralKeyPool(): { keys: PoolKey[]; activeId: string | null } {
  return readKeyPool("mistral");
}

/**
 * Calls Mistral with the contributor's key pool — PROXY FIRST
 * (CH-41, P0 decision). When the provider proxy is available the
 * call goes through it with the server-stored key (the pool's Active
 * key mask is reported, since the server copy comes from the same
 * save); only when the proxy is unavailable (not deployed yet —
 * Gate 2, A6) does the pool fall back to the interim direct path
 * below. A real proxy error (bad key, quota, billing) is never
 * retried direct.
 */
export async function callMistralWithPool(
  keys: PoolKey[],
  activeId: string | null,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<PoolResult> {
  // Explicit <PoolResult> so the proxy result object literal is checked
  // as PoolResult (not as a narrower literal type with rotated: false),
  // which the standalone harness compile (no tsconfig) otherwise rejects
  // with TS2322. Found in final verification: the pre-existing
  // test-gemini-retry harness compile broke on this line after P5.
  const { result } = await tryProxyThen<PoolResult>(
    async () => {
      const text = await callProviderViaProxy(
        "mistral",
        { instruction, image: image ? { mime: image.mime, data: image.data } : null, model: MISTRAL_MODEL },
        signal,
      );
      const active = keys.find((k) => k.id === activeId) ?? keys[0] ?? null;
      return {
        text,
        usedKeyId: active?.id ?? "proxy",
        usedKeyMasked: active ? maskKey(active.key) : "••••••••",
        rotated: false,
        rotatedFromMasked: null,
        retried: false,
        usedFallback: false,
      } satisfies PoolResult;
    },
    () => callMistralWithPoolDirect(keys, activeId, instruction, image, signal),
  );
  return result;
}

/**
 * INTERIM DIRECT PATH — labelled fallback only, until the provider
 * proxy is deployed (Gate 2, A6). This direct browser-to-Mistral
 * pool call MUST NOT SHIP as the live path: Mistral's official docs
 * forbid browser keys.
 *
 * Calls Mistral with the contributor's key pool: the Active key first.
 * Same resilience as callGeminiWithPool (see src/lib/gemini.ts): a 429
 * is retried on the same key with exponential backoff (2s, 4s, 8s,
 * honouring Retry-After up to 30s a step) before the key cools down
 * and the pool rotates; a 503 is retried the same way; a timeout is
 * retried on the same key with backoff first, then the key cools down
 * briefly and the pool rotates. If every key was already cooling down when the call
 * started — or every key was retried to exhaustion on a transient
 * rate limit — the pool waits for the soonest cooldown (at most 60s,
 * plus a small stagger) and tries each key once more. Other errors
 * (bad key, out of credits, network) and a user Cancel stop
 * immediately. Mirrors callGeminiWithPool.
 */
export async function callMistralWithPoolDirect(
  keys: PoolKey[],
  activeId: string | null,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<PoolResult> {
  const ordered = [...keys].sort((a, b) => (a.id === activeId ? -1 : b.id === activeId ? 1 : 0));
  let lastRetryableError: Error | null = null;
  let firstMasked: string | null = null;
  let retried = false;
  // Pass 1 (after a cooldown wait) tries each key ONCE only
  // (retriesAllowed = 0): a single extra attempt after the bucket had
  // time to refill, never a second full round of retries.
  for (let pass = 0; pass < 2; pass++) {
    const retriesAllowed = pass === 0 ? GEMINI_MAX_RETRIES : 0;
    let triedAny = false;
    for (const k of ordered) {
      const scopeKey = `mistral:${k.id}`;
      if (getKeyCooldownUntil(scopeKey) > Date.now()) continue;
      triedAny = true;
      let attempt = 0;
      while (true) {
        try {
          const text = await callMistralText(k.key, instruction, image, signal);
          return {
            text,
            usedKeyId: k.id,
            usedKeyMasked: maskKey(k.key),
            rotated: firstMasked !== null,
            rotatedFromMasked: firstMasked,
            retried,
            usedFallback: false,
          };
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") throw e;
          if (e instanceof MistralQuotaError || e instanceof MistralOverloadError) {
            if (attempt < retriesAllowed) {
              const delay = geminiRetryDelayMs(attempt, e.retryAfterMs);
              attempt++;
              retried = true;
              await sleepWithSignal(delay, signal);
              continue;
            }
            setKeyCooldown(scopeKey, Date.now() + (e.retryAfterMs ?? 30000));
            lastRetryableError = e;
            if (firstMasked === null) firstMasked = maskKey(k.key);
            break;
          }
          if (e instanceof MistralTimeoutError) {
            // Mistral was slow for this key: wait and retry THIS key
            // before giving up on it — the next attempt usually
            // answers in time. Only after the retries are exhausted
            // does the key cool down briefly (30s) and the pool
            // rotate to the next key.
            if (attempt < retriesAllowed) {
              const delay = geminiRetryDelayMs(attempt, null);
              attempt++;
              retried = true;
              await sleepWithSignal(delay, signal);
              continue;
            }
            setKeyCooldown(scopeKey, Date.now() + GEMINI_RETRY_MAX_MS);
            lastRetryableError = e;
            if (firstMasked === null) firstMasked = maskKey(k.key);
            break;
          }
          throw e;
        }
      }
    }
    if (pass === 0) {
      const waits = ordered
        .map((k) => getKeyCooldownUntil(`mistral:${k.id}`) - Date.now())
        .filter((w) => w > 0);
      const soonest = waits.length > 0 ? Math.min(...waits) : null;
      // Same cooldown-wait fix as callGeminiWithPool (see
      // src/lib/gemini.ts): a transient rate limit / overload waits
      // out the short cooldown and tries once more — even when keys
      // were retried to exhaustion in this pass — because the bucket
      // refills while waiting. Capped at 60s, one extra attempt only.
      const rateLimited =
        lastRetryableError === null ||
        lastRetryableError instanceof MistralQuotaError ||
        lastRetryableError instanceof MistralOverloadError;
      if (soonest !== null && soonest <= 60000 && rateLimited) {
        // Small random stagger so parallel files do not stampede the
        // just-refilled bucket together.
        await sleepWithSignal(soonest + Math.floor(Math.random() * 5000), signal);
        continue;
      }
      if (!triedAny && waits.length > 0) {
        throw new MistralQuotaError(
          "Mistral is limiting how fast this key can be used right now (rate limit). Wait about a minute and try again, or use another key.",
          "rate-limit",
          null,
        );
      }
    }
    break;
  }
  throw lastRetryableError ?? new Error("No Mistral API key is saved.");
}

export type KeyPool = { keys: PoolKey[]; activeId: string | null };

/**
 * Generation through the SELECTED provider's key pool: Mistral when
 * the Mistral tab is selected, Gemini otherwise. The result carries
 * which provider answered, so the UI can name it in the quota note.
 * Free daily limits count successful generations regardless of
 * provider — the quota logic is untouched by this dispatch.
 *
 * Owner-key fallback (restored 2026-12-08, owner order — reverses
 * the Gate 2 CH-54 removal): on the Gemini path, when
 * `opts.allowFallback` is true the call goes through
 * callGeminiWithPoolAndFallback — the contributor's own key pool
 * first, and only on a daily-quota failure does generation continue
 * once through the owner's paid key, server-side. Callers pass
 * allowFallback ONLY for paid-plan contributors (MetadataStudio
 * passes `!quota.isFree`); the Edge Function re-checks the plan
 * server-side, so a Free caller is refused there. The Mistral path
 * never had a fallback and still has none.
 */
export async function callWithProvider(
  provider: AiProvider,
  gemini: KeyPool,
  mistral: KeyPool,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
  opts?: { allowFallback?: boolean },
): Promise<PoolResult & { provider: AiProvider }> {
  if (provider === "mistral") {
    const result = await callMistralWithPool(mistral.keys, mistral.activeId, instruction, image, signal);
    return { ...result, provider: "mistral" };
  }
  const result = opts?.allowFallback
    ? await callGeminiWithPoolAndFallback(gemini.keys, gemini.activeId, instruction, image, signal)
    : await callGeminiWithPoolOnly(gemini.keys, gemini.activeId, instruction, image, signal);
  return { ...result, provider: "gemini" };
}
