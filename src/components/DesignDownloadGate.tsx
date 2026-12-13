"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AdsterraBanner300, AdsterraBanner728, AdsterraNativeBanner } from "@/components/AdsterraAds";
import { useLanguage } from "@/lib/language";
import { usePricingEnabled } from "@/lib/pricingToggle";

/**
 * Free Design Download gate (owner, voice call 2026-12-12
 * ~16:45): Download click → the same honest three-step ad
 * sequence as the Studio entry ads (728x90 → 300x250 →
 * NativeBanner_1; the ✕ is visible from the first moment of
 * every step and advances immediately; an unfilled step
 * auto-advances after a few seconds) → accept the owner's
 * license → the clean file downloads. The file itself is only
 * served by /api/design-download with the short-lived token
 * issued after license acceptance.
 *
 * Pricing gate (owner, 2026-12-12 ~16:16): while pricing is ON
 * there are no ads and no free download — the gate shows the
 * paid state instead, exactly like the tools.
 */

const TOTAL_STEPS = 3;
const UNFILLED_MS = 12000;

type Phase = "idle" | "ads" | "license" | "preparing" | "paid";

export default function DesignDownloadGate({ slug, title, transparentPng = false }: { slug: string; title: string; transparentPng?: boolean }) {
  const { t } = useLanguage();
  const pricingEnabled = usePricingEnabled();
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [format, setFormat] = useState<"png" | "jpg">(transparentPng ? "png" : "jpg");
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const open = phase === "ads" || phase === "license" || phase === "preparing" || phase === "paid";

  const start = () => {
    setError(null);
    setAgreed(false);
    setStep(0);
    if (pricingEnabled === true) {
      setPhase("paid");
      return;
    }
    setPhase("ads");
  };

  const close = () => {
    setPhase("idle");
    setStep(0);
    setAgreed(false);
    setError(null);
  };

  const advance = () => {
    if (step >= TOTAL_STEPS - 1) {
      setPhase("license");
    } else {
      setStep(step + 1);
    }
  };

  // Scroll lock + Escape (Escape advances one ad step, like the
  // ✕; on the license step it closes the gate).
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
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

  // Unfilled ad step → auto-advance (same rule as StudioEntryAd:
  // an empty box never blocks the visitor).
  useEffect(() => {
    if (phase !== "ads") return;
    const hasFill = () => {
      const el = contentRef.current;
      if (!el) return false;
      if (el.querySelector("iframe, img, video, canvas")) return true;
      const containers = el.querySelectorAll('[id^="atContainer-"], [id^="container-"]');
      for (const container of Array.from(containers)) {
        for (const child of Array.from(container.children)) {
          if (child.tagName !== "SCRIPT") return true;
        }
      }
      return false;
    };
    const timer = setTimeout(() => {
      if (!hasFill()) advance();
    }, UNFILLED_MS);
    return () => clearTimeout(timer);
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
              onClick={() => {
                if (phase === "ads") advance();
                else close();
              }}
              aria-label={t("ads.close")}
              className="absolute -top-3 right-0 z-10 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-lg ring-1 ring-slate-200 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
                <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              {t("ads.close")}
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
                    {step === 0 ? (
                      <AdsterraNativeBanner promo={false} />
                    ) : step === 1 ? (
                      <AdsterraBanner728 showLabel={false} promo={false} />
                    ) : (
                      <AdsterraBanner300 showLabel={false} promo={false} />
                    )}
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
