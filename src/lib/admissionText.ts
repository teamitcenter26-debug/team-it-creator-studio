import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Admission page text (owner, 2026-12-06 ~15:03): the two date lines on
 * the public /admission page — "ভর্তি চলবে" (admission period) and
 * "ক্লাস শুরু" (class start) — live in public.app_config so the owner
 * edits them himself from the Admission tab of the Admin panel, with no
 * code change. The public pages read them here and fall back to the
 * current dates when the rows are missing or unreadable.
 *
 * No new policy or grant is needed for these keys:
 *  * reads — the live "Anyone can view public app config" policy lets
 *    everyone (anon included) read every key except the three secret
 *    keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
 *  * writes — the live "Owner can update app config" policy lets the
 *    owner update any key, and the grants already exist.
 * Only the two seed rows are needed (supabase-admission-text.sql) —
 * there is no INSERT policy for signed-in users, by design, so the
 * editor only saves once those rows exist.
 */

/** app_config keys for the two admission date lines. */
export const ADMISSION_DATES_CONFIG = "admission_dates";
export const ADMISSION_CLASS_START_CONFIG = "admission_class_start";
/** Current dates — the fallback when a row is missing or unreadable. */
export const ADMISSION_DATES_DEFAULT = "১৬–৩০ ডিসেম্বর ২০২৬";
export const ADMISSION_CLASS_START_DEFAULT = "জানুয়ারি ২০২৭";

export type AdmissionText = {
  dates: string;
  classStart: string;
  /** True only when both rows exist with a non-empty value. */
  seeded: boolean;
};

/** Read the admission page text; defaults when a row is missing, empty, or unreadable. */
export async function getAdmissionText(supabase: SupabaseClient): Promise<AdmissionText> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", [ADMISSION_DATES_CONFIG, ADMISSION_CLASS_START_CONFIG]);
    if (error || !data) {
      return { dates: ADMISSION_DATES_DEFAULT, classStart: ADMISSION_CLASS_START_DEFAULT, seeded: false };
    }
    const byKey = new Map(data.map((row) => [row.key as string, String(row.value ?? "").trim()]));
    const dates = byKey.get(ADMISSION_DATES_CONFIG) || "";
    const classStart = byKey.get(ADMISSION_CLASS_START_CONFIG) || "";
    return {
      dates: dates || ADMISSION_DATES_DEFAULT,
      classStart: classStart || ADMISSION_CLASS_START_DEFAULT,
      seeded: Boolean(dates && classStart),
    };
  } catch {
    return { dates: ADMISSION_DATES_DEFAULT, classStart: ADMISSION_CLASS_START_DEFAULT, seeded: false };
  }
}

export type SetAdmissionTextResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the admission page text (owner only, from the Admin panel).
 *  Only works once the rows exist (supabase-admission-text.sql). */
export async function setAdmissionText(
  supabase: SupabaseClient,
  dates: string,
  classStart: string,
): Promise<SetAdmissionTextResult> {
  try {
    const results = await Promise.all(
      [
        { key: ADMISSION_DATES_CONFIG, value: dates },
        { key: ADMISSION_CLASS_START_CONFIG, value: classStart },
      ].map(async ({ key, value }) => {
        const { data, error } = await supabase
          .from("app_config")
          .update({ value, updated_at: new Date().toISOString() })
          .eq("key", key)
          .select("key");
        if (error) return { ok: false as const, error: error.message };
        if (!data || data.length === 0) return { ok: false as const, error: "" };
        return { ok: true as const, error: "" };
      }),
    );
    const failed = results.find((r) => !r.ok);
    if (failed) {
      if (failed.error) return { ok: false, seedMissing: false, message: failed.error };
      return {
        ok: false,
        seedMissing: true,
        message:
          "The admission text could not be saved — its app_config rows are not set up yet. Run supabase-admission-text.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the admission text.",
    };
  }
}
