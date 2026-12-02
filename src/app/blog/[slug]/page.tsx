import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BLOG_POSTS, getBlogPost, type ArticleBlock } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = getBlogPost(params.slug);
  if (!post) return { title: "Guide not found", robots: { index: false, follow: false } };
  return {
    title: post.title,
    description: post.description,
    keywords: post.tags,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: `${post.title} | Team IT Creator Studio`,
      description: post.description,
      url: `${SITE_URL}/blog/${post.slug}`,
      type: "article",
      siteName: "Team IT Creator Studio",
    },
  };
}

function renderBlock(block: ArticleBlock, key: number) {
  switch (block.type) {
    case "p":
      return (
        <p key={key} className="mt-6 text-base leading-relaxed text-white/80">
          {block.text}
        </p>
      );
    case "h2":
      return (
        <h2 key={key} className="mt-10 text-2xl font-bold text-white">
          {block.text}
        </h2>
      );
    case "lead":
      // Bold lead-in followed by regular text, exactly as in the reference.
      return (
        <p key={key} className="mt-6 text-base leading-relaxed text-white/80">
          <strong className="font-bold text-white">{block.lead}</strong> {block.text}
        </p>
      );
    case "lines":
      // The reference shows its markdown table and its ```csv block as plain
      // text lines, so each line renders as its own text line, unchanged.
      return (
        <div key={key} className="mt-6">
          {block.lines.map((line, i) => (
            <p key={i} className="mt-1 break-words text-base leading-relaxed text-white/80">
              {line}
            </p>
          ))}
        </div>
      );
    case "faq":
      return (
        <div key={key}>
          <h2 className="mt-10 text-2xl font-bold text-white">FAQ</h2>
          {block.items.map((item) => (
            <div key={item.q}>
              <p className="mt-6 font-bold text-white">{item.q}</p>
              <p className="mt-3 text-base leading-relaxed text-white/80">{item.a}</p>
            </div>
          ))}
        </div>
      );
  }
}

/**
 * Single guide view. The full article text comes from the owner, transcribed
 * exactly from the reference page he supplied — it is never invented here.
 * Posts without a body yet show the supplied description and a "coming soon"
 * note until he sends that article.
 */
export default function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = getBlogPost(params.slug);
  if (!post) notFound();
  return (
    <div className="bg-slate text-white">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
          <Link href="/blog" className="inline-block rounded-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/90 hover:border-cyan hover:text-cyan">
            Back to Creator Blog
          </Link>
        </div>

        <p className="mt-8 text-xs font-semibold uppercase tracking-widest text-cyan">{post.category}</p>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{post.title}</h1>
        <p className="mt-3 text-xs text-white/50">
          {post.date}
          {post.readTime ? ` • ${post.readTime}` : ""}
        </p>

        {post.body ? (
          <div>{post.body.map((block, i) => renderBlock(block, i))}</div>
        ) : (
          <>
            <p className="mt-6 text-base leading-relaxed text-white/80">{post.description}</p>
            <div className="mt-10 rounded-xl border border-white/10 bg-white/5 p-6">
              <p className="text-sm leading-relaxed text-white/70">
                The full guide is coming soon. The complete article text for this guide will be added here.
              </p>
            </div>
          </>
        )}

        <div className="mt-10 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <span key={tag} className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/60">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
