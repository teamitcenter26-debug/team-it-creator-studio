"use client";

import { useLanguage } from "@/lib/language";

/**
 * Sliding language switch — বাংলা ⇄ English (owner, 2026-12-08,
 * voice call). A pill with a sliding navy knob; the active side
 * shows white text on the knob. The choice is remembered in the
 * browser (localStorage, see src/lib/language.tsx).
 */
export default function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  const isBn = lang === "bn";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isBn}
      aria-label="Switch language / ভাষা বদলান"
      title="English / বাংলা"
      onClick={() => setLang(isBn ? "en" : "bn")}
      className="relative flex h-8 w-[106px] shrink-0 items-center rounded-full border border-slate-300 bg-bg px-1 text-xs font-semibold transition-colors hover:border-navy"
    >
      <span
        aria-hidden="true"
        className={`absolute top-[3px] h-6 w-[49px] rounded-full bg-navy transition-all duration-200 ${
          isBn ? "left-[52px]" : "left-1"
        }`}
      />
      <span className={`relative z-10 flex-1 text-center ${isBn ? "text-slate-500" : "text-white"}`}>
        English
      </span>
      <span className={`relative z-10 flex-1 text-center ${isBn ? "text-white" : "text-slate-500"}`}>
        বাংলা
      </span>
    </button>
  );
}
