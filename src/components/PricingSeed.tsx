"use client";

import { seedPricingEnabled } from "@/lib/pricingToggle";

/**
 * Seeds the server-read pricing toggle into
 * usePricingEnabled() before page components render (speed
 * fix, owner order 2026-12-18). Rendered first inside the
 * root layout's body: React renders it before the page tree
 * below it, so the seed is in place when ad components and
 * gates read the hook on their first render. Renders
 * nothing visible.
 */
export default function PricingSeed({ value }: { value: boolean | null }) {
  seedPricingEnabled(value);
  return null;
}
