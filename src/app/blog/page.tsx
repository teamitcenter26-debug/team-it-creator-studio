import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/lib/language";
import { BLOG_KEYWORDS, BLOG_POSTS, type BlogPost } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { AdsterraBanner728, AdsterraNativeBanner } from "@/components/AdsterraAds";

export const metadata: Metadata = {
  title: "Creator Blog",
  description:
    "High-intent SEO guides for stock contributors — practical keyword workflows for Adobe Stock, Shutterstock, and Freepik, plus image upscale workflows.",
  keywords: BLOG_KEYWORDS,
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Creator Blog | Team IT Creator Studio",
    description:
      "High-intent SEO guides for stock contributors — keyword workflows for Adobe Stock, Shutterstock, and Freepik, plus image upscale workflows.",
    url: `${SITE_URL}/blog`,
    type: "website",
    siteName: "Team IT Creator Studio",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Creator Blog | Team IT Creator Studio",
    description:
      "High-intent SEO guides for stock contributors — keyword workflows for Adobe Stock, Shutterstock, and Freepik, plus image upscale workflows.",
    images: ["/og-image.jpg"],
  },
};

/** Newest first by date; all 28 dates are 2026-12-02 (our rewrite date), so the array order decides ties. */
const SORTED_POSTS = [...BLOG_POSTS].sort((a, b) => b.date.localeCompare(a.date));

function PostCard({ post }: { post: BlogPost }) {
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{post.category}</p>
      <h3 className="mt-2 text-xl font-bold leading-snug text-navy">{post.title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">{post.description}</p>
      <div className="mb-5 mt-4 flex flex-wrap gap-2">
        {post.tags.map((tag) => (
          <span key={tag} className="rounded-full border border-slate-200 bg-bg px-2.5 py-1 text-[11px] text-slate-600">
            {tag}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-slate-200 pt-4">
        <span className="text-xs text-slate-500">{post.date}</span>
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

/** Blog index — layout copied from the reference blog page the owner supplied (2026-12-01); branding is Team IT Creator Studio throughout. */
export default function BlogPage() {
  return (
    <div className="bg-bg text-slate">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan"><T k="blog.eyebrow" /></p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-navy sm:text-4xl"><T k="blog.title" /></h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
            <T k="blog.desc" />
          </p>
        </div>

        {/* Adsterra Banner 728x90 (owner order 2026-12-11) — Creator Blog only. */}
        <AdsterraBanner728 className="mt-8" />

        <div className="mt-10 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-navy"><T k="blog.latest" vars={{ count: BLOG_POSTS.length }} /></h2>
          <p className="text-xs text-slate-500"><T k="blog.updated" /></p>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {SORTED_POSTS.slice(0, 6).map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>

        {/* Mid-list Adsterra Banner (owner, 2026-12-12: more ads in
            the Creator Blog) — Creator Blog only, labelled,
            collapses if unfilled. Banner, not native: the native
            container id is a singleton already used at the bottom,
            while the banner's JS async queue supports extra
            placements. */}
        {SORTED_POSTS.length > 6 ? <AdsterraBanner728 className="mt-10" /> : null}

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {SORTED_POSTS.slice(6).map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>

        {/* Adsterra Native Banner (owner order 2026-12-11) — Creator Blog only. */}
        <AdsterraNativeBanner className="mt-10" />
      </div>
    </div>
  );
}
