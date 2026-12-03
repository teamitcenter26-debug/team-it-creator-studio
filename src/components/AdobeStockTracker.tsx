"use client";

import { useEffect, useState } from "react";
import ToolGate from "@/components/ToolGate";
import { useDailyQuota } from "@/lib/dailyLimit";
import { getSupabase } from "@/lib/supabase/client";
import { getTrackerComingSoonShown } from "@/lib/trackerKeys";
import { trackerKeyStatus, trackerSearch } from "@/lib/trackerSearch";
import { buildAdobeSearchUrl } from "@/lib/adobeSearchUrl";
import {
  callGeminiWithPool,
  maskKey,
  prepareForApi,
  splitNegative,
} from "@/lib/gemini";

/**
 * Adobe Stock Tracker — search Adobe Stock by keyword or by a
 * contributor's Adobe Stock ID.
 *
 * Data comes ONLY from the official Adobe Stock Search API
 * (https://stock.adobe.io/Rest/Media/1/Search/Files, GET, headers
 * x-Product + x-api-key). Nothing here is demo or invented: if the
 * API does not return a field, it is not shown.
 *
 * TWO KEYS (owner, 2026-12-02 — FINAL split):
 * the Adobe Stock SEARCH runs on ONE shared Adobe API key
 * (Adobe Developer Console, Client ID), set once by the
 * owner in the Admin panel (public.app_config key
 * `adobe_api_key`). N2 FIX (2026-12-02): the search no longer calls
 * Adobe from this browser — it goes through the tracker-search Edge
 * Function, which holds the key server-side. The key NEVER reaches
 * a contributor's browser, and this file never reads it.
 * The Gemini key (Google AI Studio, localStorage
 * itcs_tracker_api_key, shared with the Shutterstock
 * Tracker) is ONLY for Generate Prompt. It is the only key
 * box in the contributor panel, stored in this browser only.
 *
 * The API returns NO per-asset download count and NO upload /
 * creation date, so the results show neither. The reference
 * screenshots show those badges; they are omitted here rather
 * than faked.
 */

const TRACKER_KEY_STORAGE = "itcs_tracker_api_key";
const PAGE_SIZE = 24;

// Search result codes that mean the API itself is unavailable
// (trackerSearch.ts) — the error area then offers the direct
// Adobe Stock search instead of the API.
const API_UNAVAILABLE_CODES = ["key_not_set", "key_invalid", "rate_limited", "unreachable"];

type SortId = "relevance" | "creation" | "featured" | "undiscovered";
type TypeId = "all" | "photo" | "vector" | "illustration" | "video";

const SORTS: { id: SortId; label: string }[] = [
  { id: "relevance", label: "Relevance" },
  { id: "creation", label: "Newest" },
  { id: "featured", label: "Featured" },
  { id: "undiscovered", label: "Undiscovered" },
];

const TYPES: { id: TypeId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "photo", label: "Photos" },
  { id: "vector", label: "Vectors" },
  { id: "illustration", label: "Illustrations" },
  { id: "video", label: "Videos" },
];

type Filters = {
  orientation: "all" | "horizontal" | "vertical" | "square";
  premium: "all" | "false" | "true";
  gentech: "all" | "true" | "false";
};

const DEFAULT_FILTERS: Filters = { orientation: "all", premium: "all", gentech: "all" };

/** Only the result columns the Search API actually returns (see its result_columns list). */
const RESULT_COLUMNS = [
  "id",
  "title",
  "creator_name",
  "creator_id",
  "keywords",
  "category",
  "content_type",
  "media_type_id",
  "thumbnail_url",
  "thumbnail_500_url",
  "thumbnail_1000_url",
  "details_url",
  "is_gentech",
];

type StockFile = {
  id: number;
  title: string;
  creator_name: string;
  creator_id: number;
  keywords?: string[];
  category?: { id: number; name: string } | null;
  content_type?: string;
  media_type_id?: number;
  thumbnail_url?: string;
  thumbnail_500_url?: string;
  thumbnail_1000_url?: string;
  details_url?: string;
  is_gentech?: boolean;
};

type PromptState = {
  status: "idle" | "generating" | "done" | "error";
  prompt: string;
  negative: string;
  error: string;
};

const IDLE_PROMPT: PromptState = { status: "idle", prompt: "", negative: "", error: "" };

/**
 * Adobe's public contributor portfolio URL, verified against two
 * real portfolio pages:
 *   https://stock.adobe.com/contributor/200407313/ssilver
 *   https://stock.adobe.com/contributor/204004289/christin-lola
 * The slug is the creator name lowercased with spaces as hyphens.
 * The bare-ID URL (no slug) returns 404, so the slug is required.
 * A name that slugifies to nothing falls back to the asset's
 * details_url instead — never a guessed link.
 */
function portfolioSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function portfolioUrl(file: StockFile): string {
  const slug = portfolioSlug(file.creator_name ?? "");
  if (file.creator_id && slug) {
    return `https://stock.adobe.com/contributor/${file.creator_id}/${slug}`;
  }
  return file.details_url ?? "";
}

// The one shared Gemini API key (localStorage
// itcs_tracker_api_key), shared with the Shutterstock Tracker.
function readTrackerKey(): string | null {
  try {
    const raw = window.localStorage.getItem(TRACKER_KEY_STORAGE);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

async function fetchImageDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Adobe's image server returned ${res.status}.`);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read this image."));
    reader.readAsDataURL(blob);
  });
}

function buildTrackerInstruction(file: StockFile): string {
  const kws = (file.keywords ?? []).slice(0, 10).join(", ");
  return [
    "Look at this image carefully and write a detailed image-generation prompt for it, suitable for stock and AI image work.",
    "Keep the main prompt to about 466 characters (roughly 93 words), written as one flowing paragraph.",
    "Cover the subject, the scene and setting, the visual style, the lighting, the composition and the mood.",
    "The target marketplace is Adobe Stock — write the prompt for that kind of stock asset.",
    `The Adobe Stock title is "${file.title}".`,
    ...(kws ? [`Its keywords include: ${kws}.`] : []),
    'After the main prompt, on its own line, write exactly "Negative prompt:" followed by a short negative prompt (things to avoid, e.g. blurry, distorted hands, watermark, low quality).',
    "Do not add any other headings or commentary.",
  ].join(" ");
}

function SearchIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path strokeLinecap="round" d="m20 20-3.5-3.5" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
      />
    </svg>
  );
}

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

export default function AdobeStockTracker() {
  const [expanded, setExpanded] = useState(false);

  // The one shared Gemini API key — saved in AI Prompt Settings.
  const [trackerKey, setTrackerKey] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readTrackerKey()
  );
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [settingsKeyInput, setSettingsKeyInput] = useState("");
  const [showSettingsKey, setShowSettingsKey] = useState(false);
  const [settingsNote, setSettingsNote] = useState("");

  // Shared Adobe API key — set once by the owner in the Admin panel
  // (owner, 2026-12-02 — FINAL). Contributors never enter an Adobe
  // key; search uses the shared key for everyone. N2 FIX: the key is
  // held server-side by the tracker-search Edge Function — this file
  // only learns WHETHER a key is set (for the notice + Search button),
  // never the key itself. null = status not known yet.
  const [sharedKeySet, setSharedKeySet] = useState<boolean | null>(null);

  // Small inline "Coming Soon" notice (owner, 2026-12-02): shown by
  // default; the owner hides it from the Admin panel.
  const [comingSoonShown, setComingSoonShown] = useState(true);

  // Load the shared-key status when the panel opens, so a key the
  // owner saved in the Admin panel is picked up without a reload.
  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    const supabase = getSupabase();
    if (!supabase) {
      return;
    }
    void trackerKeyStatus(supabase).then((status) => {
      if (!cancelled && status) setSharedKeySet(status.adobeKeySet);
    });
    void getTrackerComingSoonShown(supabase).then((shown) => {
      if (!cancelled) setComingSoonShown(shown);
    });
    return () => {
      cancelled = true;
    };
  }, [expanded]);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortId>("relevance");
  const [type, setType] = useState<TypeId>("all");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

  const [results, setResults] = useState<StockFile[]>([]);
  const [nbResults, setNbResults] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  // Last API search result code (trackerSearch.ts) — drives the API
  // status pill and the API-unavailable message. null = no failed
  // search outstanding (the last search succeeded, or none ran yet).
  const [lastSearchCode, setLastSearchCode] = useState<string | null>(null);
  // "Copied ✓" feedback for the official search URL line.
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [searchMode, setSearchMode] = useState<"words" | "creator" | null>(null);

  const [prompts, setPrompts] = useState<Record<number, PromptState>>({});
  const [copiedKw, setCopiedKw] = useState<number | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState<number | null>(null);
  const [savedCards, setSavedCards] = useState<Record<number, boolean>>({});

  const quota = useDailyQuota();

  const totalPages = nbResults > 0 ? Math.ceil(nbResults / PAGE_SIZE) : 0;

  // Phase 1 (2026-12-03) — official Adobe Stock website search URL.
  // Primary path while no API key exists (key_not_set is the expected
  // state; the Admin-panel Adobe key box is empty). A numeric-only
  // query is a contributor ID: it keeps its existing contributor-link
  // behaviour and never goes through this builder.
  const isNumericQuery = /^\d+$/.test(query.trim());
  const directUrl = isNumericQuery ? "" : buildAdobeSearchUrl(query, type);
  const openAdobeSearch = () => {
    if (!directUrl) return;
    window.open(directUrl, "_blank", "noopener,noreferrer");
  };
  const copyDirectUrl = async () => {
    if (!directUrl) return;
    try {
      await navigator.clipboard.writeText(directUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard unavailable — the URL is still visible as a link.
    }
  };

  // API connection status pill (Phase 3) — driven by the existing
  // trackerKeyStatus() call (sharedKeySet) plus the last search
  // result code. Values only; the key itself never appears.
  type ApiStatus = "Connected" | "Key not set" | "Key invalid" | "Rate limited" | "Unavailable";
  const apiStatus: ApiStatus =
    lastSearchCode === "key_invalid"
      ? "Key invalid"
      : lastSearchCode === "rate_limited"
        ? "Rate limited"
        : lastSearchCode === "key_not_set"
          ? "Key not set"
          : lastSearchCode === "unreachable" || lastSearchCode === "upstream_error"
            ? "Unavailable"
            : sharedKeySet === false
              ? "Key not set"
              : sharedKeySet === true
                ? "Connected"
                : "Unavailable";
  const apiStatusClass =
    apiStatus === "Connected"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : apiStatus === "Key invalid"
        ? "border-red-200 bg-red-50 text-red-700"
        : apiStatus === "Key not set" || apiStatus === "Rate limited"
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : "border-slate-200 bg-slate-50 text-slate-600";

  const saveTrackerKey = () => {
    const value = settingsKeyInput.trim();
    if (!value) {
      setSettingsNote("Paste your Gemini API key first.");
      return;
    }
    try {
      window.localStorage.setItem(TRACKER_KEY_STORAGE, value);
    } catch {
      setSettingsNote("This browser would not save the key — the Tracker will not work here.");
      return;
    }
    setTrackerKey(value);
    setSettingsKeyInput("");
    setSettingsNote("Gemini API key saved in this browser only.");
  };

  const clearTrackerKey = () => {
    try {
      window.localStorage.removeItem(TRACKER_KEY_STORAGE);
    } catch {
      // Storage unavailable — forget it for this session.
    }
    setTrackerKey(null);
    setSettingsKeyInput("");
    setSettingsNote("Gemini API key removed from this browser.");
  };

  const runSearch = async (nextPage: number, opts?: { sort?: SortId; type?: TypeId; filters?: Filters }) => {
    const q = query.trim();
    const useSort = opts?.sort ?? sort;
    const useType = opts?.type ?? type;
    const useFilters = opts?.filters ?? filters;
    if (!q) {
      setSearchError("Type a keyword or a contributor ID first.");
      setLastSearchCode(null);
      return;
    }
    // N2 FIX: search runs through the tracker-search Edge Function,
    // which holds the shared Adobe key server-side. The browser never
    // sees the key. A Gemini key is not an Adobe key and Adobe
    // rejects it (HTTP 403, owner fix 2026-12-02).
    setLoading(true);
    setSearchError("");
    setLastSearchCode(null);
    const isCreator = /^\d+$/.test(q);
    const params = new URLSearchParams();
    params.set("locale", "en_US");
    if (isCreator) params.set("search_parameters[creator_id]", q);
    else params.set("search_parameters[words]", q);
    params.set("search_parameters[limit]", String(PAGE_SIZE));
    params.set("search_parameters[offset]", String((nextPage - 1) * PAGE_SIZE));
    params.set("search_parameters[order]", useSort);
    params.set("search_parameters[thumbnail_size]", "500");
    params.set("search_parameters[filters][premium]", useFilters.premium);
    if (useType !== "all") params.set(`search_parameters[filters][content_type:${useType}]`, "1");
    if (useFilters.orientation !== "all") {
      params.set("search_parameters[filters][orientation]", useFilters.orientation);
    }
    if (useFilters.gentech !== "all") {
      params.set("search_parameters[filters][gentech]", useFilters.gentech);
    }
    for (const col of RESULT_COLUMNS) params.append("result_columns[]", col);
    try {
      const result = await trackerSearch(getSupabase(), "adobe", params.toString());
      if (!result.ok) {
        // Keep the notice/button state honest: a key_not_set answer
        // means the owner has not set a key; any other answer means
        // a key exists (even if this search failed another way).
        if (result.code === "key_not_set") setSharedKeySet(false);
        else setSharedKeySet(true);
        setLastSearchCode(result.code);
        throw new Error(result.message);
      }
      setSharedKeySet(true);
      setLastSearchCode(null);
      const data = result.data as { nb_results?: number; files?: StockFile[] };
      setResults(Array.isArray(data.files) ? data.files : []);
      setNbResults(typeof data.nb_results === "number" ? data.nb_results : 0);
      setPage(nextPage);
      setSearchedQuery(q);
      setSearchMode(isCreator ? "creator" : "words");
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : "Search failed. Try again.");
      setResults([]);
      setNbResults(0);
    } finally {
      setLoading(false);
    }
  };

  const changeSort = (next: SortId) => {
    setSort(next);
    if (searchedQuery) void runSearch(1, { sort: next });
  };

  const changeType = (next: TypeId) => {
    setType(next);
    if (searchedQuery) void runSearch(1, { type: next });
  };

  const changeFilters = (next: Filters) => {
    setFilters(next);
    if (searchedQuery) void runSearch(1, { filters: next });
  };

  const copyKeywords = async (file: StockFile) => {
    const text = (file.keywords ?? []).join(", ");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKw(file.id);
      setTimeout(() => setCopiedKw((cur) => (cur === file.id ? null : cur)), 2000);
    } catch {
      // Clipboard unavailable — the keywords are still visible on the card.
    }
  };

  const generatePromptFor = async (file: StockFile) => {
    const current = prompts[file.id];
    if (current?.status === "generating") return;
    setPrompts((prev) => ({
      ...prev,
      [file.id]: { status: "generating", prompt: "", negative: "", error: "" },
    }));
    try {
      if (!trackerKey) {
        throw new Error(
          "No Gemini API key saved yet — add your key in AI Prompt Settings above, then try again."
        );
      }
      if (quota.isFree && quota.userId) {
        const check = await quota.checkLimit();
        if (!check.allowed) {
          throw new Error(
            `You have reached today's limit of ${check.limit} metadata generations. It resets tomorrow.`
          );
        }
      }
      const thumb = file.thumbnail_500_url || file.thumbnail_url || "";
      if (!thumb) throw new Error("This result has no thumbnail to describe.");
      let dataUrl: string;
      try {
        dataUrl = await fetchImageDataUrl(thumb);
      } catch {
        throw new Error(
          "Could not load this thumbnail in your browser — Adobe's image server blocked the read. Try again."
        );
      }
      const apiImage = await prepareForApi(dataUrl);
      // The shared Gemini key is used for prompts.
      const result = await callGeminiWithPool(
        [{ id: "tracker", key: trackerKey }],
        "tracker",
        buildTrackerInstruction(file),
        apiImage
      );
      const split = splitNegative(result.text);
      setPrompts((prev) => ({
        ...prev,
        [file.id]: { status: "done", prompt: split.prompt, negative: split.negative, error: "" },
      }));
      if (quota.isFree && quota.userId) await quota.recordOne();
    } catch (e) {
      const message =
        e instanceof TypeError
          ? "Could not reach the AI service — check your internet connection and try again."
          : e instanceof Error
            ? e.message
            : "Something went wrong. Try again.";
      setPrompts((prev) => ({
        ...prev,
        [file.id]: { status: "error", prompt: "", negative: "", error: message },
      }));
    }
  };

  const pill = (active: boolean, red: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
      active
        ? red
          ? "border-red-600 bg-red-600 text-white"
          : "border-slate bg-slate text-white"
        : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
    }`;

  return (
    <div className="p-6">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between text-left"
      >
        <h2 className="text-2xl font-bold text-navy">Adobe Stock Tracker</h2>
        <span aria-hidden="true" className="text-xl font-bold text-navy">
          {expanded ? "▾" : "▸"}
        </span>
      </button>
      {!expanded ? (
        <p className="mt-3 text-slate-600">
          Search Adobe Stock by keyword or contributor ID — click to open.
        </p>
      ) : (
        <ToolGate tool="Metadata Generator" next="/metadata-generator">
          <p className="mt-3 text-slate-600">
            Search Adobe Stock by keyword — or by a contributor&apos;s Adobe Stock ID — and see real
            results with titles, keywords and categories. Click a result&apos;s Generate Prompt to
            write its image prompt with your saved Gemini API key.
          </p>

          {/* No shared Adobe key yet — honest notice. The owner sets
              the key once in the Admin panel; contributors never enter
              an Adobe key (owner, 2026-12-02 — FINAL). */}
          {sharedKeySet === false && (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
              No Adobe API key set yet — the Tracker cannot search without one. Ask the
              owner to set the Adobe API key in the Admin panel.
            </p>
          )}

          {/* Search box — placeholder and red button exactly as in the reference. */}
          <form
            className="mt-5 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(1);
            }}
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search keywords — e.g. festive decor"
              aria-label="Search Adobe Stock"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || sharedKeySet === false}
              title={sharedKeySet === false ? "The owner needs to set the Adobe API key in the Admin panel first" : undefined}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <SearchIcon />
              Search
            </button>
            {/* Phase 1 (2026-12-03) — official Adobe Stock website
                search, no API key needed. Primary path while no key
                exists. Opens the built URL in a new tab; disabled
                with no keyword (or a contributor ID — those open
                from the search results instead). */}
            <button
              type="button"
              onClick={openAdobeSearch}
              disabled={!directUrl}
              title={
                !directUrl
                  ? isNumericQuery
                    ? "Contributor IDs open from the search results above"
                    : "Type a keyword first"
                  : "Open the official Adobe Stock search in a new tab"
              }
              className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Search Adobe Stock ↗
            </button>
          </form>

          {/* Official search URL + API status (Phase 3) — the URL
              updates live with the keyword/type; the pill shows the
              API connection state (values only, never the key). */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {directUrl ? (
              <p className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="shrink-0">Official Adobe search:</span>
                <a
                  href={directUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 break-all font-medium text-cyan underline underline-offset-2"
                >
                  {directUrl}
                </a>
                <button
                  type="button"
                  onClick={() => void copyDirectUrl()}
                  className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedUrl ? "Copied ✓" : "Copy"}
                </button>
              </p>
            ) : (
              <span />
            )}
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${apiStatusClass}`}
              title="Adobe API connection status — the key itself is never shown"
            >
              <span aria-hidden="true">●</span> Adobe API: {apiStatus}
            </span>
          </div>

          {/* Sort + Type pills on one line (owner, 2026-12-02). */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-sm text-slate-500">Sort:</span>
            {SORTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => changeSort(s.id)}
                aria-pressed={sort === s.id}
                className={pill(sort === s.id, true)}
              >
                {s.label}
              </button>
            ))}
            <span aria-hidden="true" className="mx-1 h-5 w-px bg-slate-300" />
            <span className="text-sm text-slate-500">Type:</span>
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => changeType(t.id)}
                aria-pressed={type === t.id}
                className={pill(type === t.id, false)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Toolbar — Filter results + AI Prompt Settings, top-right of the results area. */}
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-sm text-slate-600">
              {searchedQuery &&
                (loading
                  ? "Searching Adobe Stock…"
                  : `${nbResults.toLocaleString("en-US")} results for “${searchedQuery}” — Page ${page}`)}
              {searchedQuery && searchMode === "creator" && !loading && (
                <span className="ml-2 rounded-full bg-cyan/10 px-2 py-0.5 text-xs font-semibold text-cyan-700">
                  Searching by contributor ID
                </span>
              )}
              {searchedQuery && searchMode === "words" && !loading && (
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  Searching by keywords
                </span>
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-expanded={showFilters}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Filter results ▾
              </button>
              <button
                type="button"
                onClick={() => setAiSettingsOpen((v) => !v)}
                aria-expanded={aiSettingsOpen}
                className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <GearIcon />
                AI Prompt Settings
              </button>
            </div>
          </div>

          {/* AI Prompt Settings — Gemini only (owner, 2026-12-02 — FINAL):
              the Adobe API key box was removed from the contributor panel.
              The Adobe key for search is set once by the owner in the
              Admin panel; the Gemini key here runs Generate Prompt. */}
          {aiSettingsOpen && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-bg p-4">
              <p className="text-sm font-semibold text-navy">AI Prompt Settings</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Your Gemini API key — stored in this browser only and never sent to our servers.
                It runs Generate Prompt. The Adobe API key for search is set once by the owner
                in the Admin panel.
              </p>
              {/* Small inline "Coming Soon" notice (owner, 2026-12-02):
                  sits where the Adobe API key box was removed — NOT a
                  big navy board like Remove Background. Shown/hidden
                  from the Admin panel. */}
              {comingSoonShown && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <span className="font-semibold">Coming Soon</span> — the Adobe API key is now
                  set by the owner in the Admin panel.
                </p>
              )}
              <p className="mt-4 text-sm font-semibold text-navy">Gemini API key — for Generate Prompt</p>
              {trackerKey ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700">
                    {maskKey(trackerKey)}
                  </span>
                  <span className="text-sm text-emerald-700">Saved in this browser only.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackerKey(null);
                      setSettingsKeyInput(trackerKey);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={clearTrackerKey}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    type={showSettingsKey ? "text" : "password"}
                    value={settingsKeyInput}
                    onChange={(e) => setSettingsKeyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveTrackerKey();
                    }}
                    placeholder="Paste your Gemini API key"
                    aria-label="Gemini API key for the Adobe Stock Tracker"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSettingsKey((v) => !v)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {showSettingsKey ? "Hide" : "Show"}
                  </button>
                  <button
                    type="button"
                    onClick={saveTrackerKey}
                    className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark"
                  >
                    Save key
                  </button>
                  {/* Owner, 2026-12-02: button beside Save key — opens Google AI Studio
                      in a new tab so contributors can get their Gemini key and bring it back. */}
                  <a
                    href="https://aistudio.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Get a Gemini key
                  </a>
                </div>
              )}
              {settingsNote && <p className="mt-2 text-sm text-slate-600">{settingsNote}</p>}
              <p className="mt-3 text-sm text-slate-600">
                Gemini API key status:{" "}
                {trackerKey ? (
                  <span className="font-semibold text-emerald-700">Saved ✓</span>
                ) : (
                  <span className="font-semibold text-amber-700">No key saved yet</span>
                )}
              </p>
            </div>
          )}

          {/* Filter results — only filters the Search API really supports. */}
          {showFilters && (
            <div className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-bg p-4 sm:grid-cols-3">
              <label className="text-sm text-slate-700">
                <span className="mb-1 block font-semibold text-navy">Orientation</span>
                <select
                  value={filters.orientation}
                  onChange={(e) =>
                    changeFilters({ ...filters, orientation: e.target.value as Filters["orientation"] })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-cyan focus:outline-none"
                >
                  <option value="all">All orientations</option>
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertical</option>
                  <option value="square">Square</option>
                </select>
              </label>
              <label className="text-sm text-slate-700">
                <span className="mb-1 block font-semibold text-navy">Premium</span>
                <select
                  value={filters.premium}
                  onChange={(e) =>
                    changeFilters({ ...filters, premium: e.target.value as Filters["premium"] })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-cyan focus:outline-none"
                >
                  <option value="all">All content</option>
                  <option value="false">Core &amp; free only</option>
                  <option value="true">Premium only</option>
                </select>
              </label>
              <label className="text-sm text-slate-700">
                <span className="mb-1 block font-semibold text-navy">AI-generated</span>
                <select
                  value={filters.gentech}
                  onChange={(e) =>
                    changeFilters({ ...filters, gentech: e.target.value as Filters["gentech"] })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-cyan focus:outline-none"
                >
                  <option value="all">All content</option>
                  <option value="true">AI-generated only</option>
                  <option value="false">Exclude AI-generated</option>
                </select>
              </label>
            </div>
          )}

          {searchError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <p>{searchError}</p>
              {/* API unavailable (Phase 3): the message above is the
                  exact per-code wording from trackerSearch.ts. When
                  the API cannot serve the search at all, offer the
                  direct Adobe Stock search instead — it needs no key. */}
              {API_UNAVAILABLE_CODES.includes(lastSearchCode ?? "") && directUrl && (
                <>
                  <p className="mt-2">
                    You can still search Adobe Stock directly — results open on Adobe&apos;s own
                    website.
                  </p>
                  <button
                    type="button"
                    onClick={openAdobeSearch}
                    className="mt-2 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                  >
                    Search Adobe Stock ↗
                  </button>
                </>
              )}
            </div>
          )}

          {searchedQuery && !loading && !searchError && results.length > 0 && (
            <p className="mt-3 text-xs text-slate-500">
              Adobe&apos;s API does not return per-asset download counts or upload dates, so those
              are not shown.
            </p>
          )}

          {/* Results grid */}
          {searchedQuery && !loading && !searchError && results.length === 0 && (
            <p className="mt-4 rounded-lg border border-slate-200 bg-bg px-4 py-6 text-center text-sm text-slate-600">
              No results for “{searchedQuery}”. Try different keywords or another contributor ID.
            </p>
          )}
          {loading && (
            <p className="mt-4 rounded-lg border border-slate-200 bg-bg px-4 py-6 text-center text-sm text-slate-600">
              Searching Adobe Stock…
            </p>
          )}
          {results.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {results.map((file) => {
                const thumb = file.thumbnail_500_url || file.thumbnail_url || "";
                const p = prompts[file.id] ?? IDLE_PROMPT;
                const kws = file.keywords ?? [];
                const shownKws = kws.slice(0, 8);
                const portfolio = portfolioUrl(file);
                return (
                  <article
                    key={file.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt={file.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">
                          No preview
                        </div>
                      )}
                      {file.is_gentech && (
                        <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white">
                          AI
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-slate">
                        {file.title}
                      </h3>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
                            {(file.creator_name ?? "?").trim().charAt(0).toUpperCase() || "?"}
                          </span>
                          <span className="truncate text-sm font-medium text-slate">
                            {file.creator_name}
                          </span>
                        </span>
                        {portfolio ? (
                          <a
                            href={portfolio}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 rounded-full border border-red-200 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            View Portfolio ›
                          </a>
                        ) : (
                          <span className="shrink-0 text-xs text-slate-400">No portfolio link</span>
                        )}
                      </div>
                      {file.category?.name && (
                        <div className="mt-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                            {file.category.name}
                          </span>
                        </div>
                      )}
                      <div className="mt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500">Keywords</span>
                          {kws.length > 0 && (
                            <button
                              type="button"
                              onClick={() => void copyKeywords(file)}
                              className="text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-slate-700"
                            >
                              {copiedKw === file.id ? "Copied ✓" : "Copy all"}
                            </button>
                          )}
                        </div>
                        {kws.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {shownKws.map((kw) => (
                              <span
                                key={kw}
                                className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                              >
                                {kw}
                              </span>
                            ))}
                            {kws.length > shownKws.length && (
                              <span className="px-1 py-0.5 text-xs text-slate-500">
                                +{kws.length - shownKws.length} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="mt-1 text-xs text-slate-400">No keywords returned.</p>
                        )}
                      </div>
                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void generatePromptFor(file)}
                          disabled={p.status === "generating"}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate hover:bg-slate-50 disabled:opacity-60"
                        >
                          {p.status === "generating" ? "Generating…" : "Generate Prompt"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSavedCards((prev) => ({ ...prev, [file.id]: !prev[file.id] }))
                          }
                          aria-label={savedCards[file.id] ? "Remove bookmark" : "Bookmark this result"}
                          aria-pressed={!!savedCards[file.id]}
                          className={`rounded-lg border p-2 ${
                            savedCards[file.id]
                              ? "border-cyan bg-cyan/10 text-cyan-700"
                              : "border-slate-300 bg-white text-slate-500 hover:bg-slate-50"
                          }`}
                        >
                          <BookmarkIcon filled={!!savedCards[file.id]} />
                        </button>
                      </div>
                      {p.status === "error" && (
                        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                          {p.error}
                        </p>
                      )}
                      {p.status === "done" && (
                        <div className="mt-3 rounded-lg border border-slate-200 bg-bg p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-navy">Generated prompt</span>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(
                                    p.negative ? `${p.prompt}\n\nNegative prompt: ${p.negative}` : p.prompt
                                  );
                                  setCopiedPrompt(file.id);
                                  setTimeout(
                                    () => setCopiedPrompt((cur) => (cur === file.id ? null : cur)),
                                    2000
                                  );
                                } catch {
                                  // Clipboard unavailable — the prompt is still visible.
                                }
                              }}
                              className="text-xs font-medium text-cyan underline underline-offset-2"
                            >
                              {copiedPrompt === file.id ? "Copied ✓" : "Copy"}
                            </button>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                            {p.prompt}
                          </p>
                          {p.negative && (
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                              <span className="font-semibold text-slate-700">Negative prompt: </span>
                              {p.negative}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => void runSearch(page - 1)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                ← Previous
              </button>
              <span className="text-sm text-slate-600">
                Page {page} of {totalPages.toLocaleString("en-US")}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => void runSearch(page + 1)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Next →
              </button>
            </div>
          )}
        </ToolGate>
      )}
    </div>
  );
}
