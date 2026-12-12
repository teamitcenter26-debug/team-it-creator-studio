import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/lib/language";
import { notFound } from "next/navigation";
import { BLOG_POSTS, getBlogPost, type ArticleBlock } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { getSupabase } from "@/lib/supabase/client";
import { AdsterraBanner300, AdsterraBanner728, AdsterraNativeBanner } from "@/components/AdsterraAds";

// Blog articles render per request (same as the homepage): the featured
// image is controlled from the admin panel (/admin/blog-images) and must
// appear right after the owner uploads it, never from a stale cache.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/**
 * Featured (cover) image for one post, controlled from the admin panel
 * (public.blog_featured_images). Defensive: the table may not exist yet
 * (SQL not run) or the fetch may fail — the article renders without an
 * image either way.
 */
async function getFeaturedImage(slug: string): Promise<{ src: string; alt: string } | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("blog_featured_images")
      .select("image_data, alt_text")
      .eq("slug", slug)
      .maybeSingle();
    if (error || !data?.image_data) return null;
    return { src: data.image_data, alt: data.alt_text ?? "" };
  } catch {
    return null;
  }
}

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = getBlogPost(params.slug);
  if (!post) return { title: "Guide not found", robots: { index: false, follow: false } };
  // Owner-supplied SEO title (2026-12-10) is the meta title; the on-page H1 stays the article title.
  const metaTitle = post.seoTitle ?? post.title;
  return {
    title: metaTitle,
    description: post.description,
    keywords: post.tags,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: `${metaTitle} | Team IT Creator Studio`,
      description: post.description,
      url: `${SITE_URL}/blog/${post.slug}`,
      type: "article",
      siteName: "Team IT Creator Studio",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${metaTitle} | Team IT Creator Studio`,
      description: post.description,
      images: ["/og-image.jpg"],
    },
  };
}

function renderBlock(block: ArticleBlock, key: number) {
  switch (block.type) {
    case "p":
      return (
        <p key={key} className="mt-6 text-base leading-relaxed text-slate-700">
          {block.text}
        </p>
      );
    case "h2":
      return (
        <h2 key={key} className="mt-10 border-l-4 border-cyan pl-4 text-2xl font-bold text-navy">
          {block.text}
        </h2>
      );
    case "links":
      // Clickable link list (owner SEO checklist 2026-12-10: internal links
      // to Features, Pricing and About). Internal paths use Next Link;
      // the website URL and mailto use a plain anchor.
      return (
        <div key={key} className="mt-6 rounded-xl border border-cyan/30 bg-white p-5">
          {block.links.map((link) => {
            const display = link.href.startsWith("/") ? `${SITE_URL}${link.href}` : link.href.replace("mailto:", "");
            return (
              <p key={link.href} className="mt-1 text-base leading-relaxed text-slate-700 first:mt-0">
                <span className="font-semibold text-navy">{link.label}: </span>
                {link.href.startsWith("/") ? (
                  <Link href={link.href} className="font-medium text-cyan hover:underline">
                    {display}
                  </Link>
                ) : (
                  <a
                    href={link.href}
                    {...(link.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="font-medium text-cyan hover:underline"
                  >
                    {display}
                  </a>
                )}
              </p>
            );
          })}
        </div>
      );
    case "lead":
      // Bold lead-in followed by regular text, exactly as in the reference.
      return (
        <p key={key} className="mt-6 text-base leading-relaxed text-slate-700">
          <strong className="font-bold text-navy">{block.lead}</strong> {block.text}
        </p>
      );
    case "lines":
      // The reference shows its ```csv block as plain text lines, so each
      // line renders as its own text line, unchanged.
      return (
        <div key={key} className="mt-6">
          {block.lines.map((line, i) => (
            <p key={i} className="mt-1 break-words text-base leading-relaxed text-slate-700">
              {line}
            </p>
          ))}
        </div>
      );
    case "table":
      // A markdown table from the reference, rendered as a real table
      // (2026-12-02 audit fix: raw "|" pipes used to show as plain text).
      return (
        <div key={key} className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {block.headers.map((h) => (
                  <th key={h} className="border-b border-slate-200 bg-bg px-3 py-2 text-left font-bold text-navy">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className="border-b border-slate-100 last:border-b-0">
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2 align-top leading-relaxed text-slate-700">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "faq":
      return (
        <div key={key}>
          <h2 className="mt-10 text-2xl font-bold text-navy"><T k="blog.faq" /></h2>
          {block.items.map((item) => (
            <div key={item.q}>
              <p className="mt-6 font-bold text-navy">{item.q}</p>
              <p className="mt-3 text-base leading-relaxed text-slate-700">{item.a}</p>
            </div>
          ))}
        </div>
      );
  }
}

/**
 * In-article ad placements (owner, 2026-12-12: "আঠারোটা blog এর
 * ভিতরে বিজ্ঞাপনগুলা ঢুকিয়ে দাও. আরো." — more ads inside every
 * Creator Blog article). Returns the block indexes AFTER which an
 * in-article banner sits. Rules, so reading is not ruined:
 *  * never in the first screenful — the first ad comes only after
 *    4 content blocks, and only in articles with 8+ content blocks;
 *  * a second ad only in long articles (14+ content blocks), at
 *    least 6 content blocks after the first and with at least 3
 *    content blocks still to read after it;
 *  * hard cap of 2 in-article ads per article;
 *  * ads sit after a text block (p/lead/lines/table), never right
 *    before a heading, table of links, or the FAQ.
 * "Content blocks" are p/lead/lines/table/faq — headings and link
 * boxes do not count toward the spacing.
 */
function inArticleAdAfterIndexes(body: ArticleBlock[]): Set<number> {
  const isContent = (b: ArticleBlock) =>
    b.type === "p" || b.type === "lead" || b.type === "lines" || b.type === "table" || b.type === "faq";
  const canFollow = (b: ArticleBlock) =>
    b.type === "p" || b.type === "lead" || b.type === "lines" || b.type === "table";
  const totalContent = body.filter(isContent).length;
  const after = new Set<number>();
  if (totalContent < 8) return after;

  let contentSeen = 0;
  let firstAdContentAt = -1;
  for (let i = 0; i < body.length && after.size < 2; i++) {
    if (isContent(body[i])) contentSeen += 1;
    if (!canFollow(body[i])) continue;
    const remaining = totalContent - contentSeen;
    if (after.size === 0) {
      if (contentSeen >= 4 && remaining >= 3) {
        after.add(i);
        firstAdContentAt = contentSeen;
      }
    } else if (
      totalContent >= 14 &&
      contentSeen >= firstAdContentAt + 6 &&
      contentSeen >= Math.ceil(totalContent * 0.6) &&
      remaining >= 3
    ) {
      after.add(i);
    }
  }
  return after;
}

/**
 * Single guide view. The full article text comes from the owner, transcribed
 * exactly from the reference page he supplied — it is never invented here.
 * Posts without a body yet show the supplied description and a "coming soon"
 * note until he sends that article.
 */
export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = getBlogPost(params.slug);
  if (!post) notFound();
  // Featured image: admin-uploaded first, else the post's own image
  // when set. Nothing when neither exists.
  const featured = (await getFeaturedImage(post.slug)) ?? post.image ?? null;
  const inArticleAds = post.body ? inArticleAdAfterIndexes(post.body) : new Set<number>();
  // 300x250 placement (2026-12-12): the SECOND in-article slot is
  // the rectangle (the 728x90 does not fill in Bangladesh); when
  // an article earns fewer than two in-article slots, the
  // rectangle sits after the content, before the native unit.
  // Exactly one rectangle per article either way.
  const inArticleAdOrder = [...inArticleAds].sort((a, b) => a - b);
  const rectangleAfterIndex = inArticleAdOrder.length >= 2 ? inArticleAdOrder[1] : null;
  // BlogPosting structured data (SEO 2026-12-09): the post's own
  // title, description and date — nothing new is claimed.
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): the post's own tags as
    // the schema.org keywords field — for the Bangladesh article these are
    // exactly his 10 supplied SEO tags. Meta only, per post.
    keywords: post.tags.join(", "),
    datePublished: post.date,
    author: { "@type": "Organization", name: "Team IT Creator Studio", url: `${SITE_URL}/creator-studio` },
    publisher: {
      "@type": "Organization",
      name: "Team IT Creator Studio",
      url: `${SITE_URL}/creator-studio`,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/team-it-centre-logo.jpg` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": `${SITE_URL}/blog/${post.slug}` },
  };
  return (
    <div className="bg-bg text-slate">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }} />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <Link href="/blog" className="inline-block rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-cyan hover:text-cyan">
            <T k="blog.back" />
          </Link>
        </div>

        <p className="mt-8">
          <span className="rounded-full bg-cyan/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-cyan">{post.category}</span>
        </p>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{post.title}</h1>
        <p className="mt-3 text-xs text-slate-500">
          {post.date}
          {post.readTime ? (
            <>
              {" • "}
              <T k="blog.minRead" vars={{ minutes: Number.parseInt(post.readTime, 10) || 0 }} />
            </>
          ) : (
            ""
          )}
        </p>

        {/* Adsterra Banner 728x90 (owner order 2026-12-11) — Creator Blog only. */}
        <AdsterraBanner728 className="mt-8" />

        {featured ? (
          // Featured image (admin-uploaded, or the post's own image).
          // eslint-disable-next-line @next/next/no-img-element
          <img src={featured.src} alt={featured.alt} className="mt-8 w-full rounded-xl border border-slate-200" />
        ) : null}

        {post.body ? (
          <div>
            {post.body.flatMap((block, i) => {
              const rendered = [renderBlock(block, i)];
              if (inArticleAds.has(i)) {
                rendered.push(
                  // In-article Adsterra ad (owner, 2026-12-12) —
                  // Creator Blog only, labelled, collapses if
                  // unfilled. First slot 728x90, second 300x250.
                  i === rectangleAfterIndex ? (
                    <AdsterraBanner300 key={`in-article-ad-${i}`} className="my-10" />
                  ) : (
                    <AdsterraBanner728 key={`in-article-ad-${i}`} className="my-10" />
                  ),
                );
              }
              return rendered;
            })}
          </div>
        ) : (
          <>
            <p className="mt-6 text-base leading-relaxed text-slate-700">{post.description}</p>
            <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6">
              <p className="text-sm leading-relaxed text-slate-600">
                <T k="blog.comingSoon" />
              </p>
            </div>
          </>
        )}

        {/* Adsterra 300x250 after the content (2026-12-12) — only
            when the article did not already earn it as the second
            in-article slot; one rectangle per article. */}
        {rectangleAfterIndex === null ? <AdsterraBanner300 className="mt-10" /> : null}

        {/* Adsterra Native Banner (owner order 2026-12-11) — Creator Blog only. */}
        <AdsterraNativeBanner className="mt-10" />

        <div className="mt-10 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <span key={tag} className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
