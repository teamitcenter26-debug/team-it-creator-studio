import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { T } from "@/lib/language";
import { BLOG_KEYWORDS, type BlogPost } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { AdsterraBanner300, AdsterraBanner728, AdsterraNativeBanner, AdsterraSocialBar } from "@/components/AdsterraAds";
import BlogSidebar from "@/components/BlogSidebar";
import { getAllBlogPosts } from "@/lib/blogDb";
/** Refresh the list regularly so Admin-published posts appear
    without a rebuild (found 2026-12-13: the static list hid new
        posts). */
export const revalidate = 60;

/** Posts per list page (owner, 2026-12-12: separate pages 1, 2, 3, 4…
    so the Back button returns the visitor to the page they were on).
    Posts come from getAllBlogPosts (owner, 2026-12-13): the 28
    built-ins merged with Admin-written posts and overrides,
    newest first; before the blog_posts SQL runs it is exactly
    the built-in list. */
const POSTS_PER_PAGE = 9;
function totalPagesFor(postCount: number): number {
  return Math.max(1, Math.ceil(postCount / POSTS_PER_PAGE));
}

/** Parse ?page=N defensively: non-numeric / <1 → page 1; beyond the
    last page → the last page. Never an empty list. */
function parsePage(raw: string | string[] | undefined, totalPages: number): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, totalPages);
}

/** Page 1 lives at the canonical /blog; later pages carry ?page=N.
    The #blog-list fragment lands the visitor at the top of the list. */
function pageHref(page: number): string {
  return page <= 1 ? "/blog#blog-list" : `/blog?page=${page}#blog-list`;
}

function pageUrl(page: number): string {
  return page <= 1 ? `${SITE_URL}/blog` : `${SITE_URL}/blog?page=${page}`;
}

type BlogPageProps = { searchParams?: Promise<{ page?: string | string[] }> };

export async function generateMetadata(props: BlogPageProps): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const posts = await getAllBlogPosts();
  const page = parsePage(searchParams?.page, totalPagesFor(posts.length));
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
    alternates: { canonical: page <= 1 ? "/blog" : `/blog?page=${page}` },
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

function PostCard({ post }: { post: BlogPost }) {
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{post.category}</p>
      <h3 className="mt-2 text-xl font-bold leading-snug text-navy">
        <Link href={`/blog/${post.slug}`} className="hover:text-cyan">
          {post.title}
        </Link>
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">{post.seoDescription ?? post.description}</p>
      <div className="mb-5 mt-4 flex flex-wrap gap-2">
        {post.tags.map((tag) => (
          <span key={tag} className="rounded-full border border-slate-200 bg-bg px-2.5 py-1 text-[11px] text-slate-600">
            {tag}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-slate-200 pt-4">
        <span className="text-xs text-slate-500">
          <time dateTime={post.date}>{post.date}</time>
        </span>
        <Link
          href={`/blog/${post.slug}`}
          className="rounded-md border border-cyan px-3 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-white"
        >
          <T k="blog.readGuide" />
        </Link>
      </div>
    </article>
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
          <Link href={pageHref(current - 1)} rel="prev" className={`${linkBase} ${idle}`}>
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
          <Link href={pageHref(current + 1)} rel="next" className={`${linkBase} ${idle}`}>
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
export default async function BlogPage(props: BlogPageProps) {
  const searchParams = await props.searchParams;
  const posts = await getAllBlogPosts();
  const totalPages = totalPagesFor(posts.length);
  const page = parsePage(searchParams?.page, totalPages);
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
        {/* Hero block removed (owner, 2026-12-13): the post panel
            starts right at the top. The H1 stays for search engines
            and screen readers only. */}
        <h1 className="sr-only"><T k="blog.title" /></h1>
        
        {/* Adsterra Banner 728x90 (owner order 2026-12-11) — Creator Blog only. */}
        <AdsterraBanner728 className="mt-8" />

        {/* Free Design entry strip (owner, 2026-12-20): US visitors
            arrive on the blog, then move to Free Design Download —
            the path stays visible on every screen size, above the
            post list (the sidebar box below is desktop-only in
            practice). */}
        <Link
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
