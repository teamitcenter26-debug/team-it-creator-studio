import DesignListing, { designListingMetadata } from "@/components/DesignListing";

/**
 * Free Design Download listing, page 1 (ISR plan,
 * owner-approved prep 2026-12-22): no searchParams are read
 * here, so this page is ISR-cached and revalidates every
 * 300s. Later pages live at /free-design-downloads/page/[n];
 * search (?q=) runs client-side over the search index;
 * legacy ?page=/?category= URLs redirect in middleware.
 */
export const revalidate = 3600; // Vercel limit fix 2026-12-26

export function generateMetadata() {
  return designListingMetadata(1);
}

export default function FreeDesignDownloadsPage() {
  return <DesignListing page={1} />;
}
