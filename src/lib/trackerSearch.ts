import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * N2 fix — tracker searches go through the tracker-search Edge
 * Function (supabase/functions/tracker-search), never directly to
 * Adobe / Shutterstock from the browser. The shared Adobe API key and
 * Shutterstock API token are held server-side; the browser never sees
 * them, and no key or token is ever sent from this file.
 *
 * The function always answers HTTP 200 with an envelope:
 *   { ok: true, status, data }  — data is the upstream JSON verbatim
 *   { ok: false, status, error, detail? } — error is one of
 *   not_signed_in | plan_not_active | key_not_set | key_invalid |
 *   token_invalid | rate_limited | upstream_error | bad_request |
 *   unreachable. `detail` is the provider's own short error text.
 *
 * The user-facing messages below keep the exact wording the trackers
 * used before the proxy, so contributors see no change except that
 * the key is no longer involved on their side.
 */

export type TrackerProvider = "adobe" | "shutterstock";

export type TrackerSearchResult =
  | { ok: true; data: unknown }
  | { ok: false; status: number; code: string; message: string };

type Envelope =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; error: string; detail?: string };

function errorMessage(
  provider: TrackerProvider,
  code: string,
  status: number,
  detail: string,
): string {
  const name = provider === "adobe" ? "Adobe" : "Shutterstock";
  switch (code) {
    case "key_not_set":
      return provider === "adobe"
        ? "No Adobe API key set yet — ask the owner to set the Adobe API key in the Admin panel."
        : "No Shutterstock API token set yet — ask the owner to set the Shutterstock API token in the Admin panel.";
    case "key_invalid":
      return "Adobe rejected the API key — the key set by the owner in the Admin panel may be invalid.";
    case "token_invalid":
      return "Shutterstock rejected the API token — the token set by the owner in the Admin panel may be invalid.";
    case "rate_limited":
      return "Shutterstock rate-limited this search (HTTP 429). Wait a little and try again.";
    case "plan_not_active":
      return "This tracker needs an active paid plan.";
    case "not_signed_in":
      return "Sign in to use the tracker.";
    case "unreachable":
      return provider === "adobe"
        ? "Could not reach the Adobe search service. Check your connection and try again."
        : "Could not reach the Shutterstock search service. Check your connection and try again.";
    case "upstream_error":
      return `${name} returned an error (HTTP ${status}). ${detail}`.trim();
    default:
      return `${name} search failed. Try again.`;
  }
}

async function callFunction(
  supabase: SupabaseClient | null,
  provider: TrackerProvider,
  body: Record<string, unknown>,
): Promise<TrackerSearchResult> {
  if (!supabase) {
    return {
      ok: false,
      status: 0,
      code: "unreachable",
      message: errorMessage(provider, "unreachable", 0, ""),
    };
  }
  try {
    const { data, error } = await supabase.functions.invoke("tracker-search", {
      body: { provider, ...body },
    });
    if (error || !data) {
      return {
        ok: false,
        status: 0,
        code: "unreachable",
        message: errorMessage(provider, "unreachable", 0, ""),
      };
    }
    const env = data as Envelope;
    if (env.ok) return { ok: true, data: env.data };
    const code = typeof env.error === "string" ? env.error : "upstream_error";
    const detail = typeof env.detail === "string" ? env.detail : "";
    return {
      ok: false,
      status: typeof env.status === "number" ? env.status : 0,
      code,
      message: errorMessage(provider, code, typeof env.status === "number" ? env.status : 0, detail),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      code: "unreachable",
      message: errorMessage(provider, "unreachable", 0, ""),
    };
  }
}

/**
 * Search one provider through the proxy. `query` is the URL query
 * string the tracker already built; `isVideo` picks the Shutterstock
 * /videos/search endpoint (Adobe ignores it).
 */
export function trackerSearch(
  supabase: SupabaseClient | null,
  provider: TrackerProvider,
  query: string,
  isVideo = false,
): Promise<TrackerSearchResult> {
  return callFunction(supabase, provider, { action: "search", query, isVideo });
}

/**
 * Shutterstock "View Portfolio": resolves a contributor id to its
 * portfolio URL through the proxy (the token never leaves the server).
 */
export function trackerContributorPortfolio(
  supabase: SupabaseClient | null,
  contributorId: string,
): Promise<TrackerSearchResult> {
  return callFunction(supabase, "shutterstock", {
    action: "contributor",
    contributorId,
  });
}

/**
 * Whether the owner has set each shared key — booleans only, no key
 * values. The tracker panels use this on mount to show the same
 * honest "ask the owner" notice as before, and to disable Search
 * until a key exists. Returns null when the status cannot be read
 * (the search then reports the real problem when it is tried).
 */
export async function trackerKeyStatus(
  supabase: SupabaseClient | null,
): Promise<{ adobeKeySet: boolean; shutterstockTokenSet: boolean } | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke("tracker-search", {
      body: { provider: "adobe", action: "status" },
    });
    if (error || !data) return null;
    const env = data as Envelope;
    if (!env.ok) return null;
    const d = env.data as { adobeKeySet?: unknown; shutterstockTokenSet?: unknown };
    if (typeof d.adobeKeySet !== "boolean" || typeof d.shutterstockTokenSet !== "boolean") {
      return null;
    }
    return { adobeKeySet: d.adobeKeySet, shutterstockTokenSet: d.shutterstockTokenSet };
  } catch {
    return null;
  }
}
