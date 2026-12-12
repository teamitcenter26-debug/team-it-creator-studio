import type { Metadata } from "next";
import { Suspense } from "react";
import StockMarketGoClient from "./StockMarketGoClient";
import { StudioGate } from "@/components/StudioGate";

/**
 * All Stock Market interstitial (owner, 2026-12-12): our own page
 * between the header "All Stock Market" menu and the external
 * marketplace, carrying the Creator Studio ads. Utility page only —
 * noindex, never in the sitemap.
 */
export const metadata: Metadata = {
  title: "All Stock Market | Team IT Creator Studio",
  robots: { index: false, follow: false },
};

export default function StockMarketGoPage() {
  return (
    <StudioGate section="all-stock-market">
    <Suspense fallback={null}>
      <StockMarketGoClient />
    </Suspense>
    </StudioGate>
  );
}
