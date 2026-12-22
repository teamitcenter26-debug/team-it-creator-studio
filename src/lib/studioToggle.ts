import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSupabase } from "@/lib/supabase/lazy";
import { OWNER_EMAIL } from "@/lib/site";

/**
 * Creator Studio show/hide switches.
 *
 * Master switch (owner, voice call 2026-12-12 ~12:41): "Team IT
 * Creator Studio সম্পূর্ণ অ্যাডমিন প্যানেলে হাইড এবং ওপেন করার
 * ব্যবস্থা করে দাও" — the owner can hide the ENTIRE Team IT Creator
 * Studio from the Admin panel (Overview tab) and open it again
 * later. Nothing is deleted; the institute side (Team IT Center
 * homepage, admissions, paid classes, certificate, notice board)
 * and the Creator Blog are untouched either way. Independent of
 * the pricing toggle (src/lib/pricingToggle.ts): pricing decides
 * free-vs-paid while the Studio is open; this decides whether the
 * Studio exists on the public site at all.
 *
 * Per-section switches (owner, voice call 2026-12-12 ~13:04): on
 * top of the master switch, EVERY Studio section/tool gets its own
 * Admin toggle, so he can show/hide them one by one (Video Studio,
 * Script Collection, Image Upscaler, Metadata Generator, Metadata
 * Remover, …) as well as all together via the master switch. The
 * master switch OFF hides everything regardless of the section
 * switches; a section switch OFF hides only that section.
 *
 * The switches live in public.app_config: the master as
 * `creator_studio_enabled`, each section as
 * `studio_section_<slug>_enabled` ('true' = open, 'false' =
 * hidden), same pattern as the pricing toggle and the CSVGen Pro
 * link:
 *  * reads — app_config public reads are an ALLOWLIST since the
 *    2026-12-11 security fixes, so supabase-creator-studio-toggle.sql
 *    added a small extra public-read policy for the toggle keys,
 *    and supabase-studio-section-toggles.sql extends it with the
 *    section keys;
 *  * writes — the live "Owner can update app config" policy lets
 *    the owner update them once the seed rows exist.
 *
 * DEFAULT IS OPEN (opposite of the pricing toggle): a missing row,
 * an unreadable table, or no Supabase config all read as OPEN, so
 * the site behaves exactly as today until the owner explicitly
 * hides something. Only an explicit false/0/off/no hides. The
 * admin switches show a setup-needed message until the seed rows
 * exist, exactly like the other app_config editors.
 *
 * OWNER BYPASS: while anything is hidden, the owner (signed in as
 * teamitcenter26@gmail.com) still sees the Studio nav links and
 * can open every Studio page to check it — see useStudioAccess()
 * and useStudioSectionAccess().
 */

export const CREATOR_STUDIO_CONFIG = "creator_studio_enabled";

// The section registry lives in src/lib/studioSections.ts (no
// hooks, so server components can import it); re-exported here so
// existing imports keep working.
export {
  STUDIO_SECTIONS,
  studioSectionConfigKey,
  studioSectionSlugForHref,
  type StudioSection,
} from "@/lib/studioSections";
import {
  STUDIO_SECTIONS,
  studioSectionConfigKey,
} from "@/lib/studioSections";

/** Only these stored values hide; everything else (including a
 *  missing row) means OPEN. */
function parseStudioValue(value: unknown): boolean {
  return !["false", "0", "off", "no"].includes(String(value ?? "").trim().toLowerCase());
}

/** Master + every section switch, as read from app_config. */
export type StudioConfig = {
  /** Master switch: false only when explicitly hidden. */
  master: boolean;
  /** Per-section switches by slug; missing = open. */
  sections: Record<string, boolean>;
};

const ALL_OPEN: StudioConfig = {
  master: true,
  sections: Object.fromEntries(STUDIO_SECTIONS.map((s) => [s.slug, true])),
};

/** One read per page load, shared by every component that asks —
 *  master and all section keys in a single query. */
let cachedConfig: Promise<StudioConfig> | null = null;

/** Forget the cached read (the admin toggles call this after saving). */
export function resetStudioCache(): void {
  cachedConfig = null;
}

/**
 * Read the master + section switches. Everything OPEN when rows
 * are missing or unreadable — the owner's default. Never throws.
 */
export function getStudioConfig(supabase: SupabaseClient): Promise<StudioConfig> {
  if (!cachedConfig) {
    cachedConfig = (async () => {
      try {
        const keys = [CREATOR_STUDIO_CONFIG, ...STUDIO_SECTIONS.map((s) => studioSectionConfigKey(s.slug))];
        const { data, error } = await supabase
          .from("app_config")
          .select("key, value")
          .in("key", keys);
        if (error || !data) return ALL_OPEN;
        const byKey = new Map(data.map((r) => [r.key as string, r.value]));
        return {
          master: parseStudioValue(byKey.get(CREATOR_STUDIO_CONFIG)),
          sections: Object.fromEntries(
            STUDIO_SECTIONS.map((s) => [s.slug, parseStudioValue(byKey.get(studioSectionConfigKey(s.slug)))]),
          ),
        };
      } catch {
        return ALL_OPEN;
      }
    })();
  }
  return cachedConfig;
}

/**
 * Is the Creator Studio open (master switch)? OPEN when the row is
 * missing or unreadable — the owner's default. Never throws.
 */
export async function getStudioEnabled(supabase: SupabaseClient): Promise<boolean> {
  return (await getStudioConfig(supabase)).master;
}

export type StudioToggleState = {
  /** False only when the stored value explicitly hides the Studio. */
  enabled: boolean;
  /** True only when the seed row exists (the toggle can save). */
  seeded: boolean;
};

/** Read the master toggle for the Admin panel (enabled + whether it can save yet). */
export async function getStudioToggleState(
  supabase: SupabaseClient,
): Promise<StudioToggleState> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", CREATOR_STUDIO_CONFIG)
      .maybeSingle();
    if (error || !data) return { enabled: true, seeded: false };
    return { enabled: parseStudioValue(data.value), seeded: true };
  } catch {
    return { enabled: true, seeded: false };
  }
}

export type SetStudioEnabledResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

async function setToggleValue(
  supabase: SupabaseClient,
  key: string,
  enabled: boolean,
  setupMessage: string,
  failMessage: string,
): Promise<SetStudioEnabledResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: enabled ? "true" : "false", updated_at: new Date().toISOString() })
      .eq("key", key)
      .select("key");
    if (error) return { ok: false, seedMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return { ok: false, seedMissing: true, message: setupMessage };
    }
    resetStudioCache();
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : failMessage,
    };
  }
}

/** Save the master toggle (owner only, from the Admin panel). Only
 *  works once the seed row exists (supabase-creator-studio-toggle.sql). */
export function setStudioEnabled(
  supabase: SupabaseClient,
  enabled: boolean,
): Promise<SetStudioEnabledResult> {
  return setToggleValue(
    supabase,
    CREATOR_STUDIO_CONFIG,
    enabled,
    "The Creator Studio switch could not be saved — its app_config row is not set up yet. Run supabase-creator-studio-toggle.sql in the Supabase dashboard (SQL Editor), then try again.",
    "Could not save the Creator Studio switch.",
  );
}

/** Read every section toggle for the Admin panel (enabled + seeded, by slug). */
export async function getStudioSectionToggleStates(
  supabase: SupabaseClient,
): Promise<Record<string, StudioToggleState>> {
  const fallback = Object.fromEntries(
    STUDIO_SECTIONS.map((s) => [s.slug, { enabled: true, seeded: false }]),
  );
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", STUDIO_SECTIONS.map((s) => studioSectionConfigKey(s.slug)));
    if (error || !data) return fallback;
    const byKey = new Map(data.map((r) => [r.key as string, r.value]));
    return Object.fromEntries(
      STUDIO_SECTIONS.map((s) => {
        const key = studioSectionConfigKey(s.slug);
        return [
          s.slug,
          byKey.has(key)
            ? { enabled: parseStudioValue(byKey.get(key)), seeded: true }
            : { enabled: true, seeded: false },
        ];
      }),
    );
  } catch {
    return fallback;
  }
}

/** Save one section toggle (owner only, from the Admin panel). Only
 *  works once the seed row exists (supabase-studio-section-toggles.sql). */
export function setStudioSectionEnabled(
  supabase: SupabaseClient,
  slug: string,
  enabled: boolean,
): Promise<SetStudioEnabledResult> {
  return setToggleValue(
    supabase,
    studioSectionConfigKey(slug),
    enabled,
    "This section switch could not be saved — its app_config row is not set up yet. Run supabase-studio-section-toggles.sql in the Supabase dashboard (SQL Editor), then try again.",
    "Could not save the section switch.",
  );
}

/**
 * React hook: the master + section switches, null while the first
 * read is in flight. No Supabase config reads as all OPEN, matching
 * the default.
 */
export function useStudioConfig(): StudioConfig | null {
  const [config, setConfig] = useState<StudioConfig | null>(null);
  useEffect(() => {
    let alive = true;
    void loadSupabase().then((supabase) => {
      if (!supabase) {
        if (alive) setConfig(ALL_OPEN);
        return;
      }
      void getStudioConfig(supabase).then((v) => {
        if (alive) setConfig(v);
      });
    });
    return () => {
      alive = false;
    };
  }, []);
  return config;
}

/**
 * React hook: null while the first read is in flight, then true
 * (Studio open) or false (Studio hidden). No Supabase config reads
 * as OPEN, matching the default.
 */
export function useStudioEnabled(): boolean | null {
  const config = useStudioConfig();
  return config === null ? null : config.master;
}

/** Is the signed-in user the owner? Null while the session check is
 *  in flight. Shared by the access hooks below. */
function useIsOwner(): boolean | null {
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void loadSupabase().then((supabase) => {
      if (!supabase) {
        setIsOwner(false);
        return;
      }
      const check = (email: string | null | undefined) =>
        setIsOwner(Boolean(email) && email!.toLowerCase() === OWNER_EMAIL.toLowerCase());
      supabase.auth.getSession().then(({ data }) => check(data.session?.user?.email));
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        check(session?.user?.email);
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    });
    return () => unsubscribe?.();
  }, []);
  return isOwner;
}

/**
 * Who may see/use the Creator Studio right now: everyone while it
 * is open; only the signed-in owner while it is hidden (so he can
 * check it before opening it again). Null while either the toggle
 * read or — only when hidden — the session check is in flight.
 * Callers render Studio links/pages only on `true`, so nothing
 * Studio-shaped flashes on screen while hidden (same no-flash
 * pattern as PricingOnly and the header's signed-in tool links);
 * the tradeoff is Studio nav items pop in a moment after load in
 * the normal open state, like the signed-in links already do.
 */
export function useStudioAccess(): boolean | null {
  const enabled = useStudioEnabled();
  const isOwner = useIsOwner();
  if (enabled === true) return true;
  if (enabled === false) return isOwner;
  return null;
}

/**
 * Who may see/use one Studio section right now: everyone while the
 * master switch AND the section switch are open; only the signed-in
 * owner while either is hidden. Null while the reads are in flight
 * (callers render only on `true`, so a hidden section never flashes).
 * An unknown slug behaves like the master switch alone.
 */
export function useStudioSectionAccess(slug: string): boolean | null {
  const config = useStudioConfig();
  const isOwner = useIsOwner();
  if (config === null) return null;
  if (config.master && config.sections[slug] !== false) return true;
  return isOwner;
}

/**
 * Access for EVERY section at once (header/footer/panel link
 * filtering): a slug → visible map, or null while the reads are in
 * flight. The owner sees every section; everyone else sees a
 * section only while the master and that section are open.
 */
export function useStudioSectionsAccess(): Record<string, boolean> | null {
  const config = useStudioConfig();
  const isOwner = useIsOwner();
  if (config === null) return null;
  const allOpen = config.master && STUDIO_SECTIONS.every((s) => config.sections[s.slug] !== false);
  if (allOpen) return Object.fromEntries(STUDIO_SECTIONS.map((s) => [s.slug, true]));
  if (isOwner === null) return null;
  return Object.fromEntries(
    STUDIO_SECTIONS.map((s) => [
      s.slug,
      isOwner || (config.master && config.sections[s.slug] !== false),
    ]),
  );
}
