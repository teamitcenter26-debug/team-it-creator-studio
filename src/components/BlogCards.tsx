import Link from "next/link";
import { T } from "@/lib/language";
import type { BlogPost } from "@/lib/blog";
import { blogTopicFor, blogTopicsWithCounts } from "@/lib/blogTopics";

/**
 * Shared blog post card + topic navigation (AdSense low-value
 * fix, 2026-12-23). Extracted for the AdSense go-live so the
 * live ?page=N listing (src/app/blog/page.tsx) and the topic
 * pages share one card without pulling in the staged ISR
 * path-pagination listing component.
 */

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
        <Link href={`/blog/topic/${topic.slug}`} className="text-cyan hover:underline">
          <T k={topic.labelKey} />
        </Link>
      </p>
      <h3 className="mt-2 text-xl font-bold leading-snug text-navy">
        <Link href={`/blog/${post.slug}`} className="hover:text-cyan">
          {post.title}
        </Link>
      </h3>
      <p className="mb-5 mt-3 text-sm leading-relaxed text-slate-600">{post.seoDescription ?? post.description}</p>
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
            <Link href="/blog" className={`${base} ${idle} inline-block`}>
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
              <Link href={`/blog/topic/${topic.slug}`} className={`${base} ${idle} inline-block`}>
                <T k={topic.labelKey} /> ({count})
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
