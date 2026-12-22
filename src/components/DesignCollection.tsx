import Image from "next/image";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { T } from "@/lib/language";
import type { Design } from "@/lib/designs";
import { categorySlug, type DesignCollection } from "@/lib/designSeo";
import { designThumbSrc } from "@/lib/designThumb";
import type { BlogPost } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import BiText from "./BiText";
import DesignFaq from "./DesignFaq";
import {
  AdsterraBanner728,
  AdsterraNativeBanner,
} from "./AdsterraAds";

/**
 * A "Best …" collection page (SEO batch 2026-12-12): curated
 * picks with a one-line reason each, a how-to-choose note, FAQ,
 * and links to the category page and Creator Blog guides. These
 * pages double as Pinterest board landing pages.
 */
export default function DesignCollectionView({
  collection,
  picks,
  guides,
}: {
  collection: DesignCollection;
  picks: { design: Design; why: DesignCollection["picks"][number]["why"] }[];
  guides: BlogPost[];
}) {
  const pageUrl = `${SITE_URL}/free-design-downloads/${collection.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: collection.h1.en,
    description: collection.metaDescription,
    url: pageUrl,
    isPartOf: { "@type": "WebSite", name: "Team IT Creator Studio", url: SITE_URL },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: picks.length,
      itemListElement: picks.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/free-design-downloads/${p.design.slug}`,
        name: p.design.title,
      })),
    },
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Free Design Download", item: `${SITE_URL}/free-design-downloads` },
      { "@type": "ListItem", position: 3, name: collection.h1.en, item: pageUrl },
    ],
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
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
        <span aria-current="page" className="font-medium text-navy">
          <BiText text={collection.h1} />
        </span>
      </nav>

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-wider text-cyan">
        <T k="designs.bestCollection" /> · {collection.category}
      </p>
      <h1 className="mt-2 text-3xl font-bold leading-tight text-navy sm:text-4xl">
        <BiText text={collection.h1} />
      </h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">
        <BiText text={collection.intro} />
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
        <span className="font-semibold text-navy">
          <T k="designs.howToChoose" />:
        </span>{" "}
        <BiText text={collection.howToChoose} />
      </p>

      {/* Design-panel ads (owner, 2026-12-12): top + bottom.
          Social Bar + Popunder scripts run on design pages only. */}
      <AdsterraBanner728 className="mt-8" promo={false} />

      <div className="mt-10 space-y-6">
        {picks.map(({ design, why }, i) => (
          <article
            key={design.slug}
            className="grid gap-5 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-[220px_1fr]"
          >
            <Link href={`/free-design-downloads/${design.slug}`} className="flex items-center bg-slate-100">
              {/* object-contain: landscape previews show fully,
                  never cropped (owner, 2026-12-12). */}
              <Image
                src={designThumbSrc(design.preview)}
                alt={`Preview of ${design.title}`}
                width={440}
                height={660}
                className="aspect-[2/3] w-full object-contain"
                unoptimized
              />
            </Link>
            <div className="p-5 sm:py-5 sm:pr-6">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">
                #{i + 1} · {design.category}
              </p>
              <h2 className="mt-1.5 text-lg font-bold leading-snug text-navy">
                <Link href={`/free-design-downloads/${design.slug}`} className="hover:text-cyan">
                  {design.title}
                </Link>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{design.description}</p>
              {design.widthPx && design.heightPx ? (
                <p className="mt-2 text-xs text-slate-500">
                  <T
                    k="designs.cardSize"
                    vars={{ w: design.widthPx.toLocaleString("en-US"), h: design.heightPx.toLocaleString("en-US") }}
                  />
                </p>
              ) : null}
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                <span className="font-semibold text-navy">
                  <T k="designs.whyPick" />:
                </span>{" "}
                <BiText text={why} />
              </p>
              <Link
                href={`/free-design-downloads/${design.slug}`}
                className="mt-4 inline-block rounded-md border border-cyan px-3 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-white"
              >
                <T k="designs.viewDesign" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <p className="mt-8">
        <Link
          href={`/free-design-downloads/category/${categorySlug(collection.category)}`}
          className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navyDark"
        >
          <T k="designs.viewAllCategory" />: {collection.category} →
        </Link>
      </p>

      <AdsterraNativeBanner className="mt-10" promo={false} />

      <DesignFaq faq={collection.faq} />

      {guides.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-navy">
            <T k="designs.relatedGuides" />
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            <T k="designs.relatedGuidesDesc" />
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {guides.map((g) => (
              <article key={g.slug} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{g.category}</p>
                <h3 className="mt-2 text-sm font-bold leading-snug text-navy">
                  <Link href={`/blog/${g.slug}`} className="hover:text-cyan">
                    {g.title}
                  </Link>
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{g.seoDescription ?? g.description}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </section>
  );
}
