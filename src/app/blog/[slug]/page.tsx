import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { T } from "@/lib/language";
import { notFound } from "next/navigation";
import { type ArticleBlock, type BlogPost } from "@/lib/blog";
import { findBlogPost, getAllBlogPosts, relatedBlogPosts } from "@/lib/blogDb";
import { getAllDesigns } from "@/lib/designsDb";
import { CHECKERBOARD_STYLE } from "@/lib/checkerboard";
import { SITE_URL } from "@/lib/site";
import { getSupabase } from "@/lib/supabase/client";
import { AdsterraBanner300, AdsterraBanner728, AdsterraNativeBanner, AdsterraSocialBar } from "@/components/AdsterraAds";
import BlogSidebar from "@/components/BlogSidebar";
import BlogAuthorBox from "@/components/BlogAuthorBox";
import { blogTopicFor } from "@/lib/blogTopics";

// Blog articles are cached with a 60-second refresh (speed
// fix, owner order 2026-12-18 — they used to render per
// request, which made every article slow). The admin
// featured image still appears promptly: within about a
// minute of upload, on the next refresh.
export const revalidate = 86400; // Vercel limit fix 2026-12-26: detail pages churn ISR writes // CPU audit 2026-12-23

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
    // Base64 covers are served via /api/blog-cover/[slug] so the
    // article HTML stays small and the image is edge-cacheable
    // (cache fix 2026-12-22); real URLs pass through unchanged.
    const src = data.image_data.startsWith("data:")
      ? `/api/blog-cover/${slug}`
      : data.image_data;
    return { src, alt: data.alt_text ?? "" };
  } catch {
    return null;
  }
}

export async function generateStaticParams() {
  // Merged list (built-ins + Admin posts) so every published
  // article prerenders; posts published later render on first
  // request, then cache. Hidden posts stay 404 via
  // findBlogPost below.
  const posts = await getAllBlogPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  // Merged lookup (owner, 2026-12-13): Admin-written posts and
  // built-in overrides resolve here; hidden posts 404.
  const post = await findBlogPost(params.slug);
  if (!post) return { title: "Guide not found", robots: { index: false, follow: false } };
  // Owner-supplied SEO title (2026-12-10) is the meta title; the on-page H1 stays the article title.
  // SEO batch 2026-12-12: every post now carries a keyword-led seoTitle
  // and a concise seoDescription; the featured image (when it is a real
  // URL, not an inline data image) becomes the social-share image.
  const metaTitle = post.seoTitle ?? post.title;
  const metaDescription = post.seoDescription ?? post.description;
  const featured = (await getFeaturedImage(post.slug)) ?? post.image ?? null;
  const shareImage =
    featured && (featured.src.startsWith("http") || featured.src.startsWith("/"))
      ? { url: featured.src, alt: featured.alt || post.title }
      : { url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" };
  return {
    title: metaTitle,
    description: metaDescription,
    keywords: post.tags,
    alternates: { canonical: `/blog/${post.slug}` },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${metaTitle} | Team IT Creator Studio`,
      description: metaDescription,
      url: `${SITE_URL}/blog/${post.slug}`,
      type: "article",
      siteName: "Team IT Creator Studio",
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      authors: ["Team IT Center"],
      section: post.category,
      tags: post.tags,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title: `${metaTitle} | Team IT Creator Studio`,
      description: metaDescription,
      images: [shareImage.url],
    },
  };
}

/** Render inline markdown-lite inside plain text (owner,
    2026-12-24): **bold**, [text](url) links, ![alt](img)
    images and [![alt](img)](url) clickable images that open
    the linked website. Only same-site paths, https URLs and
    mailto links render; anything else stays plain text. */
function isSafeInlineHref(href: string): boolean {
  if (href.startsWith("/") && !href.startsWith("//")) return true;
  if (/^https:\/\//i.test(href)) return true;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(href)) return true;
  return false;
}

function renderInline(text: string): React.ReactNode[] {
  const pattern =
    /\[!\[([^\]]*)\]\((\S+)\)\]\((\S+)\)|!\[([^\]]*)\]\((\S+)\)|\[([^\]]+)\]\((\S+)\)|\*\*([^*]+)\*\*/g;
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [whole, liAlt, liSrc, liHref, imgAlt, imgSrc, linkText, linkHref, bold] = m;
    if (liSrc && isSafeInlineHref(liSrc)) {
      const img = (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={k} src={liSrc} alt={liAlt} loading="lazy" className="mx-auto block max-h-[480px] w-auto rounded-xl border border-slate-200 object-contain" />
      );
      out.push(
        isSafeInlineHref(liHref) ? (
          liHref.startsWith("/") ? (
            <Link key={k} href={liHref} className="block">{img}</Link>
          ) : (
            <a key={k} href={liHref} target="_blank" rel={externalRel(liHref)} className="block">{img}</a>
          )
        ) : (
          img
        ),
      );
    } else if (imgSrc && isSafeInlineHref(imgSrc)) {
      out.push(
        // eslint-disable-next-line @next/next/no-img-element
        <img key={k} src={imgSrc} alt={imgAlt} loading="lazy" className="mx-auto block max-h-[480px] w-auto rounded-xl border border-slate-200 object-contain" />,
      );
    } else if (linkHref && isSafeInlineHref(linkHref)) {
      out.push(
        linkHref.startsWith("/") ? (
          <Link key={k} href={linkHref} className="font-medium text-cyan hover:underline">{linkText}</Link>
        ) : (
          <a key={k} href={linkHref} {...(linkHref.startsWith("http") ? { target: "_blank", rel: externalRel(linkHref) } : {})} className="font-medium text-cyan hover:underline">{linkText}</a>
        ),
      );
    } else if (bold) {
      out.push(
        <strong key={k} className="font-bold text-navy">{bold}</strong>,
      );
    } else {
      out.push(whole);
    }
    k += 1;
    last = m.index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Commercial outbound links (owner blog safety rule,
    2026-12-19): buy/affiliate destinations — the owner's
    store and affiliate sites, Amazon, Fiverr — render with
    rel="sponsored" so search engines treat them as paid/
    affiliate links, per Google's link guidance. Every other
    external link keeps the plain noopener treatment. */
function isCommercialHref(href: string): boolean {
  let host: string;
  try {
    host = new URL(href).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host === "wildwayprints.com" || host.endsWith(".wildwayprints.com")) return true;
  if (host === "the-coloring-book-edit.vercel.app") return true;
  if (host === "findfreelancer.vercel.app") return true;
  if (host.startsWith("amazon.") || host.includes(".amazon.")) return true;
  if (host === "fiverr.com" || host.endsWith(".fiverr.com")) return true;
  return false;
}

function externalRel(href: string): string {
  return isCommercialHref(href) ? "sponsored noopener" : "noopener noreferrer";
}

function renderBlock(
  block: ArticleBlock,
  key: number,
  designsBySlug: Map<string, { slug: string; title: string; preview: string; transparentPng?: boolean }>,
) {
  switch (block.type) {
    case "p": {
      // Older stored bodies kept "### Heading" / "## Heading"
      // as paragraph text; render them as real headings.
      if (/^###\s+/m.test(block.text)) {
        return (
          <div key={key}>
            {block.text.split(/\n+/).map((line, i) => {
              const m = line.trim().match(/^###\s+(.+)$/);
              return m ? (
                <h3 key={i} className="mt-8 text-xl font-bold text-navy">
                  {renderInline(m[1])}
                </h3>
              ) : (
                <p key={i} className="mt-6 text-base leading-relaxed text-slate-700">
                  {renderInline(line)}
                </p>
              );
            })}
          </div>
        );
      }
      const h2 = block.text.trim().match(/^##\s+(.+)$/);
      if (h2) {
        return (
          <h2 key={key} className="mt-10 border-l-4 border-cyan pl-4 text-2xl font-bold text-navy">
            {renderInline(h2[1])}
          </h2>
        );
      }
      return (
        <p key={key} className="mt-6 text-base leading-relaxed text-slate-700">
          {renderInline(block.text)}
        </p>
      );
    }
    case "h2":
      return (
        <h2 key={key} className="mt-10 border-l-4 border-cyan pl-4 text-2xl font-bold text-navy">
          {renderInline(block.text)}
        </h2>
      );
    case "h3":
      return (
        <h3 key={key} className="mt-8 text-xl font-bold text-navy">
          {renderInline(block.text)}
        </h3>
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
                    {...(link.href.startsWith("http") ? { target: "_blank", rel: externalRel(link.href) } : {})}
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
          <strong className="font-bold text-navy">{block.lead}</strong> {renderInline(block.text)}
        </p>
      );
    case "lines":
      // The reference shows its ```csv block as plain text lines, so each
      // line renders as its own text line, unchanged.
      return (
        <div key={key} className="mt-6">
          {block.lines.map((line, i) => (
            <p key={i} className="mt-1 break-words text-base leading-relaxed text-slate-700">
              {renderInline(line)}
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
                      {renderInline(cell)}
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
              <p className="mt-3 text-base leading-relaxed text-slate-700">{renderInline(item.a)}</p>
            </div>
          ))}
        </div>
      );
    case "design": {
      // Clickable design (owner, 2026-12-13): the reader sees
      // the design while reading; clicking opens its Free
      // Design Download page. A hidden/unknown design renders
      // nothing.
      const design = designsBySlug.get(block.slug);
      if (!design) return null;
      return (
        <figure key={key} className="mt-6">
          <Link
            href={`/free-design-downloads/${design.slug}`}
            className="block overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-cyan"
          >
            <span className="block" style={design.transparentPng ? CHECKERBOARD_STYLE : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={design.preview} alt={design.title} loading="lazy" className="mx-auto max-h-[420px] w-auto object-contain" />
            </span>
            <span className="block px-4 py-3 text-center">
              <span className="block font-bold text-navy">{design.title}</span>
              <span className="mt-1 block text-sm font-medium text-cyan">
                <T k="blog.designFreeDownload" />
              </span>
            </span>
          </Link>
        </figure>
      );
    }
    case "image": {
      const img = (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={block.src} alt={block.alt} loading="lazy" className="mx-auto max-h-[480px] w-auto rounded-xl border border-slate-200 object-contain" />
      );
      return (
        <figure key={key} className="mt-6">
          {block.href && (block.href.startsWith("/") && !block.href.startsWith("//") || /^https:\/\//i.test(block.href)) ? (
            block.href.startsWith("/") ? (
              <Link href={block.href} className="block">
                {img}
              </Link>
            ) : (
              <a href={block.href} target="_blank" rel={externalRel(block.href)} className="block">
                {img}
              </a>
            )
          ) : (
            img
          )}
          {block.alt ? <figcaption className="mt-2 text-center text-sm text-slate-500">{block.alt}</figcaption> : null}
        </figure>
      );
    }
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
 * Internal-link targets for one guide (SEO batch 2026-12-12): the
 * tools and admission pages the guide genuinely leads to, matched
 * from the post's own category, title and tags. Tool links come
 * first, then the training/admission pages for Bangladesh readers;
 * capped at four so the block stays a helpful signpost, not a
 * link farm.
 */
function exploreLinksFor(post: BlogPost): { href: string; labelKey: string }[] {
  const haystack = `${post.category} ${post.title} ${post.tags.join(" ")}`.toLowerCase();
  const links: { href: string; labelKey: string }[] = [];
  const add = (href: string, labelKey: string) => {
    if (!links.some((l) => l.href === href)) links.push({ href, labelKey });
  };
  if (/bangladesh|digital skills|training|freelanc/.test(haystack)) {
    add("/admission", "blog.linkAdmission");
    add("/offline-admission", "blog.linkOffline");
    add("/paid-classes", "blog.linkPaidClasses");
  }
  if (/metadata|keyword|csv|title|embedding|tag/.test(haystack)) add("/metadata-remover", "blog.linkRemover");
  if (/script|illustrator|eps|vector/.test(haystack)) add("/vector-scripts", "blog.linkScripts");
  // Free Design Download cross-link (owner, 2026-12-12 ~16:54): the
  // design library's SEO is joined with the blog's — design-related
  // guides point to the free designs, and the section is always in
  // the explore list so readers can find it from any guide.
  if (/poster|design|christmas|seasonal|greeting|calendar|template/.test(haystack)) add("/free-design-downloads", "blog.linkDesigns");
  add("/creator-studio", "blog.linkStudio");
  add("/free-design-downloads", "blog.linkDesigns");
  add("/admission", "blog.linkAdmission");
  return links.slice(0, 4);
}

/**
 * Single guide view. The full article text comes from the owner, transcribed
 * exactly from the reference page he supplied — it is never invented here.
 * Posts without a body yet show the supplied description and a "coming soon"
 * note until he sends that article.
 */
export default async function BlogPostPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  // Merged blog (owner, 2026-12-13): Admin-written posts and
  // built-in overrides; a hidden post is not in the list, so
  // its page 404s.
  const allPosts = await getAllBlogPosts();
  const post = allPosts.find((p) => p.slug === params.slug);
  if (!post) notFound();
  // Designs referenced by "design" blocks in the article
  // (owner, 2026-12-13): preview + title for the clickable
  // in-article design cards.
  const designsBySlug = new Map(
    (await getAllDesigns()).map((d) => [
      d.slug,
      { slug: d.slug, title: d.title, preview: d.preview, transparentPng: d.transparentPng },
    ]),
  );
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
  // BlogPosting structured data (SEO 2026-12-09; completed 2026-12-12
  // with dateModified, image, section, language and the Blog parent):
  // the post's own title, description and dates — nothing new is claimed.
  // Broad topic for visible navigation (AdSense low-value fix,
  // 2026-12-23): the stored category is a keyword phrase, so the
  // chip and breadcrumb show the topic and link to its page. The
  // stored category/tags stay in meta + JSON-LD only.
  const topic = blogTopicFor(post);
  const shareImageUrl =
    featured && (featured.src.startsWith("http") || featured.src.startsWith("/"))
      ? featured.src.startsWith("http")
        ? featured.src
        : `${SITE_URL}${featured.src}`
      : `${SITE_URL}/og-image.jpg`;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seoDescription ?? post.description,
    // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): the post's own tags as
    // the schema.org keywords field — for the Bangladesh article these are
    // exactly his 10 supplied SEO tags. Meta only, per post.
    keywords: post.tags.join(", "),
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    inLanguage: "en",
    articleSection: post.category,
    image: shareImageUrl,
    author: { "@type": "Organization", name: "Team IT Center", url: SITE_URL },
    publisher: {
      "@type": "Organization",
      name: "Team IT Center",
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/team-it-centre-logo.jpg` },
    },
    isPartOf: { "@type": "Blog", name: "Creator Blog", url: `${SITE_URL}/blog` },
    mainEntityOfPage: { "@type": "WebPage", "@id": `${SITE_URL}/blog/${post.slug}` },
  };
  // Breadcrumb structured data (SEO batch 2026-12-12) — matches the
  // visible breadcrumb trail rendered above the article.
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Creator Blog", item: `${SITE_URL}/blog` },
      { "@type": "ListItem", position: 3, name: topic.name, item: `${SITE_URL}/blog/topic/${topic.slug}` },
      { "@type": "ListItem", position: 4, name: post.title, item: `${SITE_URL}/blog/${post.slug}` },
    ],
  };
  // FAQ structured data (SEO batch 2026-12-12): only when the article
  // itself carries an FAQ block — the questions/answers are the post's own.
  const faqBlock = post.body?.find((b) => b.type === "faq");
  const faqJsonLd =
    faqBlock && faqBlock.type === "faq"
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqBlock.items.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }
      : null;
  // Internal links (SEO batch 2026-12-12): related guides by shared
  // tags/category, plus the tools and admission pages this guide
  // genuinely leads to — matched from the post's own category/tags.
  const relatedPosts = relatedBlogPosts(allPosts, post, 3);
  const exploreLinks = exploreLinksFor(post);
  return (
    <div className="bg-bg text-slate">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      {faqJsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }} />
      ) : null}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Two-column layout (owner, 2026-12-13 — from his blog
            template): article + sticky sidebar with the Free
            Design Downloads box and a side ad. */}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="mx-auto w-full max-w-3xl">
        <nav aria-label="Breadcrumb" className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-600">
            <li>
              <Link href="/" className="hover:text-cyan">
                <T k="blog.breadcrumbHome" />
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li>
              <Link href="/blog" className="hover:text-cyan">
                <T k="blog.eyebrow" />
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li>
              <Link href={`/blog/topic/${topic.slug}`} className="hover:text-cyan">
                <T k={topic.labelKey} />
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="text-navy">
              {post.title}
            </li>
          </ol>
        </nav>

        <p className="mt-8">
          <Link
            href={`/blog/topic/${topic.slug}`}
            className="rounded-full bg-cyan/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-cyan hover:underline"
          >
            <T k={topic.labelKey} />
          </Link>
        </p>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{post.title}</h1>
        <p className="mt-3 text-xs text-slate-500">
          <Link href="/about" className="font-semibold text-slate-600 hover:text-cyan hover:underline">
            <T k="blog.byline" />
          </Link>
          {" • "}
          <time dateTime={post.date}>{post.date}</time>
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
          <img src={featured.src} alt={featured.alt || post.title} className="mt-8 w-full rounded-xl border border-slate-200" />
        ) : null}

        {post.body ? (
          <div>
            {post.body.flatMap((block, i) => {
              const rendered = [renderBlock(block, i, designsBySlug)];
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
        <AdsterraSocialBar />

        {/* Keyword tag chips removed (AdSense low-value fix,
            2026-12-23): tags stay in meta keywords / OpenGraph /
            JSON-LD only, never printed on the page. The author
            box takes this spot instead. */}
        <BlogAuthorBox />

        {/* Internal links (SEO batch 2026-12-12): related guides and
            the tools/training this guide leads to — helps readers
            keep going and spreads crawl paths across the site. */}
        {relatedPosts.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-xl font-bold text-navy">
              <T k="blog.related" />
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {relatedPosts.map((related) => (
                <article key={related.slug} className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider">
                    <Link href={`/blog/topic/${blogTopicFor(related).slug}`} className="text-cyan hover:underline">
                      <T k={blogTopicFor(related).labelKey} />
                    </Link>
                  </p>
                  <h3 className="mt-2 text-sm font-bold leading-snug text-navy">
                    <Link href={`/blog/${related.slug}`} className="hover:text-cyan">
                      {related.title}
                    </Link>
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{related.seoDescription ?? related.description}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-10 rounded-xl border border-cyan/30 bg-white p-5">
          <h2 className="text-xl font-bold text-navy">
            <T k="blog.exploreTitle" />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            <T k="blog.exploreDesc" />
          </p>
          <ul className="mt-4 space-y-2">
            {exploreLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm font-medium text-cyan hover:underline">
                  <T k={link.labelKey} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
          </div>

          <BlogSidebar />
        </div>
      </div>
    </div>
  );
}
