import { NextResponse } from "next/server";
import { getAllDesigns } from "@/lib/designsDb";
import { toDesignSearchEntry } from "@/lib/designSearch";

/**
 * Light JSON index for client-side Free Design search (ISR
 * plan, owner-approved prep 2026-12-22). The listing HTML is
 * ISR-cached and never reads ?q=; the browser fetches this
 * index only when a search is present and filters it with the
 * same logic the server listing used before
 * (src/lib/designSearch.ts). Card fields + search haystack
 * only — no download URLs, no gate data. The country lock
 * covers this route in middleware (BD non-owner → 403), same
 * as the listing itself. Download counts stay live through
 * the existing /api/design-download-count route, untouched.
 */
export const revalidate = 3600; // Vercel limit fix 2026-12-26

export async function GET() {
  const designs = await getAllDesigns();
  return NextResponse.json(
    { designs: designs.map(toDesignSearchEntry) },
    {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
