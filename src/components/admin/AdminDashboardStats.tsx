"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/language";
import { getSupabase } from "@/lib/supabase/client";
import { DESIGNS } from "@/lib/designs";
import { DESIGN_DOWNLOAD_COUNTS_VIEW, DESIGN_DOWNLOAD_EVENTS_TABLE } from "@/lib/designDownloadEvents";

/**
 * Admin home dashboard (owner, voice call 2026-12-12
 * ~19:49-19:52): the first thing on the Admin Panel
 * Overview, in graph form — students admitted online +
 * offline (today + total), design downloads (today +
 * total), last-14-days bar charts, the recent-downloads
 * list and the most-downloaded designs.
 *
 * Display only: this block reads counts and never writes.
 * Admission figures read the existing application tables
 * (submitted_at) — no admission/certificate access logic is
 * touched. Download figures read
 * public.design_download_events + the counts view
 * (supabase-design-download-events.sql); until that SQL
 * runs, the download figures show the setup-needed note
 * and zeros instead of breaking the dashboard — the same
 * defensive pattern as the visitor graph below it. The
 * downloads-by-country panel (owner, 2026-12-17;
 * supabase-download-country.sql) follows the same rule:
 * until its column exists the panel stays hidden and the
 * recent list simply omits countries. The Free Design
 * visitors + Blog visitors panels (owner, 2026-12-17;
 * supabase-page-views.sql, fed by /api/page-view) follow
 * it too: until the page_views table exists they stay
 * hidden and the dashboard renders exactly as before.
 *
 * "Today" is the Asia/Dhaka calendar day, matching the
 * visitor graph's day keys.
 */

type DayPoint = { date: string; online: number; offline: number };
type DownloadDayPoint = { date: string; count: number };
type RecentDownload = { slug: string; title: string; at: string; country: string | null };
type TopDesign = { slug: string; title: string; downloads: number };
type CountryStat = { code: string | null; today: number; total: number };
/** One section's page-view figures (Free Design / Blog):
 *  distinct visitors today, page views today, distinct
 *  visitors per day for the 14-day chart, and distinct
 *  visitors by country (today + total). */
type SectionVisitors = {
  visitorsToday: number;
  viewsToday: number;
  days: { date: string; visitors: number }[];
  countries: CountryStat[];
};

/** Display name for a 2-letter country code ("US" →
 *  "United States"); the code itself when unknown. */
function countryName(code: string | null, unknownLabel: string): string {
  if (!code) return unknownLabel;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

const DHAKA = "Asia/Dhaka";
const WINDOW_DAYS = 14;

/** Asia/Dhaka calendar-day key (YYYY-MM-DD) for a moment. */
function dhakaKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** ISO instant of Dhaka midnight starting the given day key
 *  (Dhaka is UTC+6 year-round, no daylight saving). */
function dayStartISO(key: string): string {
  return `${key}T00:00:00+06:00`;
}

/** The last WINDOW_DAYS Dhaka day keys, oldest first. */
function lastDayKeys(): string[] {
  const todayKey = dhakaKey(new Date());
  const [y, m, d] = todayKey.split("-").map(Number);
  const keys: string[] = [];
  for (let i = WINDOW_DAYS - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1, d - i));
    keys.push(
      `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`,
    );
  }
  return keys;
}

export default function AdminDashboardStats({ children }: { children?: React.ReactNode }) {
  const { t } = useLanguage();
  const [loaded, setLoaded] = useState(false);
  const [onlineToday, setOnlineToday] = useState(0);
  const [onlineTotal, setOnlineTotal] = useState(0);
  const [offlineToday, setOfflineToday] = useState(0);
  const [offlineTotal, setOfflineTotal] = useState(0);
  const [downloadsToday, setDownloadsToday] = useState(0);
  const [downloadsTotal, setDownloadsTotal] = useState(0);
  const [admissionDays, setAdmissionDays] = useState<DayPoint[]>([]);
  const [downloadDays, setDownloadDays] = useState<DownloadDayPoint[]>([]);
  const [recent, setRecent] = useState<RecentDownload[]>([]);
  const [top, setTop] = useState<TopDesign[]>([]);
  // Downloads by country (owner, 2026-12-17). Null while
  // the country column does not exist yet (SQL not run) —
  // the panel then stays hidden and every other figure
  // renders exactly as before.
  const [countries, setCountries] = useState<CountryStat[] | null>(null);
  // Free Design + Blog visitors (owner, 2026-12-17). Null
  // while the page_views table does not exist yet (SQL not
  // run) — the panels and their headline cards then stay
  // hidden and every other figure renders as before.
  const [designVisitors, setDesignVisitors] = useState<SectionVisitors | null>(null);
  const [blogVisitors, setBlogVisitors] = useState<SectionVisitors | null>(null);
  const [downloadsMissing, setDownloadsMissing] = useState(false);
  // One-click open/close panels (owner, 2026-12-13): the
  // Recent downloads and Most downloaded boxes stay small
  // (header only) until clicked; one click opens the full
  // list, another click closes it — the dashboard box no
  // longer grows tall as downloads come in.
  const [recentOpen, setRecentOpen] = useState(false);
  const [topOpen, setTopOpen] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [designVisitorsOpen, setDesignVisitorsOpen] = useState(false);
  const [blogVisitorsOpen, setBlogVisitorsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabase();
      if (!supabase) {
        if (!cancelled) setLoaded(true);
        return;
      }
      const keys = lastDayKeys();
      const todayKey = keys[keys.length - 1];
      const windowStart = dayStartISO(keys[0]);
      const todayStart = dayStartISO(todayKey);

      // Exact row count for a table, optionally from an
      // instant. Null on any failure (caller shows 0).
      const countRows = async (table: string, col: string, fromISO?: string): Promise<number | null> => {
        try {
          let q = supabase.from(table).select("id", { count: "exact", head: true });
          if (fromISO) q = q.gte(col, fromISO);
          const { count, error } = await q;
          if (error) return null;
          return count ?? 0;
        } catch {
          return null;
        }
      };

      // Per-day counts inside the window, bucketed by Dhaka
      // day. Null on failure.
      const seriesFor = async (table: string, col: string): Promise<Map<string, number> | null> => {
        try {
          const { data, error } = await supabase
            .from(table)
            .select(col)
            .gte(col, windowStart)
            .limit(5000);
          if (error || !data) return null;
          const perDay = new Map<string, number>();
          for (const row of data as unknown as Record<string, string>[]) {
            const raw = row[col];
            if (!raw) continue;
            const key = dhakaKey(new Date(raw));
            perDay.set(key, (perDay.get(key) ?? 0) + 1);
          }
          return perDay;
        } catch {
          return null;
        }
      };

      // Admissions (existing tables; read-only counts).
      const [onTotal, onToday, offTotal, offToday, onSeries, offSeries] = await Promise.all([
        countRows("admission_applications", "submitted_at"),
        countRows("admission_applications", "submitted_at", todayStart),
        countRows("offline_admission_applications", "submitted_at"),
        countRows("offline_admission_applications", "submitted_at", todayStart),
        seriesFor("admission_applications", "submitted_at"),
        seriesFor("offline_admission_applications", "submitted_at"),
      ]);
      if (cancelled) return;
      setOnlineTotal(onTotal ?? 0);
      setOnlineToday(onToday ?? 0);
      setOfflineTotal(offTotal ?? 0);
      setOfflineToday(offToday ?? 0);
      setAdmissionDays(
        keys.map((date) => ({
          date,
          online: onSeries?.get(date) ?? 0,
          offline: offSeries?.get(date) ?? 0,
        })),
      );

      // Design downloads (events table + counts view). Any
      // failure here means the SQL has not run yet — show
      // the setup note and zeros, never break the page.
      const [dlTotal, dlToday, dlSeries] = await Promise.all([
        countRows(DESIGN_DOWNLOAD_EVENTS_TABLE, "created_at"),
        countRows(DESIGN_DOWNLOAD_EVENTS_TABLE, "created_at", todayStart),
        seriesFor(DESIGN_DOWNLOAD_EVENTS_TABLE, "created_at"),
      ]);
      if (cancelled) return;
      if (dlTotal === null && dlToday === null && dlSeries === null) {
        setDownloadsMissing(true);
      } else {
        setDownloadsTotal(dlTotal ?? 0);
        setDownloadsToday(dlToday ?? 0);
        setDownloadDays(keys.map((date) => ({ date, count: dlSeries?.get(date) ?? 0 })));

        // Titles for slugs: built-in catalog first, then
        // admin-added design rows; slug as last resort.
        const titles = new Map<string, string>(DESIGNS.map((d) => [d.slug, d.title]));
        try {
          const { data: rows } = await supabase.from("design_downloads").select("slug, title");
          for (const r of (rows as { slug: string; title: string }[]) || []) {
            if (!titles.has(r.slug)) titles.set(r.slug, r.title);
          }
        } catch {
          // Titles are cosmetic; slugs still identify designs.
        }
        if (cancelled) return;
        const titleOf = (slug: string) => titles.get(slug) ?? slug;

        try {
          // Read the country column defensively: until
          // supabase-download-country.sql runs, selecting it
          // errors — fall back to the old column set so the
          // recent list renders exactly as before.
          type RecentRow = { slug: string; created_at: string; country?: string | null };
          let recentRows: RecentRow[] | null = null;
          const withCountry = await supabase
            .from(DESIGN_DOWNLOAD_EVENTS_TABLE)
            .select("slug, created_at, country")
            .order("created_at", { ascending: false })
            .limit(10);
          if (!withCountry.error && withCountry.data) {
            recentRows = withCountry.data as RecentRow[];
          } else {
            const plain = await supabase
              .from(DESIGN_DOWNLOAD_EVENTS_TABLE)
              .select("slug, created_at")
              .order("created_at", { ascending: false })
              .limit(10);
            if (!plain.error && plain.data) recentRows = plain.data as RecentRow[];
          }
          if (recentRows && !cancelled) {
            setRecent(
              recentRows.map((r) => ({
                slug: r.slug,
                title: titleOf(r.slug),
                at: r.created_at,
                country: r.country ?? null,
              })),
            );
          }
        } catch {
          // Recent list stays empty.
        }
        try {
          // Downloads by country (owner, 2026-12-17): today
          // (Dhaka day) + total per country, top first; rows
          // without a country group as Unknown. Any failure
          // (column not added yet) leaves `countries` null
          // and the panel hidden — stats render as before.
          const { data: countryData, error: countryError } = await supabase
            .from(DESIGN_DOWNLOAD_EVENTS_TABLE)
            .select("country, created_at")
            .order("created_at", { ascending: false })
            .limit(5000);
          if (!countryError && countryData && !cancelled) {
            const byCountry = new Map<string | null, CountryStat>();
            for (const row of countryData as { country: string | null; created_at: string }[]) {
              const code = row.country && /^[A-Z]{2}$/.test(row.country) ? row.country : null;
              const stat = byCountry.get(code) ?? { code, today: 0, total: 0 };
              stat.total += 1;
              if (row.created_at && dhakaKey(new Date(row.created_at)) === todayKey) {
                stat.today += 1;
              }
              byCountry.set(code, stat);
            }
            setCountries(
              [...byCountry.values()].sort((a, b) => b.total - a.total || b.today - a.today),
            );
          }
        } catch {
          // Country panel stays hidden.
        }
        try {
          const { data: topData, error: topError } = await supabase
            .from(DESIGN_DOWNLOAD_COUNTS_VIEW)
            .select("slug, downloads")
            .order("downloads", { ascending: false })
            .limit(8);
          if (!topError && topData && !cancelled) {
            setTop(
              (topData as { slug: string; downloads: number | string }[]).map((r) => ({
                slug: r.slug,
                title: titleOf(r.slug),
                downloads: Number(r.downloads) || 0,
              })),
            );
          }
        } catch {
          // Top list stays empty.
        }
      }
      // Free Design + Blog visitors (owner, 2026-12-17):
      // one row per page view in page_views, filtered by
      // path prefix per section. "Visitors" = distinct
      // visitor_id; "page views" = rows. Any failure
      // (table not created yet) leaves both sections null
      // and their panels/cards hidden — stats render as
      // before. Independent of the download figures above.
      try {
        const { data: pvData, error: pvError } = await supabase
          .from("page_views")
          .select("visitor_id, path, country, viewed_on")
          .order("viewed_on", { ascending: false })
          .limit(5000);
        if (!pvError && pvData && !cancelled) {
          type PvRow = { visitor_id: string; path: string; country: string | null; viewed_on: string };
          const rows = pvData as PvRow[];
          const buildSection = (prefix: string): SectionVisitors => {
            const mine = rows.filter((r) => r.path === prefix || r.path.startsWith(`${prefix}/`));
            const todayVisitors = new Set<string>();
            let viewsToday = 0;
            const perDay = new Map<string, Set<string>>();
            const byCountry = new Map<string | null, { today: Set<string>; total: Set<string> }>();
            for (const r of mine) {
              if (!r.visitor_id || !r.viewed_on) continue;
              const daySet = perDay.get(r.viewed_on) ?? new Set<string>();
              daySet.add(r.visitor_id);
              perDay.set(r.viewed_on, daySet);
              const code = r.country && /^[A-Z]{2}$/.test(r.country) ? r.country : null;
              const c = byCountry.get(code) ?? { today: new Set<string>(), total: new Set<string>() };
              c.total.add(r.visitor_id);
              if (r.viewed_on === todayKey) {
                c.today.add(r.visitor_id);
                todayVisitors.add(r.visitor_id);
                viewsToday += 1;
              }
              byCountry.set(code, c);
            }
            return {
              visitorsToday: todayVisitors.size,
              viewsToday,
              days: keys.map((date) => ({ date, visitors: perDay.get(date)?.size ?? 0 })),
              countries: [...byCountry.entries()]
                .map(([code, s]) => ({ code, today: s.today.size, total: s.total.size }))
                .sort((a, b) => b.total - a.total || b.today - a.today),
            };
          };
          setDesignVisitors(buildSection("/free-design-downloads"));
          setBlogVisitors(buildSection("/blog"));
        }
      } catch {
        // Visitor panels stay hidden.
      }
      if (!cancelled) setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const admissionMax = Math.max(1, ...admissionDays.map((d) => d.online + d.offline));
  const downloadMax = Math.max(1, ...downloadDays.map((d) => d.count));
  const todayKey = admissionDays.length > 0 ? admissionDays[admissionDays.length - 1].date : "";
  const fmt = (n: number) => (loaded ? n.toLocaleString("en-US") : "…");
  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      timeZone: DHAKA,
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });

  const cards = [
    { labelKey: "admin.dashboard.statOnlineToday", value: fmt(onlineToday) },
    { labelKey: "admin.dashboard.statOnlineTotal", value: fmt(onlineTotal) },
    { labelKey: "admin.dashboard.statOfflineToday", value: fmt(offlineToday) },
    { labelKey: "admin.dashboard.statOfflineTotal", value: fmt(offlineTotal) },
    { labelKey: "admin.dashboard.statDownloadsToday", value: fmt(downloadsToday) },
    { labelKey: "admin.dashboard.statDownloadsTotal", value: fmt(downloadsTotal) },
    // Section visitor headlines (owner, 2026-12-17) join
    // the card row only once page_views data exists, so
    // the board never shows a misleading zero pre-SQL.
    ...(designVisitors
      ? [{ labelKey: "admin.dashboard.statDesignVisitorsToday", value: fmt(designVisitors.visitorsToday) }]
      : []),
    ...(blogVisitors
      ? [{ labelKey: "admin.dashboard.statBlogVisitorsToday", value: fmt(blogVisitors.visitorsToday) }]
      : []),
  ];

  // One section's visitors panel (Free Design / Blog):
  // same one-click open/close pattern as the download
  // panels; the header badge carries today's visitor
  // count so the headline number is visible closed.
  const renderVisitorsPanel = (
    titleKey: string,
    data: SectionVisitors,
    open: boolean,
    setOpen: React.Dispatch<React.SetStateAction<boolean>>,
  ) => {
    const max = Math.max(1, ...data.days.map((d) => d.visitors));
    return (
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition hover:bg-bg"
        >
          <span className="text-sm font-bold text-navy">{t(titleKey)}</span>
          <span className="flex items-center gap-2">
            {loaded ? (
              <span className="rounded-full bg-bg px-2 py-0.5 text-xs font-semibold text-navy">
                {t("admin.dashboard.sectionVisitorsToday")}: {data.visitorsToday}
              </span>
            ) : null}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-4 w-4 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </button>
        {open ? (
          <div className="border-t border-slate-100 px-4 pb-3">
            {!loaded ? (
              <p className="mt-3 text-sm text-slate-600">…</p>
            ) : data.countries.length === 0 && data.viewsToday === 0 ? (
              <p className="mt-3 text-sm text-slate-600">{t("admin.dashboard.noVisitorsYet")}</p>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-bg p-3">
                    <p className="text-xs font-medium text-slate-600">{t("admin.dashboard.sectionVisitorsToday")}</p>
                    <p className="mt-0.5 text-xl font-bold text-navy">{fmt(data.visitorsToday)}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-bg p-3">
                    <p className="text-xs font-medium text-slate-600">{t("admin.dashboard.pageViewsToday")}</p>
                    <p className="mt-0.5 text-xl font-bold text-navy">{fmt(data.viewsToday)}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <h4 className="text-sm font-bold text-navy">{t("admin.dashboard.visitorsChartTitle")}</h4>
                  <span className="text-xs font-medium text-slate-600">{t("admin.dashboard.last14Days")}</span>
                </div>
                <div
                  className="mt-3 flex items-end gap-1"
                  role="img"
                  aria-label={`${t(titleKey)} — ${t("admin.dashboard.visitorsChartTitle")} — ${t("admin.dashboard.last14Days")}`}
                >
                  {data.days.map((d) => (
                    <div
                      key={d.date}
                      className="flex min-w-0 flex-1 flex-col items-center gap-1"
                      title={`${d.date}: ${d.visitors}`}
                    >
                      <span className="text-[10px] font-semibold leading-none text-navy">{d.visitors > 0 ? d.visitors : ""}</span>
                      <div
                        className={`w-full rounded-t ${d.visitors > 0 ? (d.date === todayKey ? "bg-navy" : "bg-cyan") : "bg-slate-200"}`}
                        style={{ height: `${Math.max(d.visitors > 0 ? 6 : 2, (d.visitors / max) * 64)}px` }}
                      />
                      <span className={`text-[10px] leading-none ${d.date === todayKey ? "font-bold text-navy" : "text-slate-500"}`}>
                        {Number(d.date.slice(8, 10))}
                      </span>
                    </div>
                  ))}
                </div>
                <h4 className="mt-4 text-sm font-bold text-navy">{t("admin.dashboard.visitorsByCountry")}</h4>
                <div className="flex items-baseline justify-between gap-2 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  <span className="min-w-0 flex-1" />
                  <span className="w-14 text-right">{t("admin.dashboard.countryToday")}</span>
                  <span className="w-14 text-right">{t("admin.dashboard.countryTotal")}</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {data.countries.map((c) => (
                    <li
                      key={c.code ?? "unknown"}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-2"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy">
                        {countryName(c.code, t("admin.dashboard.countryUnknown"))}
                        {c.code ? <span className="ml-1 text-xs font-medium text-slate-500">({c.code})</span> : null}
                      </span>
                      <span className="w-14 text-right text-xs font-semibold text-navy">{c.today}</span>
                      <span className="w-14 text-right text-xs font-semibold text-cyan">{c.total}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="mb-8">
      <div className="rounded-xl border-2 border-navy bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-navy">{t("admin.dashboard.statsTitle")}</h3>
        <p className="mt-1 text-sm text-slate-600">{t("admin.dashboard.statsDesc")}</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => (
            <div key={c.labelKey} className="rounded-xl border border-slate-200 bg-bg p-4">
              <p className="text-sm font-medium text-slate-600">{t(c.labelKey)}</p>
              <p className="mt-1 text-2xl font-bold text-navy">{c.value}</p>
            </div>
          ))}
        </div>

        {/* Admissions per day — stacked online (navy) +
            offline (cyan), plain CSS bars like the visitor
            graph below. */}
        <div className="mt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h4 className="text-sm font-bold text-navy">{t("admin.dashboard.admissionsChartTitle")}</h4>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-navy" aria-hidden="true" />
                {t("admin.dashboard.legendOnline")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-cyan" aria-hidden="true" />
                {t("admin.dashboard.legendOffline")}
              </span>
              <span>{t("admin.dashboard.last14Days")}</span>
            </div>
          </div>
          {!loaded ? (
            <p className="mt-4 text-sm text-slate-600">…</p>
          ) : (
            <div
              className="mt-4 flex items-end gap-1"
              role="img"
              aria-label={`${t("admin.dashboard.admissionsChartTitle")} — ${t("admin.dashboard.last14Days")}`}
            >
              {admissionDays.map((d) => {
                const total = d.online + d.offline;
                return (
                  <div
                    key={d.date}
                    className="flex min-w-0 flex-1 flex-col items-center gap-1"
                    title={`${d.date}: ${t("admin.dashboard.legendOnline")} ${d.online}, ${t("admin.dashboard.legendOffline")} ${d.offline}`}
                  >
                    <span className="text-[10px] font-semibold leading-none text-navy">{total > 0 ? total : ""}</span>
                    <div className="flex w-full flex-col-reverse overflow-hidden rounded-t">
                      <div
                        className={d.online > 0 ? "w-full bg-navy" : "w-full bg-slate-200"}
                        style={{ height: `${Math.max(d.online > 0 ? 4 : total > 0 ? 0 : 2, (d.online / admissionMax) * 110)}px` }}
                      />
                      <div
                        className="w-full bg-cyan"
                        style={{ height: `${d.offline > 0 ? Math.max(4, (d.offline / admissionMax) * 110) : 0}px` }}
                      />
                    </div>
                    <span className={`text-[10px] leading-none ${d.date === todayKey ? "font-bold text-navy" : "text-slate-500"}`}>
                      {Number(d.date.slice(8, 10))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Design downloads per day. */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h4 className="text-sm font-bold text-navy">{t("admin.dashboard.downloadsChartTitle")}</h4>
            <span className="text-xs font-medium text-slate-600">{t("admin.dashboard.last14Days")}</span>
          </div>
          {downloadsMissing ? (
            <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
              {t("admin.dashboard.downloadsMissing")}
            </p>
          ) : !loaded ? (
            <p className="mt-4 text-sm text-slate-600">…</p>
          ) : (
            <div
              className="mt-4 flex items-end gap-1"
              role="img"
              aria-label={`${t("admin.dashboard.downloadsChartTitle")} — ${t("admin.dashboard.last14Days")}`}
            >
              {downloadDays.map((d) => (
                <div
                  key={d.date}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                  title={`${d.date}: ${d.count}`}
                >
                  <span className="text-[10px] font-semibold leading-none text-navy">{d.count > 0 ? d.count : ""}</span>
                  <div
                    className={`w-full rounded-t ${d.count > 0 ? (d.date === todayKey ? "bg-navy" : "bg-cyan") : "bg-slate-200"}`}
                    style={{ height: `${Math.max(d.count > 0 ? 6 : 2, (d.count / downloadMax) * 64)}px` }}
                  />
                  <span className={`text-[10px] leading-none ${d.date === todayKey ? "font-bold text-navy" : "text-slate-500"}`}>
                    {Number(d.date.slice(8, 10))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Daily visitors graph lives inside this board
            (owner, 2026-12-13): everything together in the
            Admissions & design downloads panel. */}
        {children}

      </div>

      {/* Recent downloads + most downloaded designs — OUTSIDE
          the Overview board (owner, 2026-12-13): the Overview
          board above is permanent; these two panels sit
          below it as their own boxes. One-click open/close:
          closed shows only the header row, so the panel
          stays small; one click opens the full list, one
          more click closes it. */}
      {!downloadsMissing ? (
        <div className={`mt-6 grid gap-4 ${countries ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setRecentOpen((v) => !v)}
                aria-expanded={recentOpen}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition hover:bg-bg"
              >
                <span className="text-sm font-bold text-navy">{t("admin.dashboard.recentDownloads")}</span>
                <span className="flex items-center gap-2">
                  {loaded && recent.length > 0 ? (
                    <span className="rounded-full bg-bg px-2 py-0.5 text-xs font-semibold text-navy">{recent.length}</span>
                  ) : null}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 text-slate-500 transition-transform ${recentOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </button>
              {recentOpen ? (
                <div className="border-t border-slate-100 px-4 pb-3">
                  {!loaded ? (
                    <p className="mt-3 text-sm text-slate-600">…</p>
                  ) : recent.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-600">{t("admin.dashboard.noDownloadsYet")}</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {recent.map((r, i) => (
                        <li key={`${r.slug}-${r.at}-${i}`} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy">{r.title}</span>
                          <span className="text-xs text-slate-500">
                            {fmtTime(r.at)}
                            {r.country ? ` · ${countryName(r.country, r.country)} (${r.country})` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setTopOpen((v) => !v)}
                aria-expanded={topOpen}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition hover:bg-bg"
              >
                <span className="text-sm font-bold text-navy">{t("admin.dashboard.topDesigns")}</span>
                <span className="flex items-center gap-2">
                  {loaded && top.length > 0 ? (
                    <span className="rounded-full bg-bg px-2 py-0.5 text-xs font-semibold text-navy">{top.length}</span>
                  ) : null}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 text-slate-500 transition-transform ${topOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </button>
              {topOpen ? (
                <div className="border-t border-slate-100 px-4 pb-3">
                  {!loaded ? (
                    <p className="mt-3 text-sm text-slate-600">…</p>
                  ) : top.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-600">{t("admin.dashboard.noDownloadsYet")}</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {top.map((r) => (
                        <li key={r.slug} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy">{r.title}</span>
                          <span className="text-xs font-semibold text-cyan">
                            {t("admin.dashboard.downloadsCount", { count: r.downloads })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
          </div>
          {/* Downloads by country (owner, 2026-12-17): same
              one-click open/close pattern. Rendered only
              once the country column exists — before the SQL
              runs, `countries` stays null and this panel is
              absent, so the dashboard looks as before. */}
          {countries ? (
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setCountryOpen((v) => !v)}
                aria-expanded={countryOpen}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition hover:bg-bg"
              >
                <span className="text-sm font-bold text-navy">{t("admin.dashboard.downloadsByCountry")}</span>
                <span className="flex items-center gap-2">
                  {loaded && countries.length > 0 ? (
                    <span className="rounded-full bg-bg px-2 py-0.5 text-xs font-semibold text-navy">{countries.length}</span>
                  ) : null}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 text-slate-500 transition-transform ${countryOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </button>
              {countryOpen ? (
                <div className="border-t border-slate-100 px-4 pb-3">
                  {!loaded ? (
                    <p className="mt-3 text-sm text-slate-600">…</p>
                  ) : countries.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-600">{t("admin.dashboard.noDownloadsYet")}</p>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-2 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        <span className="min-w-0 flex-1" />
                        <span className="w-14 text-right">{t("admin.dashboard.countryToday")}</span>
                        <span className="w-14 text-right">{t("admin.dashboard.countryTotal")}</span>
                      </div>
                      <ul className="divide-y divide-slate-100">
                        {countries.map((c) => (
                          <li
                            key={c.code ?? "unknown"}
                            className="flex flex-wrap items-baseline justify-between gap-2 py-2"
                          >
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy">
                              {countryName(c.code, t("admin.dashboard.countryUnknown"))}
                              {c.code ? <span className="ml-1 text-xs font-medium text-slate-500">({c.code})</span> : null}
                            </span>
                            <span className="w-14 text-right text-xs font-semibold text-navy">{c.today}</span>
                            <span className="w-14 text-right text-xs font-semibold text-cyan">{c.total}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Free Design visitors + Blog visitors (owner,
          2026-12-17): page-view figures per section from
          page_views. Rendered only once that table exists
          — before the SQL runs both stay null and this row
          is absent, so the dashboard looks as before. */}
      {designVisitors || blogVisitors ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {designVisitors
            ? renderVisitorsPanel(
                "admin.dashboard.designVisitors",
                designVisitors,
                designVisitorsOpen,
                setDesignVisitorsOpen,
              )
            : null}
          {blogVisitors
            ? renderVisitorsPanel(
                "admin.dashboard.blogVisitors",
                blogVisitors,
                blogVisitorsOpen,
                setBlogVisitorsOpen,
              )
            : null}
        </div>
      ) : null}
    </div>
  );
}
