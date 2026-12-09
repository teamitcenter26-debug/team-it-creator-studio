import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Offline admission payment settings (owner, voice call 2026-12-09
 * ~19:03): the bKash receiving number + the amount the payment box
 * on the /offline-admission form shows — live in public.app_config
 * so the owner edits them himself from the Admin panel's Offline
 * Admission section, with no code change. The form reads them here
 * and falls back to the current number + amount when the rows are
 * missing or unreadable. Same pattern as payoneerLink.ts.
 *
 * No new policy or grant is needed for these keys:
 *  * reads — the live "Anyone can view public app config" policy lets
 *    everyone (anon included) read every key except the three secret
 *    keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
 *  * writes — the live "Owner can update app config" policy lets the
 *    owner update any key, and the grants already exist.
 * Only the two seed rows are needed (supabase-offline-payment.sql) —
 * there is no INSERT policy for signed-in users, by design, so the
 * editor only saves once those rows exist.
 */

/** app_config keys for the offline payment bKash number and amount. */
export const OFFLINE_BKASH_NUMBER_CONFIG = "offline_bkash_number";
export const OFFLINE_PAYMENT_AMOUNT_CONFIG = "offline_payment_amount";
/** Current bKash receiving number (his bKash Personal, used everywhere). */
export const OFFLINE_BKASH_NUMBER_DEFAULT = "01778742446";
/** Current amount in taka, as digits — ৳10,000, the admission-
 *  confirmation amount (fee term, 3-page-2.pdf: ৳20,000 one-time
 *  or ৳10,000 to confirm + remaining ৳10,000 within 15 days).
 *  The owner changes it in the admin panel. */
export const OFFLINE_PAYMENT_AMOUNT_DEFAULT = "10000";

export type OfflinePaymentSettings = {
  bkashNumber: string;
  /** Amount in taka, digits only. */
  amount: string;
  /** True only when both rows exist with a non-empty value. */
  seeded: boolean;
};

/** Read the offline payment bKash number + amount; defaults when a row is missing, empty, or unreadable. */
export async function getOfflinePaymentSettings(supabase: SupabaseClient): Promise<OfflinePaymentSettings> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", [OFFLINE_BKASH_NUMBER_CONFIG, OFFLINE_PAYMENT_AMOUNT_CONFIG]);
    if (error || !data) {
      return { bkashNumber: OFFLINE_BKASH_NUMBER_DEFAULT, amount: OFFLINE_PAYMENT_AMOUNT_DEFAULT, seeded: false };
    }
    const byKey = new Map(data.map((row) => [row.key as string, String(row.value ?? "").trim()]));
    const bkashNumber = byKey.get(OFFLINE_BKASH_NUMBER_CONFIG) || "";
    const amount = byKey.get(OFFLINE_PAYMENT_AMOUNT_CONFIG) || "";
    return {
      bkashNumber: bkashNumber || OFFLINE_BKASH_NUMBER_DEFAULT,
      amount: amount || OFFLINE_PAYMENT_AMOUNT_DEFAULT,
      seeded: Boolean(bkashNumber && amount),
    };
  } catch {
    return { bkashNumber: OFFLINE_BKASH_NUMBER_DEFAULT, amount: OFFLINE_PAYMENT_AMOUNT_DEFAULT, seeded: false };
  }
}

export type SetOfflinePaymentSettingsResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the offline payment bKash number + amount (owner only, from
 *  the Admin panel). Only works once the rows exist
 *  (supabase-offline-payment.sql). */
export async function setOfflinePaymentSettings(
  supabase: SupabaseClient,
  bkashNumber: string,
  amount: string,
): Promise<SetOfflinePaymentSettingsResult> {
  try {
    const results = await Promise.all(
      [
        { key: OFFLINE_BKASH_NUMBER_CONFIG, value: bkashNumber },
        { key: OFFLINE_PAYMENT_AMOUNT_CONFIG, value: amount },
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
          "The payment settings could not be saved — their app_config rows are not set up yet. Run supabase-offline-payment.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the payment settings.",
    };
  }
}

/** "10000" -> "৳10,000" for display on the form and in admin. */
export function formatTaka(amount: string): string {
  const n = Number(amount.replace(/[^\d]/g, ""));
  if (!Number.isFinite(n)) return `৳${amount}`;
  return `৳${n.toLocaleString("en-US")}`;
}
