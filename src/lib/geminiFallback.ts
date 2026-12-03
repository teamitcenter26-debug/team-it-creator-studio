import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiImage } from "./gemini";

/**
 * Admin-key fallback (owner decision 2026-12-03 ~18:06: FALLBACK).
 *
 * When a contributor's own Gemini key fails — after the browser-side
 * retries in src/lib/gemini.ts — generation tries the owner's paid
 * Gemini key ONCE, through the gemini-fallback Edge Function
 * (supabase/functions/gemini-fallback). The admin key lives in
 * app_config.gemini_api_key and is read server-side with the
 * service-role key: it NEVER reaches this browser, and no key value
 * ever appears in a response or an error here.
 *
 * Rules this file enforces on the client side:
 * - Own key first, always. The fallback is only called after the
 *   contributor's own key pool has failed entirely
 *   (see callGeminiWithPoolAndFallback in src/lib/gemini.ts).
 * - Exactly one fallback attempt per file — no fallback-of-fallback,
 *   no retry loop. If the fallback also fails, the honest combined
 *   error is shown instead.
 * - The fallback is Gemini only. A contributor who selected Mistral
 *   keeps their own Mistral key only (see callWithProvider).
 * - The server is the authority on who may use the fallback: it
 *   refuses free-plan callers (plan_not_active), enforces the
 *   monthly cap (cap_exceeded) and reports a missing admin key
 *   (key_not_set). This file only translates those codes into
 *   plain language.
 * - The fallback lifts Google's limits for that generation only.
 *   It does NOT unlock site features — those are gated by the paid
 *   plan, never by a key.
 */

export type GeminiFallbackCode =
  | "not_signed_in"
  | "plan_not_active"
  | "key_not_set"
  | "key_invalid"
  | "rate_limited"
  | "cap_exceeded"
  | "upstream_error"
  | "unreachable"
  | "bad_request";

export class GeminiFallbackError extends Error {
  code: GeminiFallbackCode;
  constructor(message: string, code: GeminiFallbackCode) {
    super(message);
    this.name = "GeminiFallbackError";
    this.code = code;
  }
}

type Envelope =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; error: string; detail?: string };

function fallbackErrorMessage(code: GeminiFallbackCode, detail: string): string {
  switch (code) {
    case "key_not_set":
      return "The admin key is not set yet — ask the owner to save his paid Gemini key in the Admin panel.";
    case "key_invalid":
      return "Google rejected the admin key — ask the owner to check it in the Admin panel." + (detail ? ` (${detail})` : "");
    case "plan_not_active":
      return "The admin-key fallback is for paid plans — your own key is the one to use on the Free plan.";
    case "cap_exceeded":
      return detail || "The monthly fallback budget is used up. Ask the owner to raise it in the Admin panel.";
    case "rate_limited":
      return "The admin key is being rate-limited by Google right now. Wait a little and try again.";
    case "not_signed_in":
      return "Sign in to use the admin-key fallback.";
    case "unreachable":
      return "Could not reach the server for the admin-key fallback — check your internet connection and try again.";
    case "upstream_error":
      return `The admin key ran into a Google error. ${detail}`.trim();
    default:
      return "The admin-key fallback failed. Try again.";
  }
}

/**
 * Calls the gemini-fallback Edge Function once with the same
 * instruction + image the browser call would have used, and returns
 * the reply text plus the model that answered. Throws
 * GeminiFallbackError (typed by code) for every server refusal, so
 * the caller can report it honestly. A user Cancel aborts the wait
 * — the Stop button is never trapped by a fallback call in flight.
 */
export async function callAdminGeminiFallback(
  supabase: SupabaseClient | null,
  instruction: string,
  image: ApiImage | null,
  signal?: AbortSignal,
): Promise<{ text: string; model: string }> {
  if (!supabase) {
    throw new GeminiFallbackError(
      "Could not reach the server for the admin-key fallback — check your internet connection and try again.",
      "unreachable",
    );
  }
  const invokePromise = supabase.functions.invoke("gemini-fallback", {
    body: { instruction, image },
  });
  let data: unknown;
  let error: unknown;
  try {
    if (signal) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      const abortPromise = new Promise<never>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
      ({ data, error } = await Promise.race([invokePromise, abortPromise]));
    } else {
      ({ data, error } = await invokePromise);
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new GeminiFallbackError(
      "Could not reach the server for the admin-key fallback — check your internet connection and try again.",
      "unreachable",
    );
  }
  if (error || !data) {
    throw new GeminiFallbackError(
      "Could not reach the server for the admin-key fallback — check your internet connection and try again.",
      "unreachable",
    );
  }
  const env = data as Envelope;
  if (env.ok) {
    const d = env.data as { text?: unknown; model?: unknown };
    if (typeof d.text !== "string" || !d.text.trim()) {
      throw new GeminiFallbackError("The admin key returned no text. Try the image again.", "upstream_error");
    }
    return { text: d.text.trim(), model: typeof d.model === "string" ? d.model : "" };
  }
  const err = env as { ok: false; status: number; error: string; detail?: string };
  const rawCode = typeof err.error === "string" ? err.error : "upstream_error";
  const known: GeminiFallbackCode[] = [
    "not_signed_in",
    "plan_not_active",
    "key_not_set",
    "key_invalid",
    "rate_limited",
    "cap_exceeded",
    "upstream_error",
    "unreachable",
    "bad_request",
  ];
  const code: GeminiFallbackCode = known.includes(rawCode as GeminiFallbackCode)
    ? (rawCode as GeminiFallbackCode)
    : "upstream_error";
  const detail = typeof err.detail === "string" ? err.detail : "";
  throw new GeminiFallbackError(fallbackErrorMessage(code, detail), code);
}
