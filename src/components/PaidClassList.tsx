"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase, type PaidClass } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

/**
 * Paid class cards — shared by the homepage "Paid Class" section and
 * the /paid-classes list page. Reads the public paid_classes table
 * (title, description, price, video count). When the table is not set
 * up yet (supabase-paid-classes.sql not run) the list is empty and
 * this renders nothing on the homepage, or a plain note on the list
 * page. Every class stays locked until the owner's payment
 * approval; unlocking happens per student on the class page.
 * AdSense low-value fix, part C: cards no longer show a "Locked"
 * badge or a "0 videos" count (both read as unfinished). The badge
 * says "Paid class", a class with no videos yet says so honestly,
 * and the homepage (onlyWithVideos) lists only classes that
 * actually have videos.
 */
export default function PaidClassList({
  showEmptyState = false,
  initialClasses = null,
  onlyWithVideos = false,
}: {
  showEmptyState?: boolean;
  /** Homepage only: hide classes with no videos yet. */
  onlyWithVideos?: boolean;
  /** Server-fetched classes (speed fix, 2026-12-12): when given,
   *  cards render immediately — no loading flash, no client
   *  fetch. Null = fetch client-side exactly as before. */
  initialClasses?: PaidClass[] | null;
}) {
  const { t } = useLanguage();
  const [classes, setClasses] = useState<PaidClass[] | null>(initialClasses);
  const [setupMissing, setSetupMissing] = useState(false);

  useEffect(() => {
    if (initialClasses !== null) return;
    const supabase = getSupabase();
    if (!supabase) return;
    supabase
      .from("paid_classes")
      .select("id, title, description, price_bdt, video_count, created_at")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          if (isMissingTableError(error.message)) setSetupMissing(true);
          setClasses([]);
          return;
        }
        setClasses((data as PaidClass[]) || []);
      });
  }, []);

  if (classes === null) {
    return <p className="text-sm text-slate-600">{t("classes.loading")}</p>;
  }

  if (setupMissing) {
    return showEmptyState ? (
      <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {t("classes.notSetup")}
      </p>
    ) : null;
  }

  const visibleClasses = onlyWithVideos
    ? classes.filter((c) => c.video_count > 0)
    : classes;

  if (visibleClasses.length === 0) {
    if (onlyWithVideos) {
      return (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          {t("classes.homeEmpty")}
        </p>
      );
    }
    return showEmptyState ? (
      <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {t("classes.empty")}
      </p>
    ) : null;
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {visibleClasses.map((c) => (
        <article key={c.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="text-lg font-bold text-navy">{c.title}</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              {t("classes.paidBadge")}
            </span>
          </div>
          {c.description ? (
            <p className="mt-2 flex-1 text-sm text-slate-600">{c.description}</p>
          ) : (
            <p className="mt-2 flex-1 text-sm text-slate-600">{t("classes.fallbackDesc")}</p>
          )}
          <p className="mt-4 text-sm text-slate-600">
            {c.video_count > 0
              ? t(c.video_count === 1 ? "classes.videoOne" : "classes.videoMany", { count: c.video_count })
              : t("classes.videosBeingAdded")}
          </p>
          <p className="mt-1 text-xl font-bold text-navy">৳{c.price_bdt.toLocaleString("en-US")}</p>
          <Link
            href={`/paid-classes/${c.id}`}
            className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-center text-sm font-semibold text-white hover:bg-navyDark"
          >
            {t("classes.viewClass")}
          </Link>
        </article>
      ))}
    </div>
  );
}
