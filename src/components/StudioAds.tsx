"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdsterraBanner160x600, AdsterraBanner300, AdsterraBanner728, AdsterraNativeBanner, hasPaintedCreative } from "@/components/AdsterraAds";
import { useLanguage } from "@/lib/language";
import { usePricingEnabled } from "@/lib/pricingToggle";

/**
 * ADS PLACEMENT RULE (owner, 2026-12-18): advertisements run
 * ONLY on the two US-server panels — Creator Blog (/blog) and
 * Free Design Download (/free-design-downloads). Students use
 * the Studio/institute areas, so no ads there at all: no
 * rails, no banners, no entry overlay. This supersedes the
 * 2026-12-12 model (Studio tools free WITH ads). The Studio
 * ad components below are kept intact behind this flag so the
 * owner can restore them with one change if he reverses.
 */
const STUDIO_ADS_ENABLED = false;

/**
 * Adsterra ads inside Creator Studio panels (owner, voice call
 * 2026-12-12): with the pricing system OFF the Studio tools are
 * free for signed-in users and ads carry the revenue, so every
 * Studio panel carries the same two units already live on the
 * Creator Blog (NativeBanner_1 + Banner 728x90 — see
 * AdsterraAds.tsx; no new unit codes).
 *
 * PLACEMENT CHANGE (owner, voice call 2026-12-12 ~15:38): the
 * in-page banner/native/rectangle blocks changed how the
 * dashboard and tool panels look, which he does not want. Ads
 * now appear only as an entry overlay (StudioEntryAd below):
 * when a customer opens a tool page the ad shows, they close it
 * with the ✕, and then use the tool — the pages themselves look
 * exactly as they did before ads. The in-page wrappers
 * (StudioAdBanner/Native/Rectangle) remain only for the
 * /stock-market/go interstitial page, whose whole purpose is the
 * ad stop. Creator Blog placements are untouched.
 *
 * THREE-STEP ENTRY SEQUENCE (owner, voice call 2026-12-12
 * ~16:33; mandatory-view reversal 2026-12-18): the entry
 * overlay shows three ads one after another — NativeBanner_1,
 * then 728x90, then 300x250. The visitor presses the ✕ three
 * times (once per ad) and then enters the tool. Since
 * 2026-12-18 the ✕ on each step stays LOCKED until that
 * step's ad has actually painted and been shown for
 * ENTRY_AD_MIN_VIEW_MS — an instant close registered no
 * impression. Once unlocked, ✕ / backdrop / Escape move to
 * the next ad (never a click on the ad itself). A step whose
 * ad does not fill auto-advances after a few seconds so
 * nobody is stuck on an empty box.
 *
 * The 300x250 rectangle (unit 300x250_1, added 2026-12-12)
 * runs on the interstitial and blog: the 728x90 gets no fill in
 * Bangladesh, the rectangle is the placement expected to fill
 * there. At most one rectangle per page.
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
 *
 * PRICING GATE (owner, voice call 2026-12-12 ~16:16): one switch
 * controls both — pricing OFF = tools free + ads show; pricing
 * ON = everything paid + NO ads. Every wrapper below (and the
 * entry overlay) renders only while pricing is confirmed OFF, so
 * when the owner turns pricing ON the tool pages, the blog and
 * the /stock-market/go interstitial carry no ad markup at all —
 * no overlay, no labelled block, no empty wrapper or gap. The
 * underlying units in AdsterraAds.tsx carry the same gate, so
 * the blog's direct placements are covered too.
 */

/**
 * Sticky side-rail ads for Creator Studio tool pages (owner,
 * 2026-12-13: "শুধুমাত্র Team IT Creator Studio প্যানেলে ওদের মতো"
 * — the removeailabel.com layout: tall sticky ads in reserved
 * columns on both sides of the tool, visible while scrolling,
 * tool UI itself untouched). Rails appear only on wide screens
 * (>=1400px, like the reference site's >=1366px); below that the
 * page is exactly as before. Left rail: the 160x600 skyscraper
 * unit. Right rail: the 300x250 rectangle in a 300px column (the
 * skyscraper's iframe code is single-instance per page; when
 * AdSense approval lands, both rails swap to AdSense vertical
 * units in the same columns). Pricing gate applies: pricing ON
 * renders the children alone, no rail markup.
 */
export function StudioAdRails({ children }: { children: ReactNode }) {
  const pricingEnabled = usePricingEnabled();
  if (!STUDIO_ADS_ENABLED || pricingEnabled !== false) return <>{children}</>;
  return (
    <div className="mx-auto flex w-full max-w-[1920px] items-start justify-center gap-3 px-2">
      <aside className="sticky top-32 hidden w-[160px] shrink-0 min-[1400px]:block" aria-label="Advertisement">
        <AdsterraBanner160x600 />
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
      <aside className="sticky top-32 hidden w-[300px] shrink-0 min-[1400px]:block" aria-label="Advertisement">
        <AdsterraBanner300 />
      </aside>
    </div>
  );
}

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
 *  if the placement gets no fill). Pricing ON → renders nothing. */
export function StudioAdBanner({ className = "" }: { className?: string }) {
  const pricingEnabled = usePricingEnabled();
  if (!STUDIO_ADS_ENABLED || pricingEnabled !== false) return null;
  return (
    <div className={`mx-auto w-full max-w-[760px] px-4 ${className}`}>
      <AdsterraBanner728 />
    </div>
  );
}

/** Native Banner in its own labelled block. Pricing ON → nothing. */
export function StudioAdNative({ className = "" }: { className?: string }) {
  const pricingEnabled = usePricingEnabled();
  if (!STUDIO_ADS_ENABLED || pricingEnabled !== false) return null;
  return (
    <div className={`mx-auto w-full max-w-[760px] px-4 ${className}`}>
      <AdLabel />
      <AdsterraNativeBanner />
    </div>
  );
}

/**
 * Big prominent placement — both units stacked in one clearly
 * labelled block. Kept for reuse; the StudioEntryAd overlay
 * showed this block until 2026-12-12 ~16:33, when the owner
 * ordered the three-step entry sequence (728x90 → 300x250 →
 * NativeBanner_1) instead.
 */
export function StudioAdBig({ className = "" }: { className?: string }) {
  const pricingEnabled = usePricingEnabled();
  if (!STUDIO_ADS_ENABLED || pricingEnabled !== false) return null;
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

/**
 * Entry ad gate for Studio tool pages (owner, voice call
 * 2026-12-12 ~15:38; three-step sequence owner, 2026-12-12
 * ~16:33): when a customer opens a tool, the ads appear
 * automatically in an overlay — three ads one after another
 * (step 1: NativeBanner_1, step 2: Banner 300x250, step 3:
 * Banner 728x90; reordered 2026-12-18 by fill research —
 * Native fills best, 300x250 fills in Bangladesh, 728x90
 * last for abroad fill). The visitor presses the ✕ on each ad and
 * after the third ✕ enters the tool panel. The tool pages
 * themselves carry no in-page ads, so their look is unchanged.
 *
 * Honest-placement rules (Adsterra bans click traps and
 * inducement):
 *  * the ✕ close button is visible from the first moment of
 *    every step and is a real button — it unlocks once the
 *    ad has painted and been shown for the mandatory view
 *    time (owner, 2026-12-18), showing its countdown while
 *    locked; never hidden, never a fake button, and clicking
 *    it never clicks the ad itself;
 *  * every step is clearly labelled "Advertisement" with its
 *    step indicator ("Ad 1 of 3" …), so the visitor always
 *    knows where they are in the sequence;
 *  * clicking the backdrop or pressing Escape behaves
 *    exactly like the ✕ (owner, 2026-12-18: outside clicks
 *    must not bypass an unshown ad);
 *  * if a step's ad does not fill within a few seconds the
 *    sequence auto-advances to the next step, and if no step
 *    fills the overlay dismisses itself entirely — an unfilled
 *    ad never blocks the tool;
 *  * shown once per tool-page entry (per page load; no cookies
 *    or storage — finishing the sequence simply reveals the
 *    tool).
 *
 * Rendered inside StudioGate on each tool page, so a hidden
 * section shows its unavailable state with no ad at all.
 *
 * PRICING GATE (owner, 2026-12-12 ~16:16): the overlay exists
 * only in the free model. While pricing is ON (or the toggle
 * read is still in flight) it never renders — no overlay, no
 * scroll lock, the tool is simply there. While pricing is OFF
 * the three-step sequence runs.
 */
const ENTRY_AD_TOTAL_STEPS = 3;
const ENTRY_AD_UNFILLED_MS = 20000;
/** How long a painted ad must stay on screen before the ✕
 *  unlocks (owner, 2026-12-18 mandatory view). */
const ENTRY_AD_MIN_VIEW_MS = 5000;

export function StudioEntryAd() {
  const { t } = useLanguage();
  const pricingEnabled = usePricingEnabled();
  const [open, setOpen] = useState(true);
  const [step, setStep] = useState(0);
  const [filled, setFilled] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(ENTRY_AD_UNFILLED_MS / 1000));
  const [viewLeft, setViewLeft] = useState(Math.ceil(ENTRY_AD_MIN_VIEW_MS / 1000));
  const canAdvance = filled && viewLeft <= 0;
  const canAdvanceRef = useRef(false);
  canAdvanceRef.current = canAdvance;
  const contentRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const show = STUDIO_ADS_ENABLED && open && pricingEnabled === false;

  // Move to the next ad; after the last ad the overlay closes
  // and the tool is usable. Visitor-triggered advances (✕,
  // backdrop, Escape) are refused until the step's ad has
  // painted AND its mandatory view time has elapsed (owner,
  // 2026-12-18). The unfilled auto-advance passes force=true
  // so an ad that never paints cannot trap the visitor.
  const advance = (force = false) => {
    if (!force && !canAdvanceRef.current) return;
    setFilled(false);
    setSecondsLeft(Math.ceil(ENTRY_AD_UNFILLED_MS / 1000));
    setViewLeft(Math.ceil(ENTRY_AD_MIN_VIEW_MS / 1000));
    if (step >= ENTRY_AD_TOTAL_STEPS - 1) {
      setOpen(false);
    } else {
      setStep(step + 1);
    }
  };

  // Lock page scroll while the overlay is up.
  useEffect(() => {
    if (!show) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") advance();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
    // advance() reads the current step, so re-bind per step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, step]);

  // Focus the ✕ the moment it unlocks, so keyboard users can
  // advance without hunting for it (it is disabled, hence
  // unfocusable, during the mandatory view).
  useEffect(() => {
    if (show && canAdvance) closeRef.current?.focus();
  }, [show, canAdvance]);

  // Per-step paint watch + mandatory-view countdown (owner,
  // 2026-12-18). The step counts as filled only once a
  // creative has visibly PAINTED (hasPaintedCreative, double
  // animation-frame confirmed, same rule as the download
  // gate); then ENTRY_AD_MIN_VIEW_MS of viewing must elapse
  // before the ✕ unlocks. If the ad never paints, the step
  // auto-advances at ENTRY_AD_UNFILLED_MS; after the last
  // unfilled step the overlay dismisses itself.
  useEffect(() => {
    if (!show) return;
    const startedAt = performance.now();
    setFilled(false);
    setSecondsLeft(Math.ceil(ENTRY_AD_UNFILLED_MS / 1000));
    setViewLeft(Math.ceil(ENTRY_AD_MIN_VIEW_MS / 1000));
    let filledNow = false;
    let paintedAt = 0;
    let paintConfirming = false;
    let rafOuter = 0;
    let rafInner = 0;
    const tick = () => {
      const el = contentRef.current;
      if (!filledNow && !paintConfirming && el && hasPaintedCreative(el, startedAt)) {
        paintConfirming = true;
        rafOuter = requestAnimationFrame(() => {
          rafInner = requestAnimationFrame(() => {
            const elNow = contentRef.current;
            if (elNow && hasPaintedCreative(elNow, startedAt)) {
              filledNow = true;
              paintedAt = performance.now();
              setFilled(true);
            } else {
              paintConfirming = false;
            }
          });
        });
      }
      if (!filledNow) {
        const remaining = ENTRY_AD_UNFILLED_MS - (performance.now() - startedAt);
        setSecondsLeft(Math.max(0, Math.ceil(remaining / 1000)));
        if (remaining <= 0) {
          advance(true);
          return;
        }
      } else {
        const viewRemaining = ENTRY_AD_MIN_VIEW_MS - (performance.now() - paintedAt);
        setViewLeft(Math.max(0, Math.ceil(viewRemaining / 1000)));
      }
    };
    const interval = setInterval(tick, 250);
    tick();
    return () => {
      clearInterval(interval);
      cancelAnimationFrame(rafOuter);
      cancelAnimationFrame(rafInner);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, step]);

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("ads.label")}
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-900/70 px-3 py-6 sm:items-center"
      onClick={() => advance()}
    >
      <div
        className="relative w-full max-w-[860px]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          disabled={!canAdvance}
          onClick={() => advance()}
          aria-label={t("ads.close")}
          className="absolute -top-3 right-0 z-10 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-lg ring-1 ring-slate-200 transition enabled:hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M1 1l12 12M13 1L1 13"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          {canAdvance
            ? t("ads.close")
            : t("ads.closeIn", { seconds: filled ? viewLeft : secondsLeft })}
        </button>
        <div ref={contentRef} className="pt-8">
          <div
            key={step}
            className="mx-auto flex min-h-[200px] w-full max-w-[820px] flex-col justify-center rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm"
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {t("ads.label")}
              </p>
              <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <span aria-hidden="true" className="flex items-center gap-1">
                  {Array.from({ length: ENTRY_AD_TOTAL_STEPS }, (_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-1.5 rounded-full ${
                        i === step ? "bg-slate-500" : "bg-slate-200"
                      }`}
                    />
                  ))}
                </span>
                {t("ads.step", { step: step + 1, total: ENTRY_AD_TOTAL_STEPS })}
              </p>
            </div>
            <p className="mb-2 text-center text-xs font-medium text-slate-500" role="status">
              {filled
                ? viewLeft > 0
                  ? t("ads.viewWait", { seconds: viewLeft })
                  : t("ads.ready")
                : t("ads.wait", { seconds: secondsLeft })}
            </p>
            {step === 0 ? (
              <AdsterraNativeBanner />
            ) : step === 1 ? (
              <AdsterraBanner300 showLabel={false} />
            ) : (
              <AdsterraBanner728 showLabel={false} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Banner 300x250 in its own block (centred, max 300px; renders
 *  its own "Advertisement" label and collapses if unfilled).
 *  Pricing ON → renders nothing. */
export function StudioAdRectangle({ className = "" }: { className?: string }) {
  const pricingEnabled = usePricingEnabled();
  if (!STUDIO_ADS_ENABLED || pricingEnabled !== false) return null;
  return (
    <div className={`mx-auto w-full max-w-[760px] px-4 ${className}`}>
      <AdsterraBanner300 />
    </div>
  );
}
