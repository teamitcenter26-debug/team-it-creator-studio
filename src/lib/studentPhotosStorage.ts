import type { SupabaseClient } from "@supabase/supabase-js";
import { uploadViaSignedUrl } from "@/lib/supabase/upload";

/**
 * Student photos in Supabase Storage (speed fix, owner approval
 * 2026-12-12 ~12:41: "হ্যাঁ, সব ঠিক করে দাও (SQLসহ)").
 *
 * Before: every slider/banner photo was stored as a base64 data
 * URL in the database row (image_data) and embedded inline in the
 * homepage HTML — 9 photos made the homepage 3.76 MB and it grew
 * with every upload. Now uploads are resized in the browser
 * (slider ~400px wide, banner ~1200px wide, WebP) and stored as
 * files in the public `student-photos` bucket; the row keeps only
 * the storage path (image_path) and the homepage serves plain
 * image URLs with lazy loading.
 *
 * BACKWARD COMPAT: rows uploaded before this change have only
 * image_data. Every reader prefers image_path and falls back to
 * image_data, so nothing disappears before migration. The Admin
 * "Student Photos" tab has a one-click migration that uploads
 * each existing base64 photo (resized) and fills image_path; the
 * original image_data is KEPT in the row (no photo is lost), the
 * homepage just stops selecting it once a path exists.
 *
 * Setup: supabase-student-photos-storage.sql (bucket + policies +
 * image_path columns), owner approval required to run. Until it
 * runs, uploads fall back to the old base64 insert so the owner
 * is never blocked.
 */

export const STUDENT_PHOTOS_BUCKET = "student-photos";

/** Display widths: slider cards are 160px (400 = crisp on retina);
 *  banner photos span the content width (~1200). */
export const SLIDER_PHOTO_MAX_WIDTH = 400;
export const BANNER_PHOTO_MAX_WIDTH = 1200;

/** Public URL of a stored student/banner photo. */
export function studentPhotoUrl(supabase: SupabaseClient, path: string): string {
  return supabase.storage.from(STUDENT_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Resize an image file in the browser to at most `maxWidth` wide
 * and re-encode as WebP (JPEG fallback where WebP encode is
 * unavailable). Never upscales. Returns null when the file cannot
 * be decoded — callers then fall back to the old base64 path.
 */
export async function resizeImageFile(
  file: File,
  maxWidth: number,
): Promise<{ blob: Blob; ext: string; contentType: string } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const toBlob = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    const webp = await toBlob("image/webp", 0.82);
    if (webp && webp.type === "image/webp") {
      return { blob: webp, ext: "webp", contentType: "image/webp" };
    }
    const jpeg = await toBlob("image/jpeg", 0.85);
    if (jpeg) return { blob: jpeg, ext: "jpg", contentType: "image/jpeg" };
    return null;
  } catch {
    return null;
  }
}

/** Resize a base64 data URL (existing rows, for migration). */
export async function resizeDataUrl(
  dataUrl: string,
  maxWidth: number,
): Promise<{ blob: Blob; ext: string; contentType: string } | null> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], "photo", { type: blob.type || "image/jpeg" });
    return await resizeImageFile(file, maxWidth);
  } catch {
    return null;
  }
}

/**
 * Upload a resized photo to the bucket under slider/ or banner/.
 * Returns the storage path, or null when storage is not set up
 * yet / the upload fails — callers fall back to base64 so the
 * owner's upload never blocks on setup.
 */
export async function uploadStudentPhotoFile(
  supabase: SupabaseClient,
  kind: "slider" | "banner",
  resized: { blob: Blob; ext: string; contentType: string },
): Promise<string | null> {
  try {
    const path = `${kind}/${crypto.randomUUID()}.${resized.ext}`;
    const { error } = await uploadViaSignedUrl(supabase, STUDENT_PHOTOS_BUCKET, path, resized.blob, { contentType: resized.contentType, upsert: false });
    if (error) return null;
    return path;
  } catch {
    return null;
  }
}

/** Best-effort removal of a stored photo file (row delete). */
export async function removeStudentPhotoFile(
  supabase: SupabaseClient,
  path: string | null | undefined,
): Promise<void> {
  if (!path) return;
  try {
    await supabase.storage.from(STUDENT_PHOTOS_BUCKET).remove([path]);
  } catch {
    // Row deletion already succeeded; a leftover public file is
    // harmless and can be cleaned from the dashboard.
  }
}
