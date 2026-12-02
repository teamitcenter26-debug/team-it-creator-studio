import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * "Coming Soon" notice board for the Remove Background page
 * (owner, 2026-12-02).
 *
 * - The board's on/off state lives in public.app_config under the key
 *   `remove_background_coming_soon` ("1" = shown, "0" = hidden), the
 *   same table the admin already writes for commission rate, minimum
 *   withdrawal and the Free daily limit.
 * - DEFAULT IS SHOWN: when the row is missing or cannot be read, the
 *   board is shown — the owner asked for the board, and a missing row
 *   must never silently hide it.
 * - Reads are public (the "Anyone can view app config" SELECT policy);
 *   writes use the existing "Owner can update app config" policy
 *   (teamitcenter26@gmail.com only). NOTE: there is NO INSERT policy
 *   for authenticated users, so the key's row must first be seeded
 *   once via the SQL Editor — see supabase-coming-soon.sql. Until
 *   that one line is run, the toggle reports that the setting could
 *   not be saved instead of pretending it worked.
 */

export const COMING_SOON_KEY = "remove_background_coming_soon";

/** Read whether the board is shown; true (shown) when the row/table cannot be read. */
export async function getComingSoonShown(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", COMING_SOON_KEY)
      .maybeSingle();
    if (error || !data) return true;
    return String(data.value) !== "0";
  } catch {
    return true;
  }
}

export type SetComingSoonResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/**
 * Save the board's on/off state. Only works once the key's row exists
 * (supabase-coming-soon.sql) — an UPDATE of a missing row changes
 * nothing, which we detect from the empty returned rows and report
 * as seedMissing instead of claiming success.
 */
export async function setComingSoonShown(
  supabase: SupabaseClient,
  shown: boolean,
): Promise<SetComingSoonResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: shown ? "1" : "0", updated_at: new Date().toISOString() })
      .eq("key", COMING_SOON_KEY)
      .select("key");
    if (error) {
      return { ok: false, seedMissing: false, message: error.message };
    }
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The setting could not be saved — the app_config row for the Coming Soon board is not set up yet. Run supabase-coming-soon.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return { ok: false, seedMissing: false, message: e instanceof Error ? e.message : "Could not save the setting." };
  }
}
