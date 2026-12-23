import type { Design, DesignCategory } from "@/lib/designs";

/**
 * Client-side Free Design search (ISR plan, owner-approved
 * prep 2026-12-22): the listing routes no longer read
 * searchParams, so they can be ISR-cached. Search (?q=, still
 * shareable) runs in the browser over the light JSON index
 * served by /api/design-search-index, using exactly the
 * filter logic the server listing used before — same haystack
 * (title + description + category + keywords + format terms),
 * same every-word matching, same category restriction.
 */

export const DESIGNS_PER_PAGE = 12;

/** One design in the search index: only what the card renders
 *  plus the precomputed lowercase search haystack. The clean
 *  download file, license and gate are never in here. */
export type DesignSearchEntry = {
  slug: string;
  title: string;
  category: DesignCategory;
  preview: string;
  aspect?: number;
  transparentPng?: boolean;
  widthPx?: number;
  heightPx?: number;
  /** Lowercase haystack, built exactly as the old server
   *  filter built it per request. */
  hay: string;
};

export function toDesignSearchEntry(d: Design): DesignSearchEntry {
  // Format terms join the search text so "PNG" / "transparent"
  // finds the transparent PNG designs (owner, 2026-12-13);
  // every design downloads as JPG too.
  const formats = d.transparentPng ? "png transparent jpg" : "jpg";
  return {
    slug: d.slug,
    title: d.title,
    category: d.category,
    preview: d.preview,
    ...(d.aspect !== undefined ? { aspect: d.aspect } : {}),
    ...(d.transparentPng ? { transparentPng: true } : {}),
    ...(d.widthPx ? { widthPx: d.widthPx } : {}),
    ...(d.heightPx ? { heightPx: d.heightPx } : {}),
    hay: `${d.title} ${d.description} ${d.category} ${d.keywords.join(" ")} ${formats}`.toLowerCase(),
  };
}

/** Identical matching to the previous server-side
 *  filterDesigns in the listing page. */
export function filterDesignSearchEntries(
  all: DesignSearchEntry[],
  category: string,
  q: string,
): DesignSearchEntry[] {
  const needle = q.trim().toLowerCase();
  return all.filter((d) => {
    if (category && d.category !== category) return false;
    if (!needle) return true;
    return needle.split(/\s+/).every((w) => d.hay.includes(w));
  });
}
