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
  initialCount: number;
}) {
  const { t } = useLanguage();
  const [count, setCount] = useState(initialCount);

  useEffect(() => {
    const onDownloaded = (e: Event) => {
      const detail = (e as CustomEvent).detail as { slug?: string } | undefined;
      if (detail?.slug !== slug) return;
      setCount((c) => c + 1);
      // The download event row lands when the file streams;
      // give it a moment, then confirm with the server count.
      const timer = setTimeout(() => {
        fetch(`/api/design-download-count?slug=${encodeURIComponent(slug)}`, {
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { count?: number | null } | null) => {
            if (data && typeof data.count === "number") setCount(data.count);
          })
          .catch(() => {
            // Keep the optimistic number; the next page load
            // re-reads the server count anyway.
          });
      }, 1500);
      return () => clearTimeout(timer);
    };
    window.addEventListener("design-downloaded", onDownloaded);
    return () => window.removeEventListener("design-downloaded", onDownloaded);
  }, [slug]);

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
