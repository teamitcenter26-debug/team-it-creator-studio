import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { T } from "@/lib/language";
import { BLOG_KEYWORDS, type BlogPost } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { AdsterraBanner300, AdsterraBanner728, AdsterraNativeBanner, AdsterraSocialBar } from "@/components/AdsterraAds";
import BlogSidebar from "@/components/BlogSidebar";
import { blogTopicFor, blogTopicsWithCounts } from "@/lib/blogTopics";
import { getAllBlogPosts } from "@/lib/blogDb";
import { notFound } from "next/navigation";

/**
 * Shared Creator Blog listing (ISR plan, owner-approved prep
 * 2026-12-22): page 1 renders at /blog and later pages at
 * /blog/page/[n], so no route reads searchParams and both can
 * be ISR-cached (revalidate=60 on the route files). The old
 * ?page=N URLs redirect in middleware. Layout, ads and copy
 * are unchanged from the previous single-page listing.
 */

/** Posts per list page (owner, 2026-12-12: separate pages 1, 2, 3, 4…
    so the Back button returns the visitor to the page they were on).
    Posts come from getAllBlogPosts (owner, 2026-12-13): the 28
    built-ins merged with Admin-written posts and overrides,
    newest first; before the blog_posts SQL runs it is exactly
    the built-in list. */
export const BLOG_POSTS_PER_PAGE = 9;
const POSTS_PER_PAGE = BLOG_POSTS_PER_PAGE;
export function blogTotalPages(postCount: number): number {
  return Math.max(1, Math.ceil(postCount / POSTS_PER_PAGE));
}

/** Page 1 lives at the canonical /blog; later pages live at
    /blog/page/N (path pagination, ISR plan 2026-12-22).
    The #blog-list fragment lands the visitor at the top of the list. */
function pageHref(page: number): string {
  return page <= 1 ? "/blog#blog-list" : `/blog/page/${page}#blog-list`;
}

function pageUrl(page: number): string {
  return page <= 1 ? `${SITE_URL}/blog` : `${SITE_URL}/blog/page/${page}`;
}

export async function blogListingMetadata(page: number): Promise<Metadata> {
  const posts = await getAllBlogPosts();
  if (page < 1 || page > blogTotalPages(posts.length)) notFound();
  const allTags = Array.from(new Set([...BLOG_KEYWORDS, ...posts.flatMap((p) => p.tags)]));
  const title =
    page > 1
      ? `Creator Blog — Microstock & Graphic Design Guides (Page ${page})`
      : "Creator Blog — Microstock & Graphic Design Guides";
  const description =
    "Free guides for stock contributors and freelancers in Bangladesh: Adobe Stock and Shutterstock metadata, keyword workflows, AI tools, and graphic design training from Team IT Center.";
  return {
    title,
    description,
    keywords: [
      ...allTags,
      "microstock contributor training Bangladesh",
      "Adobe Stock contributor Bangladesh",
      "freelancing training Bangladesh",
      "graphic design course Habiganj",
      "মাইক্রোস্টক প্রশিক্ষণ",
      "গ্রাফিক ডিজাইন কোর্স",
    ],
    alternates: { canonical: page <= 1 ? "/blog" : `/blog/page/${page}` },
    openGraph: {
      title: "Creator Blog | Team IT Creator Studio",
      description,
      url: pageUrl(page),
      type: "website",
      siteName: "Team IT Creator Studio",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Creator Blog | Team IT Creator Studio",
      description,
      images: ["/og-image.jpg"],
    },
  };
}

/**
 * One post card, shared by the listing and the topic pages.
 * AdSense low-value fix (2026-12-23): the card no longer prints the
 * post's keyword tags or its one-off keyword-phrase category — the
 * tags stay in the meta keywords / JSON-LD only. The visible label
 * is the post's broad topic, linking to that topic's page.
 */
export function PostCard({ post }: { post: BlogPost }) {
  const topic = blogTopicFor(post);
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
      <p className="text-[11px] font-semibold uppercase tracking-wider">
        <Link prefetch={false} href={`/blog/topic/${topic.slug}`} className="text-cyan hover:underline">
          <T k={topic.labelKey} />
        </Link>
      </p>
      <h3 className="mt-2 text-xl font-bold leading-snug text-navy">
        <Link prefetch={false} href={`/blog/${post.slug}`} className="hover:text-cyan">
          {post.title}
        </Link>
      </h3>
      <p className="mb-5 mt-3 text-sm leading-relaxed text-slate-600">{post.seoDescription ?? post.description}</p>
      <div className="mt-auto flex items-center justify-between border-t border-slate-200 pt-4">
        <span className="text-xs text-slate-500">
          <time dateTime={post.date}>{post.date}</time>
        </span>
        <Link prefetch={false}
          href={`/blog/${post.slug}`}
          className="rounded-md border border-cyan px-3 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-white"
        >
          <T k="blog.readGuide" />
        </Link>
      </div>
    </article>
  );
}

/**
 * Topic navigation (AdSense low-value fix, 2026-12-23): the broad
 * topics that actually hold posts, with counts, so readers (and
 * reviewers) can see what this blog covers and reach every guide
 * by subject. `current` is a topic slug, or null on the main
 * listing where "All posts" is the current entry.
 */
export function BlogTopicNav({ posts, current }: { posts: BlogPost[]; current: string | null }) {
  const topics = blogTopicsWithCounts(posts);
  const base =
    "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors";
  const idle = "border-slate-300 bg-white text-navy hover:border-cyan hover:text-cyan";
  const active = "border-cyan bg-cyan text-white";
  return (
    <nav aria-label="Blog topics" className="mt-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-navy">
        <T k="blog.topicsTitle" />
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        <li>
          {current === null ? (
            <span aria-current="page" className={`${base} ${active} inline-block`}>
              <T k="blog.topicAll" /> ({posts.length})
            </span>
          ) : (
            <Link prefetch={false} href="/blog" className={`${base} ${idle} inline-block`}>
              <T k="blog.topicAll" /> ({posts.length})
            </Link>
          )}
        </li>
        {topics.map(({ topic, count }) => (
          <li key={topic.slug}>
            {current === topic.slug ? (
              <span aria-current="page" className={`${base} ${active} inline-block`}>
                <T k={topic.labelKey} /> ({count})
              </span>
            ) : (
              <Link prefetch={false} href={`/blog/topic/${topic.slug}`} className={`${base} ${idle} inline-block`}>
                <T k={topic.labelKey} /> ({count})
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Windowed page numbers: 1 … 4 5 6 … 12 (current page ±1, first/last kept). */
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

function Pagination({ current, totalPages }: { current: number; totalPages: number }) {
  if (totalPages <= 1) return null;
  const linkBase =
    "rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors";
  const idle = "border-slate-300 bg-white text-navy hover:border-cyan hover:text-cyan";
  const disabled = "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400";
  return (
    <nav aria-label="Blog pages" className="mt-12 flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {current > 1 ? (
          <Link prefetch={false} href={pageHref(current - 1)} rel="prev" className={`${linkBase} ${idle}`}>
            ← <T k="blog.pagePrev" />
          </Link>
        ) : (
          <span aria-disabled="true" className={`${linkBase} ${disabled}`}>
            ← <T k="blog.pagePrev" />
          </span>
        )}
        {pageWindow(current, totalPages).map((item, i) =>
          item === "…" ? (
            <span key={`gap-${i}`} className="px-1 text-sm text-slate-400">
              …
            </span>
          ) : item === current ? (
            <span
              key={item}
              aria-current="page"
              className={`${linkBase} border-cyan bg-cyan text-white`}
            >
              {item}
            </span>
          ) : (
            <Link key={item} href={pageHref(item)} className={`${linkBase} ${idle}`}>
              {item}
            </Link>
          ),
        )}
        {current < totalPages ? (
          <Link prefetch={false} href={pageHref(current + 1)} rel="next" className={`${linkBase} ${idle}`}>
            <T k="blog.pageNext" /> →
          </Link>
        ) : (
          <span aria-disabled="true" className={`${linkBase} ${disabled}`}>
            <T k="blog.pageNext" /> →
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500">
        <T k="blog.pageOf" vars={{ page: current, total: totalPages }} />
      </p>
    </nav>
  );
}

/** Blog index — layout copied from the reference blog page the owner supplied (2026-12-01); branding is Team IT Creator Studio throughout. */
export default async function BlogListing({ page }: { page: number }) {
  const posts = await getAllBlogPosts();
  const totalPages = blogTotalPages(posts.length);
  if (page < 1 || page > totalPages) notFound();
  const start = (page - 1) * POSTS_PER_PAGE;
  const pagePosts = posts.slice(start, start + POSTS_PER_PAGE);

  // Blog + breadcrumb structured data (SEO batch 2026-12-12): each
  // paginated index lists the guides on that page.
  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Creator Blog",
    url: pageUrl(page),
    inLanguage: "en",
    publisher: { "@type": "Organization", name: "Team IT Center", url: SITE_URL },
    blogPost: pagePosts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.seoDescription ?? post.description,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      url: `${SITE_URL}/blog/${post.slug}`,
    })),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Creator Blog", item: `${SITE_URL}/blog` },
    ],
  };
  return (
    <div className="bg-bg text-slate">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(blogJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {/* Visible heading + intro + topic navigation (AdSense
            low-value fix, 2026-12-23): the listing used to open
            straight into ads and cards with only a screen-reader
            H1, so neither readers nor reviewers could tell what
            the blog is or who publishes it. Compact block, no
            hero banner; ads and layout below are unchanged. */}
        <h1 className="text-2xl font-bold leading-tight text-navy sm:text-3xl">
          <T k="blog.heading" />
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          <T k="blog.intro" />
        </p>
        <p className="mt-2 text-xs font-semibold text-slate-500">
          <Link prefetch={false} href="/about" className="hover:text-cyan hover:underline">
            <T k="blog.publishedBy" />
          </Link>
        </p>
        <BlogTopicNav posts={posts} current={null} />

        {/* Adsterra Banner 728x90 (owner order 2026-12-11) — Creator Blog only. */}
        <AdsterraBanner728 className="mt-8" />

        {/* Free Design entry strip (owner, 2026-12-20): US visitors
            arrive on the blog, then move to Free Design Download —
            the path stays visible on every screen size, above the
            post list (the sidebar box below is desktop-only in
            practice). */}
        <Link prefetch={false}
          href="/free-design-downloads"
          className="mt-6 flex items-center justify-between gap-4 rounded-xl bg-navy px-5 py-3.5 text-white shadow-sm transition hover:bg-navyDark"
        >
          <span className="text-sm font-semibold sm:text-base">
            <T k="blog.freeDesignCta" />
          </span>
          <span aria-hidden="true" className="text-lg font-bold text-cyan">→</span>
        </Link>

        {/* Two-column layout (owner, 2026-12-13 — from his blog
            template): post list + sticky sidebar with the Free
            Design Downloads box and a side ad. */}
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <div id="blog-list" className="flex scroll-mt-24 flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold text-navy"><T k="blog.latest" vars={{ count: posts.length }} /></h2>
              <p className="text-xs text-slate-500"><T k="blog.updated" /></p>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {pagePosts.slice(0, 3).map((post) => (
                <PostCard key={post.slug} post={post} />
              ))}
            </div>

            {/* Inline Adsterra 300x250 after the 3rd post (owner,
                2026-12-13 template layout; moved up from after the
                6th post) — Creator Blog only, labelled, collapses
                if unfilled. */}
            {pagePosts.length > 3 ? <AdsterraBanner300 className="mt-10" /> : null}

            {pagePosts.length > 3 ? (
              <div className="mt-10 grid gap-6 md:grid-cols-2">
                {pagePosts.slice(3).map((post) => (
                  <PostCard key={post.slug} post={post} />
                ))}
              </div>
            ) : null}

            <Pagination current={page} totalPages={totalPages} />
          </div>

          <BlogSidebar />
        </div>

        {/* Adsterra Native Banner (owner order 2026-12-11) — Creator Blog only. */}
        <AdsterraNativeBanner className="mt-10" />
        <AdsterraSocialBar />

        {/* Bottom Adsterra 728x90 (owner, 2026-12-13 template
            layout) — Creator Blog only, labelled, collapses if
            unfilled. */}
        <AdsterraBanner728 className="mt-10" />
      </div>
    </div>
  );
}
