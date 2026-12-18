import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

/**
 * Server-side read of the pricing toggle (speed fix, owner
 * order 2026-12-18). The root layout seeds this value into
 * usePricingEnabled() so ad components and gates render with
 * the correct state on the first paint instead of waiting for
 * a client Supabase round trip (which left the first seconds
 * ad-light and showed loading states).
 *
 * Mirrors src/lib/pricingToggle.ts: the switch lives in
 * public.app_config as `pricing_system_enabled`; only
 * 'true'/'1'/'on'/'yes' mean ON; a missing row reads OFF
 * (owner default). A read FAILURE returns null here (not
 * OFF) so the client hook falls back to its own live read
 * instead of trusting a guess. Cached 60s — an admin toggle
 * flip reaches new page loads within about a minute, and
 * the client hook still re-reads on every load.
 */
async function readPricingEnabled(): Promise<boolean | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const supabase = createClient(url, key);
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", "pricing_system_enabled")
      .maybeSingle();
    if (error) return null;
    if (!data) return false;
    return ["true", "1", "on", "yes"].includes(
      String(data.value ?? "").trim().toLowerCase(),
    );
  } catch {
    return null;
  }
}

export const getPricingEnabledServer = unstable_cache(
  readPricingEnabled,
  ["pricing-enabled-server-v1"],
  { revalidate: 60, tags: ["pricing"] },
);
