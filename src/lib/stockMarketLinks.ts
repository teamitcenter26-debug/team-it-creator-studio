import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * All Stock Market links (owner, 2026-12-09 ~16:19): the list of
 * stock-marketplace links in the "All Stock Market" dropdown in the
 * site header, right beside the "Team IT Creator Studio" nav group
 * (owner, voice call 2026-12-09 evening, FINAL — the boxes used to
 * sit on the public /about page; that placement was wrong and the
 * boxes were removed from /about). Contributors click a market and
 * go outside to that marketplace in a new tab, where they can open
 * an account with the owner's referral link.
 * The links live in public.app_config as one JSON array so the
 * owner adds them himself from the Admin panel, with no code
 * change. The public header reads them here and falls back to the
 * current list below when the row is missing or unreadable — the
 * first link is the owner's plain Adobe Stock contributor link
 * (supplied 2026-12-09 ~17:49 — Adobe Stock has NO referral link;
 * it is listed for the contributors' convenience), then his
 * referral links; no market names or links are invented here.
 *
 * No new policy or grant is needed for this key:
 *  * reads — the live "Anyone can view public app config" policy lets
 *    everyone (anon included) read every key except the three secret
 *    keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
 *  * writes — the live "Owner can update app config" policy lets the
 *    owner update any key, and the grants already exist.
 * Only the one seed row is needed (supabase-stock-market-links.sql)
 * — there is no INSERT policy for signed-in users, by design, so
 * the editor only saves once that row exists.
 */

/** app_config key for the All Stock Market referral links. */
export const STOCK_MARKET_LINKS_CONFIG = "stock_market_links";

/** One stock-market link: a marketplace name + link (a referral
 *  link for most markets; Adobe Stock is a plain contributor
 *  link — it has no referral link). */
export type StockMarketLink = {
  name: string;
  link: string;
};

/** Current list — the fallback when the row is missing or
 *  unreadable. Entries supplied by the owner, verbatim (voice
 *  calls 2026-12-09 ~17:49 Adobe Stock, ~16:20 Shutterstock,
 *  ~16:21 Magnific, ~16:21 Vecteezy, ~16:22 Pond5, ~16:25
 *  Dreamstime). Adobe Stock is FIRST, before Shutterstock (owner,
 *  voice call 2026-12-09 ~17:49), and it is a plain contributor
 *  link — Adobe Stock has no referral link. More links follow from
 *  him, one by one — never invent any. */
export const STOCK_MARKET_LINKS_DEFAULT: StockMarketLink[] = [
  { name: "Adobe Stock", link: "https://contributor.stock.adobe.com/" },
  { name: "Shutterstock", link: "https://submit.shutterstock.com/?rid=398826969&language=en" },
  { name: "Magnific", link: "https://contributor.magnific.com?utm_campaign=amirunbegum93&utm_medium=referral-content&utm_source=referral" },
  { name: "Vecteezy", link: "https://www.vecteezy.com/contributors?ref=25d77782-cded-4614-b473-dbf17af55a17&sub_id=default" },
  { name: "Pond5", link: "https://www.pond5.com?ref=AMIRUNBEGUM45209" },
  { name: "Dreamstime", link: "https://www.dreamstime.com/#res55494106" },
];

export type StockMarketLinks = {
  links: StockMarketLink[];
  /** True only when the row exists (even with an empty list). */
  seeded: boolean;
};

function parseLinks(raw: unknown): StockMarketLink[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StockMarketLink =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as { name?: unknown }).name === "string" &&
          typeof (item as { link?: unknown }).link === "string",
      )
      .map((item) => ({ name: item.name.trim(), link: item.link.trim() }))
      .filter((item) => item.name && item.link);
  } catch {
    return [];
  }
}

/** Read the All Stock Market referral links; falls back to the
 *  current list when the row is missing or unreadable. A row that
 *  exists with an empty list shows the empty state on the page. */
export async function getStockMarketLinks(supabase: SupabaseClient): Promise<StockMarketLinks> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .eq("key", STOCK_MARKET_LINKS_CONFIG)
      .maybeSingle();
    if (error || !data) {
      return { links: STOCK_MARKET_LINKS_DEFAULT, seeded: false };
    }
    return { links: parseLinks(data.value), seeded: true };
  } catch {
    return { links: STOCK_MARKET_LINKS_DEFAULT, seeded: false };
  }
}

export type SetStockMarketLinksResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the All Stock Market referral links (owner only, from the
 *  Admin panel). Only works once the row exists
 *  (supabase-stock-market-links.sql). */
export async function setStockMarketLinks(
  supabase: SupabaseClient,
  links: StockMarketLink[],
): Promise<SetStockMarketLinksResult> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .update({ value: JSON.stringify(links), updated_at: new Date().toISOString() })
      .eq("key", STOCK_MARKET_LINKS_CONFIG)
      .select("key");
    if (error) return { ok: false, seedMissing: false, message: error.message };
    if (!data || data.length === 0) {
      return {
        ok: false,
        seedMissing: true,
        message:
          "The All Stock Market links could not be saved — their app_config row is not set up yet. Run supabase-stock-market-links.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the All Stock Market links.",
    };
  }
}
