import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Payoneer Sign Up header button (owner, 2026-12-09 ~18:54, voice
 * call): the name + link in the header button between All Stock
 * Market and CSVGen Pro — "Payoneer Sign Up" linking out to his
 * Payoneer referral link, where new contributors open an account —
 * live in public.app_config so the owner edits them himself from
 * the Admin panel, with no code change. The header reads them here
 * and falls back to the current name/link when the rows are missing
 * or unreadable. Same pattern as csvgenLink.ts.
 *
 * No new policy or grant is needed for these keys:
 *  * reads — the live "Anyone can view public app config" policy lets
 *    everyone (anon included) read every key except the three secret
 *    keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
 *  * writes — the live "Owner can update app config" policy lets the
 *    owner update any key, and the grants already exist.
 * Only the two seed rows are needed (supabase-payoneer-link.sql) —
 * there is no INSERT policy for signed-in users, by design, so the
 * editor only saves once those rows exist.
 */

/** app_config keys for the Payoneer Sign Up name and link. */
export const PAYONEER_NAME_CONFIG = "payoneer_name";
export const PAYONEER_LINK_CONFIG = "payoneer_link";
/** Current name + link — the fallback when a row is missing or unreadable. */
export const PAYONEER_NAME_DEFAULT = "Payoneer Sign Up";
export const PAYONEER_LINK_DEFAULT =
  "http://share.payoneer.com/nav/jrKtU13oQumhfRPwB7CAeBOTMS721aUL05PSJaLcUbRTtnLzu6kNTUENMVoF6IPFpe7mkm39Le5G5Wme8DDbgA2";

export type PayoneerLink = {
  name: string;
  link: string;
  /** True only when both rows exist with a non-empty value. */
  seeded: boolean;
};

/** Read the Payoneer Sign Up name + link; defaults when a row is missing, empty, or unreadable. */
export async function getPayoneerLink(supabase: SupabaseClient): Promise<PayoneerLink> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", [PAYONEER_NAME_CONFIG, PAYONEER_LINK_CONFIG]);
    if (error || !data) {
      return { name: PAYONEER_NAME_DEFAULT, link: PAYONEER_LINK_DEFAULT, seeded: false };
    }
    const byKey = new Map(data.map((row) => [row.key as string, String(row.value ?? "").trim()]));
    const name = byKey.get(PAYONEER_NAME_CONFIG) || "";
    const link = byKey.get(PAYONEER_LINK_CONFIG) || "";
    return {
      name: name || PAYONEER_NAME_DEFAULT,
      link: link || PAYONEER_LINK_DEFAULT,
      seeded: Boolean(name && link),
    };
  } catch {
    return { name: PAYONEER_NAME_DEFAULT, link: PAYONEER_LINK_DEFAULT, seeded: false };
  }
}

export type SetPayoneerLinkResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the Payoneer Sign Up name + link (owner only, from the Admin panel).
 *  Only works once the rows exist (supabase-payoneer-link.sql). */
export async function setPayoneerLink(
  supabase: SupabaseClient,
  name: string,
  link: string,
): Promise<SetPayoneerLinkResult> {
  try {
    const results = await Promise.all(
      [
        { key: PAYONEER_NAME_CONFIG, value: name },
        { key: PAYONEER_LINK_CONFIG, value: link },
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
          "The Payoneer Sign Up link could not be saved — its app_config rows are not set up yet. Run supabase-payoneer-link.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the Payoneer Sign Up link.",
    };
  }
}
