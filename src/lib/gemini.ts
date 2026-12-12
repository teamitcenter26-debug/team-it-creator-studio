/**
 * Shared helpers for the Metadata + Prompts studio.
 * Everything here runs in the contributor's browser: the Gemini API key
 * is the contributor's own, stored in their browser only, and calls go
 * straight from the browser to Google. The site has no AI service of
 * its own and never sees the key.
 *
 * One exception, restored by owner order 2026-12-08 (paid-plan
 * contributors only): when a contributor's own key pool has failed
 * with a daily-quota error, generation may continue ONCE through the
 * owner's paid key — called server-side by the gemini-fallback Edge
 * Function (callGeminiWithPoolAndFallback). The paid key never reaches
 * the browser; the client only sends the instruction + image and gets
 * the reply text back. Free-plan contributors never take this path.
 */

import { getSupabase } from "./supabase/client";
import { getPricingEnabled } from "./pricingToggle";

export const KEY_STORAGE = "itcs_gemini_api_key"; // legacy single-key storage (migrated on load)
export const KEYS_STORAGE = "itcs_gemini_api_keys"; // key pool: JSON { keys: [{id, key}], activeId }
export const MAX_API_SIDE = 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type ApiImage = { mime: string; data: string };

/** Deterministic PRNG for the sample scene (same seed → same image). */
function sampleRnd(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sample-scene palettes, picked by seed (CH-36 / T-RND-2). */
const SAMPLE_PALETTES = [
  { sky: ["#f59e0b", "#fda4af", "#bae6fd"], sun: "#fef3c7", lake: "#0ea5e9", lakeLine: "#0369a1" },
  { sky: ["#7c3aed", "#f472b6", "#fde68a"], sun: "#fef9c3", lake: "#2563eb", lakeLine: "#1e40af" },
  { sky: ["#0ea5e9", "#67e8f9", "#e0f2fe"], sun: "#fff7ed", lake: "#0284c7", lakeLine: "#075985" },
  { sky: ["#134e4a", "#f59e0b", "#fcd34d"], sun: "#fef3c7", lake: "#0f766e", lakeLine: "#115e59" },
];

/**
 * Draws a small sample scene (mountain lake at sunset) for trying the tools.
 *
 * CH-36 (C18 fix, owner decision A16 — seeded variations): the scene
 * varies deterministically per `seed` — palette, mountain seed and
 * sun position — so each "Random Image" click is visibly different
 * but reproducible: the same seed always draws the same image.
 * Called without a seed it picks a random one (same behaviour as
 * before for any caller that does not pass one).
 */
export function makeSampleImage(seed?: number): { dataUrl: string; mime: string } {
  const s = seed ?? Math.floor(Math.random() * 0x7fffffff);
  const rnd = sampleRnd(s);
  const palette = SAMPLE_PALETTES[s % SAMPLE_PALETTES.length]!;
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dataUrl: "", mime: "image/png" };
  const sky = ctx.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, palette.sky[0]!);
  sky.addColorStop(0.6, palette.sky[1]!);
  sky.addColorStop(1, palette.sky[2]!);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 420);
  // Sun position varies per seed.
  const sunX = 200 + rnd() * 400;
  const sunY = 90 + rnd() * 90;
  const sunR = 45 + rnd() * 25;
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  // Mountain peaks vary per seed (same seed → same peaks).
  const peak1 = 150 + rnd() * 120;
  const peak2 = 120 + rnd() * 120;
  const base1 = 160 + rnd() * 120;
  const base2 = 460 + rnd() * 120;
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.lineTo(base1, peak1);
  ctx.lineTo(430, 420);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.moveTo(300, 420);
  ctx.lineTo(base2, peak2);
  ctx.lineTo(800, 420);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(base2, peak2);
  ctx.lineTo(base2 - 50, peak2 + 80);
  ctx.lineTo(base2 + 50, peak2 + 80);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = palette.lake;
  ctx.fillRect(0, 420, 800, 180);
  ctx.fillStyle = palette.lakeLine;
  ctx.fillRect(0, 420, 800, 6);
  ctx.fillStyle = "#14532d";
  ctx.fillRect(120, 330, 14, 90);
  ctx.beginPath();
  ctx.arc(127, 320, 55, 0, Math.PI * 2);
  ctx.fill();
  return { dataUrl: canvas.toDataURL("image/png"), mime: "image/png" };
}

/** Downscales an image to at most MAX_API_SIDE on a side and returns JPEG base64. */
export function prepareForApi(dataUrl: string): Promise<ApiImage> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_API_SIDE / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not read this image."));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL("image/jpeg", 0.85);
      resolve({ mime: "image/jpeg", data: out.split(",")[1] ?? "" });
    };
    img.onerror = () => reject(new Error("Could not read this image."));
    img.src = dataUrl;
  });
}

/** Splits a Gemini reply into the main text and the "Negative prompt:" tail. */
export function splitNegative(text: string): { prompt: string; negative: string } {
  const match = text.match(/\n\s*Negative prompt\s*:\s*([\s\S]*)$/i);
  if (!match) return { prompt: text.trim(), negative: "" };
  return {
    prompt: text.slice(0, match.index ?? 0).trim(),
    negative: (match[1] ?? "").trim(),
  };
}

/**
 * Sends one instruction (+ optionally one image) to the given Gemini model
 * (defaults to GEMINI_MODEL) with the contributor's own key and returns the
 * raw reply text. Pass image as null for a text-only call. Throws
 * plain-language errors for bad keys (400), quota (429, as GeminiQuotaError),
 * overload (503, as GeminiOverloadError), forbidden (403) and other Google
 * errors. A call that runs past API_TIMEOUT_MS throws GeminiTimeoutError.
 * Network failures surface as TypeError for the caller to translate.
 */
/**
 * A 429 from Google can mean two different things, and the pool must
 * treat them differently:
 * - "rate-limit": the per-minute rate limit. Transient — the bucket
 *   refills in seconds, so waiting and retrying the same key works.
 * - "daily-quota": the free daily quota is used up. No retry helps
 *   until tomorrow — the key is parked and the pool moves on.
 * Google's error details carry the distinction (QuotaFailure reason
 * RATE_LIMIT_EXCEEDED vs QUOTA_EXCEEDED, quotaId ...PerMinute... vs
 * ...PerDay...); the message text is only a fallback.
 */
export type GeminiQuotaKind = "rate-limit" | "daily-quota";

export class GeminiQuotaError extends Error {
  kind: GeminiQuotaKind;
  /** How long Google asked us to wait (Retry-After / RetryInfo), in ms — null when Google gave none. */
  retryAfterMs: number | null;
  constructor(message: string, kind: GeminiQuotaKind, retryAfterMs: number | null = null) {
    super(message);
    this.name = "GeminiQuotaError";
    this.kind = kind;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Thrown when one attempt runs past the timeout — retryable: the pool tries the next key. */
export class GeminiTimeoutError extends Error {}

/** Thrown on HTTP 503 (model overloaded) — retryable: the pool tries the next key. */
export class GeminiOverloadError extends Error {
  /** How long Google asked us to wait (RetryInfo), in ms — null when Google gave none. */
  retryAfterMs: number | null;
  constructor(message: string, retryAfterMs: number | null = null) {
    super(message);
    this.name = "GeminiOverloadError";
    this.retryAfterMs = retryAfterMs;
  }
}

/** Parses a Retry-After value ("30", "30s", "1.5s") into milliseconds, or null when it is missing/unparseable. */
export function parseRetryAfterMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*s?\s*$/i.exec(value);
  if (!m) return null;
  const seconds = Number(m[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.round(seconds * 1000);
}

/**
 * Reads Google's 429 detail out of an error body: error.details holds
 * QuotaFailure entries (reason RATE_LIMIT_EXCEEDED / QUOTA_EXCEEDED,
 * metadata.quotaId like GenerateRequestsPerMinutePerProject or
 * ...PerDayPerProject) and RetryInfo.retryDelay ("20s"). Falls back to
 * the message text, and to "rate-limit" when nothing says otherwise —
 * retrying a daily-quota error only costs a few seconds, while failing
 * a rate-limit error kills the batch.
 */
export function parseGeminiQuotaDetail(errBody: unknown): { kind: GeminiQuotaKind; retryDelayMs: number | null } {
  let kind: GeminiQuotaKind = "rate-limit";
  let retryDelayMs: number | null = null;
  const err = (errBody as { error?: { message?: string; details?: unknown[] } } | null)?.error;
  const details = Array.isArray(err?.details) ? err.details : [];
  for (const d of details) {
    const det = d as {
      reason?: string;
      retryDelay?: string;
      metadata?: { quotaId?: string };
      violations?: { quotaId?: string }[];
    };
    if (typeof det?.retryDelay === "string") {
      const parsed = parseRetryAfterMs(det.retryDelay);
      if (parsed !== null) retryDelayMs = parsed;
    }
    // Google sends the quota id in two places: ErrorInfo carries it as
    // metadata.quotaId (with reason RATE_LIMIT_EXCEEDED / QUOTA_EXCEEDED),
    // QuotaFailure carries it inside violations[]. Check both.
    const quotaIds = [
      det?.metadata?.quotaId ?? "",
      ...(Array.isArray(det?.violations) ? det.violations.map((v) => v?.quotaId ?? "") : []),
    ];
    const reason = det?.reason ?? "";
    if (quotaIds.some((q) => /PerDay/i.test(q)) || reason === "QUOTA_EXCEEDED") kind = "daily-quota";
    else if (quotaIds.some((q) => /PerMinute/i.test(q)) || reason === "RATE_LIMIT_EXCEEDED") kind = "rate-limit";
  }
  if (kind === "rate-limit") {
    const msg = err?.message ?? "";
    if (/per day|daily quota/i.test(msg) && !/per minute/i.test(msg)) kind = "daily-quota";
  }
  return { kind, retryDelayMs };
}

/** Reads a RetryInfo.retryDelay out of an error body (503s carry one too), in ms, or null. */
export function parseGeminiRetryDelayMs(errBody: unknown): number | null {
  const err = (errBody as { error?: { details?: unknown[] } } | null)?.error;
  const details = Array.isArray(err?.details) ? err.details : [];
  for (const d of details) {
    const det = d as { retryDelay?: string };
    if (typeof det?.retryDelay === "string") {
      const parsed = parseRetryAfterMs(det.retryDelay);
      if (parsed !== null) return parsed;
    }
  }
  return null;
}

/** Retries per key+model after the first attempt. 3 retries with 2s/4s/8s backoff keep a batch moving without hammering Google. */
export const GEMINI_MAX_RETRIES = 3;
/** First backoff step (2s, then 4s, then 8s). */
export const GEMINI_RETRY_BASE_MS = 2000;
/** No single retry wait is longer than 30s — a longer Google ask still waits at most this per step. */
export const GEMINI_RETRY_MAX_MS = 30000;

/**
 * Delay before retry attempt `attempt` (0-based): 2s, 4s, 8s… honouring
 * Google's Retry-After when it asks for longer, capped at 30s.
 */
export function geminiRetryDelayMs(attempt: number, retryAfterMs: number | null): number {
  const backoff = GEMINI_RETRY_BASE_MS * 2 ** attempt;
  const wanted = Math.max(backoff, retryAfterMs ?? 0);
  return Math.min(wanted, GEMINI_RETRY_MAX_MS);
}

/**
 * Sleep that a user Cancel (AbortSignal) can interrupt — a retry wait
 * must never trap the Stop button. Rejects with AbortError on cancel.
 */
export function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Per-key cooldowns, kept for the page session and keyed by
 * "<provider>:<key id>": a key that just hit a rate limit is not tried
 * again until its cooldown expires, so the pool rotates to a fresh key
 * instead of hammering the limited one. A daily-exhausted key cools
 * for hours (effectively the rest of the session). Cooldowns live only
 * in memory — a page reload starts fresh.
 */
const keyCooldownUntilMs = new Map<string, number>();

export function getKeyCooldownUntil(scopeKey: string): number {
  return keyCooldownUntilMs.get(scopeKey) ?? 0;
}

export function setKeyCooldown(scopeKey: string, untilMs: number): void {
  keyCooldownUntilMs.set(scopeKey, untilMs);
}

/** Test-only reset for the cooldown registry. */
export function clearKeyCooldownsForTests(): void {
  keyCooldownUntilMs.clear();
}

/**
 * A single AI call may run at most 60 seconds. Without a timeout a
 * stalled response never settles and the UI stays on "generating"
 * forever with no data and no error.
 */
export const API_TIMEOUT_MS = 60000;

/** Primary model. When it answers 503 (overloaded), the same key is retried with the fallback — a 503 is per-model capacity, and the other model usually still has room. */
export const GEMINI_MODEL = "gemini-3.8-flash";
/** Fallback model. Google retired gemini-2.5-flash for new users (404 from 2026-12-01) and recommends gemini-3.5-flash-lite as its replacement. */
export const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";

export async function callGeminiText(
  key: string,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
  model: string = GEMINI_MODEL
): Promise<string> {
  const parts: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [{ text: instruction }];
  if (image) parts.push({ inlineData: { mimeType: image.mime, data: image.data } });
  // The caller's signal (user Cancel) and the timeout both abort the
  // request; the timeout only fires when the caller has not cancelled.
  const timeoutSignal = AbortSignal.timeout(API_TIMEOUT_MS);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        // CH-08 / R4 (Gate 1 / P5): the key is sent as the
        // `x-goog-api-key` header, NEVER as a `?key=` URL query
        // parameter — a key in a URL lands in logs, history and
        // referrers. This is the interim direct path only; the
        // proxy path never carries the key at all.
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
        }),
        signal: combinedSignal,
      }
    );
  } catch (e) {
    // AbortSignal.timeout() aborts with DOMException "TimeoutError"
    // ("signal timed out") — NOT "AbortError", which is only the user
    // Cancel. Both names must be caught here or a real timeout escapes
    // as raw browser text and is never retried or rotated (2026-12-06
    // batch failure: 2 files failed on "signal timed out" with no
    // retry at all).
    if (e instanceof DOMException && (e.name === "AbortError" || e.name === "TimeoutError")) {
      if (signal?.aborted) throw e; // the user cancelled — not a timeout.
      if (timeoutSignal.aborted || e.name === "TimeoutError") {
        throw new GeminiTimeoutError("Google took too long to answer. Try again.");
      }
      throw e;
    }
    throw e;
  }
  if (!res.ok) {
    let detail = "";
    let errBody: unknown = null;
    try {
      errBody = await res.json();
      detail = (errBody as { error?: { message?: string } })?.error?.message ?? "";
    } catch {
      detail = "";
    }
    if (res.status === 400) {
      throw new Error(
        'Google rejected this API key. Check the key you pasted — it should start with "AIza" or "AQ." — and try again.' +
          (detail ? ` (${detail})` : "")
      );
    }
    if (res.status === 429) {
      // Per-minute rate limit vs daily quota are different problems with
      // different fixes — the pool retries the first and parks the key
      // for the second, so the kind travels with the error.
      const { kind, retryDelayMs } = parseGeminiQuotaDetail(errBody);
      const headerRetry = parseRetryAfterMs(res.headers.get("Retry-After"));
      const retryAfterMs = headerRetry ?? retryDelayMs;
      if (kind === "daily-quota") {
        throw new GeminiQuotaError(
          "This key has used up its free daily quota from Google. It resets tomorrow — add another Gemini key to keep generating today.",
          "daily-quota",
          null
        );
      }
      throw new GeminiQuotaError(
        "Google is limiting how fast this key can be used right now (per-minute rate limit). Wait about a minute and try again, or add another Gemini key.",
        "rate-limit",
        retryAfterMs
      );
    }
    if (res.status === 503) {
      throw new GeminiOverloadError(
        "Google says this model is overloaded right now. Please wait a little and try again." +
          (detail ? ` (${detail})` : ""),
        parseGeminiRetryDelayMs(errBody)
      );
    }
    if (res.status === 403) {
      throw new Error("Google refused this request for your key. Make sure the Generative Language API is enabled for it in Google AI Studio.");
    }
    throw new Error(`Google returned an error (${res.status}). ${detail}`.trim());
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error(image ? "Gemini returned no text. Try the image again." : "Gemini returned no text. Try again.");
  return text;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/** Masks a key the way the setup popup shows it: first 4 + "..." + last 4. */
export function maskKey(key: string): string {
  const k = key.trim();
  if (k.length <= 8) return "••••••••";
  return `${k.slice(0, 4)}...${k.slice(-4)}`;
}

export type PoolKey = { id: string; key: string };

export type PoolResult = {
  text: string;
  usedKeyId: string;
  usedKeyMasked: string;
  rotated: boolean;
  rotatedFromMasked: string | null;
  /** True when the call only succeeded after a backoff retry — the UI slows the batch down after this so the next files do not hit the same limit. */
  retried: boolean;
  /** True when the reply came from the owner's paid key through the
   * server-side fallback (owner order 2026-12-08, paid-plan only),
   * after the contributor's own key pool failed with a daily-quota
   * error. Restored 2026-12-08 — Gate 2 (CH-54) had removed this
   * field; the fallback was restored, so it is back. When true,
   * usedKeyId is "admin-fallback" and usedKeyMasked is the literal
   * label "Admin key" — no key material is ever in this object. */
  usedFallback: boolean;
};

/**
 * Reads the contributor's saved Gemini key pool straight from the browser,
 * so a check always uses the latest keys — including keys added in another
 * part of this page. Returns an empty pool when nothing is saved.
 */
export function readKeyPool(): { keys: PoolKey[]; activeId: string | null } {
  try {
    if (typeof window === "undefined") return { keys: [], activeId: null };
    const raw = window.localStorage.getItem(KEYS_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as { keys?: PoolKey[]; activeId?: string | null };
      const list = Array.isArray(parsed.keys)
        ? parsed.keys.filter((k) => k && typeof k.key === "string" && k.key.trim())
        : [];
      if (list.length > 0) {
        return {
          keys: list,
          activeId: parsed.activeId && list.some((k) => k.id === parsed.activeId) ? parsed.activeId : list[0]!.id,
        };
      }
    }
    const old = window.localStorage.getItem(KEY_STORAGE);
    if (old && old.trim()) return { keys: [{ id: "legacy", key: old.trim() }], activeId: "legacy" };
  } catch {
    // Corrupt storage — no keys.
  }
  return { keys: [], activeId: null };
}

/**
 * Calls Gemini with the contributor's key pool: the Active key first.
 * A per-minute 429 no longer fails the file outright — the same key is
 * retried with exponential backoff (2s, 4s, 8s, honouring Google's
 * Retry-After up to 30s a step), because a free key's per-minute bucket
 * refills in seconds. Only when the key is still limited after those
 * retries does it cool down and the pool rotate to the next key. A
 * daily-quota 429 is never retried: the key is parked for the rest of
 * the session and the pool moves on at once. On a 503 from the primary
 * model it first retries the SAME key with the fallback model
 * (gemini-3.5-flash-lite), because a 503 is per-model capacity — the
 * other model usually still has room — and only then moves to the next
 * key. A timeout is retried on the SAME key with backoff first (like
 * a 503, but without switching models — slowness is not per-model
 * capacity), then the key cools down briefly and the pool moves to the
 * next key. If every key was
 * already cooling down when the call started — or every key was
 * retried to exhaustion on a transient rate limit / overload — the
 * pool waits for the soonest cooldown to end (at most 60s, plus a
 * small stagger so parallel files do not stampede the refilling
 * bucket together) and tries each key ONCE more instead of failing:
 * for a per-minute limit, time passing refills the bucket. A
 * daily-quota failure never waits. Other errors (bad key, forbidden,
 * network) and a user Cancel stop immediately. Returns the reply plus
 * which key was actually used, so the UI can say so plainly. Pass
 * image as null for a text-only call.
 */
export async function callGeminiWithPool(
  keys: PoolKey[],
  activeId: string | null,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal
): Promise<PoolResult> {
  const ordered = [...keys].sort((a, b) => (a.id === activeId ? -1 : b.id === activeId ? 1 : 0));
  let lastRetryableError: Error | null = null;
  let firstMasked: string | null = null;
  let retried = false;
  // Two passes: the first tries every key that is not cooling down; the
  // second only runs when every key was cooling down from a rate limit,
  // after waiting for the soonest cooldown to end — OR when the first
  // pass ended on a transient rate-limit error (see the pass-0 block
  // below). Pass 1 tries each key ONCE only (retriesAllowed = 0): it
  // is a single extra attempt after the bucket had time to refill,
  // never a second full round of retries.
  for (let pass = 0; pass < 2; pass++) {
    const retriesAllowed = pass === 0 ? GEMINI_MAX_RETRIES : 0;
    let triedAny = false;
    for (const k of ordered) {
      const scopeKey = `gemini:${k.id}`;
      // A key that just hit a rate limit is skipped while it cools, so
      // the pool rotates to a fresh key instead of hammering it.
      if (getKeyCooldownUntil(scopeKey) > Date.now()) continue;
      triedAny = true;
      let model = GEMINI_MODEL;
      let attempt = 0;
      while (true) {
        try {
          const text = await callGeminiText(k.key, instruction, image, signal, model);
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
          if (e instanceof GeminiQuotaError) {
            if (e.kind === "daily-quota") {
              // No retry helps until tomorrow — park this key for the
              // rest of the session and move to the next key at once.
              setKeyCooldown(scopeKey, Date.now() + 6 * 60 * 60 * 1000);
              lastRetryableError = e;
              if (firstMasked === null) firstMasked = maskKey(k.key);
              break;
            }
            // Per-minute rate limit: wait and retry THIS key before
            // giving up on it — the bucket refills in seconds, so the
            // file usually succeeds on a retry.
            if (attempt < retriesAllowed) {
              const delay = geminiRetryDelayMs(attempt, e.retryAfterMs);
              attempt++;
              retried = true;
              await sleepWithSignal(delay, signal);
              continue;
            }
            // Still limited after retries: cool this key down and rotate.
            setKeyCooldown(scopeKey, Date.now() + (e.retryAfterMs ?? GEMINI_RETRY_MAX_MS));
            lastRetryableError = e;
            if (firstMasked === null) firstMasked = maskKey(k.key);
            break;
          }
          if (e instanceof GeminiOverloadError) {
            // A 503 is per-model overload: retry this key with the
            // fallback model before moving to the next key.
            if (model === GEMINI_MODEL) {
              model = GEMINI_FALLBACK_MODEL;
              continue;
            }
            if (attempt < retriesAllowed) {
              const delay = geminiRetryDelayMs(attempt, e.retryAfterMs);
              attempt++;
              retried = true;
              await sleepWithSignal(delay, signal);
              continue;
            }
            lastRetryableError = e;
            if (firstMasked === null) firstMasked = maskKey(k.key);
            break;
          }
          if (e instanceof GeminiTimeoutError) {
            // Google was slow for this key: wait and retry THIS key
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
      // Every key was cooling down (or all failed): if the soonest
      // cooldown ends soon and the failure was transient — a
      // per-minute rate limit or a model overload — wait for it and
      // try once more instead of failing. This also covers keys that
      // were retried to exhaustion IN this pass: for a rate limit,
      // time passing IS new information (the per-minute bucket
      // refills), so failing at once is what turned a batch red after
      // 6–7 files. The wait is capped at 60s and pass 1 tries each
      // key once only, so a genuinely dead key costs at most one
      // extra minute on one file. A daily-quota failure never waits.
      const waits = ordered
        .map((k) => getKeyCooldownUntil(`gemini:${k.id}`) - Date.now())
        .filter((w) => w > 0);
      const soonest = waits.length > 0 ? Math.min(...waits) : null;
      const rateLimited =
        lastRetryableError === null ||
        (lastRetryableError instanceof GeminiQuotaError && lastRetryableError.kind === "rate-limit") ||
        lastRetryableError instanceof GeminiOverloadError;
      if (soonest !== null && soonest <= 60000 && rateLimited) {
        // Small random stagger: the batch runs up to 3 files in
        // parallel, and without it every worker retried at the same
        // moment would stampede the just-refilled bucket together.
        await sleepWithSignal(soonest + Math.floor(Math.random() * 5000), signal);
        continue;
      }
      if (!triedAny && waits.length > 0) {
        // Every key is parked on a long (daily) cooldown — say so
        // plainly instead of the misleading "no key saved".
        throw new GeminiQuotaError(
          "This key has used up its free daily quota from Google. It resets tomorrow — add another Gemini key to keep generating today.",
          "daily-quota",
          null
        );
      }
    }
    break;
  }
  throw lastRetryableError ?? new Error("No Gemini API key is saved.");
}

/**
 * Pool-only Gemini call. Runs the contributor's own key pool — retries, backoff,
 * rotation — exactly as callGeminiWithPool does, and nothing else.
 * A contributor with no own key saved is told to add one in API Key
 * Settings (Dashboard). When every own key has failed, the error
 * names the own-key failure and says plainly that no other key is
 * available — the owner's admin key is NEVER silently substituted.
 * A user Cancel still throws AbortError, never a wrapped message.
 *
 * Used by Video Studio / Image-to-Motion, which must NOT take the
 * admin-key fallback. Metadata generation for paid contributors uses
 * callGeminiWithPoolAndFallback below instead.
 */
export async function callGeminiWithPoolOnly(
  keys: PoolKey[],
  activeId: string | null,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<PoolResult> {
  if (keys.length === 0) {
    throw new Error("No Gemini API key is saved. Add your own key in API Key Settings (Dashboard) — no other key is available.");
  }
  try {
    return await callGeminiWithPool(keys, activeId, instruction, image, signal);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    const ownMessage = (e instanceof Error ? e.message : "Your own key failed.").trim();
    const join = /[.!?]$/.test(ownMessage) ? " " : ". ";
    throw new Error(`Your own key failed: ${ownMessage}${join}Add or fix your key in API Key Settings — no other key is available.`);
  }
}

/** Name of the server-side fallback Edge Function (supabase/functions/gemini-fallback). */
const FALLBACK_FUNCTION_NAME = "gemini-fallback";

/** Error codes the gemini-fallback Edge Function can return (see its index.ts header). */
export type GeminiFallbackCode =
  | "cap_exceeded"
  | "plan_not_active"
  | "key_not_set"
  | "key_invalid"
  | "rate_limited"
  | "upstream"
  | "unreachable";

/** Thrown when the server-side fallback call itself fails. `code` is the
 * Edge Function's error code; the message is contributor-facing and
 * never carries a credential. */
export class GeminiFallbackError extends Error {
  code: GeminiFallbackCode;
  constructor(code: GeminiFallbackCode, message: string) {
    super(message);
    this.name = "GeminiFallbackError";
    this.code = code;
  }
}

/**
 * One generation through the owner's paid key, called server-side by
 * the gemini-fallback Edge Function (owner order 2026-12-08, restoring
 * the Dec 3 design that Gate 2 removed). The request carries only the
 * instruction + image and the caller's session JWT; the paid key lives
 * in public.app_config and is read inside the function with the
 * service-role key — it NEVER reaches this browser, and the reply
 * carries only the generated text. The function enforces, server-side:
 * an active paid plan (Free callers are refused), and the monthly cap
 * (default 500 calls/month, set in /admin). Pass image as null for a
 * text-only call.
 */
export async function callGeminiFallback(
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new GeminiFallbackError(
      "unreachable",
      "The site's paid key could not be reached right now — your own key's daily quota is used up. Try again later.",
    );
  }
  // Pricing OFF (owner, 2026-12-12): the owner's paid key must not
  // serve anyone while tools are free+ads — own keys only. Refused
  // here before the Edge Function is ever invoked. (The function
  // itself still enforces the paid plan server-side; teaching it
  // the toggle needs a function redeploy — see the batch report.)
  if (!(await getPricingEnabled(supabase))) {
    throw new GeminiFallbackError(
      "plan_not_active",
      "Your own key's daily quota is used up. Add another of your own keys in API Key Settings, or try again tomorrow.",
    );
  }
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  let data: unknown;
  let invokeError: { message?: string; status?: number } | null = null;
  try {
    const invoked = await supabase.functions.invoke(FALLBACK_FUNCTION_NAME, {
      body: { instruction, image, model: GEMINI_MODEL },
    });
    data = invoked.data;
    invokeError = invoked.error as { message?: string; status?: number } | null;
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    if (e instanceof GeminiFallbackError) throw e;
    const message = e instanceof Error ? e.message : String(e);
    if (/404|not found|Failed to fetch|NetworkError|network/i.test(message)) {
      throw new GeminiFallbackError(
        "unreachable",
        "The site's paid key is not reachable right now (the fallback service is not deployed yet) — your own key's daily quota is used up. Try again later.",
      );
    }
    throw new GeminiFallbackError(
      "unreachable",
      "The site's paid key could not be reached. Your own key's daily quota is used up — try again later.",
    );
  }
  if (invokeError) {
    const status = typeof invokeError.status === "number" ? invokeError.status : 0;
    const message = invokeError.message ?? "";
    if (status === 404 || /not found/i.test(message)) {
      throw new GeminiFallbackError(
        "unreachable",
        "The site's paid key is not reachable right now (the fallback service is not deployed yet) — your own key's daily quota is used up. Try again later.",
      );
    }
    throw new GeminiFallbackError(
      "unreachable",
      "The site's paid key could not be reached. Your own key's daily quota is used up — try again later.",
    );
  }
  const envelope = data as { ok?: boolean; data?: { text?: string }; error?: string; detail?: string } | null;
  if (!envelope || typeof envelope !== "object") {
    throw new GeminiFallbackError(
      "upstream",
      "The site's paid key answered with an unreadable reply. Your own key's daily quota is used up — try again later.",
    );
  }
  if (envelope.ok === false) {
    const code = envelope.error ?? "upstream";
    const detail = envelope.detail ?? "";
    switch (code) {
      case "cap_exceeded":
        throw new GeminiFallbackError(
          "cap_exceeded",
          detail || "The site's monthly paid-key budget is used up. Ask the owner to raise it in the Admin panel.",
        );
      case "plan_not_active":
        throw new GeminiFallbackError(
          "plan_not_active",
          "This needs an active paid plan. See pricing to activate one.",
        );
      case "key_not_set":
        throw new GeminiFallbackError(
          "key_not_set",
          "The owner's paid key is not set up yet — ask the owner to save it in the Admin panel.",
        );
      case "key_invalid":
        throw new GeminiFallbackError(
          "key_invalid",
          "Google rejected the owner's paid key — ask the owner to check it in the Admin panel." +
            (detail ? ` (${detail})` : ""),
        );
      case "rate_limited":
        throw new GeminiFallbackError(
          "rate_limited",
          "The owner's paid key is being rate-limited by Google right now. Wait a little and try again." +
            (detail ? ` (${detail})` : ""),
        );
      case "not_signed_in":
        throw new GeminiFallbackError(
          "unreachable",
          "You are not signed in. Sign in again and try once more.",
        );
      default:
        throw new GeminiFallbackError(
          "upstream",
          detail || "The site's paid key could not answer right now. Try again.",
        );
    }
  }
  const text = envelope.data?.text ?? "";
  if (!text.trim()) {
    throw new GeminiFallbackError("upstream", "The site's paid key answered with nothing. Try again.");
  }
  return text;
}

/**
 * Metadata generation for PAID-plan contributors (owner order
 * 2026-12-08, restoring the Dec 3 fallback that Gate 2 removed): the
 * contributor's own key pool first, exactly as callGeminiWithPool
 * does — and only when the whole pool has failed with a daily-quota
 * error does generation continue ONCE through the owner's paid key
 * (callGeminiFallback, server-side). The paid key is never visible
 * here; the result only says the fallback answered (usedFallback).
 *
 * Scope, by the owner's order:
 * - Daily-quota failure ONLY. Any other own-key failure (bad key,
 *   network, timeout, a per-minute rate limit the pool could not
 *   ride out) is returned as-is — the fallback does not rescue it.
 * - No own key saved at all is also NOT rescued: the fallback only
 *   continues a generation the contributor's own key has tried.
 *   The contributor must save a key first.
 * - A monthly-cap failure from the fallback is reported as a
 *   daily-quota error, so a batch halts the same way it does when
 *   the own key's daily quota is gone — the budget is monthly, and
 *   no retry or pacing helps until the owner raises the cap.
 * Callers must gate this on the paid plan (MetadataStudio passes
 * allowFallback only when the contributor is NOT on the Free plan);
 * the Edge Function re-checks the plan server-side, so a Free caller
 * who reaches it anyway is refused there.
 */
export async function callGeminiWithPoolAndFallback(
  keys: PoolKey[],
  activeId: string | null,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<PoolResult> {
  if (keys.length === 0) {
    throw new Error(
      "No Gemini API key is saved. Add your own key in API Key Settings (Dashboard) — the site's paid key only continues a generation after your own key has tried and hit its daily quota.",
    );
  }
  try {
    const result = await callGeminiWithPool(keys, activeId, instruction, image, signal);
    return { ...result, usedFallback: false };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    if (!(e instanceof GeminiQuotaError) || e.kind !== "daily-quota") throw e;
    // The whole own-key pool is out of daily quota — fall through to
    // the owner's paid key, server-side.
  }
  let text: string;
  try {
    text = await callGeminiFallback(instruction, image, signal);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    if (e instanceof GeminiFallbackError && e.code === "cap_exceeded") {
      // Monthly budget gone — halt the batch like a daily-quota
      // failure (see MetadataStudio): no retry or pacing helps
      // until the owner raises the cap.
      throw new GeminiQuotaError(
        "The site's monthly paid-key budget is used up, and your own key's daily quota is used up too. Ask the owner to raise the budget in the Admin panel.",
        "daily-quota",
        null,
      );
    }
    if (e instanceof GeminiFallbackError) throw new Error(e.message);
    throw e;
  }
  return {
    text,
    usedKeyId: "admin-fallback",
    usedKeyMasked: "Admin key",
    rotated: false,
    rotatedFromMasked: null,
    retried: false,
    usedFallback: true,
  };
}

/** Cuts text to at most `max` characters, at a word boundary where possible. */
export function truncateAtWord(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim();
}
