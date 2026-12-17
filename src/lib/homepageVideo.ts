import type { SupabaseClient } from "@supabase/supabase-js";
import { uploadViaSignedUrl } from "@/lib/supabase/upload";

/**
 * Homepage video banner control (owner, voice call 2026-12-11
 * ~15:46): the logo-animation video on the homepage had no admin
 * control — the owner must be able to remove it and upload a new
 * video from the Admin panel whenever he wishes ("আমি যাতে
 * অ্যাডমিন প্যানেল থেকে নিয়ন্ত্রণ করে ভিডিওটা ইচ্ছে হলে আবার
 * নতুনভাবে এটা সরিয়ে আবার আপলোড দিতে পারি").
 *
 * How it works, following the existing patterns:
 *  * The uploaded file goes to the PUBLIC Storage bucket
 *    "homepage-video" under a random name (same upload shape as
 *    the paid-class videos / certificate PDFs). Public because
 *    the homepage plays it for every visitor with a plain URL —
 *    no signed URL to expire mid-loop. Only the owner can write
 *    or delete (storage policy, supabase-homepage-video.sql).
 *  * The current file's storage path is kept in public.app_config
 *    under HOMEPAGE_VIDEO_CONFIG (same pattern as the social
 *    links / student banner override). An empty value means "no
 *    custom video — play the bundled default".
 *  * The bundled default public/team-it-center-logo-animation.mp4
 *    is NEVER deleted or overwritten: removing the custom video
 *    only clears the app_config value (and deletes the uploaded
 *    file), so the default comes straight back.
 *
 * Graceful before the one-time setup SQL runs
 * (supabase-homepage-video.sql — bucket + owner policy + seed
 * row): reads return "no custom video" so the homepage keeps
 * playing the default exactly as today, and upload/remove
 * attempts return a clear setup-needed result instead of
 * crashing. There is no INSERT policy for signed-in users by
 * design, so the seed row can only come from that SQL.
 *
 * Show/hide switch (owner, voice call 2026-12-12 ~14:04): on
 * top of upload/remove, the owner can hide the homepage video
 * entirely and show it again ("ইচ্ছে করলে দেখাতে পারি আবার
 * ইচ্ছে করলে না দেখাতে পারি"). The switch is the app_config
 * key HOMEPAGE_VIDEO_ENABLED_CONFIG below, default SHOW;
 * hiding removes the whole video block from the homepage
 * (no poster, no download) whichever video would play, and
 * showing brings it back exactly as before. Its seed row
 * comes from supabase-homepage-video-toggle.sql.
 */

/** app_config key holding the custom homepage video's storage path. */
export const HOMEPAGE_VIDEO_CONFIG = "homepage_video_path";
/** app_config key for the show/hide switch (owner, voice call
 *  2026-12-12 ~14:04): 'true' = the homepage video shows,
 *  'false' = the whole video block is hidden. Default SHOW —
 *  a missing row reads as shown, so the homepage is unchanged
 *  until the owner hides it (seed:
 *  supabase-homepage-video-toggle.sql). */
export const HOMEPAGE_VIDEO_ENABLED_CONFIG = "homepage_video_enabled";
/** Public Storage bucket for the owner-uploaded homepage video. */
export const HOMEPAGE_VIDEO_BUCKET = "homepage-video";
/** Bundled default video — plays whenever no custom video is set. */
export const HOMEPAGE_VIDEO_DEFAULT_SRC = "/team-it-center-logo-animation-720p.mp4";
/** Upload guard — the free Supabase Storage plan allows 50 MB
 *  per file (same limit as the paid-class video uploads). */
export const HOMEPAGE_VIDEO_MAX_MB = 50;
export const HOMEPAGE_VIDEO_MAX_BYTES = HOMEPAGE_VIDEO_MAX_MB * 1024 * 1024;

export type HomepageVideo = {
  /** Storage path of the custom video; "" when none is set. */
  path: string;
  /** Public URL of the custom video; null when none is set. */
  url: string | null;
  /** True only when the app_config seed row exists. */
  seeded: boolean;
};

export type HomepageVideoResult =
  | { ok: true; setupMissing: false; path: string; url: string | null }
  | { ok: false; setupMissing: boolean; message: string };

const SETUP_MESSAGE =
  "The homepage video storage is not set up yet. Run supabase-homepage-video.sql in the Supabase dashboard (SQL Editor), then try again.";

/** Public URL for a file in the homepage-video bucket. */
export function homepageVideoPublicUrl(supabase: SupabaseClient, path: string): string {
  return supabase.storage.from(HOMEPAGE_VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Read the current custom homepage video; path "" / url null
 *  when none is set, the seed row is missing, or the read fails —
 *  the homepage then plays the bundled default, never errors. */
export async function getHomepageVideo(supabase: SupabaseClient): Promise<HomepageVideo> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", HOMEPAGE_VIDEO_CONFIG)
      .maybeSingle();
    if (error || !data) return { path: "", url: null, seeded: false };
    const path = String((data as { value?: unknown }).value ?? "").trim();
    return {
      path,
      url: path ? homepageVideoPublicUrl(supabase, path) : null,
      seeded: true,
    };
  } catch {
    return { path: "", url: null, seeded: false };
  }
}

/** Write the custom video path ("" clears it back to the
 *  default). Only works once the seed row exists. */
async function setHomepageVideoPath(
  supabase: SupabaseClient,
  path: string,
): Promise<HomepageVideoResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: path, updated_at: new Date().toISOString() })
      .eq("key", HOMEPAGE_VIDEO_CONFIG)
      .select("key");
    if (error) return { ok: false, setupMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return { ok: false, setupMissing: true, message: SETUP_MESSAGE };
    }
    return {
      ok: true,
      setupMissing: false,
      path,
      url: path ? homepageVideoPublicUrl(supabase, path) : null,
    };
  } catch (e) {
    return {
      ok: false,
      setupMissing: false,
      message: e instanceof Error ? e.message : "Could not save the homepage video.",
    };
  }
}

/** Supported upload types: MP4 everywhere; WebM also plays in
 *  every modern browser, so it is accepted too. Returns the
 *  file extension + content type, or null when unsupported. */
export function homepageVideoFileKind(
  file: File,
): { ext: "mp4" | "webm"; contentType: string } | null {
  const name = file.name.toLowerCase();
  if (file.type === "video/mp4" || name.endsWith(".mp4")) {
    return { ext: "mp4", contentType: "video/mp4" };
  }
  if (file.type === "video/webm" || name.endsWith(".webm")) {
    return { ext: "webm", contentType: "video/webm" };
  }
  return null;
}

/** Upload a new homepage video and make it the current one
 *  (owner only, from the Admin panel). The previous custom file
 *  is deleted from Storage after the new one is saved, so old
 *  uploads never pile up. If saving the path fails, the newly
 *  uploaded file is removed again — no orphans, and the old
 *  video keeps playing. */
export async function uploadHomepageVideo(
  supabase: SupabaseClient,
  file: File,
  previousPath: string,
): Promise<HomepageVideoResult> {
  const kind = homepageVideoFileKind(file);
  if (!kind) {
    return {
      ok: false,
      setupMissing: false,
      message: "That file is not an MP4 or WebM video.",
    };
  }
  const path = `${crypto.randomUUID()}.${kind.ext}`;
  try {
    const { error: uploadError } = await uploadViaSignedUrl(supabase, HOMEPAGE_VIDEO_BUCKET, path, file, { contentType: kind.contentType, upsert: false });
    if (uploadError) {
      if (/not found|bucket/i.test(uploadError.message)) {
        return { ok: false, setupMissing: true, message: SETUP_MESSAGE };
      }
      return { ok: false, setupMissing: false, message: uploadError.message };
    }
    const saved = await setHomepageVideoPath(supabase, path);
    if (!saved.ok) {
      await supabase.storage.from(HOMEPAGE_VIDEO_BUCKET).remove([path]);
      return saved;
    }
    if (previousPath && previousPath !== path) {
      // Best effort: the new video is already live; a failed
      // cleanup of the old file must not fail the upload.
      await supabase.storage.from(HOMEPAGE_VIDEO_BUCKET).remove([previousPath]);
    }
    return saved;
  } catch (e) {
    return {
      ok: false,
      setupMissing: false,
      message: e instanceof Error ? e.message : "Could not upload the homepage video.",
    };
  }
}

/** Only these stored values hide the video; everything else
 *  (including a missing row) means SHOW — the owner's default. */
function parseHomepageVideoEnabled(value: unknown): boolean {
  return !["false", "0", "off", "no"].includes(String(value ?? "").trim().toLowerCase());
}

/** Is the homepage video shown (show/hide switch, owner
 *  2026-12-12 ~14:04)? Shown when the row is missing or
 *  unreadable — the homepage never errors and behaves exactly
 *  as before until the owner hides the video. Applies to
 *  whichever video would play (custom upload or bundled
 *  default); the custom-video choice itself is untouched. */
export async function getHomepageVideoEnabled(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", HOMEPAGE_VIDEO_ENABLED_CONFIG)
      .maybeSingle();
    if (error || !data) return true;
    return parseHomepageVideoEnabled((data as { value?: unknown }).value);
  } catch {
    return true;
  }
}

export type HomepageVideoToggleState = {
  /** False only when the stored value explicitly hides the video. */
  enabled: boolean;
  /** True only when the seed row exists (the switch can save). */
  seeded: boolean;
};

/** Read the show/hide switch for the Admin panel (enabled +
 *  whether it can save yet). */
export async function getHomepageVideoToggleState(
  supabase: SupabaseClient,
): Promise<HomepageVideoToggleState> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", HOMEPAGE_VIDEO_ENABLED_CONFIG)
      .maybeSingle();
    if (error || !data) return { enabled: true, seeded: false };
    return { enabled: parseHomepageVideoEnabled((data as { value?: unknown }).value), seeded: true };
  } catch {
    return { enabled: true, seeded: false };
  }
}

export type SetHomepageVideoEnabledResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

const TOGGLE_SETUP_MESSAGE =
  "The homepage video switch could not be saved — its app_config row is not set up yet. Run supabase-homepage-video-toggle.sql in the Supabase dashboard (SQL Editor), then try again.";

/** Save the show/hide switch (owner only, from the Admin
 *  panel). Only works once the seed row exists
 *  (supabase-homepage-video-toggle.sql). The homepage is ISR
 *  (revalidate 60), so a flip appears within about a minute. */
export async function setHomepageVideoEnabled(
  supabase: SupabaseClient,
  enabled: boolean,
): Promise<SetHomepageVideoEnabledResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: enabled ? "true" : "false", updated_at: new Date().toISOString() })
      .eq("key", HOMEPAGE_VIDEO_ENABLED_CONFIG)
      .select("key");
    if (error) return { ok: false, seedMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return { ok: false, seedMissing: true, message: TOGGLE_SETUP_MESSAGE };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the homepage video switch.",
    };
  }
}

/** Remove the custom homepage video (owner only): clears the
 *  app_config value so the bundled default plays again, then
 *  deletes the uploaded file from Storage (best effort). The
 *  bundled default file is never touched. */
export async function removeHomepageVideo(
  supabase: SupabaseClient,
  currentPath: string,
): Promise<HomepageVideoResult> {
  const cleared = await setHomepageVideoPath(supabase, "");
  if (!cleared.ok) return cleared;
  if (currentPath) {
    await supabase.storage.from(HOMEPAGE_VIDEO_BUCKET).remove([currentPath]);
  }
  return cleared;
}
