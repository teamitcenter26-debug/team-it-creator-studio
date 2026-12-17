import type { SupabaseClient } from "@supabase/supabase-js";
import { uploadViaSignedUrl } from "@/lib/supabase/upload";

/**
 * Homepage admission banner (owner, voice call 2026-12-12
 * ~11:35): the owner supplied a "ভর্তি চলছে / ভর্তির জন্য নিচে
 * ক্লিক করুন" banner image. It shows on the homepage directly
 * ABOVE the Admission ("Team IT Center-এ ভর্তি") section, and the
 * owner controls it from the Admin panel ("ভর্তি ব্যানার /
 * Admission Banner" section): show/hide, replace the image, edit
 * where clicking it goes, and reset back to the supplied image.
 *
 * How it works, following the existing patterns (homepage video,
 * notice board):
 *  * Settings live in public.app_config under two keys:
 *    admission_banner_enabled ('true'/'false') and
 *    admission_banner_image_path (storage path of the uploaded
 *    replacement; empty = the supplied default image).
 *  * The uploaded image goes to the PUBLIC Storage bucket
 *    "admission-banner" under a random name. Public because the
 *    homepage shows it to every visitor with a plain URL. Only
 *    the owner can write or delete (storage policy,
 *    supabase-admission-banner.sql).
 *  * The supplied default image is bundled in public/ and is
 *    NEVER deleted or overwritten: resetting only clears the
 *    app_config image path (and deletes the uploaded file), so
 *    the default comes straight back. The original PNG is kept
 *    at public/admission-banner.png; the homepage serves the
 *    compressed WebP (public/admission-banner.webp, same
 *    1672×941 picture, ~123 KB instead of ~1.5 MB).
 *
 * Graceful before the one-time setup SQL runs
 * (supabase-admission-banner.sql — bucket + owner policy + seed
 * rows): reads fall back to banner ON with the default image,
 * so the banner shows as soon as this code
 * deploys, even before the SQL; admin save/upload attempts
 * return a clear setup-needed result instead of crashing. There
 * is no INSERT policy for signed-in users by design, so the seed
 * rows can only come from that SQL.
 */

/** app_config key: 'true' shows the banner, 'false' hides it. */
export const ADMISSION_BANNER_ENABLED_CONFIG = "admission_banner_enabled";
/** app_config key holding the uploaded image's storage path. */
export const ADMISSION_BANNER_IMAGE_CONFIG = "admission_banner_image_path";
/** Public Storage bucket for the owner-uploaded banner image. */
export const ADMISSION_BANNER_BUCKET = "admission-banner";
/** Bundled default banner (compressed WebP of the supplied PNG). */
export const ADMISSION_BANNER_DEFAULT_SRC = "/admission-banner.webp";
/** Upload guard — images only, max 5 MB (the same limit the
 *  admission-banner bucket enforces in the setup SQL). */
export const ADMISSION_BANNER_MAX_MB = 5;
export const ADMISSION_BANNER_MAX_BYTES = ADMISSION_BANNER_MAX_MB * 1024 * 1024;

export type AdmissionBanner = {
  /** False only when the owner hid the banner in admin. */
  enabled: boolean;
  /** Storage path of the uploaded image; "" when none is set. */
  imagePath: string;
  /** Image to show: the uploaded one, or the bundled default. */
  imageSrc: string;
  /** True only when the app_config seed rows exist. */
  seeded: boolean;
};

export type AdmissionBannerResult =
  | { ok: true; setupMissing: false }
  | { ok: false; setupMissing: boolean; message: string };

const SETUP_MESSAGE =
  "The admission banner is not set up yet. Run supabase-admission-banner.sql in the Supabase dashboard (SQL Editor), then try again.";

/** Public URL for a file in the admission-banner bucket. */
export function admissionBannerPublicUrl(supabase: SupabaseClient, path: string): string {
  return supabase.storage.from(ADMISSION_BANNER_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Read the banner settings. Defaults (banner ON, supplied
 *  image) when the seed rows are missing or
 *  the read fails — the homepage never errors, and the banner
 *  shows from the first deploy even before the setup SQL. */
export async function getAdmissionBanner(supabase: SupabaseClient): Promise<AdmissionBanner> {
  const fallback: AdmissionBanner = {
    enabled: true,
    imagePath: "",
    imageSrc: ADMISSION_BANNER_DEFAULT_SRC,
    seeded: false,
  };
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", [ADMISSION_BANNER_ENABLED_CONFIG, ADMISSION_BANNER_IMAGE_CONFIG]);
    if (error || !data) return fallback;
    const rows = data as { key: string; value: unknown }[];
    const valueOf = (key: string): string | null => {
      const row = rows.find((r) => r.key === key);
      return row ? String(row.value ?? "").trim() : null;
    };
    const enabledRaw = valueOf(ADMISSION_BANNER_ENABLED_CONFIG);
    const imagePath = valueOf(ADMISSION_BANNER_IMAGE_CONFIG) ?? "";
    return {
      // Only an explicit 'false' hides the banner; a missing row
      // (setup SQL not run yet) keeps it showing.
      enabled: enabledRaw === null ? true : enabledRaw.toLowerCase() !== "false",
      imagePath,
      imageSrc: imagePath
        ? admissionBannerPublicUrl(supabase, imagePath)
        : ADMISSION_BANNER_DEFAULT_SRC,
      seeded: enabledRaw !== null,
    };
  } catch {
    return fallback;
  }
}

/** Write one banner setting. Only works once its seed row
 *  exists (supabase-admission-banner.sql). */
async function setAdmissionBannerValue(
  supabase: SupabaseClient,
  key: string,
  value: string,
): Promise<AdmissionBannerResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value, updated_at: new Date().toISOString() })
      .eq("key", key)
      .select("key");
    if (error) return { ok: false, setupMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return { ok: false, setupMissing: true, message: SETUP_MESSAGE };
    }
    return { ok: true, setupMissing: false };
  } catch (e) {
    return {
      ok: false,
      setupMissing: false,
      message: e instanceof Error ? e.message : "Could not save the admission banner.",
    };
  }
}

/** Show or hide the banner on the homepage (owner only). */
export async function setAdmissionBannerEnabled(
  supabase: SupabaseClient,
  enabled: boolean,
): Promise<AdmissionBannerResult> {
  return setAdmissionBannerValue(
    supabase,
    ADMISSION_BANNER_ENABLED_CONFIG,
    enabled ? "true" : "false",
  );
}

/** Supported upload types: the common web image formats.
 *  Returns the file extension + content type, or null when
 *  unsupported. */
export function admissionBannerFileKind(
  file: File,
): { ext: string; contentType: string } | null {
  const name = file.name.toLowerCase();
  if (file.type === "image/png" || name.endsWith(".png")) {
    return { ext: "png", contentType: "image/png" };
  }
  if (file.type === "image/jpeg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }
  if (file.type === "image/webp" || name.endsWith(".webp")) {
    return { ext: "webp", contentType: "image/webp" };
  }
  if (file.type === "image/gif" || name.endsWith(".gif")) {
    return { ext: "gif", contentType: "image/gif" };
  }
  return null;
}

/** Upload a new banner image and make it the current one
 *  (owner only, from the Admin panel). The previous uploaded
 *  file is deleted from Storage after the new one is saved, so
 *  old uploads never pile up. If saving the path fails, the
 *  newly uploaded file is removed again — no orphans, and the
 *  old banner keeps showing. */
export async function uploadAdmissionBannerImage(
  supabase: SupabaseClient,
  file: File,
  previousPath: string,
): Promise<AdmissionBannerResult & { path?: string; src?: string }> {
  const kind = admissionBannerFileKind(file);
  if (!kind) {
    return {
      ok: false,
      setupMissing: false,
      message: "That file is not a PNG, JPG, WebP or GIF image.",
    };
  }
  const path = `${crypto.randomUUID()}.${kind.ext}`;
  try {
    const { error: uploadError } = await uploadViaSignedUrl(supabase, ADMISSION_BANNER_BUCKET, path, file, { contentType: kind.contentType, upsert: false });
    if (uploadError) {
      if (/not found|bucket/i.test(uploadError.message)) {
        return { ok: false, setupMissing: true, message: SETUP_MESSAGE };
      }
      return { ok: false, setupMissing: false, message: uploadError.message };
    }
    const saved = await setAdmissionBannerValue(
      supabase,
      ADMISSION_BANNER_IMAGE_CONFIG,
      path,
    );
    if (!saved.ok) {
      await supabase.storage.from(ADMISSION_BANNER_BUCKET).remove([path]);
      return saved;
    }
    if (previousPath && previousPath !== path) {
      // Best effort: the new banner is already live; a failed
      // cleanup of the old file must not fail the upload.
      await supabase.storage.from(ADMISSION_BANNER_BUCKET).remove([previousPath]);
    }
    return { ok: true, setupMissing: false, path, src: admissionBannerPublicUrl(supabase, path) };
  } catch (e) {
    return {
      ok: false,
      setupMissing: false,
      message: e instanceof Error ? e.message : "Could not upload the banner image.",
    };
  }
}

/** Reset to the supplied default banner (owner only): clears
 *  the app_config image path so the bundled default shows
 *  again, then deletes the uploaded file from Storage (best
 *  effort). The bundled default file is never touched. The
 *  show/hide switch is left as it is. */
export async function resetAdmissionBannerImage(
  supabase: SupabaseClient,
  currentPath: string,
): Promise<AdmissionBannerResult> {
  const cleared = await setAdmissionBannerValue(supabase, ADMISSION_BANNER_IMAGE_CONFIG, "");
  if (!cleared.ok) return cleared;
  if (currentPath) {
    await supabase.storage.from(ADMISSION_BANNER_BUCKET).remove([currentPath]);
  }
  return cleared;
}
