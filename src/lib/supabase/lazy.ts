import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Lazy Supabase loader (heavy fix 2026-12-22): global chrome
 * (Header/Footer/notifications/toggles) must not ship the whole
 * supabase-js library in every page's initial JS. The client
 * chunk loads on first use after mount; behaviour is identical,
 * only the download is deferred out of the critical bundle.
 */
let pending: Promise<SupabaseClient | null> | null = null;

export function loadSupabase(): Promise<SupabaseClient | null> {
  if (!pending) {
    pending = import(/* webpackChunkName: "supabase-client" */ "./client").then((m) => m.getSupabase()).catch(() => null);
  }
  return pending;
}
