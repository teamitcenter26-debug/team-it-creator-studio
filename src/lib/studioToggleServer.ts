import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { studioSectionConfigKey } from "@/lib/studioSections";

/**
 * Server-side read of the Creator Studio show/hide switches
 * (AdSense low-value fix, 2026-12-23).
 *
 * Why this exists: StudioGate is a client component whose first
 * render used to be the "Loading…" placeholder while the browser
 * read app_config, so the server HTML of every gated page carried
 * no heading or body text at all — a crawler (Google/AdSense)
 * reading the raw HTML saw a near-empty page. Pages that pass the
 * server-read switch state as StudioGate's `initialAccess` now
 * server-render their real content while the section is open, and
 * the plain "currently unavailable" state while it is hidden.
 *
 * Same rules as the client read (src/lib/studioToggle.ts):
 * DEFAULT IS OPEN — a missing row, an unreadable table, or no
 * Supabase config all read as OPEN; only an explicit
 * false/0/off/no on the master switch or the section switch
 * hides. The signed-in owner bypass stays client-side: when the
 * server says hidden, StudioGate still swaps the content in for
 * the owner once the browser session check resolves.
 *
 * Cached for 5 minutes (the listing pages already revalidate on
 * that cadence), so prerendering hundreds of design pages costs
 * one app_config read, and hiding a section reaches the cached
 * HTML within one revalidation window.
 */

const CREATOR_STUDIO_CONFIG = "creator_studio_enabled";

/** Only these stored values hide; everything else (including a
 *  missing row) means OPEN — mirrors parseStudioValue in
 *  src/lib/studioToggle.ts. */
function parseStudioValue(value: unknown): boolean {
  return !["false", "0", "off", "no"].includes(String(value ?? "").trim().toLowerCase());
}

/** Server-side client (anon key; app_config public reads are an
 *  allowlist that includes the toggle keys). Null when Supabase
 *  env vars are absent. Same 8s hard timeout as designsDb so a
 *  hung REST call can never block rendering or a build. */
function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
    },
  });
}

async function fetchSectionOpen(section: string): Promise<boolean> {
  const supabase = serverClient();
  if (!supabase) return true;
  try {
    const keys = [CREATOR_STUDIO_CONFIG, studioSectionConfigKey(section)];
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", keys);
    if (error || !data) return true;
    const byKey = new Map(data.map((r) => [r.key as string, r.value]));
    return (
      parseStudioValue(byKey.get(CREATOR_STUDIO_CONFIG)) &&
      parseStudioValue(byKey.get(studioSectionConfigKey(section)))
    );
  } catch {
    return true;
  }
}

const cachedSectionOpen = unstable_cache(fetchSectionOpen, ["studio-section-open-v1"], {
  revalidate: 3600,
  tags: ["studio-toggle"],
});

/**
 * Is one Studio section open to the public right now, as read on
 * the server? True while the master switch AND the section switch
 * are open (the default); false only when either is explicitly
 * hidden. Never throws.
 */
export function getStudioSectionOpenServer(section: string): Promise<boolean> {
  return cachedSectionOpen(section);
}
