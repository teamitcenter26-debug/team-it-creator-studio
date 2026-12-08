"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/language";

/**
 * Accessible FAQ accordion (client component). When `i18nPrefix` is
 * given, the questions/answers come from the dictionary by index
 * (`{prefix}.q1` / `{prefix}.a1`, …) instead of the English `items`
 * — the items still carry the English text as the fallback order.
 */
export default function FaqAccordion({ items, i18nPrefix }: { items: { q: string; a: string }[]; i18nPrefix?: string }) {
  const { t } = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const open = openIndex === i;
        const q = i18nPrefix ? t(`${i18nPrefix}.q${i + 1}`) : item.q;
        const a = i18nPrefix ? t(`${i18nPrefix}.a${i + 1}`) : item.a;
        return (
          <div key={item.q} className="rounded-xl border border-slate-200 bg-white">
            <h3>
              <button type="button" className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-navy" aria-expanded={open} aria-controls={`faq-panel-${i}`} onClick={() => setOpenIndex(open ? null : i)}>
                {q}
                <span aria-hidden="true" className="text-cyan-dark">{open ? "−" : "+"}</span>
              </button>
            </h3>
            {open && <p id={`faq-panel-${i}`} className="px-5 pb-5 text-sm leading-relaxed text-slate-600">{a}</p>}
          </div>
        );
      })}
    </div>
  );
}
