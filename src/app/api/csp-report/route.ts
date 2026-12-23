import { NextRequest, NextResponse } from "next/server";

/**
 * CSP violation collector (audit 2026-12-17, M9): the report-only
 * policy previously reported nowhere, so the soak collected no
 * evidence. Browsers POST violation reports here; we log a
 * compact line (directive + blocked URI host) for review before
 * enforcement. Accepts both legacy report-uri JSON and the
 * Reporting API batch format. Always 204 — a report endpoint
 * must never error back at the browser.
 */
export async function POST(request: NextRequest) {
  try {
    const text = (await request.text().catch(() => "")).slice(0, 16384);
    const body = (() => { try { return JSON.parse(text); } catch { return null; } })() as unknown;
    const reports: Record<string, unknown>[] = [];
    if (Array.isArray(body)) {
      for (const item of body) {
        const b = (item as { body?: Record<string, unknown> })?.body;
        if (b) reports.push(b);
      }
    } else if (body && typeof body === "object") {
      const legacy = (body as { "csp-report"?: Record<string, unknown> })["csp-report"];
      reports.push(legacy ?? (body as Record<string, unknown>));
    }
    for (const r of reports.slice(0, 5)) {
      const directive = String(r["effective-directive"] ?? r["violated-directive"] ?? "?").slice(0, 60);
      const blocked = String(r["blocked-uri"] ?? r["blockedURL"] ?? "?").slice(0, 200);
      const page = String(r["document-uri"] ?? r["documentURL"] ?? "?").slice(0, 200);
      console.warn(`[csp-report] ${directive} blocked=${blocked} page=${page}`);
    }
  } catch {
    // Never fail a report POST.
  }
  return new NextResponse(null, { status: 204 });
}
