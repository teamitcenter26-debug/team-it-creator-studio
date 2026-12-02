"use client";

import { useEffect, useState } from "react";
import ToolGate from "@/components/ToolGate";
import { useDailyQuota } from "@/lib/dailyLimit";
import {
  callGeminiWithPool,
  maskKey,
  prepareForApi,
  splitNegative,
} from "@/lib/gemini";

/**
 * Shutterstock Tracker — search Shutterstock by keyword or by a
 * contributor's Shutterstock ID, straight from the browser. Built
 * in the same way as the Adobe Stock Tracker, one panel below it.
 *
 * Data comes ONLY from the official Shutterstock API
 * (https://api.shutterstock.com/v2 — GET /images/search and GET
 * /videos/search, Authorization: Bearer <token>). Nothing here is
 * demo or invented: if the API does not return a field, it is not
 * shown.
 *
 * TWO KEYS (owner fix, 2026-12-02 — the old "one Gemini key
 * for everything" was wrong and Shutterstock rejects the
 * Gemini key as a Bearer token with 401/403): the
 * Shutterstock SEARCH needs its own Shutterstock API token
 * (from a Shutterstock developer application, localStorage
 * itcs_shutterstock_token), sent as Authorization: Bearer.
 * The Gemini key (Google AI Studio, localStorage
 * itcs_tracker_api_key, shared with the Adobe Stock Tracker)
 * is ONLY for Generate Prompt. Both live in AI Prompt
 * Settings, are stored in this browser only, and are never
 * sent to our servers.
 *
 * Verified from Shutterstock's own docs (official JS SDK docs +
 * API reference summaries, 2026-12-01):
 *  - GET /v2/images/search — params query, contributor (names or
 *    IDs), image_type (photo/illustration/vector), orientation,
 *    page, per_page (default 20), sort (default popular; values
 *    relevance/newest/popular/random), safe (default true), view
 *    (minimal/full), added_date filters, category. Auth: Basic or
 *    OAuth 2.0 Bearer. Response: { page, per_page, total_count,
 *    search_id, data: Image[] }.
 *  - GET /v2/videos/search — same shape: query, contributor,
 *    page, per_page, sort, view, added_date filters, duration,
 *    aspect_ratio, safe. Response: { page, per_page, total_count,
 *    data: Video[] }.
 *  - Image fields actually returned: id, description, keywords,
 *    categories [{id, name}], contributor {id} (NO username — see
 *    the SDK's own example response), assets {preview, preview_1000,
 *    preview_1500, small_thumb, large_thumb, small_jpg, medium_jpg,
 *    huge_jpg, ...}, added_date (YYYY-MM-DD), image_type,
 *    media_type. NO per-asset download count exists in the API, so
 *    none is shown.
 *  - Video fields: id, description, keywords, categories,
 *    contributor {id}, assets (preview_mp4 / preview_webm / thumb
 *    fields — exact video-asset field names were NOT fully verified
 *    from the official reference, so they are read defensively and
 *    a missing preview falls back to "No preview"), added_date,
 *    duration.
 *  - GET /v2/contributors/{id} returns the contributor's
 *    portfolio_url (e.g. https://www.shutterstock.com/g/jdoe) —
 *    the View Portfolio button resolves it through this endpoint
 *    and opens it in a new tab. The /g/{username} format itself
 *    was verified against six real portfolio links.
 *  - Free API accounts see only a limited library, not the full
 *    Shutterstock media library.
 *
 * Sort approximations (no invented values — each pill maps to the
 * closest REAL sort value, and the approximation is noted):
 *  - "Most Downloaded" was REMOVED (owner, 2026-12-02): no
 *    download-count sort exists and the label promised what the
 *    results cannot show.
 *  - Featured → popular (no featured sort exists; popular is the
 *    closest proxy)
 *  - Undiscovered → random (no undiscovered value exists; random
 *    surfaces non-top content, the closest available)
 */

const SHUTTERSTOCK_API_URL = "https://api.shutterstock.com/v2";
const TRACKER_KEY_STORAGE = "itcs_tracker_api_key";
const SHUTTERSTOCK_TOKEN_STORAGE = "itcs_shutterstock_token";
const PAGE_SIZE = 24;

type SortId = "relevance" | "creation" | "featured" | "undiscovered";
type TypeId = "all" | "photo" | "vector" | "illustration" | "video";

/** Each pill maps to a REAL Shutterstock sort value (see header note). */
const SORTS: { id: SortId; label: string; apiValue: string }[] = [
  { id: "relevance", label: "Relevance", apiValue: "relevance" },
  { id: "creation", label: "Newest", apiValue: "newest" },
  { id: "featured", label: "Featured", apiValue: "popular" },
  { id: "undiscovered", label: "Undiscovered", apiValue: "random" },
];

const TYPES: { id: TypeId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "photo", label: "Photos" },
  { id: "vector", label: "Vectors" },
  { id: "illustration", label: "Illustrations" },
  { id: "video", label: "Videos" },
];

type Filters = {
  orientation: "all" | "horizontal" | "vertical";
  safe: "true" | "false";
};

const DEFAULT_FILTERS: Filters = { orientation: "all", safe: "true" };

/** Raw shapes, exactly as the Shutterstock API returns them. */
type RawContributor = { id?: string | number };
type RawCategory = { id?: string; name?: string };
type RawImage = {
  id?: string | number;
  description?: string;
  keywords?: string[];
  categories?: RawCategory[];
  contributor?: RawContributor;
  assets?: {
    preview?: { url?: string };
    preview_1000?: { url?: string };
    preview_1500?: { url?: string };
    small_thumb?: { url?: string };
    large_thumb?: { url?: string };
    small_jpg?: { url?: string };
    medium_jpg?: { url?: string };
    huge_jpg?: { url?: string };
  };
  added_date?: string;
  image_type?: string;
  media_type?: string;
};
type RawVideo = {
  id?: string | number;
  description?: string;
  keywords?: string[];
  categories?: RawCategory[];
  contributor?: RawContributor;
  assets?: {
    preview_mp4?: { url?: string };
    preview_webm?: { url?: string };
    thumb_webm?: { url?: string };
    thumb_jpg?: { url?: string };
  };
  added_date?: string;
  duration?: number;
  aspect_ratio?: string;
};

/** Unified asset shape used by the cards. */
type StockAsset = {
  id: string;
  kind: "image" | "video";
  title: string;
  keywords: string[];
  categoryName: string;
  contributorId: string;
  addedDate: string;
  thumbUrl: string;
  previewMp4Url: string;
};

type PromptState = {
  status: "idle" | "generating" | "done" | "error";
  prompt: string;
  negative: string;
  error: string;
};

const IDLE_PROMPT: PromptState = { status: "idle", prompt: "", negative: "", error: "" };

function mapImage(raw: RawImage): StockAsset {
  const assets = raw.assets ?? {};
  return {
    id: String(raw.id ?? ""),
    kind: "image",
    title: raw.description ?? "",
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    categoryName: raw.categories?.[0]?.name ?? "",
    contributorId: String(raw.contributor?.id ?? ""),
    addedDate: raw.added_date ?? "",
    thumbUrl:
      assets.preview?.url ||
      assets.preview_1000?.url ||
      assets.preview_1500?.url ||
      assets.small_jpg?.url ||
      assets.medium_jpg?.url ||
      assets.large_thumb?.url ||
      assets.small_thumb?.url ||
      "",
    previewMp4Url: "",
  };
}

function mapVideo(raw: RawVideo): StockAsset {
  const assets = raw.assets ?? {};
  return {
    id: String(raw.id ?? ""),
    kind: "video",
    title: raw.description ?? "",
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    categoryName: raw.categories?.[0]?.name ?? "",
    contributorId: String(raw.contributor?.id ?? ""),
    addedDate: raw.added_date ?? "",
    // Video thumbnail fields were not fully verified from the
    // official reference — read defensively; a missing preview
    // falls back to "No preview" on the card.
    thumbUrl: assets.thumb_jpg?.url ?? "",
    previewMp4Url: assets.preview_mp4?.url || assets.preview_webm?.url || "",
  };
}

/** "14 days ago" style age, computed from the real added_date. */
function relativeAge(addedDate: string): string {
  if (!addedDate) return "";
  const added = new Date(`${addedDate}T00:00:00Z`);
  if (Number.isNaN(added.getTime())) return "";
  const days = Math.floor((Date.now() - added.getTime()) / 86_400_000);
  if (days < 0) return "";
  if (days === 0) return "Added today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return months === 1 ? "1 month ago" : `${months} months ago`;
  }
  const years = Math.floor(days / 365);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

// The one shared Gemini API key (localStorage
// itcs_tracker_api_key), shared with the Adobe Stock Tracker.
function readTrackerKey(): string | null {
  try {
    const raw = window.localStorage.getItem(TRACKER_KEY_STORAGE);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

// The Shutterstock API token (localStorage
// itcs_shutterstock_token) — the ONLY credential the
// Shutterstock search accepts (owner fix, 2026-12-02: the
// Gemini key sent as Bearer got 401/403).
function readShutterstockToken(): string | null {
  try {
    const raw = window.localStorage.getItem(SHUTTERSTOCK_TOKEN_STORAGE);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

async function fetchImageDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Shutterstock's image server returned ${res.status}.`);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read this image."));
    reader.readAsDataURL(blob);
  });
}

function buildTrackerInstruction(asset: StockAsset): string {
  const kws = asset.keywords.slice(0, 10).join(", ");
  return [
    "Look at this image carefully and write a detailed image-generation prompt for it, suitable for stock and AI image work.",
    "Keep the main prompt to about 466 characters (roughly 93 words), written as one flowing paragraph.",
    "Cover the subject, the scene and setting, the visual style, the lighting, the composition and the mood.",
    "The target marketplace is Shutterstock — write the prompt for that kind of stock asset.",
    `The Shutterstock description is "${asset.title}".`,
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
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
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

export default function ShutterstockTracker() {
  const [expanded, setExpanded] = useState(false);

  // The one shared Gemini API key — saved in AI Prompt Settings.
  const [trackerKey, setTrackerKey] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readTrackerKey()
  );
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [settingsKeyInput, setSettingsKeyInput] = useState("");
  const [showSettingsKey, setShowSettingsKey] = useState(false);
  const [settingsNote, setSettingsNote] = useState("");

  // Shutterstock API token — the ONLY credential the Shutterstock
  // search accepts (owner fix, 2026-12-02: the Gemini key sent as
  // Bearer got 401/403).
  const [shutterstockToken, setShutterstockToken] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readShutterstockToken()
  );
  const [shutterstockTokenInput, setShutterstockTokenInput] = useState("");
  const [showShutterstockToken, setShowShutterstockToken] = useState(false);
  const [shutterstockNote, setShutterstockNote] = useState("");

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortId>("relevance");
  const [type, setType] = useState<TypeId>("all");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

  const [results, setResults] = useState<StockAsset[]>([]);
  const [nbResults, setNbResults] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchedQuery, setSearchedQuery] = useState("");
  const [searchMode, setSearchMode] = useState<"words" | "creator" | null>(null);

  const [prompts, setPrompts] = useState<Record<string, PromptState>>({});
  const [copiedKw, setCopiedKw] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null);
  const [savedCards, setSavedCards] = useState<Record<string, boolean>>({});
  const [portfolios, setPortfolios] = useState<
    Record<string, { status: "loading" | "done" | "error"; url: string }>
  >({});

  const quota = useDailyQuota();

  const totalPages = nbResults > 0 ? Math.ceil(nbResults / PAGE_SIZE) : 0;

  // Re-read the shared key whenever this panel opens, so a key
  // saved in the other tracker (or another tab) is picked up
  // without a reload.
  useEffect(() => {
    if (expanded) {
      const fresh = readTrackerKey();
      if (fresh !== trackerKey) setTrackerKey(fresh);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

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

  const saveShutterstockToken = () => {
    const value = shutterstockTokenInput.trim();
    if (!value) {
      setShutterstockNote("Paste your Shutterstock API token first.");
      return;
    }
    try {
      window.localStorage.setItem(SHUTTERSTOCK_TOKEN_STORAGE, value);
    } catch {
      setShutterstockNote("This browser would not save the token — the Tracker will not work here.");
      return;
    }
    setShutterstockToken(value);
    setShutterstockTokenInput("");
    setShutterstockNote("Shutterstock API token saved in this browser only.");
  };

  const clearShutterstockToken = () => {
    try {
      window.localStorage.removeItem(SHUTTERSTOCK_TOKEN_STORAGE);
    } catch {
      // Storage unavailable — forget it for this session.
    }
    setShutterstockToken(null);
    setShutterstockTokenInput("");
    setShutterstockNote("Shutterstock API token removed from this browser.");
  };

  const runSearch = async (nextPage: number, opts?: { sort?: SortId; type?: TypeId; filters?: Filters }) => {
    const q = query.trim();
    const useSort = opts?.sort ?? sort;
    const useType = opts?.type ?? type;
    const useFilters = opts?.filters ?? filters;
    if (!q) {
      setSearchError("Type a keyword or a contributor ID first.");
      return;
    }
    // Fresh read: the token may have been saved just now.
    // Owner fix, 2026-12-02: the search is gated on the SHUTTERSTOCK
    // token — the Gemini key is not a Shutterstock token and
    // Shutterstock rejects it (401/403).
    const token = shutterstockToken ?? readShutterstockToken();
    if (!token) {
      setSearchError("No Shutterstock API token saved yet — add your token in AI Prompt Settings above to search.");
      return;
    }
    if (token !== shutterstockToken) setShutterstockToken(token);
    setLoading(true);
    setSearchError("");
    const isCreator = /^\d+$/.test(q);
    const apiSort = SORTS.find((s) => s.id === useSort)?.apiValue ?? "relevance";
    const params = new URLSearchParams();
    if (isCreator) params.set("contributor", q);
    else params.set("query", q);
    params.set("page", String(nextPage));
    params.set("per_page", String(PAGE_SIZE));
    params.set("sort", apiSort);
    params.set("view", "full");
    params.set("safe", useFilters.safe);
    if (useFilters.orientation !== "all") params.set("orientation", useFilters.orientation);
    const isVideo = useType === "video";
    const endpoint = isVideo ? "/videos/search" : "/images/search";
    if (!isVideo && useType !== "all") params.set("image_type", useType);
    try {
      const res = await fetch(`${SHUTTERSTOCK_API_URL}${endpoint}?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        let detail = "";
        try {
          const body = (await res.json()) as { message?: string; error?: string };
          detail = body.message ?? body.error ?? "";
        } catch {
          // Error body is not JSON — keep the status only.
        }
        if (res.status === 429) {
          throw new Error("Shutterstock rate-limited this search (HTTP 429). Wait a little and try again.");
        }
        if ((res.status === 401 || res.status === 403) && !detail) {
          detail =
            "Shutterstock rejected the API token — check that the Shutterstock API token saved in AI Prompt Settings is valid.";
        }
        throw new Error(`Shutterstock returned an error (HTTP ${res.status}). ${detail}`.trim());
      }
      const data = (await res.json()) as {
        total_count?: number;
        data?: (RawImage | RawVideo)[];
      };
      const raw = Array.isArray(data.data) ? data.data : [];
      setResults(isVideo ? raw.map((r) => mapVideo(r as RawVideo)) : raw.map((r) => mapImage(r as RawImage)));
      setNbResults(typeof data.total_count === "number" ? data.total_count : 0);
      setPage(nextPage);
      setSearchedQuery(q);
      setSearchMode(isCreator ? "creator" : "words");
    } catch (e) {
      if (e instanceof TypeError) {
        setSearchError(
          "Could not reach api.shutterstock.com from this browser. Check your connection and try again."
        );
      } else {
        setSearchError(e instanceof Error ? e.message : "Search failed. Try again.");
      }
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

  const copyKeywords = async (asset: StockAsset) => {
    const text = asset.keywords.join(", ");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKw(asset.id);
      setTimeout(() => setCopiedKw((cur) => (cur === asset.id ? null : cur)), 2000);
    } catch {
      // Clipboard unavailable — the keywords are still visible on the card.
    }
  };

  /**
   * View Portfolio: the search response gives only the contributor
   * ID (no username), so resolve the portfolio through the official
   * GET /v2/contributors/{id} endpoint, which returns
   * portfolio_url (e.g. https://www.shutterstock.com/g/jdoe).
   * The link is opened in a new tab, never inside this site.
   */
  const openPortfolio = async (asset: StockAsset) => {
    const cid = asset.contributorId;
    if (!cid) return;
    const cached = portfolios[cid];
    if (cached?.status === "done" && cached.url) {
      window.open(cached.url, "_blank", "noopener,noreferrer");
      return;
    }
    if (cached?.status === "loading") return;
    const token = shutterstockToken ?? readShutterstockToken();
    if (!token) {
      setPortfolios((prev) => ({ ...prev, [cid]: { status: "error", url: "" } }));
      return;
    }
    setPortfolios((prev) => ({ ...prev, [cid]: { status: "loading", url: "" } }));
    try {
      const res = await fetch(
        `${SHUTTERSTOCK_API_URL}/contributors/${encodeURIComponent(cid)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error(`Shutterstock returned HTTP ${res.status}.`);
      const data = (await res.json()) as { portfolio_url?: string };
      const portfolioUrl = data.portfolio_url;
      if (!portfolioUrl) throw new Error("No portfolio link returned.");
      setPortfolios((prev) => ({ ...prev, [cid]: { status: "done", url: portfolioUrl } }));
      window.open(portfolioUrl, "_blank", "noopener,noreferrer");
    } catch {
      setPortfolios((prev) => ({ ...prev, [cid]: { status: "error", url: "" } }));
    }
  };

  const generatePromptFor = async (asset: StockAsset) => {
    const current = prompts[asset.id];
    if (current?.status === "generating") return;
    setPrompts((prev) => ({
      ...prev,
      [asset.id]: { status: "generating", prompt: "", negative: "", error: "" },
    }));
    try {
      const key = trackerKey ?? readTrackerKey();
      if (!key) {
        throw new Error(
          "No Gemini API key saved yet — add your key in AI Prompt Settings above, then try again."
        );
      }
      if (quota.isFree && quota.userId) {
        const fresh = await quota.refreshUsage();
        if (fresh !== null && fresh >= quota.limit) {
          throw new Error(
            `You have reached today's limit of ${quota.limit} metadata generations. It resets tomorrow.`
          );
        }
      }
      const thumb = asset.thumbUrl;
      if (!thumb) throw new Error("This result has no thumbnail image to describe.");
      let dataUrl: string;
      try {
        dataUrl = await fetchImageDataUrl(thumb);
      } catch {
        throw new Error(
          "Could not load this thumbnail in your browser — Shutterstock's image server blocked the read. Try again."
        );
      }
      const apiImage = await prepareForApi(dataUrl);
      // The shared Gemini key is used for prompts.
      const result = await callGeminiWithPool(
        [{ id: "tracker", key }],
        "tracker",
        buildTrackerInstruction(asset),
        apiImage
      );
      const split = splitNegative(result.text);
      setPrompts((prev) => ({
        ...prev,
        [asset.id]: { status: "done", prompt: split.prompt, negative: split.negative, error: "" },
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
        [asset.id]: { status: "error", prompt: "", negative: "", error: message },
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
        <h2 className="text-2xl font-bold text-navy">Shutterstock Tracker</h2>
        <span aria-hidden="true" className="text-xl font-bold text-navy">
          {expanded ? "▾" : "▸"}
        </span>
      </button>
      {!expanded ? (
        <p className="mt-3 text-slate-600">
          Search Shutterstock by keyword or contributor ID — click to open.
        </p>
      ) : (
        <ToolGate tool="Metadata Generator" next="/metadata-generator">
          <p className="mt-3 text-slate-600">
            Search Shutterstock by keyword — or by a contributor&apos;s Shutterstock ID — and see real
            results with titles, keywords and categories. Click a result&apos;s Generate Prompt to
            write its image prompt with your saved Gemini API key.
          </p>

          {/* No Shutterstock token yet — honest notice, pointing to AI Prompt Settings. */}
          {!shutterstockToken && (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
              No Shutterstock API token saved yet — the Tracker cannot search without one. Add
              your token in{" "}
              <button
                type="button"
                onClick={() => setAiSettingsOpen(true)}
                className="font-semibold underline underline-offset-2"
              >
                AI Prompt Settings
              </button>{" "}
              below. Your key is stored in this browser only and is never sent to our servers.
            </p>
          )}

          {/* Search box — placeholder and red button exactly as in the reference. */}
          <form
            className="mt-5 flex gap-2"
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
              aria-label="Search Shutterstock"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !shutterstockToken}
              title={!shutterstockToken ? "Add your Shutterstock API token in AI Prompt Settings first" : undefined}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <SearchIcon />
              Search
            </button>
          </form>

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

          {/* Results toolbar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600">
              {searchedQuery ? (
                <>
                  {nbResults.toLocaleString()} results for &ldquo;{searchedQuery}&rdquo; — Page {page}
                  {searchMode === "creator" ? (
                    <span className="ml-2 rounded-full bg-slate px-2 py-0.5 text-xs font-semibold text-white">
                      Contributor ID
                    </span>
                  ) : (
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      Keywords
                    </span>
                  )}
                </>
              ) : (
                "No search yet"
              )}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-expanded={showFilters}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400"
              >
                Filter results
              </button>
              <button
                type="button"
                onClick={() => {
                  setAiSettingsOpen((v) => !v);
                  setSettingsKeyInput("");
                  setSettingsNote("");
                }}
                aria-expanded={aiSettingsOpen}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400"
              >
                <GearIcon />
                AI Prompt Settings
              </button>
            </div>
          </div>

          {/* AI Prompt Settings — two keys: Shutterstock (search) + Gemini (Generate Prompt). */}
          {aiSettingsOpen && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="font-semibold text-slate">AI Prompt Settings</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Two keys, two jobs — both stored in this browser only and never sent to our servers.
                The Shutterstock API token runs the search; the Gemini API key runs Generate Prompt.
              </p>
              {/* Shutterstock API token — the search credential (owner fix, 2026-12-02). */}
              <p className="mt-4 font-semibold text-slate">Shutterstock API token — for search</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Get it free from your Shutterstock account: create an application at
                shutterstock.com/account/developers/apps, then Generate token on the application page
                and copy the token it shows you.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type={showShutterstockToken ? "text" : "password"}
                  value={shutterstockTokenInput}
                  onChange={(e) => setShutterstockTokenInput(e.target.value)}
                  placeholder="Paste your Shutterstock API token"
                  aria-label="Shutterstock API token"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowShutterstockToken((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400"
                >
                  {showShutterstockToken ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={saveShutterstockToken}
                  className="rounded-lg bg-slate px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  Save token
                </button>
                {/* Owner, 2026-12-02: button beside Save — opens the Shutterstock
                    developer apps page in a new tab so contributors can get their token. */}
                <a
                  href="https://www.shutterstock.com/account/developers/apps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400"
                >
                  Get a Shutterstock API token
                </a>
                {shutterstockToken && (
                  <button
                    type="button"
                    onClick={clearShutterstockToken}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:border-red-300"
                  >
                    Remove token
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {shutterstockToken ? `Token saved: ${maskKey(shutterstockToken)}` : "No token saved yet."}
              </p>
              {shutterstockNote && <p className="mt-1 text-sm text-slate-600">{shutterstockNote}</p>}
              <p className="mt-4 font-semibold text-slate">Gemini API key — for Generate Prompt</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type={showSettingsKey ? "text" : "password"}
                  value={settingsKeyInput}
                  onChange={(e) => setSettingsKeyInput(e.target.value)}
                  placeholder="Paste your Gemini API key"
                  aria-label="Gemini API key"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSettingsKey((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400"
                >
                  {showSettingsKey ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={saveTrackerKey}
                  className="rounded-lg bg-slate px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  Save key
                </button>
                {/* Owner, 2026-12-02: button beside Save key — opens Google AI Studio
                    in a new tab so contributors can get their Gemini key and bring it back. */}
                <a
                  href="https://aistudio.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400"
                >
                  Get a Gemini key
                </a>
                {trackerKey && (
                  <button
                    type="button"
                    onClick={clearTrackerKey}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:border-red-300"
                  >
                    Remove key
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {trackerKey ? `Key saved: ${maskKey(trackerKey)}` : "No key saved yet."}
              </p>
              {settingsNote && <p className="mt-1 text-sm text-slate-600">{settingsNote}</p>}
            </div>
          )}

          {/* Filters — only real Shutterstock parameters. */}
          {showFilters && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="font-semibold text-slate">Filter results</p>
              <div className="mt-3 flex flex-wrap gap-4">
                <label className="text-sm text-slate-700">
                  <span className="mr-2">Orientation</span>
                  <select
                    value={filters.orientation}
                    onChange={(e) =>
                      changeFilters({
                        ...filters,
                        orientation: e.target.value as Filters["orientation"],
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-cyan focus:outline-none"
                  >
                    <option value="all">All orientations</option>
                    <option value="horizontal">Horizontal</option>
                    <option value="vertical">Vertical</option>
                  </select>
                </label>
                <label className="text-sm text-slate-700">
                  <span className="mr-2">Safe search</span>
                  <select
                    value={filters.safe}
                    onChange={(e) =>
                      changeFilters({ ...filters, safe: e.target.value as Filters["safe"] })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-cyan focus:outline-none"
                  >
                    <option value="true">Safe search on</option>
                    <option value="false">Safe search off</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* Search error — honest, never faked. */}
          {searchError && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">
              {searchError}
            </p>
          )}

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Shutterstock&apos;s API does not return per-asset download counts, so those are not shown.
            Upload dates are shown from the added date each asset returns. Sort labels
            &ldquo;Featured&rdquo; and &ldquo;Undiscovered&rdquo; are mapped to the closest real
            Shutterstock sorts (popular / random) — Shutterstock has no featured or undiscovered
            sort value.
          </p>

          {loading && <p className="mt-6 text-slate-600">Searching Shutterstock…</p>}
          {!loading && searchedQuery && results.length === 0 && !searchError && (
            <p className="mt-6 text-slate-600">
              No results for &ldquo;{searchedQuery}&rdquo;. Try a different keyword or contributor ID.
            </p>
          )}

          {/* Results grid — only fields the API actually returns. */}
          {results.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((asset) => {
                const promptState = prompts[asset.id] ?? IDLE_PROMPT;
                const age = relativeAge(asset.addedDate);
                const portfolioState = asset.contributorId ? portfolios[asset.contributorId] : undefined;
                return (
                  <article
                    key={asset.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex h-44 items-center justify-center overflow-hidden bg-slate-100">
                      {asset.kind === "video" && asset.previewMp4Url ? (
                        <video
                          src={asset.previewMp4Url}
                          poster={asset.thumbUrl || undefined}
                          controls
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-contain"
                        />
                      ) : asset.thumbUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={asset.thumbUrl}
                          alt={asset.title || "Shutterstock result"}
                          className="h-full w-full object-contain"
                          loading="lazy"
                        />
                      ) : (
                        <span className="px-4 text-center text-sm text-slate-500">No preview</span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate">
                        {asset.title || `Shutterstock ${asset.kind} ${asset.id}`}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {asset.contributorId ? `Contributor ${asset.contributorId}` : "Contributor"}
                        <span className="mx-1">·</span>
                        <button
                          type="button"
                          onClick={() => void openPortfolio(asset)}
                          disabled={!asset.contributorId || portfolioState?.status === "loading"}
                          className="font-semibold text-cyan hover:underline disabled:opacity-60"
                        >
                          {portfolioState?.status === "loading"
                            ? "Opening portfolio…"
                            : "View Portfolio ›"}
                        </button>
                        {portfolioState?.status === "error" && (
                          <span className="ml-2 text-red-600">
                            Could not open this portfolio — Shutterstock did not return a portfolio link
                            for this contributor.
                          </span>
                        )}
                      </p>
                      {(asset.categoryName || age) && (
                        <p className="flex flex-wrap items-center gap-2 text-xs">
                          {asset.categoryName && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              {asset.categoryName}
                            </span>
                          )}
                          {age && <span className="text-slate-500">{age}</span>}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {asset.keywords.slice(0, 8).map((kw) => (
                          <span
                            key={kw}
                            className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                          >
                            {kw}
                          </span>
                        ))}
                        {asset.keywords.length > 8 && (
                          <span className="text-xs text-slate-500">
                            +{asset.keywords.length - 8} more
                          </span>
                        )}
                        {asset.keywords.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void copyKeywords(asset)}
                            className="text-xs font-semibold text-cyan hover:underline"
                          >
                            {copiedKw === asset.id ? "Copied!" : "Copy all"}
                          </button>
                        )}
                      </div>
                      {asset.keywords.length === 0 && (
                        <p className="text-xs text-slate-500">No keywords returned for this asset.</p>
                      )}

                      {/* Generate Prompt — runs on the shared Gemini key. */}
                      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => void generatePromptFor(asset)}
                          disabled={promptState.status === "generating"}
                          className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90 disabled:opacity-60"
                        >
                          {promptState.status === "generating"
                            ? "Generating…"
                            : promptState.status === "done"
                              ? "Regenerate Prompt"
                              : "Generate Prompt"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSavedCards((prev) => ({ ...prev, [asset.id]: !prev[asset.id] }))
                          }
                          aria-label={savedCards[asset.id] ? "Remove bookmark" : "Bookmark this asset"}
                          className={`rounded-lg border p-1.5 ${
                            savedCards[asset.id]
                              ? "border-slate bg-slate text-white"
                              : "border-slate-300 text-slate-600 hover:border-slate-400"
                          }`}
                        >
                          <BookmarkIcon filled={Boolean(savedCards[asset.id])} />
                        </button>
                      </div>
                      {promptState.status === "done" && (
                        <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <p className="text-xs leading-relaxed text-slate-700">{promptState.prompt}</p>
                          {promptState.negative && (
                            <p className="mt-2 text-xs leading-relaxed text-slate-600">
                              <span className="font-semibold">Negative prompt:</span>{" "}
                              {promptState.negative}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const text = promptState.negative
                                ? `${promptState.prompt}\n\nNegative prompt: ${promptState.negative}`
                                : promptState.prompt;
                              try {
                                await navigator.clipboard.writeText(text);
                                setCopiedPrompt(asset.id);
                                setTimeout(
                                  () =>
                                    setCopiedPrompt((cur) => (cur === asset.id ? null : cur)),
                                  2000
                                );
                              } catch {
                                // Clipboard unavailable.
                              }
                            }}
                            className="mt-2 text-xs font-semibold text-cyan hover:underline"
                          >
                            {copiedPrompt === asset.id ? "Copied!" : "Copy prompt"}
                          </button>
                        </div>
                      )}
                      {promptState.status === "error" && (
                        <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                          {promptState.error}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => void runSearch(page - 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400 disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => void runSearch(page + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </ToolGate>
      )}
    </div>
  );
}
