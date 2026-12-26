import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { DESIGNS, type Design, type DesignCategory } from "@/lib/designs";

/**
 * Admin-controlled designs (owner, voice calls 2026-12-12
 * ~16:52 and ~18:17: "সবগুলো আমার অ্যাডমিন প্যানেল থেকে
 * নিয়ন্ত্রণের ব্যবস্থা" + "হ্যাঁ, ৩৪টাও অ্যাডমিন থেকে
 * নিয়ন্ত্রণযোগ্য করো"): designs the owner adds in the Admin
 * panel live in public.design_downloads
 * (supabase-design-downloads.sql) and are merged with the
 * built-in catalog at read time.
 *
 * Built-in overrides: editing or hiding one of the 34 built-in
 * designs in Admin upserts a row with the SAME slug (an
 * "override row") carrying the edited title / description /
 * keywords / category plus the built-in's preview/download
 * URLs. The merge below treats such a row as an override of
 * the built-in — the row's fields win, never a duplicate —
 * and deleting the row ("Reset to original" in Admin)
 * restores the built-in exactly.
 *
 * Why hidden overrides carry a marker keyword instead of
 * hidden=true: the public read policy on design_downloads
 * only exposes rows with hidden=false to the anon key this
 * server reads with, so a hidden=true override row would be
 * invisible here and the built-in would wrongly stay public.
 * Override rows therefore stay hidden=false and encode the
 * hidden state with OVERRIDE_HIDDEN_MARKER in keywords; the
 * merge strips the marker and excludes the design. (Admin-
 * added designs keep using the plain hidden flag — an unread
 * hidden row is correctly absent from the public catalog.)
 *
 * Every read here is defensive: until the SQL has run — or if
 * Supabase is not configured — the section simply runs on the
 * built-in catalog, exactly like the other app_config/DB-
 * backed features.
 */

export const DESIGN_DOWNLOADS_TABLE = "design_downloads";
export const DESIGN_DOWNLOADS_BUCKET = "design-downloads";
/** Private bucket for panel-design originals (audit 2026-12-17, M11). */
export const DESIGN_ORIGINALS_BUCKET = "design-originals";

/** Marker keyword encoding "this built-in is hidden" on an
 *  override row (see the header note). Never shown publicly:
 *  the merge strips it, and hidden designs never render. */
export const OVERRIDE_HIDDEN_MARKER = "__override_hidden__";

export type DesignRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  category: string;
  preview_url: string;
  download_url?: string;
  hidden: boolean;
  created_at: string;
  /** Original-size columns (DESIGN-DIMENSIONS-SQL.sql,
   *  owner rule 2026-12-20). Absent until the SQL runs and
   *  the row is measured. */
  width_px?: number | null;
  height_px?: number | null;
  file_size?: number | null;
};

const BUILT_IN_SLUGS = new Set(DESIGNS.map((d) => d.slug));

export function isBuiltInSlug(slug: string): boolean {
  return BUILT_IN_SLUGS.has(slug);
}

/** Keywords without the hidden-state marker. */
export function effectiveKeywords(row: Pick<DesignRow, "keywords">): string[] {
  return (Array.isArray(row.keywords) ? row.keywords : []).filter((k) => k !== OVERRIDE_HIDDEN_MARKER);
}

/** Effective hidden state of a row: the hidden flag, or the
 *  override marker (built-in overrides stay hidden=false so
 *  the public read policy can see them). */
export function rowIsHidden(row: Pick<DesignRow, "hidden" | "keywords">): boolean {
  return Boolean(row.hidden) || (Array.isArray(row.keywords) && row.keywords.includes(OVERRIDE_HIDDEN_MARKER));
}

/** True when an override row changes anything versus the
 *  built-in it overrides (drives the Admin "Edited" marker;
 *  an identical seeded row does not count as edited). */
export function overrideDiffers(row: DesignRow, builtIn: Design): boolean {
  if (rowIsHidden(row)) return true;
  const kw = effectiveKeywords(row);
  return (
    row.title !== builtIn.title ||
    (row.description ?? "") !== builtIn.description ||
    row.category !== builtIn.category ||
    kw.length !== builtIn.keywords.length ||
    kw.some((k, i) => k !== builtIn.keywords[i])
  );
}

function rowToDesign(row: DesignRow): Design {
  return {
    slug: row.slug,
    title: row.title,
    description: row.description ?? "",
    keywords: effectiveKeywords(row),
    category: row.category as DesignCategory,
    preview: row.preview_url,
    // The original lives in the private design-originals bucket;
    // the download gate resolves a signed URL server-side by
    // slug, so the public catalog never carries a file URL.
    download: "",
    pinterestTitle: `${row.title} | Free Download`,
    pinterestDescription: `${row.description ?? ""} Visit teamitcenter.com to download this design with a commercial license.`.trim(),
    fromAdmin: true,
    dbId: row.id,
    hidden: rowIsHidden(row),
    ...(row.width_px ? { widthPx: row.width_px } : {}),
    ...(row.height_px ? { heightPx: row.height_px } : {}),
    ...(row.file_size ? { fileSize: row.file_size } : {}),
  };
}

/** Built-in design with its override row applied. The clean
 *  file always stays the built-in's private file (the
 *  download gate streams it by slug from
 *  private/designs/downloads), so the row's download_url is
 *  ignored here — an override can never point a built-in at
 *  a public file URL. The preview may come from the row
 *  (Admin writes the built-in's watermarked preview URL
 *  there), and the Pinterest texts stay the built-in's
 *  (pins already published use them). */
function applyOverride(builtIn: Design, row: DesignRow): Design {
  return {
    ...builtIn,
    title: row.title,
    description: row.description ?? "",
    keywords: effectiveKeywords(row),
    category: row.category as DesignCategory,
    preview: row.preview_url || builtIn.preview,
    download: builtIn.download,
    dbId: row.id,
    overridden: true,
    hidden: false,
  };
}

/**
 * Merge DB rows into the public catalog. Pure and exported
 * for verification:
 * - admin-added designs (slug not built-in) come first,
 *   newest first, hidden ones excluded;
 * - each built-in keeps its catalog position; an override
 *   row with its slug replaces its fields, and a hidden
 *   override removes it entirely;
 * - with no rows, the result is exactly the built-in 34.
 */
export function mergeDesigns(rows: DesignRow[]): Design[] {
  const overrides = new Map<string, DesignRow>();
  const admin: Design[] = [];
  for (const row of rows) {
    if (BUILT_IN_SLUGS.has(row.slug)) {
      overrides.set(row.slug, row);
    } else if (!rowIsHidden(row)) {
      admin.push(rowToDesign(row));
    }
  }
  const builtIns: Design[] = [];
  for (const builtIn of DESIGNS) {
    const row = overrides.get(builtIn.slug);
    if (!row) {
      builtIns.push(builtIn);
    } else if (!rowIsHidden(row)) {
      builtIns.push(applyOverride(builtIn, row));
    }
    // Hidden override: the built-in leaves the public catalog.
  }
  // Newest first (owner, 2026-12-13): fresh uploads always
  // stay at the front. Built-ins are appended batch by batch
  // in designs.ts, so reversing puts the newest batch first;
  // admin-added designs are already newest-first above.
  return [...admin, ...builtIns.reverse()];
}

/** Server-side client (anon key; RLS allows public read of
 *  visible rows). Null when Supabase env vars are absent. */
function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  // Hard 8s timeout (2026-12-19): a hung Supabase REST call
  // must never block page rendering or a build — on timeout
  // the read fails over to the built-in catalog, exactly
  // like any other read failure.
  return createClient(url, key, {
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
    },
  });
}

/** All design rows the public read policy exposes (visible
 *  rows, newest first). [] on any failure (table missing
 *  until the SQL runs, network, no config). */
async function fetchDesignRows(): Promise<DesignRow[]> {
  const supabase = serverClient();
  if (!supabase) return [];
  const baseColumns = "id, slug, title, description, keywords, category, preview_url, hidden, created_at";
  try {
    // Dimension columns arrive with DESIGN-DIMENSIONS-SQL.sql
    // (owner rule 2026-12-20). Selecting them before the SQL
    // runs errors the whole read, so try the full list first
    // and fall back to the base list — the catalog keeps
    // working identically either way.
    const full = await supabase
      .from(DESIGN_DOWNLOADS_TABLE)
      .select(`${baseColumns}, width_px, height_px, file_size`)
      .order("created_at", { ascending: false });
    if (!full.error && full.data) return full.data as DesignRow[];
    const { data, error } = await supabase
      .from(DESIGN_DOWNLOADS_TABLE)
      .select(baseColumns)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data as DesignRow[];
  } catch {
    return [];
  }
}

/**
 * Cached design rows (speed fix, owner order 2026-12-18): the
 * catalog merge reads Supabase on every page render, which kept
 * every design page dynamic and slow. The rows change only when
 * the owner edits designs in Admin, so a 5-minute cache is safe —
 * admin edits appear publicly within ~5 minutes.
 */
export const getDesignRows = unstable_cache(fetchDesignRows, ["design-rows-v1"], {
  revalidate: 3600,
  tags: ["designs"],
});

/** Admin-added designs visible to the public (built-in
 *  overrides are applied inside getAllDesigns, not here). */
export async function getAdminDesigns(): Promise<Design[]> {
  const rows = await getDesignRows();
  return rows.filter((r) => !BUILT_IN_SLUGS.has(r.slug) && !rowIsHidden(r)).map(rowToDesign);
}

/** Full public catalog: admin-added designs first (newest),
 *  then the built-in 34 with any admin overrides applied.
 *  Hidden designs (admin-added or overridden built-ins)
 *  never appear. */
export async function getAllDesigns(): Promise<Design[]> {
  return mergeDesigns(await getDesignRows());
}

export async function findDesign(slug: string): Promise<Design | undefined> {
  const all = await getAllDesigns();
  return all.find((d) => d.slug === slug);
}
