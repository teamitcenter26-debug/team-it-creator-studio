"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { useLanguage } from "@/lib/language";
import { usePricingEnabled } from "@/lib/pricingToggle";

/**
 * Pricing visibility helpers (owner, voice call 2026-12-12): while
 * the pricing system is OFF (the default), pricing/plan/payment/
 * referral UI is hidden from regular users and the Creator Studio
 * tools are free with ads instead. Turning the admin toggle ON
 * brings everything back exactly as before — nothing is deleted.
 *
 * Both helpers render nothing while the first toggle read is in
 * flight, so pricing UI never flashes on screen in the OFF model.
 */

/** Render children only while the pricing system is ON. */
export function PricingOnly({ children }: { children: ReactNode }) {
  const pricingEnabled = usePricingEnabled();
  if (pricingEnabled !== true) return null;
  return <>{children}</>;
}

/**
 * Route guard for /pricing and /pay: while pricing is OFF a direct
 * visit shows a plain "not available" state (tools are free now)
 * instead of prices or the payment form. While ON, the page renders
 * exactly as before.
 */
export function PricingGate({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const pricingEnabled = usePricingEnabled();

  if (pricingEnabled === null) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">{t("toolgate.checking")}</p>
      </section>
    );
  }

  if (!pricingEnabled) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading
            align="left"
            eyebrow={t("pricingOff.eyebrow")}
            title={t("pricingOff.title")}
            description={t("pricingOff.desc")}
          />
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">{t("pricingOff.freeNow")}</p>
            <Link
              href="/creator-studio"
              className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark"
            >
              {t("pricingOff.openStudio")}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
