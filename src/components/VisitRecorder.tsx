"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const VISITOR_KEY = "itcs_visitor_id";
const SESSION_KEY = "itcs_visit_recorded";
/** Pages that never count as a visit: the admin panel itself, the
 *  sign-in / sign-up pages, and API routes. Everything else is a
 *  public page and counts once per session. */
const SKIP_PREFIXES = ["/admin", "/login", "/signup", "/api"];

/**
 * VisitRecorder — mounted once in the root layout, so it runs on
 * every page (same pattern as ReferralCapture). Once per browser
 * session it records one visit for today via POST /api/visit:
 * the visitor_id is a random UUID generated once per browser and
 * kept in localStorage — never a fingerprint, never any personal
 * data. It renders nothing and can never block or break a page:
 * all work is inside try/catch, and a failed recording is simply
 * skipped. The server counts each visitor once per day (unique
 * constraint), so even a repeat recording the same day changes
 * nothing.
 */
export default function VisitRecorder() {
  const pathname = usePathname();

  useEffect(() => {
    try {
      if (!pathname) return;
      if (SKIP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;
      if (sessionStorage.getItem(SESSION_KEY)) return;
      sessionStorage.setItem(SESSION_KEY, "1");
      // Vercel limit fix 2026-12-26: sample 1 in 10 sessions;
      // GA4 remains the full-traffic source of truth.
      if (Math.random() >= 0.1) return;
      let visitorId = localStorage.getItem(VISITOR_KEY);
      if (!visitorId) {
        visitorId =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(VISITOR_KEY, visitorId);
      }
      fetch("/api/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor_id: visitorId, path: pathname }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Recording a visit must never break the page.
    }
  }, [pathname]);

  return null;
}
