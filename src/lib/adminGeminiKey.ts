import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The owner's Gemini API key, managed ONLY from the Admin panel
 * (owner, 2026-12-03 — key control correction, supersedes the 17:47
 * plan to keep his paid key in the contributor panel).
 *
 * Model (owner, voice call 2026-12-03 ~17:50–17:51):
 * - The owner controls ALL keys from the Admin dashboard only. His
 *   paid Gemini key lives HERE — never in a contributor dashboard.
 * - Contributors use ONLY their own API key (their own Gemini key,
 *   in their own contributor panel) for their own generation.
 *
 * The key lives in public.app_config as `gemini_api_key`, in the same table
 * as the other app settings, and it is
 * a SECRET key: it must be readable ONLY by the owner, exactly like
 * the tracker keys were before the trackers were removed (owner,
 * 2026-12-06). That needs the policy
 * update in supabase-admin-gemini-key.sql — until that SQL runs, do
 * NOT seed the row: the current public policy would let anyone read
 * it. The Admin box reports "not set up yet" until the seed runs.
 *
 * What this key DOES NOW (restored by owner order 2026-12-08, which
 * reverses the Gate 2 CH-54–CH-57 removal): this key is the owner's
 * admin key, managed here only — AND it is the fallback for
 * paid-plan contributors: when a paid contributor's own key fails
 * with a daily-quota error, generation tries this key ONCE through
 * the gemini-fallback Edge Function, capped monthly at
 * app_config gemini_fallback_monthly_cap, default 500 calls/month.
 * The key itself never leaves the server; the Edge Function reads
 * it with the service-role key. Free-plan contributors never take
 * this path. (History: the fallback was first built by owner
 * decision 2026-12-03 ~18:06, removed in Gate 2 CH-54–CH-57 with
 * the cap set to 0 in CH-56, and restored 2026-12-08.)
 * It does NOT unlock site features — those are gated by the paid
 * plan, never by a key.
 *
 * Writes use the existing "Owner can update app config" policy
 * (teamitcenter26@gmail.com only). NOTE: there is NO INSERT policy
 * for authenticated users, so the row must first be seeded once via
 * the SQL Editor — see supabase-admin-gemini-key.sql. Until then,
 * saving reports that the setting could not be saved instead of
 * pretending it worked.
 */

export const ADMIN_GEMINI_KEY_CONFIG = "gemini_api_key";

/** Monthly fallback budget key in app_config (see supabase-gemini-fallback.sql).
 *  Restored 2026-12-08 (owner order, reversing Gate 2 CH-56/CH-57):
 *  the fallback is live again for paid-plan contributors, and the
 *  admin panel shows the usage + cap. These helpers read/write the
 *  cap and the usage log for that panel. A cap of 0 switches the
 *  fallback off entirely. */
export const FALLBACK_CAP_CONFIG = "gemini_fallback_monthly_cap";
/** Default monthly fallback budget (calls/month) when the row is missing or unparseable. Conservative: the fallback spends the owner's paid key, so the budget starts small and the owner raises it in /admin. */
export const FALLBACK_CAP_DEFAULT = 500;
/** Usage log table written by the gemini-fallback Edge Function (one row per Gemini attempt). */
export const FALLBACK_USAGE_TABLE = "gemini_fallback_usage";

export type SetAdminGeminiKeyResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Read the owner's admin Gemini key; null when the row is missing, empty, or unreadable. */
export async function getAdminGeminiKey(supabase: SupabaseClient): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", ADMIN_GEMINI_KEY_CONFIG)
      .maybeSingle();
    if (error || !data) return null;
    const value = String(data.value ?? "").trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

/** Save the owner's admin Gemini key (owner only, from the Admin panel). Only works once the key's row exists (supabase-admin-gemini-key.sql). */
export async function setAdminGeminiKey(
  supabase: SupabaseClient,
  value: string,
): Promise<SetAdminGeminiKeyResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value, updated_at: new Date().toISOString() })
      .eq("key", ADMIN_GEMINI_KEY_CONFIG)
      .select("key");
    if (error) {
      return { ok: false, seedMissing: false, message: error.message };
    }
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The key could not be saved — its app_config row is not set up yet. Run supabase-admin-gemini-key.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return { ok: false, seedMissing: false, message: e instanceof Error ? e.message : "Could not save the key." };
  }
}

/** First day of the current UTC month, as ISO — the cap window (same as the Edge Function). */
export function fallbackMonthStartIso(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/** Read the monthly fallback budget (calls/month); null when the row is missing, unparseable, or unreadable. A cap of 0 means the fallback is off. */
export async function getFallbackMonthlyCap(supabase: SupabaseClient): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", FALLBACK_CAP_CONFIG)
      .maybeSingle();
    if (error || !data) return null;
    const n = parseInt(String(data.value ?? "").trim(), 10);
    return Number.isFinite(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export type SetFallbackCapResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the monthly fallback budget (owner only, from the Admin panel). Only works once the cap row exists (supabase-gemini-fallback.sql). */
export async function setFallbackMonthlyCap(
  supabase: SupabaseClient,
  cap: number,
): Promise<SetFallbackCapResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: String(cap), updated_at: new Date().toISOString() })
      .eq("key", FALLBACK_CAP_CONFIG)
      .select("key");
    if (error) {
      return { ok: false, seedMissing: false, message: error.message };
    }
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The budget could not be saved — its app_config row is not set up yet. Run supabase-gemini-fallback.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return { ok: false, seedMissing: false, message: e instanceof Error ? e.message : "Could not save the budget." };
  }
}

/**
 * How many fallback attempts have been logged this UTC month.
 * Null when the usage table is missing or unreadable (run
 * supabase-gemini-fallback.sql). The owner reads this through the
 * owner-only SELECT policy on gemini_fallback_usage.
 */
export async function getFallbackMonthlyUsage(supabase: SupabaseClient): Promise<number | null> {
  try {
    const { count, error } = await supabase
      .from(FALLBACK_USAGE_TABLE)
      .select("id", { count: "exact", head: true })
      .gte("created_at", fallbackMonthStartIso());
    if (error || typeof count !== "number") return null;
    return count;
  } catch {
    return null;
  }
}
