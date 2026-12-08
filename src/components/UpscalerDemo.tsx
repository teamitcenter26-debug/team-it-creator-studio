"use client";

import { useEffect, useRef, useState } from "react";
import { makeSampleImage } from "@/lib/gemini";
import { useLanguage } from "@/lib/language";

/**
 * Homepage Before/After demo for the Image Upscaler.
 *
 * A real animated demo (not a live upscale): the site's existing sample
 * image (mountain lake at sunset, 800 x 600) is shown twice — "Before" is
 * a genuinely low-resolution copy of the same image scaled back up, so it
 * looks soft; "After" is the full sharp image. The preview automatically
 * crossfades between the two every 2.5 seconds, like the desktop app's
 * before/after preview. Pause/Play and a manual switch are included.
 * Brand colours only; no new dependencies.
 */

/** Draws the image small (200 x 150) so it looks soft when shown big. */
function makeLowRes(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 200;
      c.height = 150;
      const ctx = c.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, 200, 150);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export default function UpscalerDemo() {
  const { t } = useLanguage();
  const [full, setFull] = useState("");
  const [low, setLow] = useState("");
  const [showingAfter, setShowingAfter] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    const sample = makeSampleImage();
    if (!sample.dataUrl) return;
    setFull(sample.dataUrl);
    makeLowRes(sample.dataUrl).then(setLow);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    // No auto-motion for visitors who asked for reduced motion; they can
    // still switch manually with the button.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!pausedRef.current) setShowingAfter((v) => !v);
    }, 2500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="mt-4">
      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 bg-navy"
        role="img"
        aria-label={t("home.demoAria")}
      >
        {!full ? (
          <div className="flex h-full items-center justify-center text-sm text-white/70">
            {t("home.demoLoading")}
          </div>
        ) : (
          <>
            <img
              src={low || full}
              alt={t("home.demoBeforeAlt")}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                showingAfter ? "opacity-0" : "opacity-100"
              }`}
            />
            <img
              src={full}
              alt={t("home.demoAfterAlt")}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                showingAfter ? "opacity-100" : "opacity-0"
              }`}
            />
          </>
        )}
        <span
          className={`absolute left-3 top-3 rounded-md px-2 py-1 text-xs font-semibold text-white transition-colors ${
            showingAfter ? "bg-slate-500/90" : "bg-slate/90 ring-2 ring-white"
          }`}
        >
          {t("home.demoBefore")}
        </span>
        <span
          className={`absolute right-3 top-3 rounded-md px-2 py-1 text-xs font-semibold text-white transition-colors ${
            showingAfter ? "bg-cyan ring-2 ring-white" : "bg-cyan/70"
          }`}
        >
          {t("home.demoAfter")}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600" aria-live="polite">
          {t("home.demoShowing")}
          <strong className="text-navy">
            {showingAfter ? t("home.demoShowingAfter") : t("home.demoShowingBefore")}
          </strong>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowingAfter((v) => !v)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-bg"
          >
            {t("home.demoShow", { which: t(showingAfter ? "home.demoBefore" : "home.demoAfter") })}
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo"
          >
            {paused ? t("home.demoPlay") : t("home.demoPause")}
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {t("home.demoNote")}
      </p>
    </div>
  );
}
