import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * CSB Gen Pro link box (owner, 2026-12-09 ~16:10): the name + link in
 * the box on the public /about page — "CSB Gen Pro" linking out to
 * his separate panel — live in public.app_config so the owner edits
 * them himself from the Admin panel, with no code change. The public
 * page reads them here and falls back to the current name/link when
 * the rows are missing or unreadable.
 *
 * No new policy or grant is needed for these keys:
 *  * reads — the live "Anyone can view public app config" policy lets
 *    everyone (anon included) read every key except the three secret
 *    keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
 *  * writes — the live "Owner can update app config" policy lets the
 *    owner update any key, and the grants already exist.
 * Only the two seed rows are needed (supabase-csvgen-link.sql) —
 * there is no INSERT policy for signed-in users, by design, so the
 * editor only saves once those rows exist.
 */

/** app_config keys for the CSB Gen Pro name and link. */
export const CSVGEN_NAME_CONFIG = "csvgen_name";
export const CSVGEN_LINK_CONFIG = "csvgen_link";
/** Current name + link — the fallback when a row is missing or unreadable. */
export const CSVGEN_NAME_DEFAULT = "CSB Gen Pro";
export const CSVGEN_LINK_DEFAULT = "https://csvgen.pro/?ref=DC4BG";

export type CsvgenLink = {
  name: string;
  link: string;
  /** True only when both rows exist with a non-empty value. */
  seeded: boolean;
};

/** Read the CSB Gen Pro name + link; defaults when a row is missing, empty, or unreadable. */
export async function getCsvgenLink(supabase: SupabaseClient): Promise<CsvgenLink> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", [CSVGEN_NAME_CONFIG, CSVGEN_LINK_CONFIG]);
    if (error || !data) {
      return { name: CSVGEN_NAME_DEFAULT, link: CSVGEN_LINK_DEFAULT, seeded: false };
    }
    const byKey = new Map(data.map((row) => [row.key as string, String(row.value ?? "").trim()]));
    const name = byKey.get(CSVGEN_NAME_CONFIG) || "";
    const link = byKey.get(CSVGEN_LINK_CONFIG) || "";
    return {
      name: name || CSVGEN_NAME_DEFAULT,
      link: link || CSVGEN_LINK_DEFAULT,
      seeded: Boolean(name && link),
    };
  } catch {
    return { name: CSVGEN_NAME_DEFAULT, link: CSVGEN_LINK_DEFAULT, seeded: false };
  }
}

export type SetCsvgenLinkResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the CSB Gen Pro name + link (owner only, from the Admin panel).
 *  Only works once the rows exist (supabase-csvgen-link.sql). */
export async function setCsvgenLink(
  supabase: SupabaseClient,
  name: string,
  link: string,
): Promise<SetCsvgenLinkResult> {
  try {
    const results = await Promise.all(
      [
        { key: CSVGEN_NAME_CONFIG, value: name },
        { key: CSVGEN_LINK_CONFIG, value: link },
      ].map(async ({ key, value }) => {
        const { data, error } = await supabase
          .from("app_config")
          .update({ value, updated_at: new Date().toISOString() })
          .eq("key", key)
          .select("key");
        if (error) return { ok: false as const, error: error.message };
        if (!data || data.length === 0) return { ok: false as const, error: "" };
        return { ok: true as const, error: "" };
      }),
    );
    const failed = results.find((r) => !r.ok);
    if (failed) {
      if (failed.error) return { ok: false, seedMissing: false, message: failed.error };
      return {
        ok: false,
        seedMissing: true,
        message:
          "The CSB Gen Pro link could not be saved — its app_config rows are not set up yet. Run supabase-csvgen-link.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the CSB Gen Pro link.",
    };
  }
}
