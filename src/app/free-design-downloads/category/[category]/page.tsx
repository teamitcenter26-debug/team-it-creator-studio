import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { notFound } from "next/navigation";
import { T } from "@/lib/language";
import { DESIGN_CATEGORIES } from "@/lib/designs";
import { getAllDesigns } from "@/lib/designsDb";
import {
  CATEGORY_SEO,
  categoryFromSlug,
  categorySlug,
  collectionForCategory,
} from "@/lib/designSeo";
import { SITE_URL } from "@/lib/site";
import { StudioGate } from "@/components/StudioGate";
import BiText from "@/components/BiText";
import DesignCard from "@/components/DesignCard";
import DesignFaq from "@/components/DesignFaq";
import StorePromoCard from "@/components/StorePromoCard";
import {
  AdsterraBanner300,
  AdsterraBanner728,
  AdsterraBottomAnchor,
  AdsterraSocialBar,
  AdsterraNativeBanner,
} from "@/components/AdsterraAds";

/**
 * One Free Design Download category (SEO batch 2026-12-12, from
 * the coloring-book-edit analysis): a landing page named like
 * the search itself, with its own keyword-led H1, intro and FAQ
 * — never a bare grid. The list page's filter chips link here.
 */

type CategoryProps = { params: Promise<{ category: string }> };

/** Hourly refresh (speed fix, owner order 2026-12-18) so new
 *  designs reach category pages without a redeploy. */
export const revalidate = 3600;

export function generateStaticParams() {
  return DESIGN_CATEGORIES.map((c) => ({ category: categorySlug(c) }));
}

export async function generateMetadata(props: CategoryProps): Promise<Metadata> {
  const params = await props.params;
  const category = categoryFromSlug(params.category);
  if (!category) return { title: "Category not found" };
  const seo = CATEGORY_SEO[category];
  const url = `${SITE_URL}/free-design-downloads/category/${params.category}`;
  return {
    title: { absolute: seo.metaTitle },
    description: seo.metaDescription,
    keywords: seo.keywords,
    alternates: { canonical: `/free-design-downloads/category/${params.category}` },
    openGraph: {
      title: seo.metaTitle,
      description: seo.metaDescription,
      url,
      type: "website",
      siteName: "Team IT Creator Studio",
    },
    twitter: {
      card: "summary_large_image",
      title: seo.metaTitle,
      description: seo.metaDescription,
    },
  };
}

export default async function DesignCategoryPage(props: CategoryProps) {
  const params = await props.params;
  const category = categoryFromSlug(params.category);
  if (!category) notFound();
  const seo = CATEGORY_SEO[category];
  const all = await getAllDesigns();
  const designs = all.filter((d) => d.category === category);
  const collection = collectionForCategory(category);
  const pageUrl = `${SITE_URL}/free-design-downloads/category/${params.category}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: seo.h1.en,
    description: seo.metaDescription,
    url: pageUrl,
    isPartOf: { "@type": "WebSite", name: "Team IT Creator Studio", url: SITE_URL },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: designs.length,
      itemListElement: designs.map((d, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/free-design-downloads/${d.slug}`,
        name: d.title,
      })),
    },
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Free Design Download", item: `${SITE_URL}/free-design-downloads` },
      { "@type": "ListItem", position: 3, name: category, item: pageUrl },
    ],
  };

  return (
    <StudioGate section="free-design-download">
      <section className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }} />

        <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
          <Link href="/" className="hover:text-cyan">
            <T k="designs.breadcrumbHome" />
          </Link>
          <span aria-hidden="true"> › </span>
          <Link href="/free-design-downloads" className="hover:text-cyan">
            <T k="designs.breadcrumbList" />
          </Link>
          <span aria-hidden="true"> › </span>
          <span aria-current="page" className="font-medium text-navy">{category}</span>
        </nav>

        {/* Wide left-rail layout (owner order 2026-12-20):
            same as the main listing — 320px rail at the far
            left with the Wild Way Prints promo card on top,
            above the first ad in that column (the 300x250
            below it, exact size kept); heading and design
            grid to the right. Below 1280px the rail
            collapses and the card stacks above the content,
            compact. */}
        <div className="mt-6 xl:grid xl:grid-cols-[320px_minmax(0,1fr)] xl:gap-8">
          <aside aria-label="Store and offers" className="mb-10 xl:mb-0">
            <div className="xl:sticky xl:top-24">
              <div className="flex justify-center xl:justify-start">
                <StorePromoCard widthClass="max-w-[260px] xl:max-w-[320px]" />
              </div>
              <div className="mt-6 flex justify-center xl:justify-start">
                <div className="w-[300px] max-w-full">
                  <AdsterraBanner300 promo={false} />
                </div>
              </div>
            </div>
          </aside>
          <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">
          <T k="designs.eyebrow" />
        </p>
        <h1 className="mt-2 text-3xl font-bold leading-tight text-navy sm:text-4xl">
          <BiText text={seo.h1} />
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">
          <BiText text={seo.intro} />
        </p>

        <nav aria-label="Design categories" className="mt-6 flex flex-wrap gap-2">
          <Link
            href="/free-design-downloads"
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
          >
            <T k="designs.allCategories" />
          </Link>
          {DESIGN_CATEGORIES.map((c) => (
            <Link
              key={c}
              href={`/free-design-downloads/category/${categorySlug(c)}`}
              aria-current={c === category ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${c === category ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
            >
              {c}
            </Link>
          ))}
        </nav>

        {collection ? (
          <p className="mt-5">
            <Link
              href={`/free-design-downloads/${collection.slug}`}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan px-4 py-2 text-sm font-semibold text-cyan hover:bg-cyan hover:text-white"
            >
              <T k="designs.bestCollection" />: <BiText text={collection.h1} /> →
            </Link>
          </p>
        ) : null}

        <p className="mt-6 text-sm text-slate-500">
          <T k="designs.count" vars={{ count: designs.length }} />
        </p>

        {/* Design-panel ads (owner, 2026-12-12): top, in-grid and
            bottom placements inside Free Design Download only.
            Social Bar + Popunder scripts run on design pages only. */}
        <AdsterraBanner728 className="mt-6" promo={false} />

        <div id="design-list" className="mt-6 scroll-mt-24">
          {designs.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              <T k="designs.none" />
            </p>
          ) : (
            <>
              <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 min-[1600px]:columns-4">
                {designs.slice(0, 12).map((d) => (
                  <DesignCard key={d.slug} design={d} />
                ))}
              </div>
              {designs.length > 12 ? (
                <>
                  <AdsterraNativeBanner className="mt-8" promo={false} />
                  <div className="mt-8 columns-1 gap-5 sm:columns-2 lg:columns-3 min-[1600px]:columns-4">
                    {designs.slice(12).map((d) => (
                      <DesignCard key={d.slug} design={d} />
                    ))}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>

        <AdsterraBanner300 className="mt-10" promo={false} />

        <DesignFaq faq={seo.faq} />

        <AdsterraBanner300 className="mt-10" promo={false} />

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
          </div>
        </div>
      </section>
      <AdsterraBottomAnchor />
      <AdsterraSocialBar />
    </StudioGate>
  );
}
