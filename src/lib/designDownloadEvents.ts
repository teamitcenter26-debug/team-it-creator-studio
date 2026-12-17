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
 *  env vars are absent.
 *
 *  The fetch wrapper forces cache: "no-store" on every
 *  request (2026-12-15 round-2 fix): Next.js 14's Data Cache
 *  otherwise caches supabase-js GETs — the counts-view read
 *  was served a stale empty response cached before the first
 *  download ever landed, so every design page and the count
 *  API showed "0 downloads" while the view itself already
 *  held the real totals (proven live: direct REST read
 *  returned the true count, the site API returned 0 for the
 *  same slug). Download counts must always be live. */
function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, { ...init, cache: "no-store" }),
    },
  });
}

/** Normalize a raw country value to an ISO 3166-1 alpha-2
 *  uppercase code, or null when it is missing/invalid. The
 *  download route passes Vercel's x-vercel-ip-country header
 *  through this, and recordDesignDownload re-checks so only
 *  a clean 2-letter code can ever reach the table. */
export function sanitizeCountryCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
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
 *
 * `country` (owner, 2026-12-17) is the visitor's 2-letter
 * country code from Vercel's x-vercel-ip-country header, so
 * the Admin Panel can show which countries downloads come
 * from; only the code is stored, never an IP address. The
 * insert is resilient while supabase-download-country.sql
 * has not run yet: if inserting with the country column
 * fails (column missing), it retries once with the slug
 * only, so downloads keep recording before and after the
 * SQL runs.
 */
export async function recordDesignDownload(
  slug: string,
  country?: string | null,
): Promise<void> {
  try {
    const supabase = serverClient();
    if (!supabase) return;
    const code = sanitizeCountryCode(country);
    const { error } = await supabase
      .from(DESIGN_DOWNLOAD_EVENTS_TABLE)
      .insert({ slug, country: code });
    if (error) {
      // Country column may not exist yet (SQL not run) —
      // record the download the old way instead of losing it.
      await supabase.from(DESIGN_DOWNLOAD_EVENTS_TABLE).insert({ slug });
    }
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
