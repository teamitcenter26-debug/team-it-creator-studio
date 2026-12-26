import { notFound, permanentRedirect } from "next/navigation";
import BlogListing, { blogListingMetadata, blogTotalPages } from "@/components/BlogListing";
import { getAllBlogPosts } from "@/lib/blogDb";

/**
 * Creator Blog listing pages 2…N (ISR plan, owner-approved
 * prep 2026-12-22): path pagination replaces ?page=N so the
 * listing can be ISR-cached (revalidate=60, same freshness as
 * page 1). Page 1 canonicalises to /blog.
 */
export const revalidate = 3600; // Vercel limit fix 2026-12-26 // CPU audit 2026-12-23

type Props = { params: Promise<{ n: string }> };

export async function generateStaticParams() {
  const posts = await getAllBlogPosts();
  const total = blogTotalPages(posts.length);
  return Array.from({ length: Math.max(0, total - 1) }, (_, i) => ({
    n: String(i + 2),
  }));
}

function parsePageNumber(raw: string): number {
  if (!/^\d+$/.test(raw)) notFound();
  const page = Number.parseInt(raw, 10);
  if (page <= 1) permanentRedirect("/blog");
  if (String(page) !== raw) permanentRedirect(`/blog/page/${page}`);
  return page;
}

export async function generateMetadata(props: Props) {
  const { n } = await props.params;
  return blogListingMetadata(parsePageNumber(n));
}

export default async function BlogListingPage(props: Props) {
  const { n } = await props.params;
  return <BlogListing page={parsePageNumber(n)} />;
}
