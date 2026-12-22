import Link from "next/link";
import { T } from "@/lib/language";
import { DESIGN_CATEGORIES, DESIGNS } from "@/lib/designs";
import { categorySlug } from "@/lib/designSeo";
import { designThumbSrc } from "@/lib/designThumb";
import { AdsterraBanner300 } from "@/components/AdsterraAds";

/**
 * Creator Blog sidebar (owner, 2026-12-13 — layout from the blog
 * template he supplied): a "Free Design Downloads" box linking every
 * design category (blog readers land on the download pages), with a
 * sticky skyscraper ad under it on desktop. The 160x600 slot is the
 * AdSense-ready side placement: after AdSense approval it can be
 * swapped for a 300x600 Google unit without changing the layout.
 * Counts come from the built-in catalog (224 designs).
 */
export default function BlogSidebar() {
  // Newest designs first (catalog order is oldest → newest), so the
  // sidebar always carries fresh, clickable designs and never sits
  // empty beside the articles (owner, 2026-12-13).
  const newest = [...DESIGNS].slice(-4).reverse();
  return (
    <aside aria-label="Free design downloads" className="lg:sticky lg:top-24 lg:self-start">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-navy">
          <T k="blog.freeDownloadsTitle" />
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          <T k="blog.freeDownloadsDesc" />
        </p>
        <ul className="mt-4 space-y-1">
          {DESIGN_CATEGORIES.map((category) => {
            const count = DESIGNS.filter((d) => d.category === category).length;
            return (
              <li key={category}>
                <Link
                  href={`/free-design-downloads/category/${categorySlug(category)}`}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm font-medium text-slate-700 hover:bg-bg hover:text-cyan"
                >
                  <span>{category}</span>
                  <span className="rounded-full bg-bg px-2 py-0.5 text-[11px] font-semibold text-slate-500">{count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/free-design-downloads"
          className="mt-4 block rounded-md bg-cyan px-3 py-2 text-center text-sm font-semibold text-white hover:bg-navy"
        >
          <T k="blog.viewAllDesigns" />
        </Link>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-navy">
          <T k="blog.newestDesignsTitle" />
        </h2>
        <ul className="mt-4 space-y-3">
          {newest.map((design) => (
            <li key={design.slug}>
              <Link
                href={`/free-design-downloads/${design.slug}`}
                className="flex items-center gap-3 rounded-md p-1 hover:bg-bg"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={designThumbSrc(design.preview)}
                  alt={design.title}
                  loading="lazy"
                  className="h-14 w-14 shrink-0 rounded-md border border-slate-200 object-cover"
                />
                <span className="text-sm font-medium leading-snug text-slate-700">{design.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Sticky side ad (desktop only). 300x250 since 2026-12-18:
          the 160x600 unit never filled here (audit 2026-12-18 —
          sidebar showed only the house fallback), while the
          300x250 fills reliably, including two instances on one
          page (design pages run two). Labelled, collapses if
          unfilled. */}
      <div className="mt-6 hidden lg:block">
        <AdsterraBanner300 />
      </div>
    </aside>
  );
}
