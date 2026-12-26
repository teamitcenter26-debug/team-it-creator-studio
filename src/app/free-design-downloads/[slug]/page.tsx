import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { T } from "@/lib/language";
import { designPrintSize, formatFileSize, relatedDesigns, type Design } from "@/lib/designs";
import { findDesign, getAllDesigns } from "@/lib/designsDb";
import { COLLECTIONS, categorySlug, designFaq, getCollection } from "@/lib/designSeo";
import { designGuide } from "@/lib/designGuide";
import { getStudioSectionOpenServer } from "@/lib/studioToggleServer";
import BiText from "@/components/BiText";
import type { BlogPost } from "@/lib/blog";
import { getAllBlogPosts } from "@/lib/blogDb";
import { SITE_URL } from "@/lib/site";
import { StudioGate } from "@/components/StudioGate";
import DesignDownloadGate from "@/components/DesignDownloadGate";
import DesignDownloadCount from "@/components/DesignDownloadCount";
import DesignPreview from "@/components/DesignPreview";
import { CHECKERBOARD_STYLE } from "@/lib/checkerboard";
import DesignCollectionView from "@/components/DesignCollection";
import DesignFaq from "@/components/DesignFaq";
import StorePromoCard from "@/components/StorePromoCard";
import FindFreelancerPromo from "@/components/FindFreelancerPromo";
import {
  AdsterraBanner300,
  AdsterraBanner728,
  AdsterraBottomAnchor,
  AdsterraSocialBar,
  AdsterraNativeBanner,
} from "@/components/AdsterraAds";

/**
 * One free design (owner, voice call 2026-12-12 ~16:45-16:54):
 * the page Pinterest pins link to. Watermarked preview, SEO
 * metadata + CreativeWork structured data with the license URL,
 * the ad → license → download gate, a Pin-it share link, and
 * cross-links to related designs and Creator Blog guides (the
 * section's SEO is joined with the blog's — no separate blog).
 */

type DetailProps = { params: Promise<{ slug: string }> };

/**
 * Static + hourly refresh (speed fix, owner order 2026-12-18):
 * every design page is prerendered and served from cache, so
 * visitors (Google/Pinterest landings) get the page instantly
 * instead of waiting for a fresh server render in Washington.
 * The download count stays live — DesignDownloadCount fetches
 * the current total on view and after each download. New
 * admin-added designs render on first request, then cache.
 */
export const revalidate = 86400; // Vercel limit fix 2026-12-26
// Public designs only ever arrive via a deploy (catalog in
// code), so unknown slugs are a true 404 — never an on-demand
// render (which streamed as a soft-404 200).
export const dynamicParams = false;

export async function generateStaticParams() {
  const designs = await getAllDesigns();
  const slugs = new Set<string>([
    ...designs.map((d) => d.slug),
    ...COLLECTIONS.map((c) => c.slug),
  ]);
  return [...slugs].map((slug) => ({ slug }));
}

export async function generateMetadata(props: DetailProps): Promise<Metadata> {
  const params = await props.params;
  const collection = getCollection(params.slug);
  if (collection) {
    const url = `${SITE_URL}/free-design-downloads/${collection.slug}`;
    return {
      title: { absolute: collection.metaTitle },
      description: collection.metaDescription,
      keywords: collection.keywords,
      alternates: { canonical: `/free-design-downloads/${collection.slug}` },
      openGraph: {
        title: collection.metaTitle,
        description: collection.metaDescription,
        url,
        type: "website",
        siteName: "Team IT Creator Studio",
      },
      twitter: {
        card: "summary_large_image",
        title: collection.metaTitle,
        description: collection.metaDescription,
      },
    };
  }
  const design = await findDesign(params.slug);
  if (!design) return { title: "Design not found" };
  const url = `${SITE_URL}/free-design-downloads/${design.slug}`;
  const previewUrl = design.preview.startsWith("http") ? design.preview : `${SITE_URL}${design.preview}`;
  const title = `Free ${design.title} — Download with Commercial License`;
  return {
    title,
    description: design.description,
    keywords: [...design.keywords, "free download", "commercial license", "Team IT Center"],
    alternates: { canonical: `/free-design-downloads/${design.slug}` },
    openGraph: {
      title,
      description: design.description,
      url,
      type: "website",
      siteName: "Team IT Creator Studio",
      images: [{ url: previewUrl, alt: `Preview of ${design.title}` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: design.description,
      images: [previewUrl],
    },
  };
}

/** Creator Blog guides genuinely related to this design
 *  (AdSense low-value fix, 2026-12-23): matched on the design's
 *  own subject phrases and distinctive keywords against post
 *  titles, tags and categories. A post must share a multi-word
 *  subject phrase with the design, or at least two distinctive
 *  keywords — generic words (poster, design, free …) never count
 *  on their own, and there is no fallback to the newest guides:
 *  when nothing truly matches, the section simply does not
 *  render instead of linking unrelated posts. */
const GENERIC_GUIDE_TERMS = new Set([
  "poster", "design", "free", "download", "image", "images", "artwork",
  "illustration", "background", "greeting", "card", "banner", "template",
  "commercial", "license", "team", "center", "stock", "photo", "picture",
  "colorful", "colourful", "beautiful", "elegant", "modern", "digital",
]);

function relatedGuides(posts: BlogPost[], design: Design, count = 3): BlogPost[] {
  const phrases = design.keywords
    .map((k) => k.toLowerCase().trim())
    .filter((k) => k.includes(" ") && k.length >= 7);
  const words = design.keywords
    .map((k) => k.toLowerCase().trim())
    .filter((k) => !k.includes(" ") && k.length >= 5 && !GENERIC_GUIDE_TERMS.has(k));
  const scored = posts
    .map((post) => {
      const hay = `${post.category} ${post.title} ${post.tags.join(" ")}`.toLowerCase();
      const phraseHits = phrases.filter((p) => hay.includes(p)).length;
      const wordHits = words.filter((w) => hay.includes(w)).length;
      return { post, phraseHits, wordHits, score: phraseHits * 3 + wordHits };
    })
    .filter((s) => s.phraseHits >= 1 || s.wordHits >= 2)
    .sort((a, b) => b.score - a.score || b.post.date.localeCompare(a.post.date));
  return scored.slice(0, count).map((s) => s.post);
}

export default async function DesignDetailPage(props: DetailProps) {
  const params = await props.params;
  // Server-read section switch (AdSense low-value fix,
  // 2026-12-23): the gate renders the real page into the server
  // HTML while the section is open, instead of the client-side
  // "Loading…" placeholder a crawler used to see.
  const sectionOpen = await getStudioSectionOpenServer("free-design-download");
  const collection = getCollection(params.slug);
  if (collection) {
    const all = await getAllDesigns();
    const picks = collection.picks
      .map((p) => ({ design: all.find((d) => d.slug === p.slug), why: p.why }))
      .filter((p): p is { design: Design; why: (typeof collection.picks)[number]["why"] } => Boolean(p.design));
    const guides = picks.length > 0 ? relatedGuides(await getAllBlogPosts(), picks[0].design, 3) : [];
    return (
      <StudioGate section="free-design-download" initialAccess={sectionOpen}>
        <DesignCollectionView collection={collection} picks={picks} guides={guides} />
      </StudioGate>
    );
  }
  const design = await findDesign(params.slug);
  if (!design || design.hidden) notFound();
  // Download count beside the design (owner, 2026-12-12
  // ~19:51) is fetched live by the client component — a
  // server-side count read here forced every design page
  // dynamic (no-store fetch), defeating the page cache
  // (speed fix round 2, owner order 2026-12-18).
  const all = await getAllDesigns();
  const related = relatedDesigns(design, all, 4);
  const guides = relatedGuides(await getAllBlogPosts(), design, 3);

  const pageUrl = `${SITE_URL}/free-design-downloads/${design.slug}`;
  const previewUrl = design.preview.startsWith("http") ? design.preview : `${SITE_URL}${design.preview}`;
  const pinUrl =
    "https://www.pinterest.com/pin/create/button/" +
    `?url=${encodeURIComponent(pageUrl)}&media=${encodeURIComponent(previewUrl)}&description=${encodeURIComponent(design.pinterestDescription)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: design.title,
    description: design.description,
    url: pageUrl,
    image: previewUrl,
    keywords: design.keywords.join(", "),
    genre: design.category,
    inLanguage: "en",
    license: `${SITE_URL}/free-design-downloads/license`,
    isAccessibleForFree: true,
    creator: { "@type": "Organization", name: "Team IT Center", url: SITE_URL },
    publisher: { "@type": "Organization", name: "Team IT Center", url: SITE_URL },
    mainEntity: {
      "@type": "ImageObject",
      contentUrl: previewUrl,
      caption: design.title,
      ...(design.widthPx && design.heightPx
        ? { width: design.widthPx, height: design.heightPx }
        : {}),
      license: `${SITE_URL}/free-design-downloads/license`,
      acquireLicensePage: pageUrl,
      creditText: "Team IT Center",
      copyrightNotice: "© Team IT Center",
    },
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Free Design Download", item: `${SITE_URL}/free-design-downloads` },
      { "@type": "ListItem", position: 3, name: design.title, item: pageUrl },
    ],
  };

  const guide = designGuide(design);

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
          <span aria-current="page" className="font-medium text-navy">{design.title}</span>
        </nav>

        {/* Wide left-rail layout (owner order 2026-12-20):
            container widened to 1600px; a 320px rail at the
            far left holds the Wild Way Prints promo card on
            top, above the first ad in that column (the
            300x250 below it, exact size kept). The existing
            two-column main (preview | download info) sits to
            the right of the rail — at full width its columns
            stay ~570px, so preview and download button stay
            fully usable. Below 1280px the rail collapses
            and the card stacks above the content, compact.
            The card is static: it never enters the gate
            dialog and does not move the Native container. */}
        <div className="mt-6 xl:grid xl:grid-cols-[320px_minmax(0,1fr)] xl:gap-8">
          <aside aria-label="Store and offers" className="mb-10 xl:mb-0">
            <div className="xl:sticky xl:top-24">
              <div className="flex justify-center xl:justify-start">
                <StorePromoCard seed={design.slug} widthClass="max-w-[260px] xl:max-w-[320px]" />
              </div>
              <div className="mt-6 flex justify-center xl:justify-start">
                <div className="w-[300px] max-w-full">
                  <AdsterraBanner300 promo={false} />
                </div>
              </div>
            </div>
            {/* FindFreelancer promo in the rail under the
                store card + ad stack (owner rule 2026-12-20
                19:47 +06: the panel on every page, a
                different category variant per design page).
                Outside the sticky block so the tall stack
                never clips; ads and gate untouched. */}
            <FindFreelancerPromo className="mt-6" seed={design.slug} layout="rail" />
          </aside>
          <div className="min-w-0">
        {/* Design-panel ads (owner, 2026-12-12): top, side and
            bottom placements on design pages. The download gate
            owns the Native unit while it is open — gate
            arbitration (2026-12-15) unmounts the page Native
            below for exactly that window, so the singleton
            container never clashes. */}
        <AdsterraBanner728 promo={false} />

        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          <div>
            {/* Natural aspect ratio, never cropped (owner,
                2026-12-12). Transparent designs preview on a
                checkerboard with a White mode (owner,
                2026-12-13). */}
            <DesignPreview src={design.preview} alt={`Preview of ${design.title}`} transparent={!!design.transparentPng} />
            <p className="mt-2 text-xs text-slate-500">
              <T k="designs.previewNote" />
            </p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{design.category}</p>
            <h1 className="mt-2 text-3xl font-bold leading-tight text-navy">{design.title}</h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{design.description}</p>

            <div className="mt-6">
              <DesignDownloadGate slug={design.slug} title={design.title} transparentPng={!!design.transparentPng} />
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                <T k="designs.honestLine" />
              </p>
              <DesignDownloadCount slug={design.slug} initialCount={null} />
            </div>

            <div className="mt-4">
              <a
                href={pinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy hover:bg-bg"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C6.5 2 2 6.5 2 12c0 4.2 2.6 7.8 6.3 9.3-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.9 0 1.3.6 1.3 1.4 0 .9-.6 2.2-.9 3.4-.2 1 .5 1.9 1.6 1.9 1.9 0 3.3-2 3.3-4.8 0-2.5-1.8-4.3-4.4-4.3a4.6 4.6 0 0 0-4.7 4.6c0 .9.3 1.9.8 2.4.1.1.1.2.1.3l-.3 1.1c0 .2-.2.2-.4.1-1.2-.6-2-2.3-2-3.8 0-3.1 2.2-5.9 6.5-5.9 3.4 0 6 2.4 6 5.7 0 3.4-2.1 6.1-5.1 6.1-1 0-1.9-.5-2.3-1.1l-.6 2.4c-.2.9-.8 1.9-1.2 2.6.9.3 1.9.4 2.9.4 5.5 0 10-4.5 10-10S17.5 2 12 2z" />
                </svg>
                <T k="designs.pinIt" />
              </a>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-navy">
                <T k="designs.factsTitle" />
              </h2>
              <table className="mt-3 w-full overflow-hidden rounded-lg border border-slate-200 text-sm">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <th scope="row" className="bg-bg px-4 py-2.5 text-left font-semibold text-slate-500">
                      <T k="designs.category" />
                    </th>
                    <td className="px-4 py-2.5 text-slate-700">
                      <Link
                        href={`/free-design-downloads/category/${categorySlug(design.category)}`}
                        className="font-medium text-cyan hover:underline"
                      >
                        {design.category}
                      </Link>
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <th scope="row" className="bg-bg px-4 py-2.5 text-left font-semibold text-slate-500">
                      <T k="designs.fileType" />
                    </th>
                    <td className="px-4 py-2.5 text-slate-700">
                      {/* Match the formats the download step
                          actually offers (2026-12-15 click-test
                          fix: transparent designs default to PNG
                          there, so the details must say so). */}
                      <T k={design.transparentPng ? "designs.fileTypeValuePng" : "designs.fileTypeValue"} />
                    </td>
                  </tr>
                  {/* Original size (owner rule 2026-12-20): pixel
                      dimensions measured from the real file +
                      print size at 300 DPI. Shown only when the
                      dimensions are known. */}
                  {design.widthPx && design.heightPx ? (
                    <tr className="border-b border-slate-200">
                      <th scope="row" className="bg-bg px-4 py-2.5 text-left font-semibold text-slate-500">
                        <T k="designs.originalSize" />
                      </th>
                      <td className="px-4 py-2.5 text-slate-700">
                        <T
                          k="designs.originalSizeValue"
                          vars={{
                            w: design.widthPx.toLocaleString("en-US"),
                            h: design.heightPx.toLocaleString("en-US"),
                            pw: designPrintSize(design)?.wIn ?? "",
                            ph: designPrintSize(design)?.hIn ?? "",
                          }}
                        />
                      </td>
                    </tr>
                  ) : null}
                  {formatFileSize(design.fileSize) ? (
                    <tr className="border-b border-slate-200">
                      <th scope="row" className="bg-bg px-4 py-2.5 text-left font-semibold text-slate-500">
                        <T k="designs.fileSize" />
                      </th>
                      <td className="px-4 py-2.5 text-slate-700">{formatFileSize(design.fileSize)}</td>
                    </tr>
                  ) : null}
                  <tr className="border-b border-slate-200">
                    <th scope="row" className="bg-bg px-4 py-2.5 text-left font-semibold text-slate-500">
                      <T k="designs.license" />
                    </th>
                    <td className="px-4 py-2.5 text-slate-700">
                      <T k="designs.licenseShort" />{" "}
                      <Link href="/free-design-downloads/license" className="font-medium text-cyan hover:underline">
                        <T k="designs.readLicense" />
                      </Link>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="bg-bg px-4 py-2.5 text-left font-semibold text-slate-500">
                      <T k="designs.downloadFact" />
                    </th>
                    <td className="px-4 py-2.5 text-slate-700">
                      <T k="designs.downloadFactValue" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                <T k="designs.keywords" />
              </p>
              <p className="mt-2 flex flex-wrap gap-1.5">
                {design.keywords.map((k) => (
                  <span key={k} className="rounded-full border border-slate-200 bg-bg px-2.5 py-1 text-[11px] text-slate-600">
                    {k}
                  </span>
                ))}
              </p>
            </div>

            <AdsterraBanner300 className="mt-8" promo={false} />

            {/* Pre-FAQ slot (2026-12-15 click-test fix): this
                was the 160x600 skyscraper, which never painted
                on detail pages — Adsterra recorded no
                impressions for that unit on this site (Dec 12–14
                checks) and its iframe-only code gives the fill
                watcher no reliable evidence. The Native unit
                fills on this site (listing/category pages paint
                it), so it carries this slot now; gate arbitration
                suppresses it while the download gate is open. */}
            <AdsterraNativeBanner className="mt-8" promo={false} />
          </div>
        </div>

        {/* How-to-use guide (AdSense low-value fix, 2026-12-23):
            what this design is for, its real print/screen size
            from the measured file, and the license in plain
            words — built per design from its own category,
            subject and dimensions (src/lib/designGuide.ts),
            server-rendered with the rest of the page. */}
        <section className="mt-14 max-w-3xl">
          <h2 className="text-2xl font-bold text-navy">
            <BiText text={guide.heading} />
          </h2>
          {guide.sections.map((section) => (
            <div key={section.heading.en} className="mt-8">
              <h3 className="text-lg font-bold text-navy">
                <BiText text={section.heading} />
              </h3>
              {section.paragraphs.map((p, i) => (
                <p key={i} className="mt-3 text-sm leading-relaxed text-slate-600">
                  <BiText text={p} />
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 ? (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
                  {section.bullets.map((b) => (
                    <li key={b.en}>
                      <BiText text={b} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
          <p className="mt-6 text-sm">
            <Link href="/free-design-downloads/license" className="font-medium text-cyan hover:underline">
              <T k="designs.readLicense" />
            </Link>
            <span aria-hidden="true" className="text-slate-400"> · </span>
            <Link
              href={`/free-design-downloads/category/${categorySlug(design.category)}`}
              className="font-medium text-cyan hover:underline"
            >
              <T k="designs.viewAllCategory" />
            </Link>
          </p>
        </section>

        <DesignFaq faq={designFaq(design)} />

        <AdsterraBanner728 className="mt-10" promo={false} />

        {related.length > 0 ? (
          <section className="mt-14">
            <h2 className="text-2xl font-bold text-navy">
              <T k="designs.related" />
            </h2>
            <div className="mt-5 columns-1 gap-5 sm:columns-2 lg:columns-3 min-[1600px]:columns-4">
              {related.map((d) => (
                <article key={d.slug} className="mb-5 break-inside-avoid overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <Link
                    href={`/free-design-downloads/${d.slug}`}
                    className="block bg-slate-100"
                    style={d.transparentPng ? CHECKERBOARD_STYLE : undefined}
                  >
                    <Image
                      src={d.preview}
                      alt={d.title}
                      width={600}
                      height={900}
                      className="w-full object-contain"
                      style={{
                        aspectRatio: String(
                          Math.min(2.6, Math.max(0.5, d.aspect ?? (d.transparentPng ? 4 / 3 : 2 / 3))),
                        ),
                      }}
                      unoptimized
                    />
                  </Link>
                  <div className="p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{d.category}</p>
                    <h3 className="mt-1 text-sm font-bold leading-snug text-navy">
                      <Link href={`/free-design-downloads/${d.slug}`} className="hover:text-cyan">
                        {d.title}
                      </Link>
                    </h3>
                    {d.widthPx && d.heightPx ? (
                      <p className="mt-1 text-xs text-slate-500">
                        <T
                          k="designs.cardSize"
                          vars={{ w: d.widthPx.toLocaleString("en-US"), h: d.heightPx.toLocaleString("en-US") }}
                        />
                      </p>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <AdsterraBanner728 className="mt-12" promo={false} />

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

        <AdsterraBanner300 className="mt-10" promo={false} />

        <p className="mt-10">
          <Link href="/free-design-downloads" className="text-sm font-medium text-cyan hover:underline">
            ← <T k="designs.backToList" />
          </Link>
        </p>
          </div>
        </div>
      </section>
      <AdsterraBottomAnchor />
      <AdsterraSocialBar />
    </StudioGate>
  );
}
