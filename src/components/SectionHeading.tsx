type Props = { eyebrow?: string; title: string; description?: string; align?: "left" | "center" };

/** Reusable section heading (h2). */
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
