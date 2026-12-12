import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";

/**
 * Creator Studio show/hide switch (owner, voice call 2026-12-12
 * ~12:41): "Team IT Creator Studio সম্পূর্ণ অ্যাডমিন প্যানেলে হাইড
 * এবং ওপেন করার ব্যবস্থা করে দাও" — the owner can hide the ENTIRE
 * Team IT Creator Studio from the Admin panel (Overview tab) and
 * open it again later. Nothing is deleted; the institute side
 * (Team IT Center homepage, admissions, paid classes, certificate,
 * notice board) and the Creator Blog are untouched either way.
 * This switch is independent of the pricing toggle
 * (src/lib/pricingToggle.ts): pricing decides free-vs-paid while
 * the Studio is open; this decides whether the Studio exists on
 * the public site at all.
 *
 * The switch lives in public.app_config as `creator_studio_enabled`
 * ('true' = open, 'false' = hidden), same pattern as the pricing
 * toggle and the CSVGen Pro link:
 *  * reads — app_config public reads are an ALLOWLIST since the
 *    2026-12-11 security fixes, so supabase-creator-studio-toggle.sql
 *    adds a small extra public-read policy for this key (and the
 *    pricing/banner toggle keys, which were missing from the
 *    allowlist);
 *  * writes — the live "Owner can update app config" policy lets
 *    the owner update it once the seed row exists.
 *
 * DEFAULT IS OPEN (opposite of the pricing toggle): a missing row,
 * an unreadable table, or no Supabase config all read as OPEN, so
 * the site behaves exactly as today until the owner explicitly
 * hides the Studio. Only an explicit false/0/off/no hides it. The
 * admin switch shows a setup-needed message until the seed row
 * exists, exactly like the other app_config editors.
 *
 * OWNER BYPASS: while hidden, the owner (signed in as
 * teamitcenter26@gmail.com) still sees the Studio nav links and
 * can open every Studio page to check it — see useStudioAccess().
 */

export const CREATOR_STUDIO_CONFIG = "creator_studio_enabled";

/** Only these stored values hide the Studio; everything else
 *  (including a missing row) means OPEN. */
function parseStudioValue(value: unknown): boolean {
  return !["false", "0", "off", "no"].includes(String(value ?? "").trim().toLowerCase());
}

/** One read per page load, shared by every component that asks. */
let cachedStudio: Promise<boolean> | null = null;

/** Forget the cached read (the admin toggle calls this after saving). */
export function resetStudioCache(): void {
  cachedStudio = null;
}

/**
 * Is the Creator Studio open? OPEN when the row is missing or
 * unreadable — the owner's default. Never throws.
 */
export function getStudioEnabled(supabase: SupabaseClient): Promise<boolean> {
  if (!cachedStudio) {
    cachedStudio = (async () => {
      try {
        const { data, error } = await supabase
          .from("app_config")
          .select("value")
          .eq("key", CREATOR_STUDIO_CONFIG)
          .maybeSingle();
        if (error || !data) return true;
        return parseStudioValue(data.value);
      } catch {
        return true;
      }
    })();
  }
  return cachedStudio;
}

export type StudioToggleState = {
  /** False only when the stored value explicitly hides the Studio. */
  enabled: boolean;
  /** True only when the seed row exists (the toggle can save). */
  seeded: boolean;
};

/** Read the toggle for the Admin panel (enabled + whether it can save yet). */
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

/** Save the toggle (owner only, from the Admin panel). Only works
 *  once the seed row exists (supabase-creator-studio-toggle.sql). */
export async function setStudioEnabled(
  supabase: SupabaseClient,
  enabled: boolean,
): Promise<SetStudioEnabledResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: enabled ? "true" : "false", updated_at: new Date().toISOString() })
      .eq("key", CREATOR_STUDIO_CONFIG)
      .select("key");
    if (error) return { ok: false, seedMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The Creator Studio switch could not be saved — its app_config row is not set up yet. Run supabase-creator-studio-toggle.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    resetStudioCache();
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the Creator Studio switch.",
    };
  }
}

/**
 * React hook: null while the first read is in flight, then true
 * (Studio open) or false (Studio hidden). No Supabase config reads
 * as OPEN, matching the default.
 */
export function useStudioEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();
    if (!supabase) {
      setEnabled(true);
      return;
    }
    void getStudioEnabled(supabase).then((v) => {
      if (alive) setEnabled(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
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
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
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
    return () => listener.subscription.unsubscribe();
  }, []);
  if (enabled === true) return true;
  if (enabled === false) return isOwner;
  return null;
}
