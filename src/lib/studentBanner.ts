import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Homepage group-photo banner (owner, voice call 2026-12-09
 * ~19:30): the wide photo of the offline students holding their
 * certificates, shown above the "আমাদের অফলাইন ছাত্রসমূহ" heading.
 * The supplied photo lives in public/team-it-students-group.webp
 * and is the DEFAULT banner — it shows from the start.
 *
 * SINGLE-PHOTO OVERRIDE (legacy, ~19:30–19:38): the owner used to
 * replace the default with ONE photo from the Admin panel, stored
 * as a base64 data URL in public.app_config under this key. That
 * single-photo control was superseded by the slideshow
 * (public.student_banner_photos, owner voice call ~19:38,
 * supabase-student-banner-photos.sql) — the admin panel no longer
 * sets this key. getStudentBanner is kept ONLY so the homepage
 * still honours an override saved before the slideshow, and only
 * while the slideshow table is empty; clearStudentBanner is kept
 * for the admin panel's one-time migration (it clears the stale
 * override when the owner uploads his first slideshow photo, so
 * the old photo can never reappear). An empty value means "no
 * override — use the default file".
 */

/** app_config key holding the admin-uploaded banner override. */
export const STUDENT_BANNER_CONFIG = "student_photos_banner";
/** Default banner — the supplied group photo in public/. */
export const STUDENT_BANNER_DEFAULT_SRC = "/team-it-students-group.webp";

export type SetStudentBannerResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Read the admin-uploaded banner override; null when there is
 *  none (empty row, missing row, or unreadable) — the homepage
 *  then shows the default file. */
export async function getStudentBanner(supabase: SupabaseClient): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", STUDENT_BANNER_CONFIG)
      .maybeSingle();
    if (error || !data) return null;
    const value = String((data as { value?: unknown }).value ?? "").trim();
    return value || null;
  } catch {
    return null;
  }
}

/** LEGACY — no longer used by the Admin panel (the slideshow
 *  superseded the single-photo override, owner voice call
 *  2026-12-09 ~19:38). Kept so an old override can still be
 *  written back if ever needed. Only works once the seed row
 *  exists (supabase-student-photos.sql). */
export async function setStudentBanner(
  supabase: SupabaseClient,
  dataUrl: string,
): Promise<SetStudentBannerResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: dataUrl, updated_at: new Date().toISOString() })
      .eq("key", STUDENT_BANNER_CONFIG)
      .select("key");
    if (error) return { ok: false, seedMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The banner could not be saved — its app_config row is not set up yet. Run supabase-student-photos.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the banner photo.",
    };
  }
}

/** Restore the default banner (owner only): clears the override
 *  so the homepage shows public/team-it-students-group.webp again.
 *  Used by the Admin panel's one-time migration — when the owner
 *  uploads his first slideshow photo, the stale single-photo
 *  override is cleared so it can never reappear. Only works once
 *  the seed row exists. */
export async function clearStudentBanner(supabase: SupabaseClient): Promise<SetStudentBannerResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: "", updated_at: new Date().toISOString() })
      .eq("key", STUDENT_BANNER_CONFIG)
      .select("key");
    if (error) return { ok: false, seedMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The banner could not be restored — its app_config row is not set up yet. Run supabase-student-photos.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not restore the banner photo.",
    };
  }
}
