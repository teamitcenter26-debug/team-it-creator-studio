/**
 * Shared helpers for the Metadata + Prompts studio.
 * Everything here runs in the contributor's browser: the Gemini API key
 * is the contributor's own, stored in their browser only, and calls go
 * straight from the browser to Google. The site has no AI service of
 * its own and never sees the key.
 */

export const KEY_STORAGE = "itcs_gemini_api_key"; // legacy single-key storage (migrated on load)
export const KEYS_STORAGE = "itcs_gemini_api_keys"; // key pool: JSON { keys: [{id, key}], activeId }
export const MAX_API_SIDE = 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type ApiImage = { mime: string; data: string };

/** Draws a small sample scene (mountain lake at sunset) for trying the tools. */
export function makeSampleImage(): { dataUrl: string; mime: string } {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dataUrl: "", mime: "image/png" };
  const sky = ctx.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, "#f59e0b");
  sky.addColorStop(0.6, "#fda4af");
  sky.addColorStop(1, "#bae6fd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 420);
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(600, 150, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.lineTo(220, 180);
  ctx.lineTo(430, 420);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.moveTo(300, 420);
  ctx.lineTo(540, 140);
  ctx.lineTo(800, 420);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(540, 140);
  ctx.lineTo(490, 220);
  ctx.lineTo(590, 220);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0ea5e9";
  ctx.fillRect(0, 420, 800, 180);
  ctx.fillStyle = "#0369a1";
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
export class GeminiQuotaError extends Error {}

/** Thrown when one attempt runs past the timeout — retryable: the pool tries the next key. */
export class GeminiTimeoutError extends Error {}

/** Thrown on HTTP 503 (model overloaded) — retryable: the pool tries the next key. */
export class GeminiOverloadError extends Error {}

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
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
        }),
        signal: combinedSignal,
      }
    );
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      if (signal?.aborted) throw e; // the user cancelled — not a timeout.
      if (timeoutSignal.aborted) {
        throw new GeminiTimeoutError("Google took too long to answer. Try again.");
      }
      throw e;
    }
    throw e;
  }
  if (!res.ok) {
    let detail = "";
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      detail = errBody?.error?.message ?? "";
    } catch {
      detail = "";
    }
    if (res.status === 400) {
      throw new Error(
        'Google rejected this API key. Check the key you pasted — it should start with "AIza" — and try again.' +
          (detail ? ` (${detail})` : "")
      );
    }
    if (res.status === 429) {
      throw new GeminiQuotaError("Google says the key has hit its quota or rate limit. Wait a little and try again, or use another key.");
    }
    if (res.status === 503) {
      throw new GeminiOverloadError(
        "Google says this model is overloaded right now. Please wait a little and try again." +
          (detail ? ` (${detail})` : "")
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
 * Calls Gemini with the contributor's key pool: the Active key first; if
 * Google answers 429 (quota/rate limit), 503 (overload) or the call times
 * out, it tries the next saved key, and so on. On a 503 from the primary
 * model it first retries the SAME key with the fallback model
 * (gemini-3.5-flash-lite), because a 503 is per-model capacity — the other model
 * usually still has room — and only then moves to the next key. Other
 * errors (bad key, forbidden, network) and a user Cancel stop immediately.
 * Returns the reply plus which key was actually used, so the UI can say
 * so plainly. Pass image as null for a text-only call.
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
  for (const k of ordered) {
    // Primary model first, then its fallback with the same key.
    for (const model of [GEMINI_MODEL, GEMINI_FALLBACK_MODEL]) {
      try {
        const text = await callGeminiText(k.key, instruction, image, signal, model);
        return {
          text,
          usedKeyId: k.id,
          usedKeyMasked: maskKey(k.key),
          rotated: firstMasked !== null,
          rotatedFromMasked: firstMasked,
        };
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") throw e;
        if (e instanceof GeminiQuotaError || e instanceof GeminiTimeoutError || e instanceof GeminiOverloadError) {
          lastRetryableError = e;
          // A 503 from the primary model is per-model overload: retry this
          // key with the fallback model before moving to the next key.
          // The fallback retry is the same key, so it is not a rotation —
          // only record the "rotated from" key when actually moving on.
          if (e instanceof GeminiOverloadError && model === GEMINI_MODEL) continue;
          if (firstMasked === null) firstMasked = maskKey(k.key);
          break;
        }
        throw e;
      }
    }
  }
  throw lastRetryableError ?? new Error("No Gemini API key is saved.");
}

/** Cuts text to at most `max` characters, at a word boundary where possible. */
export function truncateAtWord(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim();
}
