import { NextResponse, type NextRequest } from "next/server";
import { getDesignDownloadCount } from "@/lib/designDownloadEvents";

/**
 * Public per-design download count (2026-12-15 click-test fix):
 * lets the design page refresh its displayed count right after
 * a completed download instead of showing the stale
 * server-rendered number. Totals only — the same public counts
 * view the detail page already reads server-side.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  if (!slug || slug.length > 120 || !/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ error: "Missing slug." }, { status: 400 });
  }
  const count = await getDesignDownloadCount(slug);
  return NextResponse.json(
    { count },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
