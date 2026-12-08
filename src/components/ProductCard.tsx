import Link from "next/link";
import type { ReactNode } from "react";

type Props = { icon: string; title: ReactNode; description: ReactNode; href: string; linkLabel: ReactNode; note?: ReactNode };

/** Product overview card used on the homepage and Features page. */
export default function ProductCard({ icon, title, description, href, linkLabel, note }: Props) {
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy text-xl text-white">{icon}</span>
      <h3 className="mt-4 text-xl font-semibold text-navy">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{description}</p>
      {note && <p className="mt-3 rounded-md bg-bg px-3 py-2 text-xs text-slate-600">{note}</p>}
      <Link href={href} className="mt-4 text-sm font-semibold text-cyan-dark hover:underline">{linkLabel} →</Link>
    </article>
  );
}
