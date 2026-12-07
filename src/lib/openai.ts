/**
 * ChatGPT (OpenAI) as a second AI provider for the IP Risk Checker
 * (owner, voice call 2026-12-06): a contributor may use EITHER their
 * own Gemini key (their Google/Gmail account key, free from Google AI
 * Studio) OR their own ChatGPT API key (OpenAI). Same pattern as
 * src/lib/gemini.ts and src/lib/mistral.ts.
 *
 * CH-40 (Gate 1 / P5): calls go through the provider proxy
 * (src/lib/providerProxy.ts + supabase/functions/provider-proxy) —
 * OpenAI's key-safety guidance forbids browser keys, so the direct
 * browser-to-OpenAI call MUST NOT SHIP. The direct call below stays
 * ONLY as a labelled interim fallback until the proxy is deployed
 * (Gate 2, A6), and the code prefers the proxy whenever it is
 * available. Storage moved to apiKeyStore (the single source of
 * truth); delete-anytime semantics kept.
 *
 * HONEST LIMIT — the OpenAI key is NOT free like a Gemini key: the
 * contributor needs an OpenAI account with billing / API credits.
 * A free ChatGPT account (or ChatGPT Plus) on its own does NOT give
 * API access. The checker says this plainly in the UI, and the local
 * text scan still works with no key at all.
 *
 * Model: gpt-4o-mini — OpenAI's cheapest vision-capable model, so it
 * serves both the text-only check and the image check. Endpoint:
 * OpenAI's chat completions API.
 */

import {
  API_TIMEOUT_MS,
  GEMINI_MAX_RETRIES,
  geminiRetryDelayMs,
  maskKey,
  sleepWithSignal,
  type ApiImage,
} from "./gemini";
import {
  OPENAI_KEY_STORAGE_KEY,
  getActiveKey,
  removeKey,
  saveKey,
} from "./apiKeyStore";
import { callProviderViaProxy, tryProxyThen } from "./providerProxy";

/** The contributor's own ChatGPT (OpenAI) API key — one key, stored via apiKeyStore. */
export const OPENAI_KEY_STORAGE = OPENAI_KEY_STORAGE_KEY;

/** Vision-capable chat model (GPT-4o mini). */
export const OPENAI_MODEL = "gpt-4o-mini";

/** Thrown on HTTP 429 — retryable: the caller retries with backoff. */
export class OpenAiQuotaError extends Error {
  /** How long OpenAI asked us to wait (Retry-After), in ms — null when OpenAI gave none. */
  retryAfterMs: number | null;
  constructor(message: string, retryAfterMs: number | null = null) {
    super(message);
    this.name = "OpenAiQuotaError";
    this.retryAfterMs = retryAfterMs;
  }
}

/** Thrown when one attempt runs past the timeout — retryable. */
export class OpenAiTimeoutError extends Error {}

/** Thrown on HTTP 503 (service overloaded) — retryable. */
export class OpenAiOverloadError extends Error {
  /** How long OpenAI asked us to wait (Retry-After), in ms — null when OpenAI gave none. */
  retryAfterMs: number | null;
  constructor(message: string, retryAfterMs: number | null = null) {
    super(message);
    this.name = "OpenAiOverloadError";
    this.retryAfterMs = retryAfterMs;
  }
}

/** Reads the saved ChatGPT key (via apiKeyStore), or null when none is saved. */
export function readOpenAiKey(): string | null {
  return getActiveKey("openai");
}

/**
 * Saves the contributor's ChatGPT key via apiKeyStore.
 * Returns an error message, or null on success. A real OpenAI API key
 * starts with "sk-" — anything else is refused with a plain message.
 */
export function saveOpenAiKey(raw: string): string | null {
  const result = saveKey("openai", raw);
  return result.ok ? null : result.error;
}

/** Removes the saved ChatGPT key — the stored entry is deleted in the same action (no grace period). */
export function clearOpenAiKey(): void {
  removeKey("openai");
}

/**
 * Sends one instruction (+ optionally one image) to ChatGPT and
 * returns the raw reply text. PROXY FIRST (CH-40): the call goes
 * through the provider proxy, which attaches the contributor's own
 * key server-side — the key never leaves the browser on this path.
 * Only when the proxy is unavailable (not deployed yet — Gate 2, A6)
 * does it fall back to the interim direct call below, with the key
 * from apiKeyStore. A real proxy error (bad key, out of credits,
 * quota) is never retried direct. Pass image as null for a text-only
 * call. Throws plain-language errors for a bad key (401), out of
 * credits (402), quota/rate limit (429, as OpenAiQuotaError),
 * overload (503, as OpenAiOverloadError) and other OpenAI errors.
 * A call that runs past API_TIMEOUT_MS throws OpenAiTimeoutError.
 * Network failures surface as TypeError for the caller to translate.
 */
export async function callOpenAiText(
  key: string,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<string> {
  const { result } = await tryProxyThen(
    () =>
      callProviderViaProxy(
        "openai",
        { instruction, image: image ? { mime: image.mime, data: image.data } : null, model: OPENAI_MODEL },
        signal,
      ),
    () => callOpenAiTextDirect(key, instruction, image, signal),
  );
  return result;
}

/**
 * INTERIM DIRECT PATH — labelled fallback only, until the provider
 * proxy is deployed (Gate 2, A6). This direct browser-to-OpenAI call
 * MUST NOT SHIP as the live path: OpenAI's key-safety guidance
 * forbids browser keys. Same behaviour as callOpenAiText above.
 */
export async function callOpenAiTextDirect(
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
    res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        messages: [{ role: "user", content }],
        temperature: 0.7,
        max_tokens: 1200,
      }),
      signal: combinedSignal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "TimeoutError") {
      throw new OpenAiTimeoutError("ChatGPT took too long to answer (over 60 seconds). Try again.");
    }
    throw e;
  }
  if (!res.ok) {
    const retryAfterMs =
      res.headers.get("retry-after") !== null
        ? Number(res.headers.get("retry-after")) * 1000
        : null;
    if (res.status === 401) {
      throw new Error("This ChatGPT key was rejected by OpenAI. Check the key — it starts with \"sk-\" and must be an API key from platform.openai.com, not your ChatGPT login password.");
    }
    if (res.status === 402) {
      throw new Error("Your OpenAI account is out of API credits. Add credits at platform.openai.com, or use a Gemini key instead — Gemini keys are free.");
    }
    if (res.status === 429) {
      throw new OpenAiQuotaError(
        "OpenAI is limiting how fast this key can be used right now (rate limit). Wait a moment and try again, or use a Gemini key instead.",
        Number.isFinite(retryAfterMs) ? retryAfterMs : null,
      );
    }
    if (res.status === 503) {
      throw new OpenAiOverloadError(
        "ChatGPT is overloaded right now. Try again in a moment.",
        Number.isFinite(retryAfterMs) ? retryAfterMs : null,
      );
    }
    let detail = "";
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      detail = body?.error?.message ?? "";
    } catch {
      // Non-JSON error body — keep the plain message below.
    }
    throw new Error(
      detail
        ? `ChatGPT could not check this (${detail}).`
        : `ChatGPT could not check this (OpenAI error ${res.status}). Try again.`,
    );
  }
  const body = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = body?.choices?.[0]?.message?.content ?? "";
  if (!text.trim()) throw new Error("ChatGPT answered with nothing. Try again.");
  return text;
}

/**
 * One ChatGPT check with retry: a quota/overload/timeout failure waits
 * with backoff and tries the same key again (up to GEMINI_MAX_RETRIES
 * retries — the same retry budget as the Gemini/Mistral pools). Other
 * errors (bad key, out of credits) throw at once — retrying those
 * would never help. Returns the reply text and the masked key used.
 */
export async function callOpenAiWithRetry(
  key: string,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<{ text: string; usedKeyMasked: string }> {
  let attempt = 0;
  for (;;) {
    try {
      const text = await callOpenAiText(key, instruction, image, signal);
      return { text, usedKeyMasked: maskKey(key) };
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      const retryable =
        e instanceof OpenAiQuotaError ||
        e instanceof OpenAiOverloadError ||
        e instanceof OpenAiTimeoutError;
      if (retryable && attempt < GEMINI_MAX_RETRIES) {
        const delay = geminiRetryDelayMs(
          attempt,
          e instanceof OpenAiTimeoutError ? null : e.retryAfterMs,
        );
        attempt++;
        await sleepWithSignal(delay, signal);
        continue;
      }
      throw e;
    }
  }
}
