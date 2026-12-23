import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/client";
import { sanitizeCountryCode } from "@/lib/designDownloadEvents";

export const dynamic = "force-dynamic";

/** "Today" in Asia/Dhaka — same day boundary as /api/visit
 *  and the admin graphs, so "visitors today" agrees
 *  everywhere. */
function todayDhaka(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

/**
 * POST /api/page-view — record one page view on the Free
 * Design Download or Blog sections (owner, 2026-12-17: the
 * Overview panel should show how many visitors came to
 * those pages today). Body: { visitor_id, path } — the
 * same random localStorage UUID /api/visit uses, so one
 * browser is one visitor across both counters.
 *
 * Only paths under /free-design-downloads and /blog are
 * recorded; anything else is silently refused. One row
 * per page view (unlike visitor_stats' one row per day):
 * the admin panels count DISTINCT visitor_id as
 * "visitors" and rows as "page views". The country is
 * Vercel's x-vercel-ip-country header reduced to a clean
 * 2-letter code — only the code is stored, never an IP.
 * Always answers 200 — recording must never break a page,
 * so any failure (no Supabase, table not created yet, bad
 * input) is swallowed here and the visitor never sees it.
 */
// Best-effort per-IP throttle, same shape as /api/visit:
// the endpoint is unauthenticated by design; cap floods so
// the panels and table cannot be inflated for free.
// In-memory per instance.
const viewHits = new Map<string, number[]>();
function viewRateLimited(req: Request): boolean {
  const ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
  const now = Date.now();
  const recent = (viewHits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  viewHits.set(ip, recent);
  return recent.length > 60;
}

const TRACKED_PREFIXES = ["/free-design-downloads", "/blog"];

function isTrackedPath(path: string): boolean {
  return TRACKED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

export async function POST(req: Request) {
  if (viewRateLimited(req)) return NextResponse.json({ ok: false });
  try {
    const body: unknown = await req.json().catch(() => null);
    const visitorId =
      body && typeof body === "object" && "visitor_id" in body && typeof body.visitor_id === "string"
        ? body.visitor_id.trim()
        : "";
    const path =
      body && typeof body === "object" && "path" in body && typeof body.path === "string"
        ? body.path.trim()
        : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(visitorId)) {
      return NextResponse.json({ ok: false });
    }
    const safePath = path.startsWith("/") ? path.slice(0, 200) : "";
    if (!isTrackedPath(safePath)) {
      return NextResponse.json({ ok: false });
    }
    const supabase = getSupabase();
    if (!supabase) return NextResponse.json({ ok: false });
    const country = sanitizeCountryCode(req.headers.get("x-vercel-ip-country"));
    await supabase.from("page_views").insert({
      visitor_id: visitorId,
      path: safePath,
      country,
      viewed_on: todayDhaka(),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
