import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { safeJsonLd } from "@/lib/jsonLd";
import { T } from "@/lib/language";
import { SITE_URL } from "@/lib/site";
import { getAllBlogPosts } from "@/lib/blogDb";
import { BLOG_TOPICS, blogTopicBySlug, blogTopicFor } from "@/lib/blogTopics";
import { BlogTopicNav, PostCard } from "@/components/BlogListing";
import BlogSidebar from "@/components/BlogSidebar";
import {
  AdsterraBanner300,
  AdsterraBanner728,
  AdsterraNativeBanner,
  AdsterraSocialBar,
} from "@/components/AdsterraAds";

/**
 * Creator Blog topic page (AdSense low-value fix, 2026-12-23):
 * one page per broad topic (see src/lib/blogTopics.ts), listing
 * every guide in that topic. This is the category navigation the
 * blog was missing — stored post categories are one-off keyword
 * phrases, so topic pages group posts by subject instead.
 *
 * Same rules as the rest of the blog: ISR-cached (revalidate=60,
 * no searchParams), ads only because this is a blog page, and the
 * route sits under /blog/* so the country lock and the iad1
 * function region in vercel.json apply unchanged.
 */
export const revalidate = 3600; // Vercel limit fix 2026-12-26 // CPU audit 2026-12-23

type Props = { params: Promise<{ topic: string }> };

export function generateStaticParams() {
  return BLOG_TOPICS.map((topic) => ({ topic: topic.slug }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { topic: slug } = await props.params;
  const topic = blogTopicBySlug(slug);
  if (!topic) return { title: "Topic not found", robots: { index: false, follow: false } };
  const title = `${topic.name} — Creator Blog`;
  return {
    title,
    description: topic.description,
    alternates: { canonical: `/blog/topic/${topic.slug}` },
    openGraph: {
      title: `${title} | Team IT Creator Studio`,
      description: topic.description,
      url: `${SITE_URL}/blog/topic/${topic.slug}`,
      type: "website",
      siteName: "Team IT Creator Studio",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Team IT Creator Studio`,
      description: topic.description,
      images: ["/og-image.jpg"],
    },
  };
}

export default async function BlogTopicPage(props: Props) {
  const { topic: slug } = await props.params;
  const topic = blogTopicBySlug(slug);
  if (!topic) notFound();
  const posts = await getAllBlogPosts();
  const topicPosts = posts.filter((post) => blogTopicFor(post).slug === topic.slug);
  if (topicPosts.length === 0) notFound();

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Creator Blog", item: `${SITE_URL}/blog` },
      {
        "@type": "ListItem",
        position: 3,
        name: topic.name,
        item: `${SITE_URL}/blog/topic/${topic.slug}`,
      },
    ],
  };

  return (
    <div className="bg-bg text-slate">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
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
            <li aria-current="page" className="text-navy">
              <T k={topic.labelKey} />
            </li>
          </ol>
        </nav>

        <h1 className="mt-8 text-2xl font-bold leading-tight text-navy sm:text-3xl">
          <T k={topic.labelKey} />
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          {topic.description}
        </p>
        <p className="mt-2 text-xs font-semibold text-slate-500">
          <T k="blog.topicCount" vars={{ count: topicPosts.length }} />
          {" • "}
          <Link href="/about" className="hover:text-cyan hover:underline">
            <T k="blog.publishedBy" />
          </Link>
        </p>

        <BlogTopicNav posts={posts} current={topic.slug} />

        {/* Adsterra Banner 728x90 — Creator Blog only, same slot as
            the main listing. */}
        <AdsterraBanner728 className="mt-8" />

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <div className="grid gap-6 md:grid-cols-2">
              {topicPosts.slice(0, 3).map((post) => (
                <PostCard key={post.slug} post={post} />
              ))}
            </div>

            {topicPosts.length > 3 ? <AdsterraBanner300 className="mt-10" /> : null}

            {topicPosts.length > 3 ? (
              <div className="mt-10 grid gap-6 md:grid-cols-2">
                {topicPosts.slice(3).map((post) => (
                  <PostCard key={post.slug} post={post} />
                ))}
              </div>
            ) : null}
          </div>

          <BlogSidebar />
        </div>

        <AdsterraNativeBanner className="mt-10" />
        <AdsterraSocialBar />
        <AdsterraBanner728 className="mt-10" />
      </div>
    </div>
  );
}
