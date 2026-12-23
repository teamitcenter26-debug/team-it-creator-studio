"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { T } from "@/lib/language";
import DesignCard from "@/components/DesignCard";
import {
  AdsterraBanner300,
  AdsterraBanner728,
  AdsterraNativeBanner,
} from "@/components/AdsterraAds";
import {
  DESIGNS_PER_PAGE,
  filterDesignSearchEntries,
  type DesignSearchEntry,
} from "@/lib/designSearch";

/**
 * Client-side search for the Free Design listing (ISR plan,
 * owner-approved prep 2026-12-22). The listing HTML is
 * ISR-cached and identical for every visitor, so ?q= is read
 * here in the browser (never on the server) and filtered over
 * the light JSON index from /api/design-search-index with the
 * same logic the server used before. ?q= URLs stay shareable;
 * search pagination keeps ?page= in the URL (client-read
 * only). Without ?q=/category the server-rendered listing
 * shows untouched.
 */

type SearchState = {
  q: string;
  category: string;
  page: number;
};

function readSearchState(): SearchState {
  const params = new URLSearchParams(window.location.search);
  const rawPage = Number.parseInt(params.get("page") ?? "", 10);
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    page: Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1,
  };
}

/** The search box. Submits as a plain GET to
 *  /free-design-downloads?q=… exactly as before; the current
 *  query/category are filled in after mount (the cached HTML
 *  cannot know them). */
export function DesignSearchForm() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  useEffect(() => {
    const state = readSearchState();
    setQ(state.q);
    setCategory(state.category);
  }, []);
  return (
    <form method="get" action="/free-design-downloads" className="mt-8 flex max-w-xl gap-2" role="search">
      {category ? <input type="hidden" name="category" value={category} /> : null}
      <input
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search designs…"
        aria-label="Search designs"
        className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-cyan focus:outline-none"
      />
      <button type="submit" className="shrink-0 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navyDark">
        <T k="designs.searchButton" />
      </button>
    </form>
  );
}

function pageWindow(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/**
 * Wraps the server-rendered count + grid + pagination region.
 * With ?q= (or a legacy ?category= the middleware let through
 * because a query is present) it swaps in the filtered
 * results with the same cards, ads and pagination layout;
 * otherwise the server region shows as-is.
 */
export function DesignSearchShell({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SearchState | null>(null);
  const [results, setResults] = useState<DesignSearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const indexRef = useRef<DesignSearchEntry[] | null>(null);

  const applyState = useCallback(async (next: SearchState) => {
    setState(next);
    if (!next.q && !next.category) {
      setResults(null);
      return;
    }
    try {
      if (!indexRef.current) {
        const res = await fetch("/api/design-search-index");
        if (!res.ok) throw new Error(`search index ${res.status}`);
        const data = (await res.json()) as { designs?: DesignSearchEntry[] };
        if (!Array.isArray(data.designs)) throw new Error("search index shape");
        indexRef.current = data.designs;
      }
      setResults(filterDesignSearchEntries(indexRef.current, next.category, next.q));
      setFailed(false);
    } catch {
      setFailed(true);
      setResults(null);
    }
  }, []);

  useEffect(() => {
    void applyState(readSearchState());
    const onPopState = () => void applyState(readSearchState());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [applyState]);

  if (!state || (!state.q && !state.category) || results === null) {
    return (
      <>
        {failed ? (
          <p className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Search could not load just now — please try again in a moment.
          </p>
        ) : null}
        {children}
      </>
    );
  }

  const totalPages = Math.max(1, Math.ceil(results.length / DESIGNS_PER_PAGE));
  const page = Math.min(state.page, totalPages);
  const pageDesigns = results.slice((page - 1) * DESIGNS_PER_PAGE, page * DESIGNS_PER_PAGE);

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams();
    if (state.category) params.set("category", state.category);
    if (state.q) params.set("q", state.q);
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    window.history.pushState(null, "", `/free-design-downloads${qs ? `?${qs}` : ""}#design-list`);
    setState({ ...state, page: nextPage });
    document.getElementById("design-list")?.scrollIntoView();
  };

  return (
    <>
      <p className="mt-6 text-sm text-slate-500">
        <T k="designs.count" vars={{ count: results.length }} />
      </p>

      <AdsterraBanner728 className="mt-4" promo={false} />

      <div id="design-list" className="mt-4 scroll-mt-24">
        {pageDesigns.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            <T k="designs.none" />
          </p>
        ) : (
          <>
            <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 xl:columns-4">
              {pageDesigns.slice(0, 8).map((d) => (
                <DesignCard key={d.slug} design={d} />
              ))}
            </div>
            {pageDesigns.length > 8 ? (
              <>
                <AdsterraNativeBanner className="mt-8" promo={false} />
                <div className="mt-8 columns-1 gap-5 sm:columns-2 lg:columns-3 xl:columns-4">
                  {pageDesigns.slice(8).map((d) => (
                    <DesignCard key={d.slug} design={d} />
                  ))}
                </div>
              </>
            ) : null}
          </>
        )}
      </div>

      <AdsterraBanner300 className="mt-10" promo={false} />

      {totalPages > 1 ? (
        <nav aria-label="Design pages" className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {page > 1 ? (
            <button type="button" onClick={() => goToPage(page - 1)} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy hover:bg-bg">
              ← <T k="designs.pagePrev" />
            </button>
          ) : (
            <span aria-disabled="true" className="rounded-md border border-slate-200 bg-bg px-3.5 py-2 text-sm font-semibold text-slate-400">
              ← <T k="designs.pagePrev" />
            </span>
          )}
          {pageWindow(page, totalPages).map((p, i) =>
            p === "…" ? (
              <span key={`e-${i}`} className="px-1 text-slate-400">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => goToPage(p)}
                aria-current={p === page ? "page" : undefined}
                className={`rounded-md px-3.5 py-2 text-sm font-semibold ${p === page ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
              >
                {p}
              </button>
            ),
          )}
          {page < totalPages ? (
            <button type="button" onClick={() => goToPage(page + 1)} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy hover:bg-bg">
              <T k="designs.pageNext" /> →
            </button>
          ) : (
            <span aria-disabled="true" className="rounded-md border border-slate-200 bg-bg px-3.5 py-2 text-sm font-semibold text-slate-400">
              <T k="designs.pageNext" /> →
            </span>
          )}
          <p className="w-full text-center text-xs text-slate-500">
            <T k="designs.pageOf" vars={{ page, total: totalPages }} />
          </p>
        </nav>
      ) : null}
    </>
  );
}
