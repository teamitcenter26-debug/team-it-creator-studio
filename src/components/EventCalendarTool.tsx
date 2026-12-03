"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AUDIENCE_OPTIONS,
  CATEGORY_OPTIONS,
  EVENT_YEARS,
  MONTH_SHORT,
  REGION_OPTIONS,
  TRENDING_KEYWORDS_2026,
  getEventStatus,
  getEventsForYear,
  isActionable,
  todayDhakaDate,
  type CalendarEvent,
} from "@/lib/event-calendar-data";
import { TOOL_USE_NOUNS, useToolDailyQuota } from "@/lib/toolQuota";

/**
 * Event Calendar — Team IT Creator Studio.
 *
 * Layout mirrors the owner's reference screenshot: a left filter
 * column (year, month, keyword search, region, audience, category,
 * min score) beside the master event map with stats and event cards.
 *
 * Copy keywords (owner requirement, 2026-12-02): the button copies
 * that card's keyword stack, comma-separated, to the clipboard at
 * once (navigator.clipboard with a textarea fallback) and shows
 * "Copied ✓" on the button for ~2 seconds.
 *
 * Gate (owner, 2026-12-02): this tool follows the free/paid plan
 * rules — NOT paid-only. Free users get 10 downloads per day
 * (src/lib/toolQuota.ts, enforced in downloadCsv/downloadWord
 * below); paid plans and the owner are unlimited. Copy keywords,
 * filtering, browsing and viewing cost nothing.
 */

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function demandBadge(demand: CalendarEvent["demand"]): string {
  if (demand === "Hero event") return "bg-indigo-500/20 text-indigo-300 ring-indigo-400/40";
  if (demand === "High value") return "bg-cyan/15 text-cyan-300 ring-cyan/40";
  return "bg-slate-500/20 text-slate-300 ring-slate-400/30";
}

function statusBadge(status: string): string {
  if (status === "Live now") return "bg-emerald-500/20 text-emerald-300 ring-emerald-400/40";
  if (status === "Upload now") return "bg-cyan/15 text-cyan-300 ring-cyan/40";
  if (status === "Shoot now") return "bg-amber-500/20 text-amber-300 ring-amber-400/40";
  if (status === "Plan ahead") return "bg-indigo-500/15 text-indigo-300 ring-indigo-400/40";
  return "bg-slate-500/20 text-slate-400 ring-slate-400/30";
}

function scoreColor(score: number): string {
  if (score >= 90) return "text-cyan";
  if (score >= 80) return "text-indigo-300";
  if (score >= 75) return "text-slate-300";
  return "text-amber-400";
}

function scoreBar(score: number): string {
  if (score >= 90) return "bg-cyan";
  if (score >= 80) return "bg-indigo-400";
  if (score >= 75) return "bg-slate-400";
  return "bg-amber-400";
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * Event → Prompt link (owner, 2026-12-02): build the Prompt
 * Engineering URL carrying this event — its title, keyword stack
 * and category as search params. The prompt tool reads them on
 * mount and pre-fills Additional Directions (and the category when
 * it matches a prompt category).
 */
function promptHref(ev: CalendarEvent): string {
  const params = new URLSearchParams({
    event: ev.title,
    keywords: ev.keywords.join(", "),
    category: ev.category,
  });
  return `/prompt-engineering?${params.toString()}`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function EventCalendarTool() {
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState<number | null>(null);
  const [keyword, setKeyword] = useState("");
  const [region, setRegion] = useState("All regions");
  const [audience, setAudience] = useState("All audiences");
  const [category, setCategory] = useState("All categories");
  const [minScore, setMinScore] = useState(70);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [today] = useState(() => todayDhakaDate());
  const [limitError, setLimitError] = useState("");
  /** Free-plan daily quota (owner, 2026-12-02): 10 downloads per day
      for Free users; paid plans and the owner are unlimited. The gate
      reads through the server-side check_quota RPC (N3) — when the
      check cannot be read, a Free user is BLOCKED (fail closed). */
  const quota = useToolDailyQuota("event-calendar");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const yearEvents = useMemo(() => getEventsForYear(year), [year]);

  const filtered = useMemo(() => {
    const terms = keyword
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    return yearEvents.filter((ev) => {
      if (month !== null) {
        const endMonth = ev.endMonth ?? ev.month;
        if (ev.month !== month && endMonth !== month) return false;
      }
      if (region !== "All regions" && ev.regionLabel !== region) return false;
      if (audience !== "All audiences" && !ev.audiences.includes(audience as CalendarEvent["audiences"][number])) return false;
      if (category !== "All categories" && ev.category !== category) return false;
      if (ev.score < minScore) return false;
      if (terms.length > 0) {
        const haystack = [ev.title, ev.description, ev.regionLabel, ev.category, ...ev.markets, ...ev.keywords]
          .join(" ")
          .toLowerCase();
        if (!terms.some((t) => haystack.includes(t))) return false;
      }
      return true;
    });
  }, [yearEvents, month, region, audience, category, minScore, keyword]);

  const stats = useMemo(() => {
    const visible = filtered.length;
    const actionable = filtered.filter((ev) => isActionable(getEventStatus(ev, today))).length;
    const heroes = filtered.filter((ev) => ev.demand === "Hero event").length;
    const average =
      visible === 0 ? 0 : Math.round(filtered.reduce((sum, ev) => sum + ev.score, 0) / visible);
    return { visible, actionable, heroes, average };
  }, [filtered, today]);

  async function copyKeywords(ev: CalendarEvent): Promise<void> {
    const text = ev.keywords.join(", ");
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // Fallback for browsers without async clipboard (e.g. non-secure contexts).
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (!ok) return;
    setCopiedId(ev.id);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopiedId(null), 2000);
  }

  function downloadCsv(): void {
    void gatedDownload(() => {
      const header = [
        "Date", "Event", "Demand", "Status", "Region", "Category",
        "Commercial Score", "Shoot Lead (days)", "Upload Lead (days)",
        "Markets", "Keywords", "Description",
      ];
      const rows = filtered.map((ev) =>
        [
          ev.dateLabel, ev.title, ev.demand, getEventStatus(ev, today), ev.regionLabel,
          ev.category, String(ev.score), String(ev.shootLead), String(ev.uploadLead),
          ev.markets.join("; "), ev.keywords.join(", "), ev.description,
        ]
          .map(csvEscape)
          .join(","),
      );
      const csv = [header.map(csvEscape).join(","), ...rows].join("\r\n");
      downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `team-it-creator-studio-event-calendar-${year}.csv`);
    });
  }

  function downloadWord(): void {
    void gatedDownload(() => {
      const rows = filtered
        .map(
          (ev) =>
            `<tr><td>${ev.dateLabel}</td><td>${ev.title}</td><td>${ev.demand}</td><td>${ev.regionLabel}</td><td>${ev.category}</td><td>${ev.score}%</td><td>${ev.shootLead}d</td><td>${ev.uploadLead}d</td><td>${ev.markets.join(", ")}</td><td>${ev.keywords.join(", ")}</td><td>${ev.description}</td></tr>`,
        )
        .join("");
      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${year} master event map — Team IT Creator Studio</title></head><body><h1>${year} master event map — Team IT Creator Studio</h1><p>${filtered.length} events. Browse the full year to plan uploads, spot major commercial peaks, and compare seasonal demand across months.</p><table border="1" cellspacing="0" cellpadding="4"><tr><th>Date</th><th>Event</th><th>Demand</th><th>Region</th><th>Category</th><th>Commercial Score</th><th>Shoot Lead</th><th>Upload Lead</th><th>Markets</th><th>Keywords</th><th>Description</th></tr>${rows}</table></body></html>`;
      downloadBlob(
        new Blob(["\ufeff", html], { type: "application/msword" }),
        `team-it-creator-studio-event-calendar-${year}.doc`,
      );
    });
  }

  /**
   * Free-plan daily limit wrapper for both downloads. Checks today's
   * usage fresh from the DB before the file is built; paid users skip
   * the gate entirely. Runs the download, then counts it exactly
   * once — one download = 1 use, whichever format. A failed count
   * never fails the download.
   */
  async function gatedDownload(buildAndDownload: () => void): Promise<void> {
    setLimitError("");
    if (quota.isFree && quota.userId) {
      const check = await quota.checkLimit();
      if (!check.allowed) {
        setLimitError(
          `You have reached today's free limit of ${check.limit} ${TOOL_USE_NOUNS["event-calendar"]}. It resets tomorrow — upgrade to a paid plan for unlimited downloads.`,
        );
        return;
      }
    }
    buildAndDownload();
    if (quota.isFree && quota.userId) await quota.recordOne();
  }

  const selectClass =
    "w-full rounded-lg border border-slate-700 bg-slate px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan";

  return (
    <div className="rounded-2xl bg-slate p-3 text-slate-200 sm:p-4">
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        {/* Left filter column */}
        <aside className="rounded-xl border border-slate-800 bg-slate/70 p-4">
          <h2 className="text-xl font-bold text-white">Event Calendar</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Contributor-first events, timing, and keyword systems
          </p>

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Select year</p>
          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {EVENT_YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                aria-pressed={year === y}
                className={`rounded-lg px-1 py-2 text-sm font-semibold ${
                  year === y
                    ? "bg-cyan text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Select month</p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {MONTHS.map((m, i) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonth(month === i + 1 ? null : i + 1)}
                aria-pressed={month === i + 1}
                className={`rounded-lg px-1 py-2 text-sm font-medium ${
                  month === i + 1
                    ? "bg-cyan text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <label htmlFor="ec-keyword" className="mt-5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Keyword search
          </label>
          <input
            id="ec-keyword"
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="ramadan, black friday, family..."
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 outline-none focus:border-cyan"
          />

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="ec-region" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Region
              </label>
              <select id="ec-region" value={region} onChange={(e) => setRegion(e.target.value)} className={`${selectClass} mt-2`}>
                {REGION_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ec-audience" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Audience
              </label>
              <select id="ec-audience" value={audience} onChange={(e) => setAudience(e.target.value)} className={`${selectClass} mt-2`}>
                {AUDIENCE_OPTIONS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          <label htmlFor="ec-category" className="mt-4 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Category
          </label>
          <select id="ec-category" value={category} onChange={(e) => setCategory(e.target.value)} className={`${selectClass} mt-2`}>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <div className="mt-4 flex items-center justify-between">
            <label htmlFor="ec-score" className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Min score
            </label>
            <span className="text-xs font-semibold text-cyan-300">{minScore >= 70 ? "Strong only" : `Score ${minScore}+`}</span>
          </div>
          <input
            id="ec-score"
            type="range"
            min={0}
            max={100}
            step={5}
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="mt-2 w-full accent-cyan"
          />
          <p className="text-right text-xs text-slate-400">{minScore}+</p>
        </aside>

        {/* Main content */}
        <div className="min-w-0">
          <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
            <div className="rounded-xl border border-slate-800 bg-slate/70 p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-cyan">Microstock Planner</p>
              <h2 className="mt-1 text-2xl font-bold text-white">{year} master event map</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">
                Browse the full year to plan uploads, spot major commercial peaks, and compare seasonal demand across months.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={downloadCsv}
                  className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                >
                  Download CSV
                </button>
                <button
                  type="button"
                  onClick={downloadWord}
                  className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                >
                  Download Word File
                </button>
              </div>
              {/* Free-plan daily usage (paid plans are unlimited, so no
                  counter is shown for them; "—" while the
                  user_daily_tool_usage table is missing). */}
              {quota.isFree && (
                <p className="mt-3 text-xs font-semibold text-slate-300">
                  Today: {quota.used === null ? "—" : quota.used} / {quota.limit} {TOOL_USE_NOUNS["event-calendar"]}
                </p>
              )}
              {quota.isFree && quota.used !== null && quota.used >= quota.limit && (
                <p className="mt-1 text-xs text-slate-400">
                  Free daily limit reached —{" "}
                  <Link href="/pricing" className="font-semibold text-cyan hover:underline">
                    upgrade to a paid plan for unlimited downloads →
                  </Link>
                </p>
              )}
              {limitError !== "" && (
                <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
                  {limitError}
                </p>
              )}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Visible events", value: stats.visible, sub: "Filtered contributor-ready events" },
                  { label: "Actionable now", value: stats.actionable, sub: "Shoot or upload windows open" },
                  { label: "Hero events", value: stats.heroes, sub: "Highest earning event windows" },
                  { label: "Average score", value: stats.average, sub: "Commercial potential across results" },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border border-slate-800 bg-slate/60 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
                    <p className="mt-1 text-2xl font-bold text-white">{s.value}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{s.sub}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate/70 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">
                Trending keywords for {year}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {TRENDING_KEYWORDS_2026.map((k) => (
                  <span key={k} className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                    {k}
                  </span>
                ))}
              </div>
              <div className="mt-4 rounded-lg border border-slate-800 bg-slate/60 p-3">
                <p className="text-sm font-semibold text-white">Contributor edge</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  This page is built around buyer intent, not just holiday names. Each event includes timing
                  windows, keyword boosters, and safer creative directions for stock use.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Events</p>
              <h3 className="text-xl font-bold text-white">
                Events in {year} <span className="text-base font-semibold text-cyan-300">({filtered.length} results)</span>
              </h3>
              <p className="text-xs text-slate-400">Year inventory: {yearEvents.length} events in {year}</p>
            </div>
            <span className="rounded-full border border-slate-700 bg-slate px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              2026, 2027, 2028, 2029, 2030 built in
            </span>
          </div>

          {filtered.length === 0 ? (
            <p className="mt-4 rounded-xl border border-slate-800 bg-slate/70 p-6 text-center text-sm text-slate-400">
              No events match these filters.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {filtered.map((ev) => {
                const status = getEventStatus(ev, today);
                const copied = copiedId === ev.id;
                // The region code badge already shows the code — when the
                // title itself starts with the same code ("US Independence
                // Day"), showing both reads as a doubled name ("US US
                // Independence Day"), so the displayed title drops the
                // leading code. Stored titles and codes are untouched.
                const displayTitle = ev.title
                  .toUpperCase()
                  .startsWith(`${ev.code.toUpperCase()} `)
                  ? ev.title.slice(ev.code.length + 1)
                  : ev.title;
                return (
                  <article key={ev.id} className="rounded-xl border border-slate-800 bg-slate/70 p-4">
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 rounded-lg border border-slate-700 bg-slate px-2.5 py-1.5 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {MONTH_SHORT[ev.month - 1]}
                        </p>
                        <p className="text-lg font-bold leading-none text-white">{ev.day}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-300">
                          <span className="mr-2 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-cyan-300">
                            {ev.code}
                          </span>
                          <span className="font-bold text-white">{displayTitle}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">{ev.dateLabel}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${demandBadge(ev.demand)}`}>
                        {ev.demand}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${statusBadge(status)}`}>
                        {status}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {ev.regionLabel}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {ev.category}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {ev.dateKind}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-300">{ev.description}</p>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-slate-800 bg-slate/60 p-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Commercial score</p>
                        <p className={`mt-1 text-xl font-bold ${scoreColor(ev.score)}`}>{ev.score}%</p>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                          <div className={`h-full ${scoreBar(ev.score)}`} style={{ width: `${ev.score}%` }} />
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate/60 p-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Shoot lead</p>
                        <p className="mt-1 text-xl font-bold text-white">{ev.shootLead}d</p>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate/60 p-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Upload lead</p>
                        <p className="mt-1 text-xl font-bold text-white">{ev.uploadLead}d</p>
                      </div>
                    </div>

                    <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Markets</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {ev.markets.map((m) => (
                        <span key={m} className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">{m}</span>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Best keyword stack</p>
                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => copyKeywords(ev)}
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                            copied
                              ? "bg-emerald-500/20 text-emerald-300 ring-emerald-400/50"
                              : "bg-cyan/15 text-cyan-300 ring-cyan/40 hover:bg-cyan/25"
                          }`}
                        >
                          {copied ? "Copied ✓" : "Copy keywords"}
                        </button>
                        <Link
                          href={promptHref(ev)}
                          className="shrink-0 rounded-full bg-cyan px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-dark"
                        >
                          ✨ Generate prompts
                        </Link>
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {ev.keywords.map((k) => (
                        <span key={k} className="rounded-full bg-cyan-950/70 px-2.5 py-1 text-xs text-cyan-200 ring-1 ring-cyan-800/60">
                          {k}
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-slate-800 bg-slate/60 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Creative angles</p>
                        <ul className="mt-1.5 space-y-1">
                          {ev.angles.map((a) => (
                            <li key={a} className="text-xs leading-snug text-slate-300">• {a}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate/60 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Avoid overused visuals</p>
                        <ul className="mt-1.5 space-y-1">
                          {ev.avoid.map((a) => (
                            <li key={a} className="text-xs leading-snug text-slate-300">• {a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
