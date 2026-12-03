/**
 * Safe Adobe Stock search URL builder (Phase 1, 2026-12-03).
 *
 * Builds the OFFICIAL Adobe Stock website search URL only:
 *   https://stock.adobe.com/search?k=<keyword>
 * with an optional content-type filter in Adobe's own website
 * format: `filters[content_type:<type>]=1`.
 *
 * VERIFIED LIVE 2026-12-03 (cloud browser, direct reload of each
 * URL, keyword "business"):
 * - The `search_parameters[filters][content_type:X]=1` form (the
 *   official Search API's syntax) does NOT work on the website —
 *   all four URLs returned the same 107,161,665 unfiltered
 *   results, Asset Type "All", no filter chip active.
 * - The `filters[content_type:X]=1` form DOES work — this is the
 *   exact URL Adobe's own site generates when a filter is clicked:
 *   Photos 42,874,932 (Photos checked), Illustrations 21,322,065
 *   (Illustrations checked), Vectors 35,236,639 (Vectors checked).
 * - Vectors is `zip_vector` on the website, NOT `vector`.
 * - The path form (`/search/photo?k=...`) returns 404 — never used.
 *
 * The builder reproduces Adobe's generated URL exactly: the three
 * image subtypes (photo / illustration / zip_vector) with exactly
 * one set to 1, video/template/3d/audio set to 0, content_type:image
 * set to 1, include_stock_enterprise / is_editorial /
 * free_collection set to 0, then k, order, limit, search_type,
 * search_page and get_facets. Filter keys are percent-encoded
 * exactly as they appear in Adobe's address bar.
 *
 * Pure function: no network, no key, no cookie, no scraping.
 * Adobe Stock only — no other stock source is referenced anywhere.
 */

export type AdobeSearchType = "all" | "photo" | "illustration" | "vector" | "video";

const ADOBE_SEARCH_BASE = "https://stock.adobe.com/search";

/** Adobe's website name for the tracker's "vector" type. */
const WEBSITE_SUBTYPE: Record<
  "photo" | "illustration" | "vector",
  "photo" | "illustration" | "zip_vector"
> = {
  photo: "photo",
  illustration: "illustration",
  vector: "zip_vector",
};

const FILTER_TAIL =
  "order=relevance&limit=100&search_type=filter-select&search_page=1&get_facets=1";

/**
 * The full filter chain Adobe's site generates for a single image
 * subtype, with exactly that subtype set to 1 and the rest off.
 */
function filterChain(active: "photo" | "illustration" | "zip_vector"): string {
  const parts: string[] = [];
  const set = (key: string, value: 0 | 1) =>
    parts.push(`${encodeURIComponent(`filters[${key}]`)}=${value}`);
  // Image subtypes — exactly one is 1.
  set("content_type:photo", active === "photo" ? 1 : 0);
  set("content_type:illustration", active === "illustration" ? 1 : 0);
  set("content_type:zip_vector", active === "zip_vector" ? 1 : 0);
  // Everything else off, images on.
  set("content_type:video", 0);
  set("content_type:template", 0);
  set("content_type:3d", 0);
  set("content_type:audio", 0);
  set("include_stock_enterprise", 0);
  set("is_editorial", 0);
  set("content_type:image", 1);
  set("free_collection", 0);
  return parts.join("&");
}

/**
 * Build the official Adobe Stock search URL for a keyword and a
 * content type. Empty keyword returns "" (the button stays
 * disabled). `all` and `video` return the keyword-only URL — the
 * tracker only offers Photo / Illustration / Vector filters here,
 * and video is out of scope for this task.
 */
export function buildAdobeSearchUrl(keyword: string, type: AdobeSearchType): string {
  const q = keyword.trim();
  if (!q) return "";
  const k = `k=${encodeURIComponent(q)}`;
  if (type === "photo" || type === "illustration" || type === "vector") {
    return `${ADOBE_SEARCH_BASE}?${filterChain(WEBSITE_SUBTYPE[type])}&${k}&${FILTER_TAIL}`;
  }
  return `${ADOBE_SEARCH_BASE}?${k}`;
}
