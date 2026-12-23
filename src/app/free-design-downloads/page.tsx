import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { T } from "@/lib/language";
import { DESIGN_CATEGORIES, type Design } from "@/lib/designs";
import { getAllDesigns } from "@/lib/designsDb";
import { CATEGORY_SEO, COLLECTIONS, categorySlug } from "@/lib/designSeo";
import { SITE_URL } from "@/lib/site";
import { StudioGate } from "@/components/StudioGate";
import { getStudioSectionOpenServer } from "@/lib/studioToggleServer";
import SectionHeading from "@/components/SectionHeading";
import BiText from "@/components/BiText";
import DesignCard from "@/components/DesignCard";
import DesignFaq from "@/components/DesignFaq";
import FacebookGroupsSection from "@/components/FacebookGroupsSection";
import StorePromoCard from "@/components/StorePromoCard";
import FindFreelancerPromo from "@/components/FindFreelancerPromo";
import ColoringBookPromo from "@/components/ColoringBookPromo";
import {
  AdsterraBanner300,
  AdsterraBanner728,
  AdsterraBottomAnchor,
  AdsterraSocialBar,
  AdsterraNativeBanner,
} from "@/components/AdsterraAds";

/**
 * Free Design Download — design library list (owner, voice call
 * 2026-12-12 ~16:45-16:54). Pinterest pins land on the detail
 * pages; this list is the section home beside Creator Blog in
 * the main menu. Watermarked previews only — the clean file
 * downloads from the detail page after the ad steps + license.
 */

/**
 * Cached listing (speed fix, owner order 2026-12-18): the
 * catalog data is cached (src/lib/designsDb.ts), so listing
 * renders are fast; the page revalidates every 5 minutes.
 * Search (?q=) still answers per request from the cached
 * catalog.
 */
export const revalidate = 300;

const PER_PAGE = 12;

type ListProps = {
  searchParams?: Promise<{ page?: string | string[]; category?: string | string[]; q?: string | string[] }>;
};

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function filterDesigns(all: Design[], category: string, q: string): Design[] {
  const needle = q.trim().toLowerCase();
  return all.filter((d) => {
    if (category && d.category !== category) return false;
    if (!needle) return true;
    // Format terms join the search text so "PNG" / "transparent"
    // finds the transparent PNG designs (owner, 2026-12-13);
    // every design downloads as JPG too.
    const formats = d.transparentPng ? "png transparent jpg" : "jpg";
    const hay = `${d.title} ${d.description} ${d.category} ${d.keywords.join(" ")} ${formats}`.toLowerCase();
    return needle.split(/\s+/).every((w) => hay.includes(w));
  });
}

function listHref(page: number, category: string, q: string): string {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return `/free-design-downloads${qs ? `?${qs}` : ""}#design-list`;
}

export async function generateMetadata(props: ListProps): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const page = Math.max(1, Number.parseInt(first(searchParams?.page), 10) || 1);
  const category = first(searchParams?.category);
  const catSeo = DESIGN_CATEGORIES.includes(category as (typeof DESIGN_CATEGORIES)[number])
    ? CATEGORY_SEO[category as keyof typeof CATEGORY_SEO]
    : undefined;
  const baseTitle = catSeo
    ? catSeo.metaTitle
    : "Free Poster & Design Downloads | Free Design Download | Team IT Center";
  const title = page > 1 ? `${baseTitle} (Page ${page})` : baseTitle;
  const description = catSeo
    ? catSeo.metaDescription
    : "Download free Christmas, New Year 2027, awareness day and sale poster designs by Team IT Center. Free for personal and commercial use with our license — poster, greeting card and calendar designs, ready to print and post.";
  return {
    title: { absolute: title },
    description,
    keywords: catSeo
      ? catSeo.keywords
      : [
          "free poster download",
          "free design download",
          "free Christmas poster",
          "free New Year poster",
          "free greeting card design",
          "poster design free download",
          "awareness poster",
          "sale poster design",
          "2027 calendar printable",
          "Team IT Center",
          "ফ্রি ডিজাইন ডাউনলোড",
          "ফ্রি পোস্টার ডিজাইন",
        ],
    alternates: {
      canonical: catSeo
        ? `/free-design-downloads/category/${categorySlug(category as keyof typeof CATEGORY_SEO)}`
        : page <= 1
          ? "/free-design-downloads"
          : undefined,
    },
    openGraph: {
      title: "Free Design Download | Team IT Center",
      description,
      url: `${SITE_URL}/free-design-downloads`,
      type: "website",
      siteName: "Team IT Creator Studio",
      images: [{ url: "/designs/previews/merry-christmas-santa-claus-village-poster.webp", alt: "Free Design Download by Team IT Center" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Free Design Download | Team IT Center",
      description,
      images: ["/designs/previews/merry-christmas-santa-claus-village-poster.webp"],
    },
  };
}

function pageWindow(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

export default async function FreeDesignDownloadsPage(props: ListProps) {
  const searchParams = await props.searchParams;
  const category = first(searchParams?.category);
  const q = first(searchParams?.q);
  const catSeo = DESIGN_CATEGORIES.includes(category as (typeof DESIGN_CATEGORIES)[number])
    ? CATEGORY_SEO[category as keyof typeof CATEGORY_SEO]
    : undefined;
  const all = await getAllDesigns();
  const filtered = filterDesigns(all, category, q);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const rawPage = Number.parseInt(first(searchParams?.page), 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, totalPages) : 1;
  const pageDesigns = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Free Design Download — Team IT Center",
    description:
      "Free poster, greeting card and calendar designs by Team IT Center, free for personal and commercial use with our license.",
    url: `${SITE_URL}/free-design-downloads`,
    isPartOf: { "@type": "WebSite", name: "Team IT Creator Studio", url: SITE_URL },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: filtered.length,
      itemListElement: pageDesigns.map((d, i) => ({
        "@type": "ListItem",
        position: (page - 1) * PER_PAGE + i + 1,
        url: `${SITE_URL}/free-design-downloads/${d.slug}`,
        name: d.title,
      })),
    },
  };

  // Server-read section switch (AdSense low-value fix,
  // 2026-12-23): heading, intro and design cards render into
  // the server HTML while the section is open, instead of the
  // client-side "Loading…" placeholder a crawler used to see.
  const sectionOpen = await getStudioSectionOpenServer("free-design-download");

  return (
    <StudioGate section="free-design-download" initialAccess={sectionOpen}>
      <section className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
        {/* Hero row (owner screenshot order 2026-12-20):
            inside the widened logo↔Login container the
            hero is three parts — heading + intro + search
            at the left (to the logo line), the Wild Way
            Prints promo card in the middle, and the first
            ad (300x250, exact size kept) at the right (to
            the Login line). Below the hero everything runs
            full container width. Below 1280px the three
            parts stack: heading/search, full card, ad. */}
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_300px_300px] xl:items-start xl:gap-8">
          <div className="min-w-0">
        {catSeo ? (
          <>
            <p className="mt-6 text-[11px] font-semibold uppercase tracking-wider text-cyan">
              <T k="designs.eyebrow" />
            </p>
            <h1 className="mt-2 text-3xl font-bold leading-tight text-navy sm:text-4xl">
              <BiText text={catSeo.h1} />
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">
              <BiText text={catSeo.intro} />
            </p>
          </>
        ) : (
          <SectionHeading
            align="left"
            eyebrow={<T k="designs.eyebrow" />}
            title={<T k="designs.title" />}
            description={<T k="designs.desc" />}
          />
        )}

        <form method="get" action="/free-design-downloads" className="mt-8 flex max-w-xl gap-2" role="search">
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search designs…"
            aria-label="Search designs"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-cyan focus:outline-none"
          />
          <button type="submit" className="shrink-0 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navyDark">
            <T k="designs.searchButton" />
          </button>
        </form>

        {/* FindFreelancer promo fills the space under the
            search (owner order 2026-12-20: the tall store
            card left a large empty void in this column —
            the owner's FindFreelancer panel sits here,
            styled like the approved store card). Per-page
            rotation (owner rule 2026-12-20 19:47 +06): the
            seed makes each listing page show a different
            category variant. */}
        <FindFreelancerPromo className="mt-6" seed={`listing:${category || "all"}:${page}`} />
          </div>
          {/* Store card + ad column share one stretched row
              so the Coloring Book panel under the ad fills
              exactly the void and its bottom stays level
              with the store card's bottom (owner screenshot
              order 2026-12-20 19:52 +06). The store card
              stretches to the row height (its mockup area
              flexes, contain-fit, never cropped) so the
              bottoms align even when the panel's minimum
              content is taller than the void beside a
              square-image product (fix 2026-12-20). */}
          <div className="mt-8 flex flex-col items-center gap-8 xl:col-span-2 xl:mt-0 xl:flex-row xl:items-stretch xl:justify-start xl:self-start">
            <div className="flex justify-center xl:justify-start">
              <StorePromoCard seed={`listing:${category || "all"}:${page}`} widthClass="max-w-[260px] xl:max-w-[300px]" className="xl:flex xl:h-full xl:flex-col xl:[&>div]:flex xl:[&>div]:min-h-0 xl:[&>div]:flex-1 xl:[&>div]:flex-col xl:[&>div>a]:min-h-0 xl:[&>div>a]:flex-1 xl:[&>div>a>img]:h-full" />
            </div>
            <div className="flex flex-col items-center xl:items-end">
              <div className="w-[300px] max-w-full">
                <AdsterraBanner300 promo={false} />
              </div>
              {/* The Coloring Book Edit promo fills the void
                  under Ad slot 1 beside the store card
                  (owner screenshot order 2026-12-20). */}
              <div className="mt-4 flex w-[300px] max-w-full flex-1 xl:min-h-0">
                <ColoringBookPromo seed={`listing:${category || "all"}:${page}`} />
              </div>
            </div>
          </div>
        </div>

        <nav aria-label="Design categories" className="mt-5 flex flex-wrap gap-2">
          <Link
            href={listHref(1, "", q)}
            aria-current={!category ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${!category ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
          >
            <T k="designs.allCategories" />
          </Link>
          {DESIGN_CATEGORIES.map((c) => (
            <Link
              key={c}
              href={`/free-design-downloads/category/${categorySlug(c)}`}
              aria-current={category === c ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${category === c ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
            >
              {c}
            </Link>
          ))}
        </nav>

        <p className="mt-6 text-sm text-slate-500">
          <T k="designs.count" vars={{ count: filtered.length }} />
        </p>

        {/* Design-panel ads (owner, 2026-12-12): top, in-grid and
            bottom placements inside Free Design Download only;
            Creator Studio ads are unchanged. All placements are
            pricing-gated inside AdsterraAds (ads stop when pricing
            is ON) and collapse when unfilled. Social Bar +
            Popunder scripts run on design pages only. */}
        <AdsterraBanner728 className="mt-4" promo={false} />

        <div id="design-list" className="mt-4 scroll-mt-24">
          {pageDesigns.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              <T k="designs.none" />
            </p>
          ) : (
            <>
              <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 xl:columns-4">
                {pageDesigns.slice(0, 8).map((d) => (
                  <DesignCard key={d.slug} design={d} />
                ))}
              </div>
              {pageDesigns.length > 8 ? (
                <>
                  <AdsterraNativeBanner className="mt-8" promo={false} />
                  <div className="mt-8 columns-1 gap-5 sm:columns-2 lg:columns-3 xl:columns-4">
                    {pageDesigns.slice(8).map((d) => (
                      <DesignCard key={d.slug} design={d} />
                    ))}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>

        <AdsterraBanner300 className="mt-10" promo={false} />

        {totalPages > 1 ? (
          <nav aria-label="Design pages" className="mt-10 flex flex-wrap items-center justify-center gap-2">
            {page > 1 ? (
              <Link rel="prev" href={listHref(page - 1, category, q)} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy hover:bg-bg">
                ← <T k="designs.pagePrev" />
              </Link>
            ) : (
              <span aria-disabled="true" className="rounded-md border border-slate-200 bg-bg px-3.5 py-2 text-sm font-semibold text-slate-400">
                ← <T k="designs.pagePrev" />
              </span>
            )}
            {pageWindow(page, totalPages).map((p, i) =>
              p === "…" ? (
                <span key={`e-${i}`} className="px-1 text-slate-400">…</span>
              ) : (
                <Link
                  key={p}
                  href={listHref(p, category, q)}
                  aria-current={p === page ? "page" : undefined}
                  className={`rounded-md px-3.5 py-2 text-sm font-semibold ${p === page ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
                >
                  {p}
                </Link>
              ),
            )}
            {page < totalPages ? (
              <Link rel="next" href={listHref(page + 1, category, q)} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy hover:bg-bg">
                <T k="designs.pageNext" /> →
              </Link>
            ) : (
              <span aria-disabled="true" className="rounded-md border border-slate-200 bg-bg px-3.5 py-2 text-sm font-semibold text-slate-400">
                <T k="designs.pageNext" /> →
              </span>
            )}
            <p className="w-full text-center text-xs text-slate-500">
              <T k="designs.pageOf" vars={{ page, total: totalPages }} />
            </p>
          </nav>
        ) : null}

        <AdsterraBanner728 className="mt-10" promo={false} />

        {catSeo ? <DesignFaq faq={catSeo.faq} /> : null}

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-navy">
            <T k="designs.collectionsTitle" />
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
            <T k="designs.collectionsDesc" />
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {COLLECTIONS.map((c) => (
              <article key={c.slug} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{c.category}</p>
                <h3 className="mt-2 text-base font-bold leading-snug text-navy">
                  <Link href={`/free-design-downloads/${c.slug}`} className="hover:text-cyan">
                    <BiText text={c.h1} />
                  </Link>
                </h3>
                <Link
                  href={`/free-design-downloads/${c.slug}`}
                  className="mt-4 inline-block rounded-md border border-cyan px-3 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-white"
                >
                  <T k="designs.collectionCta" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <AdsterraBanner728 className="mt-12" promo={false} />

        <section className="mt-12 rounded-xl border border-cyan/30 bg-white p-6">
          <h2 className="text-xl font-bold text-navy">
            <T k="designs.blogLinkTitle" />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            <T k="designs.blogLinkDesc" />
          </p>
          <Link href="/blog" className="mt-4 inline-block rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navyDark">
            <T k="designs.blogLinkCta" />
          </Link>
        </section>

        <FacebookGroupsSection className="mt-12" />
      </section>
      <AdsterraBottomAnchor />
      <AdsterraSocialBar />
    </StudioGate>
  );
}
