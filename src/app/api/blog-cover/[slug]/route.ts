import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Blog cover image route (cache fix, owner-approved prep
 * 2026-12-22). Admin-uploaded covers live in
 * public.blog_featured_images.image_data as base64 data URLs;
 * embedding them inline made every blog post HTML ~457 KB and
 * uncacheable. This route serves the same bytes as a normal
 * cacheable image so the HTML shrinks and repeat views/crawls
 * hit the edge cache instead of origin.
 */
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  props: { params: Promise<{ slug: string }> },
) {
  const slug = (await props.params).slug ?? "";
  if (!slug || slug.length > 160 || !/^[a-z0-9-]+$/.test(slug)) {
    return new NextResponse(null, { status: 404 });
  }
  try {
    const supabase = getSupabase();
    if (!supabase) return new NextResponse(null, { status: 404 });
    const { data, error } = await supabase
      .from("blog_featured_images")
      .select("image_data")
      .eq("slug", slug)
      .maybeSingle();
    if (error || !data?.image_data) {
      return new NextResponse(null, { status: 404 });
    }
    const value: string = data.image_data;
    if (value.startsWith("http") || value.startsWith("/")) {
      return NextResponse.redirect(new URL(value, "https://teamitcenter.com"), 308);
    }
    const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(value);
    if (!match) return new NextResponse(null, { status: 404 });
    const contentType = match[1] || "image/jpeg";
    const bytes = match[2]
      ? Buffer.from(match[3], "base64")
      : Buffer.from(decodeURIComponent(match[3]), "utf8");
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentType,
        // Cover can be replaced in admin under the same slug:
        // 1 day fresh + a week stale-while-revalidate.
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
