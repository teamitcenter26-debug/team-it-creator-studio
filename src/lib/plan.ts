/**
 * Shared plan helpers — effective plan + paid-plan expiry + the
 * plan-change RPCs (owner, 2026-11-30).
 *
 * EXPIRY (owner, voice call 2026-11-30 ~17:03): a paid plan is valid
 * through the END of its anniversary date. Example: a 1-month plan
 * bought (approved) on 29 November is valid through 29 December
 * 23:59:59 Asia/Dhaka; from 30 December 00:00 Dhaka it has stopped
 * and the account falls back to the Free Plan automatically.
 *
 * Enforcement is on READ: nothing flips the stored plan. Every place
 * that reads a profile for gating runs the stored plan through
 * getEffectivePlan() first — a paid plan past its plan_expires_at
 * reads as 'Free' (free limits apply, paid tools lock). A NULL
 * plan_expires_at means "no expiry set" and is treated as
 * not-expired (the SQL backfill leaves it NULL when no approved
 * payment record exists; the admin can correct it).
 *
 * SECURITY (owner, 2026-11-30 ~17:04 — finding F4): the old RLS
 * policy "Users can update own profile" let ANY signed-in user
 * update their own profiles row with no column restriction, so a
 * technically able user could set their own plan='1 Month',
 * plan_active=true through the Supabase API directly and every
 * client-side gate would open paid tools for them. That is closed
 * in supabase-plan-security.sql: the authenticated role can no
 * longer UPDATE (or INSERT) the plan columns at all — plan changes
 * go only through the SECURITY DEFINER functions below, and the
 * client code in this file is the only caller of them:
 * - claim_free_plan() — any signed-in user, own row only: Free.
 * - activate_plan(p_user_id, p_plan) — owner only: paid plan +
 *   plan_expires_at (computed inside the function).
 * - set_referral_suspended(p_user_id, p_suspended) — owner only.
 * Until supabase-plan-security.sql is run, each helper falls back
 * to the old direct write (same behaviour as before the fix), so
 * approval and Free booking keep working during the rollout.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

/** Paid plan names and their term in months. "1 Month" and "6 Months"
 * are the plans sold now (owner, 2026-12-06); "3 Months" and
 * "12 Months" are no longer sold but stay here so existing plan
 * records (and activate_plan) keep working. */
export const PAID_PLAN_MONTHS: Record<string, number> = {
  "1 Month": 1,
  "3 Months": 3,
  "6 Months": 6,
  "12 Months": 12,
};

/** True for a paid plan name (anything that is not 'Free' / empty). */
export function isPaidPlanName(plan: string | null | undefined): boolean {
  return !!plan && plan !== "Free";
}

/**
 * True when a paid plan has run out: plan_expires_at is set and now
 * is past it. NULL / missing expiry is NOT expired (spec: treat
 * NULL as not-expired).
 */
export function isPlanExpired(
  planExpiresAt: string | null | undefined,
): boolean {
  if (!planExpiresAt) return false;
  const t = new Date(planExpiresAt).getTime();
  if (!Number.isFinite(t)) return false;
  return Date.now() > t;
}

/**
 * The plan the gates must enforce for this profile row: a paid plan
 * past its expiry reads as 'Free'. Free / unknown plans pass
 * through unchanged.
 */
export function getEffectivePlan(profile: {
  plan?: string | null;
  plan_expires_at?: string | null;
}): string {
  const plan = profile.plan ?? "";
  if (isPaidPlanName(plan) && isPlanExpired(profile.plan_expires_at)) {
    return "Free";
  }
  return plan;
}

/** "29 Dec 2026" — the expiry date as the contributor sees it (Dhaka day). */
export function formatPaidUntil(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Time left until a paid plan ends, for the dashboard countdown.
 * Returns null when there is no expiry or it has already passed.
 * Days are whole days; under a day it reports hours.
 */
export function getPlanTimeLeft(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): { days: number; hours: number; text: string } | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const diff = t - nowMs;
  if (diff <= 0) return null;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const text =
    days > 0
      ? `${days} day${days === 1 ? "" : "s"} left`
      : `${hours} hour${hours === 1 ? "" : "s"} left`;
  return { days, hours, text };
}

/** The plan columns every gate reads (plan + active flag + expiry). */
export type PlanColumns = {
  plan: string | null;
  plan_active: boolean | null;
  plan_expires_at: string | null;
};

/**
 * Read a profile's plan columns. Retries without plan_expires_at
 * when that column does not exist yet (supabase-plan-expiry.sql not
 * run) — the caller then treats the expiry as unknown (not expired)
 * instead of locking everyone out. Returns null when the row cannot
 * be read at all.
 */
export async function readPlanColumns(
  supabase: SupabaseClient,
  userId: string,
): Promise<PlanColumns | null> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("plan, plan_active, plan_expires_at")
      .eq("id", userId)
      .maybeSingle();
    if (!error && data) return data as PlanColumns;
    if (error && !/plan_expires_at|column/i.test(error.message)) return null;
    const retry = await supabase
      .from("profiles")
      .select("plan, plan_active")
      .eq("id", userId)
      .maybeSingle();
    if (!retry.error && retry.data) {
      return { ...(retry.data as Omit<PlanColumns, "plan_expires_at">), plan_expires_at: null };
    }
    return null;
  } catch {
    return null;
  }
}

/** True when a Supabase error means "this RPC does not exist yet" (SQL not run). */
export function isMissingFunctionError(error: {
  message?: string;
  code?: string;
} | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    /could not find the function/i.test(error.message ?? "")
  );
}

/**
 * Claim the Contributor Free Plan for the signed-in user, through
 * claim_free_plan() (SECURITY DEFINER, own row only). Falls back to
 * the old direct upsert while supabase-plan-security.sql has not
 * been run yet. Returns true when the plan is now Free + active.
 */
export async function claimFreePlan(
  supabase: SupabaseClient,
): Promise<boolean> {
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return false;
  const { data, error } = await supabase.rpc("claim_free_plan");
  if (!error) return data === true;
  if (!isMissingFunctionError(error)) return false;
  // Rollout fallback: the RPC is not set up yet — the old direct
  // upsert (the database trigger grants Free at sign-up anyway).
  const { error: upsertError } = await supabase
    .from("profiles")
    .upsert({ id: userId, plan: "Free", plan_active: true }, { onConflict: "id" });
  return !upsertError;
}

/**
 * Activate a paid plan for a contributor (admin approval), through
 * activate_plan() (SECURITY DEFINER, owner only). The function
 * computes plan_expires_at itself (end of the anniversary day,
 * Asia/Dhaka) and returns it. Falls back to the old direct update
 * (no expiry) while supabase-plan-security.sql has not been run yet.
 */
export async function activatePaidPlan(
  supabase: SupabaseClient,
  userId: string,
  plan: string,
): Promise<{ ok: boolean; expiresAt: string | null; error?: string }> {
  const { data, error } = await supabase.rpc("activate_plan", {
    p_user_id: userId,
    p_plan: plan,
  });
  if (!error) {
    return { ok: true, expiresAt: (data as string | null) ?? null };
  }
  if (!isMissingFunctionError(error)) {
    return { ok: false, expiresAt: null, error: error.message };
  }
  // Rollout fallback: the RPC is not set up yet — the old direct
  // update (approval works, but no expiry is recorded).
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ plan, plan_active: true })
    .eq("id", userId);
  if (updateError) {
    return { ok: false, expiresAt: null, error: updateError.message };
  }
  return { ok: true, expiresAt: null };
}

/**
 * Suspend / unsuspend a contributor's referral benefits (admin),
 * through set_referral_suspended() (SECURITY DEFINER, owner only).
 * Falls back to the old direct update while
 * supabase-plan-security.sql has not been run yet.
 */
export async function setReferralSuspended(
  supabase: SupabaseClient,
  userId: string,
  suspended: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("set_referral_suspended", {
    p_user_id: userId,
    p_suspended: suspended,
  });
  if (!error) return { ok: data === true };
  if (!isMissingFunctionError(error)) return { ok: false, error: error.message };
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ referral_suspended: suspended })
    .eq("id", userId);
  if (updateError) return { ok: false, error: updateError.message };
  return { ok: true };
}
