import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Design download tracking (owner, voice call 2026-12-12
 * ~19:49-19:52): every successful licensed download is
 * recorded in public.design_download_events
 * (supabase-design-download-events.sql) so the Admin Panel
 * home can show download totals, graphs, per-design counts
 * and a recent-downloads list, and each design page can show
 * its own download count.
 *
 * Everything here is defensive, like designsDb: until the
 * SQL runs — or if Supabase is not configured — recording
 * silently skips and counts read as "unknown" (null), so
 * downloads and pages behave exactly as before. Recording
 * must never block or fail a download.
 */

export const DESIGN_DOWNLOAD_EVENTS_TABLE = "design_download_events";
export const DESIGN_DOWNLOAD_COUNTS_VIEW = "design_download_counts";

/** Server-side client (anon key; the events table's insert
 *  policy allows the download route to record, and the
 *  counts view is publicly readable). Null when Supabase
 *  env vars are absent. */
function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

/**
 * Record one successful licensed download. Called by the
 * download route only after the token + license checks pass
 * and the design is confirmed — never for tokenless,
 * no-license or unknown-slug requests. Awaited by the route
 * so the row reliably lands before the response finishes
 * (serverless runtimes may drop un-awaited work), but it
 * swallows every error: a logging failure can never block
 * or fail the download itself.
 */
export async function recordDesignDownload(slug: string): Promise<void> {
  try {
    const supabase = serverClient();
    if (!supabase) return;
    await supabase.from(DESIGN_DOWNLOAD_EVENTS_TABLE).insert({ slug });
  } catch {
    // Tracking is best-effort only — the download proceeds.
  }
}

/**
 * Public download count for one design, from the counts
 * view (totals only; event timestamps stay owner-private).
 * Null when tracking is not set up yet or the read fails —
 * callers hide the count instead of showing a wrong number.
 * A design with no downloads yet reads as 0.
 */
export async function getDesignDownloadCount(slug: string): Promise<number | null> {
  const supabase = serverClient();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from(DESIGN_DOWNLOAD_COUNTS_VIEW)
      .select("downloads")
      .eq("slug", slug)
      .maybeSingle();
    if (error) return null;
    if (!data) return 0;
    const n = Number((data as { downloads: number | string }).downloads);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}
