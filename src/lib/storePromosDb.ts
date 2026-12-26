import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { STORE_PRODUCTS, type StoreProduct } from "@/lib/storeProducts";

/**
 * Owner-managed Wild Way Prints promo cards (owner, voice
 * call 2026-12-20 19:35 +06: "প্যানেল থেকে যাতে আমি
 * ডিজাইনগুলো চেঞ্জ করতে পারি... যে আমি যে সাইজ দেই না কেন
 * ওই তার নির্দিষ্ট সাইজ অনুযায়ী যাতে সেটআপ হয়ে যায়" —
 * change the designs from the Admin panel; whatever size
 * image he gives auto-fits to the card's size).
 *
 * Promos the owner manages in the Admin "Store Promos" tab
 * live in public.store_promos (STORE-PROMOS-SQL.sql). The
 * public read policy exposes active rows only; the server
 * reads them with the anon key, same pattern as
 * designsDb/blogDb (8s timeout, defensive fallback).
 *
 * Fallback rule: when the table is missing, empty, or
 * unreachable, the card runs on the built-in STORE_PRODUCTS
 * catalog exactly as before — the promo never breaks the
 * Free Design pages.
 *
 * Image sizes: panel uploads are auto-fitted in the browser
 * to 1152×1440 (the card's exact 4:5 image ratio, contain
 * on white — never cropped, never distorted) before upload,
 * so every DB image renders at identical proportions and
 * the card layout never shifts. Seeded rows point at the
 * built-in /blog/store-*.jpg files; their true dimensions
 * and alt text are recovered from STORE_PRODUCTS by image
 * path so the approved card renders unchanged.
 */

export const STORE_PROMOS_TABLE = "store_promos";
export const STORE_PROMOS_BUCKET = "promo-images";

/** The card image's exact size/ratio (4:5). Panel uploads
 *  are fitted to this in the browser before upload. */
export const PROMO_IMAGE_WIDTH = 1152;
export const PROMO_IMAGE_HEIGHT = 1440;

export type StorePromoRow = {
  id: string;
  name: string;
  price: string;
  url: string;
  image_url: string;
  active: boolean;
  sort_order: number;
  created_at: string;
};

const BUILT_IN_BY_IMAGE = new Map(STORE_PRODUCTS.map((p) => [p.image, p]));

/** A DB row as a card product. Seeded rows (site-relative
 *  /blog/ paths) inherit the built-in's true dimensions and
 *  alt text; panel uploads are always fitted to
 *  1152×1440, so those dimensions are exact. */
export function promoRowToProduct(row: StorePromoRow): StoreProduct {
  const builtIn = BUILT_IN_BY_IMAGE.get(row.image_url);
  return {
    name: row.name,
    price: row.price,
    image: row.image_url,
    imageAlt: builtIn?.imageAlt ?? `${row.name} — Wild Way Prints`,
    imageWidth: builtIn?.imageWidth ?? PROMO_IMAGE_WIDTH,
    imageHeight: builtIn?.imageHeight ?? PROMO_IMAGE_HEIGHT,
    url: row.url,
  };
}

/** Server-side client (anon key; RLS allows public read of
 *  active rows). Null when Supabase env vars are absent. */
function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  // Hard 8s timeout (2026-12-19 pattern): a hung Supabase
  // REST call must never block page rendering or a build —
  // on timeout the card falls back to the built-in catalog.
  return createClient(url, key, {
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
    },
  });
}

/** Active promo rows in display order. [] on any failure
 *  (table missing until the SQL runs, network, no config). */
async function fetchStorePromoRows(): Promise<StorePromoRow[]> {
  const supabase = serverClient();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from(STORE_PROMOS_TABLE)
      .select("id, name, price, url, image_url, active, sort_order, created_at")
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error || !data) return [];
    return data as StorePromoRow[];
  } catch {
    return [];
  }
}

/**
 * Cached promo rows: they change only when the owner edits
 * promos in Admin, so a 60-second cache keeps pages fast
 * while panel changes appear within about a minute (same
 * cadence as the blog rows).
 */
export const getStorePromoRows = unstable_cache(fetchStorePromoRows, ["store-promo-rows-v1"], {
  revalidate: 3600,
  tags: ["store-promos"],
});

/** Products for the promo card rotation: the owner's active
 *  panel promos when the DB has any, otherwise the built-in
 *  45-product catalog (pre-SQL / empty / unreachable). */
export async function getStoreProducts(): Promise<StoreProduct[]> {
  const rows = await getStorePromoRows();
  const products = rows
    .filter((r) => r.name.trim() && r.url.trim() && r.image_url.trim())
    .map(promoRowToProduct);
  return products.length > 0 ? products : STORE_PRODUCTS;
}
