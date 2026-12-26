import { notFound, permanentRedirect } from "next/navigation";
import DesignListing, { designListingMetadata, designTotalPages } from "@/components/DesignListing";
import { getAllDesigns } from "@/lib/designsDb";

/**
 * Free Design Download listing pages 2…N (ISR plan,
 * owner-approved prep 2026-12-22): path pagination replaces
 * ?page=N so the listing can be ISR-cached (revalidate=300,
 * same freshness as page 1). Page 1 canonicalises to
 * /free-design-downloads.
 */
export const revalidate = 3600; // Vercel limit fix 2026-12-26

type Props = { params: Promise<{ n: string }> };

export async function generateStaticParams() {
  const designs = await getAllDesigns();
  const total = designTotalPages(designs.length);
  return Array.from({ length: Math.max(0, total - 1) }, (_, i) => ({
    n: String(i + 2),
  }));
}

function parsePageNumber(raw: string): number {
  if (!/^\d+$/.test(raw)) notFound();
  const page = Number.parseInt(raw, 10);
  if (page <= 1) permanentRedirect("/free-design-downloads");
  if (String(page) !== raw) permanentRedirect(`/free-design-downloads/page/${page}`);
  return page;
}

export async function generateMetadata(props: Props) {
  const { n } = await props.params;
  return designListingMetadata(parsePageNumber(n));
}

export default async function FreeDesignListingPage(props: Props) {
  const { n } = await props.params;
  return <DesignListing page={parsePageNumber(n)} />;
}
