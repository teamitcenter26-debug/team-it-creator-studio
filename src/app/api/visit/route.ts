import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

/** "Today" in Asia/Dhaka — the site's audience is in Bangladesh,
 *  so a visitor day ends at Dhaka midnight, not UTC midnight.
 *  The admin graph builds its 30-day window from the owner's
 *  (Dhaka) local date, so both sides agree on what "today" is. */
function todayDhaka(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

/**
 * POST /api/visit — record one visit for today (owner, voice call
 * 2026-12-09 ~21:17: daily visitor graph in the admin Overview).
 * Google Analytics is inactive (no measurement ID), so the site
 * counts visits itself. Body: { visitor_id, path } — visitor_id
 * is a random UUID the browser generates once and keeps in
 * localStorage (never a fingerprint, never personal data).
 * One row per visitor per day: the unique constraint on
 * (visitor_id, visited_on) plus ignoreDuplicates means a repeat
 * visit the same day is a silent no-op, never a double count.
 * Always answers 200 — recording must never break a page, so any
 * failure (no Supabase, no table yet, bad input) is swallowed
 * here and the visitor never sees it.
 */
// Best-effort per-IP throttle (audit 2026-12-11): the endpoint is
// unauthenticated by design; cap floods so the visitor graph and
// table cannot be inflated for free. In-memory per instance.
const visitHits = new Map<string, number[]>();
function visitRateLimited(req: Request): boolean {
  const ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
  const now = Date.now();
  const recent = (visitHits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  visitHits.set(ip, recent);
  return recent.length > 60;
}

export async function POST(req: Request) {
  if (visitRateLimited(req)) return NextResponse.json({ ok: false });
  try {
    const body: unknown = await req.json().catch(() => null);
    const visitorId =
      body && typeof body === "object" && "visitor_id" in body && typeof body.visitor_id === "string"
        ? body.visitor_id.trim()
        : "";
    const path =
      body && typeof body === "object" && "path" in body && typeof body.path === "string"
        ? body.path.trim()
        : "/";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(visitorId)) {
      return NextResponse.json({ ok: false });
    }
    const safePath = path.startsWith("/") ? path.slice(0, 200) : "/";
    const supabase = getSupabase();
    if (!supabase) return NextResponse.json({ ok: false });
    await supabase.from("visitor_stats").upsert(
      { visitor_id: visitorId, visited_on: todayDhaka(), path: safePath },
      { onConflict: "visitor_id,visited_on", ignoreDuplicates: true },
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
