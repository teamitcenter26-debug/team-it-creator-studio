import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSupabase } from "@/lib/supabase/lazy";

/**
 * Pricing system toggle (owner, voice call 2026-12-12): the whole
 * pricing/plan/payment/referral system can be switched OFF from the
 * Admin panel (Plan & Payment tab) and switched back ON later —
 * nothing is deleted, and turning it ON restores today's behaviour
 * exactly. While OFF, Creator Studio tools are unlocked for every
 * signed-in user (no plan gate, no daily caps) and monetised by
 * Adsterra ads instead; the institute side (admissions, paid
 * classes, certificate) is untouched either way.
 *
 * ADS COUPLING (owner, voice call 2026-12-12 ~16:16): this one
 * switch controls both sides — pricing OFF = tools free + ads
 * show; pricing ON = everything paid + NO ads anywhere (tool
 * entry overlay, Creator Blog placements, /stock-market/go
 * interstitial). The ad components read this toggle through
 * usePricingEnabled() and render only while it is OFF
 * (src/components/AdsterraAds.tsx, src/components/StudioAds.tsx).
 *
 * The switch lives in public.app_config as `pricing_system_enabled`
 * ('true' = ON, anything else = OFF), following the same pattern as
 * the CSVGen Pro link (src/lib/csvgenLink.ts):
 *  * reads — the live "Anyone can view public app config" policy lets
 *    everyone read this key (it is not one of the secret keys);
 *  * writes — the live "Owner can update app config" policy lets the
 *    owner update it once the seed row exists
 *    (supabase-pricing-toggle.sql, owner approval required to run).
 *
 * DEFAULT IS OFF (owner order): a missing row, an unreadable table,
 * or no Supabase config at all all read as OFF, so the site behaves
 * in the new free+ads model even before the SQL seed runs. The
 * admin toggle then shows a setup-needed message until the row
 * exists, exactly like the other app_config editors.
 */

export const PRICING_SYSTEM_CONFIG = "pricing_system_enabled";

/** Only these stored values mean ON; everything else (incl. missing) is OFF. */
function parsePricingValue(value: unknown): boolean {
  return ["true", "1", "on", "yes"].includes(String(value ?? "").trim().toLowerCase());
}

/** One read per page load, shared by every component that asks. */
let cachedPricing: Promise<boolean> | null = null;

/**
 * Server-rendered first value (speed fix, owner order
 * 2026-12-18): the root layout reads the toggle on the server
 * (cached 60s, src/lib/pricingServer.ts) and seeds it here
 * before page components render, so ads and gates know the
 * state on the first paint instead of waiting for a client
 * Supabase read. The hook still re-reads client-side, so an
 * admin toggle flip is picked up on the next page load.
 */
let seededPricing: boolean | null = null;

export function seedPricingEnabled(value: boolean | null): void {
  if (seededPricing === null && value !== null) seededPricing = value;
}

/** Forget the cached read (the admin toggle calls this after saving). */
export function resetPricingCache(): void {
  cachedPricing = null;
  seededPricing = null;
}

/**
 * Is the pricing system ON? A missing row reads OFF (owner
 * default). A read ERROR must not stick (audit 2026-12-17, M1):
 * the failure is not cached, so the next call retries instead
 * of treating a transient hiccup as OFF for the whole session.
 * Access enforcement itself lives in middleware + RLS.
 */
export function getPricingEnabled(supabase: SupabaseClient): Promise<boolean> {
  if (!cachedPricing) {
    cachedPricing = (async () => {
      try {
        const { data, error } = await supabase
          .from("app_config")
          .select("value")
          .eq("key", PRICING_SYSTEM_CONFIG)
          .maybeSingle();
        if (error) {
          cachedPricing = null;
          return false;
        }
        if (!data) return false;
        return parsePricingValue(data.value);
      } catch {
        cachedPricing = null;
        return false;
      }
    })();
  }
  return cachedPricing;
}

export type PricingToggleState = {
  /** True only when the stored value explicitly means ON. */
  enabled: boolean;
  /** True only when the seed row exists (the toggle can save). */
  seeded: boolean;
};

/** Read the toggle for the Admin panel (enabled + whether it can save yet). */
export async function getPricingToggleState(
  supabase: SupabaseClient,
): Promise<PricingToggleState> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", PRICING_SYSTEM_CONFIG)
      .maybeSingle();
    if (error || !data) return { enabled: false, seeded: false };
    return { enabled: parsePricingValue(data.value), seeded: true };
  } catch {
    return { enabled: false, seeded: false };
  }
}

export type SetPricingEnabledResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the toggle (owner only, from the Admin panel). Only works
 *  once the seed row exists (supabase-pricing-toggle.sql). */
export async function setPricingEnabled(
  supabase: SupabaseClient,
  enabled: boolean,
): Promise<SetPricingEnabledResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: enabled ? "true" : "false", updated_at: new Date().toISOString() })
      .eq("key", PRICING_SYSTEM_CONFIG)
      .select("key");
    if (error) return { ok: false, seedMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The pricing system switch could not be saved — its app_config row is not set up yet. Run supabase-pricing-toggle.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    resetPricingCache();
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the pricing system switch.",
    };
  }
}

/**
 * React hook: null while the first read is in flight, then true
 * (pricing ON, today's behaviour) or false (pricing OFF, free+ads
 * model). No Supabase config reads as OFF, matching the default.
 */
export function usePricingEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(() => seededPricing);
  useEffect(() => {
    let alive = true;
    void loadSupabase().then((supabase) => {
      if (!supabase) {
        if (alive) setEnabled(false);
        return;
      }
      void getPricingEnabled(supabase).then((v) => {
        if (alive) setEnabled(v);
      });
    });
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
}
