"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/language";

/**
 * Download count beside the design (owner, 2026-12-12 ~19:51),
 * refreshed live after a download (2026-12-15 click-test fix:
 * the server-rendered number stayed stale right after a
 * successful download). The gate dispatches a
 * "design-downloaded" window event on success; this counter
 * bumps optimistically, then re-fetches the server count so
 * the number on screen matches the recorded total.
 */
export default function DesignDownloadCount({
  slug,
  initialCount,
}: {
  slug: string;
  initialCount: number | null;
}) {
  const { t } = useLanguage();
  const [count, setCount] = useState<number | null>(initialCount);
  const [loaded, setLoaded] = useState(initialCount !== null);

  // Fresh count on view (speed fix, owner order 2026-12-18):
  // design pages are cached, so the count is fetched live
  // once on mount and the number shown is current. Until
  // the fetch lands, an invisible placeholder holds the
  // line's height so nothing shifts; a null server count
  // (tracking not set up) hides the line, as before.
  useEffect(() => {
    let alive = true;
    fetch(`/api/design-download-count?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { count?: number | null } | null) => {
        if (!alive) return;
        setLoaded(true);
        if (data && typeof data.count === "number") {
          const serverCount = data.count;
          setCount((c) => Math.max(c ?? 0, serverCount));
        }
      })
      .catch(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  useEffect(() => {
    const onDownloaded = (e: Event) => {
      const detail = (e as CustomEvent).detail as { slug?: string } | undefined;
      if (detail?.slug !== slug) return;
      // Bump immediately so the visitor sees their download
      // counted the moment it completes.
      let optimistic = 0;
      setCount((c) => {
        optimistic = (c ?? 0) + 1;
        return optimistic;
      });
      // Confirm with the server count, retrying a few times
      // while the download-event row lands — but NEVER let a
      // stale or lagging server reply pull the number back
      // down (2026-12-15 round-2 fix: the single 1.5s refetch
      // overwrote the optimistic +1 with a stale server 0, so
      // the counter looked stuck at "0 downloads" after a
      // successful download). The displayed count is the max
      // of the optimistic bump and any server total seen.
      const timers: ReturnType<typeof setTimeout>[] = [];
      const confirm = (attempt: number) => {
        fetch(`/api/design-download-count?slug=${encodeURIComponent(slug)}`, {
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { count?: number | null } | null) => {
            if (data && typeof data.count === "number") {
              const serverCount = data.count;
              setCount((c) => Math.max(c ?? 0, serverCount));
              if (serverCount >= optimistic) return;
            }
            if (attempt < 3) {
              timers.push(setTimeout(() => confirm(attempt + 1), 2500));
            }
          })
          .catch(() => {
            // Keep the optimistic number; the next page load
            // re-reads the server count anyway.
            if (attempt < 3) {
              timers.push(setTimeout(() => confirm(attempt + 1), 2500));
            }
          });
      };
      timers.push(setTimeout(() => confirm(1), 1500));
      return () => timers.forEach(clearTimeout);
    };
    window.addEventListener("design-downloaded", onDownloaded);
    return () => window.removeEventListener("design-downloaded", onDownloaded);
  }, [slug]);

  if (!loaded) {
    // Height-holding placeholder with no text (AdSense
    // low-value fix, 2026-12-23): an invisible "0 downloads"
    // in the server HTML is a false claim to a crawler reading
    // the raw page, so the placeholder is a blank line only.
    return (
      <p aria-hidden="true" className="invisible mt-2 text-sm font-semibold text-navy">
        {"\u00a0"}
      </p>
    );
  }
  if (count === null) return null;

  return (
    <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v12" />
        <path d="m6 11 6 6 6-6" />
        <path d="M4 21h16" />
      </svg>
      {t("designs.downloadCount", { count })}
    </p>
  );
}
