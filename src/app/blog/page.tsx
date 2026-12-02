import type { Metadata } from "next";
import Link from "next/link";
import { BLOG_KEYWORDS, BLOG_POSTS } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Creator Blog",
  description:
    "High-intent SEO guides for stock contributors. Learn practical keyword workflows for Adobe Stock, Shutterstock, and Freepik, plus image upscale workflows for cleaner stock delivery.",
  keywords: BLOG_KEYWORDS,
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Creator Blog | Team IT Creator Studio",
    description:
      "High-intent SEO guides for stock contributors — keyword workflows for Adobe Stock, Shutterstock, and Freepik, plus image upscale workflows.",
    url: `${SITE_URL}/blog`,
    type: "website",
    siteName: "Team IT Creator Studio",
  },
};

/** Blog index — layout copied from the reference blog page the owner supplied (2026-12-01); branding is Team IT Creator Studio throughout. */
export default function BlogPage() {
  return (
    <div className="bg-slate text-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-white/10 bg-white/5 p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan">Creator Blog</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">High-Intent SEO Guides for Stock Contributors</h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/70 sm:text-base">
            Learn practical keyword workflows for Adobe Stock, Shutterstock, and Freepik, plus image upscale workflows for cleaner stock delivery. Every guide is built for discoverability, speed, and better metadata quality.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">Latest Published Posts ({BLOG_POSTS.length})</h2>
          <p className="text-xs text-white/50">Updated April 2026 • Sorted by Newest First</p>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {BLOG_POSTS.map((post) => (
            <article key={post.slug} className="flex flex-col rounded-xl border border-white/10 bg-white/5 p-6">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{post.category}</p>
              <h3 className="mt-2 text-xl font-bold leading-snug">{post.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-white/70">{post.description}</p>
              <div className="mb-5 mt-4 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span key={tag} className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/60">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-xs text-white/50">{post.date}</span>
                <Link
                  href={`/blog/${post.slug}`}
                  className="rounded-md border border-cyan px-3 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-white"
                >
                  Read Guide
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
