"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Same localStorage key VisitRecorder uses, so one browser
 *  is one visitor across the site-wide counter and these
 *  section counters. */
const VISITOR_KEY = "itcs_visitor_id";
/** Only these sections are counted (owner, 2026-12-17):
 *  Free Design Download pages and Blog pages. The API
 *  re-checks the prefix server-side. */
const TRACKED_PREFIXES = ["/free-design-downloads", "/blog"];

function isTrackedPath(path: string): boolean {
  return TRACKED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

/** The shared visitor_id, generated once per browser and
 *  kept in localStorage — never a fingerprint, never any
 *  personal data. Mirrors VisitRecorder's generation. */
function visitorId(): string {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

/**
 * PageViewRecorder — mounted once in the root layout next
 * to VisitRecorder. On Free Design Download and Blog
 * pages it records one page view per navigation via
 * POST /api/page-view, so the admin Overview can show
 * visitors today, page views today and visitors by
 * country for each section. A ref keyed by path stops
 * re-renders from double-firing; navigating to a new
 * design/blog path fires again (that is a new view).
 * It renders nothing and can never block or break a page:
 * all work is inside try/catch, sent with sendBeacon
 * (fetch keepalive fallback), and a failed recording is
 * simply skipped.
 */
export default function PageViewRecorder() {
  const pathname = usePathname();
  const lastFiredPath = useRef<string | null>(null);

  useEffect(() => {
    try {
      if (!pathname || !isTrackedPath(pathname)) return;
      if (lastFiredPath.current === pathname) return;
      lastFiredPath.current = pathname;
      const payload = JSON.stringify({ visitor_id: visitorId(), path: pathname });
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        const sent = navigator.sendBeacon(
          "/api/page-view",
          new Blob([payload], { type: "application/json" }),
        );
        if (sent) return;
      }
      fetch("/api/page-view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Recording a page view must never break the page.
    }
  }, [pathname]);

  return null;
}
