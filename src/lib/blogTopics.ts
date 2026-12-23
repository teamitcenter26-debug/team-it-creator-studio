import type { BlogPost } from "@/lib/blog";

/**
 * Broad Creator Blog topics (AdSense low-value fix, 2026-12-23).
 *
 * Each post's stored `category` is a one-off keyword phrase
 * ("ADOBE STOCK KEYWORD ORDER", …), so it cannot work as reader
 * navigation: every category would hold a single post. Instead,
 * posts are grouped into a small set of broad topics, matched from
 * the post's own category, title and tags. The stored category and
 * tags stay untouched — they still feed the meta keywords,
 * OpenGraph and JSON-LD — only the visible navigation uses topics.
 * Every post belongs to exactly one topic; anything unmatched lands
 * in the general guides topic, so no post is ever unreachable.
 */
export type BlogTopic = {
  slug: string;
  /** i18n key for the visible topic name (en/bn in i18n/legal.ts). */
  labelKey: string;
  /** English name for metadata / structured data. */
  name: string;
  description: string;
  match: RegExp;
};

export const BLOG_TOPICS: BlogTopic[] = [
  {
    slug: "microstock-metadata",
    labelKey: "blog.topicMicrostock",
    name: "Microstock & Metadata",
    description:
      "Guides for stock contributors: Adobe Stock, Shutterstock and Freepik metadata, keyword order, CSV templates, rejection reasons and submission workflows.",
    match:
      /metadata|keyword|csv|adobe stock|shutterstock|freepik|dreamstime|microstock|stock contributor|embedding|rejection|trademark|ip risk|generative ai guidelines|portfolio tracker|event calendar|seasonal stock/,
  },
  {
    slug: "graphic-design",
    labelKey: "blog.topicDesign",
    name: "Graphic Design",
    description:
      "Graphic design guides from Team IT Center: posters, templates, vector and EPS workflows, Illustrator scripts, printable pages and design ideas.",
    match:
      /design|poster|illustrator|vector|eps|typography|colou?r|logo|printable|coloring|template|greeting|script/,
  },
  {
    slug: "ai-tools",
    labelKey: "blog.topicAiTools",
    name: "AI Tools",
    description:
      "Practical guides to the AI tools creators use every day: image upscaling, prompt writing, image-to-video and the free tools in Team IT Creator Studio.",
    match: /prompt|upscal|image to|ai video|motion|ai tool|chatgpt|gemini|artificial intelligence/,
  },
  {
    slug: "freelancing-training",
    labelKey: "blog.topicFreelancing",
    name: "Freelancing & Training",
    description:
      "Freelancing and training guides from Team IT Center in Nabiganj, Habiganj: getting started, finding clients, course choices and digital skills in Bangladesh.",
    match:
      /freelanc|fiverr|upwork|training|course|admission|bangladesh|digital skills|earn|client|gig/,
  },
  {
    slug: "guides-tips",
    labelKey: "blog.topicGuides",
    name: "Guides & Tips",
    description:
      "General guides and tips from the Team IT Center team — product picks, seasonal ideas and everyday advice for creators and shoppers.",
    // Catch-all: matches everything the topics above did not claim.
    match: /./,
  },
];

export function blogTopicFor(post: BlogPost): BlogTopic {
  const haystack = `${post.category} ${post.title} ${post.tags.join(" ")}`.toLowerCase();
  return BLOG_TOPICS.find((topic) => topic.match.test(haystack)) ?? BLOG_TOPICS[BLOG_TOPICS.length - 1];
}

export function blogTopicBySlug(slug: string): BlogTopic | undefined {
  return BLOG_TOPICS.find((topic) => topic.slug === slug);
}

/** Topics that actually hold posts, with their post counts, in nav order. */
export function blogTopicsWithCounts(posts: BlogPost[]): { topic: BlogTopic; count: number }[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    const slug = blogTopicFor(post).slug;
    counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  return BLOG_TOPICS.filter((topic) => (counts.get(topic.slug) ?? 0) > 0).map((topic) => ({
    topic,
    count: counts.get(topic.slug) ?? 0,
  }));
}
