"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { useLanguage } from "@/lib/language";
import { useStudioAccess, useStudioSectionAccess } from "@/lib/studioToggle";

/**
 * Creator Studio visibility helpers (owner, voice call 2026-12-12
 * ~12:41 master switch; ~13:04 per-section switches): while the
 * Studio — or one section of it — is hidden from the Admin panel
 * (Overview tab), its nav links, footer links and pages disappear
 * for everyone except the signed-in owner, who keeps full access
 * to check it. The institute side and the Creator Blog are never
 * touched. Opening a switch brings everything back exactly as
 * before — nothing is deleted.
 *
 * Both helpers render nothing Studio-shaped while the toggle read
 * is in flight, so Studio links never flash on screen while hidden
 * (same pattern as PricingOnly in PricingGate.tsx).
 */

/**
 * Render children only while the Studio is open (or for the owner).
 * With `section`, only while that section is open too (master AND
 * section switch) — used for per-tool links/cards.
 */
export function StudioOnly({
  children,
  section,
}: {
  children: ReactNode;
  section?: string;
}) {
  const masterAccess = useStudioAccess();
  const sectionAccess = useStudioSectionAccess(section ?? "");
  const access = section ? sectionAccess : masterAccess;
  if (access !== true) return null;
  return <>{children}</>;
}

/**
 * Route guard for Studio pages (/creator-studio, the tools,
 * /features, /pricing, /pay, /stock-market/go): while the Studio
 * is hidden a direct visit shows a plain bilingual "currently
 * unavailable" state with a link back home — no tool UI, no ads.
 * With `section` (the tool pages), hiding that one section in the
 * Admin panel shows the same state for that page only. The
 * signed-in owner passes through. While open, the page renders
 * exactly as before.
 */
export function StudioGate({
  children,
  section,
}: {
  children: ReactNode;
  section?: string;
}) {
  const { t } = useLanguage();
  const masterAccess = useStudioAccess();
  const sectionAccess = useStudioSectionAccess(section ?? "");
  const access = section ? sectionAccess : masterAccess;

  if (access === null) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">{t("studioOff.checking")}</p>
      </section>
    );
  }

  if (!access) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading
            align="left"
            eyebrow={t("studioOff.eyebrow")}
            title={t("studioOff.title")}
            description={t("studioOff.desc")}
          />
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">{t("studioOff.instituteOpen")}</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark"
            >
              {t("studioOff.backHome")}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
