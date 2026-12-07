/**
 * Provider proxy client (CH-09; Gate 1 / P5, 2026-12-06).
 *
 * Sends `{ provider, payload }` to the `provider-proxy` Edge Function
 * with the contributor's Supabase JWT — NEVER the key. The key lives
 * server-side (contributor_api_keys, Gate 2) and the proxy attaches
 * it. The browser never sees, sends, or logs a provider key on this
 * path.
 *
 * LIVE STATUS — read this before trusting the proxy path: the Edge
 * Function is written (supabase/functions/provider-proxy/index.ts)
 * but NOT deployed — deploy needs Gate 2 approval (A6). Until then
 * every proxy attempt fails with 404 / unreachable, and callers fall
 * back to the interim direct path (keys from apiKeyStore) via
 * `tryProxyThen`. The fallback is labelled in code and in the UI;
 * the proxy is preferred whenever it is available. No caller may
 * treat a failed proxy attempt as a successful provider call.
 *
 * ERRORS — surfaced by code, never by echoing a raw provider error
 * body (which can contain the key): 401 invalid key, 429 quota,
 * 402 billing/out of credits, 403 plan gate. Any key substring is
 * stripped from an error before it is thrown (T-SEC-7).
 */

import { getSupabase } from "./supabase/client";
import type { ApiProvider } from "./apiKeyStore";

export const PROXY_FUNCTION_NAME = "provider-proxy";
/** Starting per-user rate cap (CH-11) — to be tuned, see U-18. */
export const PROXY_RATE_LIMIT_PER_MINUTE = 30;

/** What the proxy forwards to the provider: instruction + optional image. */
export type ProviderProxyPayload = {
  instruction: string;
  image: { mime: string; data: string } | null;
  model?: string;
};

/** Thrown when the proxy itself is not there yet (not deployed, not configured, unreachable). Callers fall back to the interim direct path on this error ONLY. */
export class ProxyUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProxyUnavailableError";
  }
}

/** A provider error surfaced through the proxy, classified by code. */
export class ProviderProxyError extends Error {
  /** Provider error code: invalid_key (401), quota (429), billing (402), plan (403), upstream (other). */
  code: string;
  status: number;
  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = "ProviderProxyError";
    this.code = code;
    this.status = status;
  }
}

/**
 * Strips every trace of a key value from a string: the full key and
 * its last 8 characters (the T-SEC-7 check). A redacted error never
 * leaks a key substring, even if the provider echoed one.
 */
export function stripKeySubstrings(text: string, secrets: (string | null | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret) continue;
    const s = secret.trim();
    if (!s) continue;
    if (out.includes(s)) out = out.split(s).join("[redacted]");
    const tail = s.length >= 8 ? s.slice(-8) : s;
    if (tail && out.includes(tail)) out = out.split(tail).join("[redacted]");
  }
  return out;
}

/** Same strip, for an error message when the key value is known locally. */
export function sanitizeProviderError(message: string, secrets: (string | null | undefined)[]): string {
  return stripKeySubstrings(message, secrets);
}

/** Session cache: once the proxy answers 404 (not deployed), the page stops trying it until reload. */
let proxyKnownUnavailable = false;

export function isProxyKnownUnavailable(): boolean {
  return proxyKnownUnavailable;
}

function markProxyUnavailable(): void {
  proxyKnownUnavailable = true;
}

/**
 * One call through the provider proxy. The JWT is attached by the
 * Supabase client — the request body carries `{ provider, payload }`
 * and no key, ever. Returns the provider's reply text.
 */
export async function callProviderViaProxy(
  provider: ApiProvider,
  payload: ProviderProxyPayload,
  signal?: AbortSignal,
): Promise<string> {
  if (proxyKnownUnavailable) {
    throw new ProxyUnavailableError(
      "The provider proxy is not deployed yet (Gate 2) — using the interim direct path.",
    );
  }
  const supabase = getSupabase();
  if (!supabase) {
    throw new ProxyUnavailableError(
      "Supabase is not configured in this browser, so the provider proxy cannot be reached — using the interim direct path.",
    );
  }
  let data: unknown;
  let error: { message?: string; status?: number } | null = null;
  try {
    const invoked = await supabase.functions.invoke(PROXY_FUNCTION_NAME, {
      body: { provider, payload },
    });
    data = invoked.data;
    error = invoked.error as { message?: string; status?: number } | null;
    // A caller Cancel must surface as an abort, not as a proxy error.
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    if (e instanceof ProxyUnavailableError) throw e;
    // functions.invoke throws / rejects on network failure; a 404
    // from a missing function also arrives here in some clients.
    const message = e instanceof Error ? e.message : String(e);
    if (/404|not found|Failed to fetch|NetworkError|network/i.test(message)) {
      markProxyUnavailable();
      throw new ProxyUnavailableError(
        "The provider proxy is not deployed yet (Gate 2) — using the interim direct path.",
      );
    }
    throw new ProviderProxyError("proxy_error", 0, `The provider proxy could not be reached. ${message}`.trim());
  }
  if (error) {
    const status = typeof error.status === "number" ? error.status : 0;
    const message = error.message ?? "";
    if (status === 404 || /not found/i.test(message)) {
      markProxyUnavailable();
      throw new ProxyUnavailableError(
        "The provider proxy is not deployed yet (Gate 2) — using the interim direct path.",
      );
    }
    throw new ProviderProxyError("proxy_error", status, message || "The provider proxy returned an error.");
  }
  const envelope = data as { ok?: boolean; data?: { text?: string }; error?: string; detail?: string } | null;
  if (!envelope || typeof envelope !== "object") {
    throw new ProviderProxyError("proxy_error", 0, "The provider proxy returned an unreadable reply.");
  }
  if (envelope.ok === false) {
    const code = envelope.error ?? "upstream_error";
    const detail = envelope.detail ?? "";
    if (code === "not_signed_in") {
      throw new ProviderProxyError("invalid_key", 401, "You are not signed in. Sign in again and try once more.");
    }
    if (code === "plan_not_active") {
      throw new ProviderProxyError("plan", 403, "This AI check needs an active plan. See pricing to activate one.");
    }
    if (code === "key_invalid") {
      throw new ProviderProxyError(
        "invalid_key",
        401,
        "Your saved key was rejected by the provider. Check the key in Dashboard → API Key Settings and try again." +
          (detail ? ` (${detail})` : ""),
      );
    }
    if (code === "key_not_set") {
      throw new ProviderProxyError(
        "invalid_key",
        401,
        "No key is saved for this provider yet. Add one in Dashboard → API Key Settings.",
      );
    }
    if (code === "rate_limited" || code === "cap_exceeded") {
      throw new ProviderProxyError(
        "quota",
        429,
        "The provider is limiting how fast this key can be used right now. Wait a little and try again." +
          (detail ? ` (${detail})` : ""),
      );
    }
    if (code === "billing" || code === "out_of_credits") {
      throw new ProviderProxyError(
        "billing",
        402,
        "This provider account is out of credits. Top it up on the provider's site, or use another provider." +
          (detail ? ` (${detail})` : ""),
      );
    }
    throw new ProviderProxyError("upstream", 502, detail || "The provider could not answer right now. Try again.");
  }
  const text = envelope.data?.text ?? "";
  if (!text.trim()) throw new ProviderProxyError("upstream", 502, "The provider answered with nothing. Try again.");
  return text;
}

/**
 * Try the proxy first; fall back to the interim direct path ONLY
 * when the proxy is unavailable (not deployed / not configured /
 * unreachable). Any other proxy error (invalid key, quota, billing,
 * plan) is a real answer and is rethrown — it must never silently
 * retry direct with the same failing key.
 */
export async function tryProxyThen<T>(
  proxyCall: () => Promise<T>,
  directCall: () => Promise<T>,
): Promise<{ result: T; viaProxy: boolean }> {
  try {
    const result = await proxyCall();
    return { result, viaProxy: true };
  } catch (e) {
    if (e instanceof ProxyUnavailableError) {
      const result = await directCall();
      return { result, viaProxy: false };
    }
    throw e;
  }
}
