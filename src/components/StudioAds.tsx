"use client";

import { AdsterraBanner300, AdsterraBanner728, AdsterraNativeBanner } from "@/components/AdsterraAds";
import { useLanguage } from "@/lib/language";

/**
 * Adsterra ads inside Creator Studio panels (owner, voice call
 * 2026-12-12): with the pricing system OFF the Studio tools are
 * free for signed-in users and ads carry the revenue, so every
 * Studio panel carries the same two units already live on the
 * Creator Blog (NativeBanner_1 + Banner 728x90 — see
 * AdsterraAds.tsx; no new unit codes).
 *
 * The 300x250 rectangle (unit 300x250_1, added 2026-12-12)
 * runs below the native unit on Studio pages: the 728x90 gets no
 * fill in Bangladesh, the rectangle is the placement expected to
 * fill there. At most one rectangle per page.
 *
 * Placement rules (account safety — Adsterra bans invalid-click
 * inducement, and the owner ordered only good ads):
 *  * the native unit appears at most ONCE per page (its container
 *    id is a singleton); the banner uses Adsterra's JS async queue,
 *    so extra banner placements (blog in-article) each get their
 *    own container — see AdsterraAds.tsx;
 *  * ads sit in their own clearly labelled block, never overlapping
 *    buttons/controls and never disguised as tool UI;
 *  * NO ads on institute pages (homepage, admissions, paid
 *    classes, certificate) and none in the Admin panel — these
 *    wrappers are only imported by Creator Studio routes and the
 *    contributor dashboard.
 */

function AdLabel() {
  const { t } = useLanguage();
  return (
    <p className="mb-1 text-center text-[11px] font-medium uppercase tracking-wider text-slate-400">
      {t("ads.label")}
    </p>
  );
}

/** Banner 728x90 in its own block (scales down on mobile; the
 *  component renders its own "Advertisement" label and collapses
 *  if the placement gets no fill). */
export function StudioAdBanner({ className = "" }: { className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[760px] px-4 ${className}`}>
      <AdsterraBanner728 />
    </div>
  );
}

/** Native Banner in its own labelled block. */
export function StudioAdNative({ className = "" }: { className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[760px] px-4 ${className}`}>
      <AdLabel />
      <AdsterraNativeBanner />
    </div>
  );
}

/**
 * Big prominent placement for Video Studio (owner, 2026-12-12: a
 * large ad contributors see when they enter Video Studio, since
 * the tool is free). Both units stacked in one clearly labelled
 * block at the top of the page — prominent and honest, never
 * covering the studio controls and never a click trap.
 */
export function StudioAdBig({ className = "" }: { className?: string }) {
  return (
    <div
      className={`mx-auto w-full max-w-[820px] rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm ${className}`}
    >
      <AdLabel />
      <AdsterraBanner728 showLabel={false} />
      <div className="mt-4">
        <AdsterraNativeBanner />
      </div>
    </div>
  );
}

/** Banner 300x250 in its own block (centred, max 300px; renders
 *  its own "Advertisement" label and collapses if unfilled). */
export function StudioAdRectangle({ className = "" }: { className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[760px] px-4 ${className}`}>
      <AdsterraBanner300 />
    </div>
  );
}
