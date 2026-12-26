import BlogListing, { blogListingMetadata } from "@/components/BlogListing";

/**
 * Creator Blog listing, page 1 (ISR plan, owner-approved prep
 * 2026-12-22): no searchParams are read here, so this page is
 * ISR-cached and revalidates every 60s — new Admin posts
 * appear within ~60 seconds. Later pages live at
 * /blog/page/[n]; legacy ?page=N redirects in middleware.
 */
export const revalidate = 3600; // Vercel limit fix 2026-12-26 // CPU audit 2026-12-23

export function generateMetadata() {
  return blogListingMetadata(1);
}

export default function BlogPage() {
  return <BlogListing page={1} />;
}
