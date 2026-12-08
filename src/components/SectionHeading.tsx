"use client";

import type { ReactNode } from "react";

type Props = { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; align?: "left" | "center" };

/**
 * Reusable section heading (h2). Props accept ReactNode so server
 * pages can pass a translated <T> element and client pages a t()
 * string — the text stays the same, only the language changes.
 */
export default function SectionHeading({ eyebrow, title, description, align = "center" }: Props) {
  const alignCls = align === "center" ? "text-center mx-auto" : "text-left";
  return (
    <div className={`max-w-2xl ${alignCls}`}>
      {eyebrow && <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark">{eyebrow}</p>}
      <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">{title}</h2>
      {description && <p className="mt-3 text-base text-slate-600">{description}</p>}
    </div>
  );
}
