import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Shared tracker keys (owner, 2026-12-02 — FINAL):
 * the Adobe API key and the Shutterstock API token are set ONCE by
 * the owner in the Admin panel, and every contributor's tracker
 * search uses them. The contributor panel keeps ONLY the Gemini API
 * key box (for Generate Prompt); the Adobe key box and the
 * Shutterstock token box were removed from the contributor panel.
 *
 * Both keys live in public.app_config — the same table the admin
 * already writes for commission rate, minimum withdrawal, the Free
 * daily limit and the Coming Soon board:
 *   - `adobe_api_key` — Adobe Stock API key (Client ID), sent as
 *     the x-api-key header by the Adobe Stock Tracker.
 *   - `shutterstock_api_token` — Shutterstock API token, sent as
 *     Authorization: Bearer by the Shutterstock Tracker.
 *   - `tracker_coming_soon` — "1" = the small inline "Coming Soon"
 *     notice is shown in both contributor tracker panels, "0" =
 *     hidden (owner, 2026-12-02). Same toggle pattern as
 *     src/lib/comingSoon.ts, but a NEW key for the trackers.
 *
 * The shared keys are NOT readable from a contributor's browser:
 * tracker search runs server-side through the "tracker-search" Edge
 * Function, which reads the keys with its own credentials — the key
 * is never sent to a contributor's browser (server-side lockdown,
 * 2026-12-02). The admin panel still reads/writes them through this
 * module. Writes use the existing "Owner can update app config" policy
 * (teamitcenter26@gmail.com only). NOTE: there is NO INSERT policy
 * for authenticated users, so each row must first be seeded once
 * via the SQL Editor — see supabase-tracker-keys.sql. Until then,
 * saving reports that the setting could not be saved instead of
 * pretending it worked (same pattern as src/lib/comingSoon.ts).
 */

export const ADOBE_API_KEY_CONFIG = "adobe_api_key";
export const SHUTTERSTOCK_TOKEN_CONFIG = "shutterstock_api_token";
export const TRACKER_COMING_SOON_KEY = "tracker_coming_soon";

export type SetTrackerKeyResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Read one shared key; null when the row is missing, empty, or unreadable. */
async function getSharedKey(supabase: SupabaseClient, key: string): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (error || !data) return null;
    const value = String(data.value ?? "").trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

/** Save one shared key. Only works once the key's row exists (supabase-tracker-keys.sql). */
async function setSharedKey(
  supabase: SupabaseClient,
  key: string,
  value: string,
): Promise<SetTrackerKeyResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value, updated_at: new Date().toISOString() })
      .eq("key", key)
      .select("key");
    if (error) {
      return { ok: false, seedMissing: false, message: error.message };
    }
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The key could not be saved — its app_config row is not set up yet. Run supabase-tracker-keys.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return { ok: false, seedMissing: false, message: e instanceof Error ? e.message : "Could not save the key." };
  }
}

/** The shared Adobe API key for the Adobe Stock Tracker; null when not set yet. */
export function getAdobeApiKey(supabase: SupabaseClient): Promise<string | null> {
  return getSharedKey(supabase, ADOBE_API_KEY_CONFIG);
}

/** Save the shared Adobe API key (owner only, from the Admin panel). */
export function setAdobeApiKey(supabase: SupabaseClient, value: string): Promise<SetTrackerKeyResult> {
  return setSharedKey(supabase, ADOBE_API_KEY_CONFIG, value);
}

/** The shared Shutterstock API token for the Shutterstock Tracker; null when not set yet. */
export function getShutterstockApiToken(supabase: SupabaseClient): Promise<string | null> {
  return getSharedKey(supabase, SHUTTERSTOCK_TOKEN_CONFIG);
}

/** Save the shared Shutterstock API token (owner only, from the Admin panel). */
export function setShutterstockApiToken(
  supabase: SupabaseClient,
  value: string,
): Promise<SetTrackerKeyResult> {
  return setSharedKey(supabase, SHUTTERSTOCK_TOKEN_CONFIG, value);
}

/**
 * Read whether the small inline "Coming Soon" notice is shown in the
 * contributor tracker panels; true (shown) when the row/table cannot
 * be read — the owner asked for the notice, and a missing row must
 * never silently hide it.
 */
export async function getTrackerComingSoonShown(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", TRACKER_COMING_SOON_KEY)
      .maybeSingle();
    if (error || !data) return true;
    return String(data.value) !== "0";
  } catch {
    return true;
  }
}

/**
 * Save the tracker "Coming Soon" notice on/off state (owner only,
 * from the Admin panel). Only works once the key's row exists
 * (supabase-tracker-keys.sql) — an UPDATE of a missing row changes
 * nothing, which we detect and report as seedMissing instead of
 * claiming success.
 */
export async function setTrackerComingSoonShown(
  supabase: SupabaseClient,
  shown: boolean,
): Promise<SetTrackerKeyResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: shown ? "1" : "0", updated_at: new Date().toISOString() })
      .eq("key", TRACKER_COMING_SOON_KEY)
      .select("key");
    if (error) {
      return { ok: false, seedMissing: false, message: error.message };
    }
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The setting could not be saved — the app_config row for the tracker Coming Soon notice is not set up yet. Run supabase-tracker-keys.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return { ok: false, seedMissing: false, message: e instanceof Error ? e.message : "Could not save the setting." };
  }
}
