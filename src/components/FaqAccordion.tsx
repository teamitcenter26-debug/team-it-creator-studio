"use client";

import { useState } from "react";

/** Accessible FAQ accordion (client component). */
export default function FaqAccordion({ items }: { items: { q: string; a: string }[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const open = openIndex === i;
        return (
          <div key={item.q} className="rounded-xl border border-slate-200 bg-white">
            <h3>
              <button type="button" className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-navy" aria-expanded={open} aria-controls={`faq-panel-${i}`} onClick={() => setOpenIndex(open ? null : i)}>
                {item.q}
                <span aria-hidden="true" className="text-cyan-dark">{open ? "−" : "+"}</span>
              </button>
            </h3>
            {open && <p id={`faq-panel-${i}`} className="px-5 pb-5 text-sm leading-relaxed text-slate-600">{item.a}</p>}
          </div>
        );
      })}
    </div>
  );
}
