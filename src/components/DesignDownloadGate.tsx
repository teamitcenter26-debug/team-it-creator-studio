"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AdsterraBanner300,
  AdsterraBanner728,
  AdsterraNativeBanner,
  NATIVE_CONTAINER_ID,
  hasPaintedCreative,
  setDesignGateOpen,
  setNativeGateTarget,
  useNativeGateHeight,
  useNativePageInstance,
} from "@/components/AdsterraAds";
import { useLanguage } from "@/lib/language";
import { usePricingEnabled } from "@/lib/pricingToggle";

/**
 * Free Design Download gate (owner, voice call 2026-12-12
 * ~16:45; mandatory-view reversal 2026-12-18): Download
 * click → three-step ad sequence (NativeBanner_1 → 300x250 →
 * 728x90; reordered 2026-12-18 by fill research — see
 * STEP_MIN_HEIGHT) →
 * 300x250) → accept the owner's license → the clean file
 * downloads. The file itself is only served by
 * /api/design-download with the short-lived token issued
 * after license acceptance.
 *
 * Mandatory ad view (owner, 2026-12-18: "সে ক্লোজই করতে
 * পারবে না। ক্লোজ বাটন থাকবে ঠিক আছে। ওই বাটনে ক্লিক
 * করলে অ্যাড পেজে ঢুকিয়ে দেবে। তাহলে আমাদের ইম্প্রেশন
 * বাড়বে।"): the ✕ stays visible but stays LOCKED until
 * the step's ad has actually PAINTED and been shown for
 * MIN_VIEW_MS — a click before paint registered no
 * impression, which is the leak the owner spotted. Once
 * unlocked, ✕ / backdrop / Escape advance to the next ad
 * step (never a click on the ad itself — no fake clicks).
 * A step whose ad never paints still auto-advances at
 * UNFILLED_MS so nobody is stuck on an empty box.
 *
 * Pricing gate (owner, 2026-12-12 ~16:16): while pricing is ON
 * there are no ads and no free download — the gate shows the
 * paid state instead, exactly like the tools.
 */

const TOTAL_STEPS = 3;
const UNFILLED_MS = 12000;
/** How long a painted ad must stay on screen before the ✕
 *  unlocks (owner, 2026-12-18 mandatory view). */
const MIN_VIEW_MS = 5000;
/** Reserved stage height per step while its ad loads, so the
 *  step box never shows as an unexplained blank white area.
 *  Step order (owner, 2026-12-18 fill research): Native →
 *  300x250 → 728x90. Adsterra stats 2026-12-12–18 showed the
 *  728 unit nearly never fills for our (mostly Bangladesh)
 *  traffic while Native fills best and 300x250 fills in
 *  Bangladesh; 728 stays last for abroad fill. A second
 *  Native unit is not available (Adsterra support, 2026-12-12). */
const STEP_MIN_HEIGHT = [140, 270, 110];

type Phase = "idle" | "ads" | "license" | "preparing" | "paid";

export default function DesignDownloadGate({ slug, title, transparentPng = false }: { slug: string; title: string; transparentPng?: boolean }) {
  const { t } = useLanguage();
  const pricingEnabled = usePricingEnabled();
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [stepFilled, setStepFilled] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(UNFILLED_MS / 1000));
  // Mandatory-view countdown: seconds of required viewing
  // left after the ad paints. The ✕ unlocks at 0.
  const [viewLeft, setViewLeft] = useState(Math.ceil(MIN_VIEW_MS / 1000));
  const canAdvance = stepFilled && viewLeft <= 0;
  const canAdvanceRef = useRef(false);
  canAdvanceRef.current = canAdvance;
  const [agreed, setAgreed] = useState(false);
  const [format, setFormat] = useState<"png" | "jpg">(transparentPng ? "png" : "jpg");
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const nativeTargetRef = useRef<HTMLDivElement>(null);
  // Step 1 shows the PAGE slot's Native creative, repositioned
  // over the gate stage with CSS (see AdsterraAds arbitration
  // note): a gate-owned second Native mount never received
  // tiles from Adsterra's invoke script, and moving the page
  // container's node destroyed its creative. Only when pricing
  // is confirmed OFF and the page has no Native slot does the
  // gate mount its own; while the pricing read is in flight
  // the stage is the (empty) stage target, registered
  // unconditionally below so the page slot can measure it the
  // moment it mounts.
  const hasPageNative = useNativePageInstance();
  // Measured height of the Native creative, emitted by the
  // page slot; step 1's stage reserves at least this much
  // height so the dialog card never underlaps the creative
  // pinned over it.
  const nativeHeight = useNativeGateHeight();

  const open = phase === "ads" || phase === "license" || phase === "preparing" || phase === "paid";

  const start = () => {
    setError(null);
    setAgreed(false);
    setStep(0);
    setStepFilled(false);
    setSecondsLeft(Math.ceil(UNFILLED_MS / 1000));
    setViewLeft(Math.ceil(MIN_VIEW_MS / 1000));
    if (pricingEnabled === true) {
      setPhase("paid");
      return;
    }
    // Claim the Native singleton before the ads phase renders:
    // the page slot's container will reposition over the
    // gate's step-1 stage (registered by the effect below).
    setDesignGateOpen(true);
    setPhase("ads");
  };

  const close = () => {
    setDesignGateOpen(false);
    setPhase("idle");
    setStep(0);
    setStepFilled(false);
    setViewLeft(Math.ceil(MIN_VIEW_MS / 1000));
    setAgreed(false);
    setError(null);
  };

  // Advance one ad step. Visitor-triggered advances (✕,
  // backdrop, Escape) are refused until the step's ad has
  // painted AND its mandatory view time has elapsed
  // (owner, 2026-12-18). The unfilled auto-advance passes
  // force=true so an ad that never paints cannot trap the
  // visitor.
  const advance = (force = false) => {
    if (phase === "ads" && !force && !canAdvanceRef.current) return;
    setStepFilled(false);
    setSecondsLeft(Math.ceil(UNFILLED_MS / 1000));
    setViewLeft(Math.ceil(MIN_VIEW_MS / 1000));
    if (step >= TOTAL_STEPS - 1) {
      setDesignGateOpen(false);
      setPhase("license");
    } else {
      setStep(step + 1);
    }
  };

  // Scroll lock + Escape (Escape advances one ad step, like the
  // ✕ — both stay locked until the mandatory view completes;
  // on the license step Escape closes the gate).
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (phase === "ads") advance();
      else close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, phase, step]);

  // Focus the ✕ the moment it unlocks, so keyboard users can
  // advance without hunting for it (it is disabled, hence
  // unfocusable, during the mandatory view).
  useEffect(() => {
    if (phase === "ads" && canAdvance) closeRef.current?.focus();
  }, [phase, canAdvance]);

  // Register the step-1 stage element as the rect source
  // the page Native measures to reposition its container
  // over the stage while step 1 is showing; clearing it
  // (step advance, license, close) returns the container
  // to its page slot. Registration is UNCONDITIONAL while
  // step 1 shows (2026-12-15 audit fix): gating it on
  // hasPageNative left a window where the gate opened before
  // the page slot's pricing read resolved and its instance
  // registered — the container then stayed in the page slot
  // during step 1 and the dialog showed no ad (signed-out
  // cloud click-test 22:23–22:35, pages 2–4; page 1, opened
  // after registration, worked). Registering the stage
  // immediately means the page slot repositions over it in
  // the same commit the slot mounts, filled or not, so a
  // late fill paints inside the gate instead of in the page
  // slot behind the modal. The hasPageNative/pricingEnabled
  // deps re-run this when the stage swaps between the stage
  // target and the fallback instance below.
  useEffect(() => {
    if (phase !== "ads" || step !== 0) return;
    if (nativeTargetRef.current) setNativeGateTarget(nativeTargetRef.current);
    return () => setNativeGateTarget(null);
  }, [phase, step, hasPageNative, pricingEnabled]);

  // Per-step countdown + fill watch (2026-12-15 click-test fix,
  // paint confirmation added in the round-2 fix the same
  // evening). Before, an unfilled step showed a blank white
  // box with no timer, and its silent auto-advance made one ✕
  // click look like it skipped a step. Now every step shows
  // its own countdown and progress bar while loading; the
  // countdown stops only when a creative has actually PAINTED
  // (hasPaintedCreative: real creative + visibly rendered
  // stage, so loader shells never count), and an unfilled
  // step advances visibly when its countdown ends — the step
  // indicator, countdown and progress all reset for the next
  // step, so each of the 3 steps is clearly presented in
  // order.
  //
  // Round-2: hasRealCreative alone fired on resource-load
  // evidence while the ad stage was still at opacity 0
  // waiting for its own watcher, so step 3 briefly showed a
  // blank white box with the "close it" header already up and
  // no spinner. The step now counts as filled only after the
  // creative is visibly painted AND two animation frames
  // have passed, so the "Loading ad…" placeholder covers the
  // stage until the visitor can actually see the ad. The
  // countdown keeps running until that moment, so a creative
  // that never paints still auto-advances at 12s.
  //
  // Mandatory view (owner, 2026-12-18): once the creative
  // paints, a MIN_VIEW_MS viewing countdown runs; the ✕,
  // backdrop and Escape stay locked until it reaches 0, so
  // every filled step registers its impression before the
  // visitor can move on.
  useEffect(() => {
    if (phase !== "ads") return;
    const startedAt = performance.now();
    // Step 1 (Native) shows the page slot's container
    // repositioned over the gate stage, so its creative may
    // have loaded BEFORE the gate opened. Admit pre-gate
    // resource evidence for step 0 only; steps 2-3 mount
    // inside the gate and keep the step-start cutoff.
    // hasPaintedCreative still requires a present,
    // banner-sized, visibly rendered creative, so this
    // cannot fake a paint.
    const evidenceSince = step === 0 ? 0 : startedAt;
    setStepFilled(false);
    setSecondsLeft(Math.ceil(UNFILLED_MS / 1000));
    setViewLeft(Math.ceil(MIN_VIEW_MS / 1000));
    let filledNow = false;
    let paintedAt = 0;
    let paintConfirming = false;
    let rafOuter = 0;
    let rafInner = 0;
    // Step 1's creative lives in the PAGE slot's Native
    // container — outside this dialog's subtree, repositioned
    // over the stage by CSS (fix v2, 2026-12-19) — so resolve
    // it by its singleton id. Steps 2–3 mount inside the
    // dialog and are read from the content subtree. The
    // gate-owned fallback Native carries the same id, so
    // step 1 resolves identically either way.
    const resolveStepEl = (): HTMLElement | null =>
      step === 0 ? document.getElementById(NATIVE_CONTAINER_ID) : contentRef.current;
    const tick = () => {
      const el = resolveStepEl();
      if (!filledNow && !paintConfirming && el && hasPaintedCreative(el, evidenceSince)) {
        paintConfirming = true;
        rafOuter = requestAnimationFrame(() => {
          rafInner = requestAnimationFrame(() => {
            // Re-check at paint time: only confirm if the
            // creative is still visibly painted; otherwise
            // keep the placeholder and let the countdown run.
            const elNow = resolveStepEl();
            if (elNow && hasPaintedCreative(elNow, evidenceSince)) {
              filledNow = true;
              paintedAt = performance.now();
              setStepFilled(true);
            } else {
              paintConfirming = false;
            }
          });
        });
      }
      if (!filledNow) {
        const remaining = UNFILLED_MS - (performance.now() - startedAt);
        setSecondsLeft(Math.max(0, Math.ceil(remaining / 1000)));
        if (remaining <= 0) {
          advance(true);
          return;
        }
      } else {
        const viewRemaining = MIN_VIEW_MS - (performance.now() - paintedAt);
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
  }, [phase, step]);

  const download = async () => {
    if (!agreed) return;
    setPhase("preparing");
    setError(null);
    try {
      const res = await fetch("/api/design-download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, licenseAccepted: true, format: transparentPng ? format : "jpg" }),
      });
      const data = (await res.json().catch(() => null)) as { url?: string } | null;
      if (!res.ok || !data?.url) throw new Error("no url");
      const a = document.createElement("a");
      a.href = data.url;
      a.download = `${slug}.${transparentPng ? format : "jpg"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Tell the detail page's download counter a download just
      // completed so it can refresh instead of showing the old
      // number (2026-12-15 click-test fix).
      window.dispatchEvent(new CustomEvent("design-downloaded", { detail: { slug } }));
      // GA4 download event (owner, 2026-12-17): lets Analytics
      // break downloads down by country. Best-effort only —
      // gtag is loaded in the root layout; absent/blocked GA
      // must never affect the download itself.
      try {
        const w = window as unknown as {
          gtag?: (command: string, event: string, params?: Record<string, string>) => void;
        };
        w.gtag?.("event", "design_download", { slug });
      } catch {
        // Analytics is optional; the file already downloaded.
      }
      close();
    } catch {
      setError(t("designs.gateError"));
      setPhase("license");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="inline-flex items-center gap-2 rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-white transition hover:bg-navyDark"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12M7 11l5 5 5-5M4 21h16" />
        </svg>
        {t("designs.download")}
      </button>
      <p className="mt-2 text-xs text-slate-500">{t("designs.downloadNote")}</p>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("designs.gateTitle")}
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-900/70 px-3 py-6 sm:items-center"
          onClick={() => {
            if (phase === "ads") advance();
            else close();
          }}
        >
          <div className="relative w-full max-w-[860px]" onClick={(e) => e.stopPropagation()}>
            <button
              ref={closeRef}
              type="button"
              disabled={phase === "ads" && !canAdvance}
              onClick={() => {
                if (phase === "ads") advance();
                else close();
              }}
              aria-label={t("ads.close")}
              className="absolute -top-3 right-0 z-10 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-lg ring-1 ring-slate-200 transition enabled:hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
                <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              {phase === "ads" && !canAdvance
                ? t("ads.closeIn", { seconds: stepFilled ? viewLeft : secondsLeft })
                : t("ads.close")}
            </button>

            <div className="pt-8">
              {phase === "ads" ? (
                <div ref={contentRef}>
                  <div
                    key={step}
                    className="mx-auto flex min-h-[200px] w-full max-w-[820px] flex-col justify-center rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm"
                  >
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{t("ads.label")}</p>
                      <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        <span aria-hidden="true" className="flex items-center gap-1">
                          {Array.from({ length: TOTAL_STEPS }, (_, i) => (
                            <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === step ? "bg-slate-500" : "bg-slate-200"}`} />
                          ))}
                        </span>
                        {t("ads.step", { step: step + 1, total: TOTAL_STEPS })}
                      </p>
                    </div>
                    {/* Step progress: overall position plus this
                        step's loading countdown, so no step ever
                        reads as a blank or skipped box. */}
                    <div aria-hidden="true" className="mb-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-cyan transition-[width] duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            ((step +
                              (stepFilled
                                ? viewLeft > 0
                                  ? 0.75 + 0.25 * (1 - viewLeft / Math.ceil(MIN_VIEW_MS / 1000))
                                  : 1
                                : 1 - secondsLeft / Math.ceil(UNFILLED_MS / 1000))) /
                              TOTAL_STEPS) *
                              100,
                          )}%`,
                        }}
                      />
                    </div>
                    <p className="mb-2 text-center text-xs font-medium text-slate-500" role="status">
                      {stepFilled
                        ? viewLeft > 0
                          ? t("designs.gateAdViewWait", { step: step + 1, total: TOTAL_STEPS, seconds: viewLeft })
                          : t("designs.gateAdReady", { step: step + 1, total: TOTAL_STEPS })
                        : t("designs.gateAdWait", { step: step + 1, total: TOTAL_STEPS, seconds: secondsLeft })}
                    </p>
                    <div
                      className="relative"
                      style={{
                        // Step 1 reserves the measured Native
                        // creative height (floor: the usual
                        // step minimum) so the card never
                        // underlaps the creative pinned over
                        // the stage.
                        minHeight:
                          step === 0
                            ? Math.max(STEP_MIN_HEIGHT[0], nativeHeight)
                            : STEP_MIN_HEIGHT[step],
                      }}
                    >
                      {step === 0 ? (
                        // Fallback gate-owned Native only once
                        // pricing is confirmed OFF and no page
                        // slot exists. While the pricing read is
                        // still in flight, render the (empty)
                        // stage target instead: the fallback
                        // would render null anyway, and mounting
                        // it on resolution could race the page
                        // slot's own container (same singleton
                        // id) for the invoke script's binding.
                        pricingEnabled === false && !hasPageNative ? (
                          <AdsterraNativeBanner promo={false} inGate />
                        ) : (
                          <div ref={nativeTargetRef} className="w-full" />
                        )
                      ) : step === 1 ? (
                        <AdsterraBanner300 showLabel={false} promo={false} />
                      ) : (
                        <AdsterraBanner728 showLabel={false} promo={false} />
                      )}
                      {!stepFilled ? (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg bg-slate-50 text-slate-400"
                        >
                          <svg className="h-6 w-6 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                            <path d="M22 12a10 10 0 0 0-10-10v3a7 7 0 0 1 7 7h3z" fill="currentColor" />
                          </svg>
                          <span className="text-xs font-medium">{t("designs.gateAdLoading")}</span>
                        </div>
                      ) : null}
                    </div>
                    <p className="mt-3 text-center text-xs text-slate-500">{t("designs.gateAdsNote")}</p>
                  </div>
                </div>
              ) : phase === "paid" ? (
                <div className="mx-auto w-full max-w-[560px] rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
                  <h2 className="text-lg font-bold text-navy">{t("designs.gatePaidTitle")}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{t("designs.gatePaidText")}</p>
                  <Link
                    href="/pricing"
                    className="mt-4 inline-block rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navyDark"
                  >
                    {t("designs.gatePaidCta")}
                  </Link>
                </div>
              ) : (
                <div className="mx-auto w-full max-w-[560px] rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
                  <h2 className="text-lg font-bold text-navy">{t("designs.gateLicenseTitle")}</h2>
                  <p className="mt-1 text-sm font-medium text-slate-700">{title}</p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{t("designs.gateLicenseText")}</p>
                  <p className="mt-2 text-sm">
                    <Link href="/free-design-downloads/license" target="_blank" className="font-medium text-cyan hover:underline">
                      {t("designs.readLicense")}
                    </Link>
                  </p>
                  {transparentPng ? (
                    <div className="mt-4">
                      <p className="text-sm font-semibold text-slate-700">{t("designs.formatLabel")}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setFormat("png")}
                          aria-pressed={format === "png"}
                          className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${format === "png" ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}
                        >
                          {t("designs.formatPng")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormat("jpg")}
                          aria-pressed={format === "jpg"}
                          className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${format === "jpg" ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}
                        >
                          {t("designs.formatJpg")}
                        </button>
                      </div>
                    </div>
                  ) : null}
                  <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-navy"
                    />
                    <span>{t("designs.gateAgree")}</span>
                  </label>
                  {error ? <p className="mt-3 text-sm font-medium text-red-600">{error}</p> : null}
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={!agreed || phase === "preparing"}
                      onClick={download}
                      className="rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white transition enabled:hover:bg-navyDark disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {phase === "preparing" ? t("designs.gatePreparing") : t("designs.gateDownloadNow")}
                    </button>
                    <button
                      type="button"
                      onClick={close}
                      className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-bg"
                    >
                      {t("designs.gateCancel")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
