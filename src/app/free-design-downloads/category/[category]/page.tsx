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
import { getStudioSectionOpenServer } from "@/lib/studioToggleServer";
import { StudioGate } from "@/components/StudioGate";
import BiText from "@/components/BiText";
import DesignCard from "@/components/DesignCard";
import DesignFaq from "@/components/DesignFaq";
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
 * One Free Design Download category (SEO batch 2026-12-12, from
 * the coloring-book-edit analysis): a landing page named like
 * the search itself, with its own keyword-led H1, intro and FAQ
 * — never a bare grid. The list page's filter chips link here.
 */

type CategoryProps = { params: Promise<{ category: string }> };

/** Hourly refresh (speed fix, owner order 2026-12-18) so new
 *  designs reach category pages without a redeploy. */
export const revalidate = 86400; // Vercel limit fix 2026-12-26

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

  // Server-read section switch (AdSense low-value fix,
  // 2026-12-23): the category heading, intro and cards render
  // into the server HTML while the section is open.
  const sectionOpen = await getStudioSectionOpenServer("free-design-download");

  return (
    <StudioGate section="free-design-download" initialAccess={sectionOpen}>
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

        {/* Hero row (owner screenshot order 2026-12-20):
            same three-part hero as the main listing —
            heading + intro at the left (to the logo
            line), the Wild Way Prints promo card in the
            middle, and the first ad (300x250, exact size
            kept) at the right (to the Login line). Below
            the hero everything runs full container width.
            Below 1280px the parts stack: heading, full
            card, ad. */}
        <div className="mt-6 xl:grid xl:grid-cols-[minmax(0,1fr)_300px_300px] xl:items-start xl:gap-8">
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

        {/* FindFreelancer promo fills the space under the
            intro (owner order 2026-12-20, same treatment
            as the main listing hero). Per-page rotation:
            the category seed picks this page's variant. */}
        <FindFreelancerPromo className="mt-6" seed={`category:${params.category}`} />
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
              <StorePromoCard seed={`category:${params.category}`} widthClass="max-w-[260px] xl:max-w-[300px]" className="xl:flex xl:h-full xl:flex-col xl:[&>div]:flex xl:[&>div]:min-h-0 xl:[&>div]:flex-1 xl:[&>div]:flex-col xl:[&>div>a]:min-h-0 xl:[&>div>a]:flex-1 xl:[&>div>a>img]:h-full" />
            </div>
            <div className="flex flex-col items-center xl:items-end">
              <div className="w-[300px] max-w-full">
                <AdsterraBanner300 promo={false} />
              </div>
              {/* The Coloring Book Edit promo fills the void
                  under Ad slot 1 beside the store card
                  (owner screenshot order 2026-12-20, same
                  treatment as the main listing hero). */}
              <div className="mt-4 flex w-[300px] max-w-full flex-1 xl:min-h-0">
                <ColoringBookPromo seed={`category:${params.category}`} />
              </div>
            </div>
          </div>
        </div>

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
              <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 xl:columns-4">
                {designs.slice(0, 12).map((d) => (
                  <DesignCard key={d.slug} design={d} />
                ))}
              </div>
              {designs.length > 12 ? (
                <>
                  <AdsterraNativeBanner className="mt-8" promo={false} />
                  <div className="mt-8 columns-1 gap-5 sm:columns-2 lg:columns-3 xl:columns-4">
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
      </section>
      <AdsterraBottomAnchor />
      <AdsterraSocialBar />
    </StudioGate>
  );
}
