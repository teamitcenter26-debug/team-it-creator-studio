import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";

/**
 * Phase 5 — Free-plan daily metadata limit + shared helpers.
 *
 * - The limit comes from public.app_config key
 *   `free_daily_metadata_limit` (default 10 when the row or the table
 *   cannot be read). It applies ONLY to users whose profile plan is
 *   'Free'; paid-plan users are unlimited.
 * - "Today" is the Asia/Dhaka calendar date, matching the dashboard
 *   plan strip.
 * - Everything degrades gracefully while supabase-referrals.sql has
 *   not been run yet: a missing user_daily_usage / app_config table
 *   means the usage is unknown (null), generation is NOT blocked on
 *   a guess, and no fake numbers are shown. The increment is a
 *   best-effort write — a failed increment never fails a generation
 *   that already succeeded.
 */

export const DEFAULT_DAILY_METADATA_LIMIT = 10;
export const DEFAULT_MIN_WITHDRAWAL_BDT = 500;

/** Today's date in Asia/Dhaka, as YYYY-MM-DD (the user_daily_usage day key). */
export function todayDhaka(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** bKash personal number, same validator as /pay: 01[3-9]xxxxxxxx (11 digits). */
export function isValidBkashNumber(value: string): boolean {
  return /^01[3-9]\d{8}$/.test(value.replace(/[\s-]/g, ""));
}

/** Read the Free daily metadata limit from app_config; 10 when unreadable. */
export async function getDailyLimit(
  supabase: SupabaseClient,
): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", "free_daily_metadata_limit")
      .maybeSingle();
    if (error || !data) return DEFAULT_DAILY_METADATA_LIMIT;
    const n = parseInt(String(data.value), 10);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_DAILY_METADATA_LIMIT;
  } catch {
    return DEFAULT_DAILY_METADATA_LIMIT;
  }
}

/** Read a config integer by key; `fallback` when the row/table cannot be read. */
export async function getAppConfigInt(
  supabase: SupabaseClient,
  key: string,
  fallback: number,
): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (error || !data) return fallback;
    const n = parseInt(String(data.value), 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Today's generation count for one user.
 * Returns null when the row/table cannot be read (unknown — never 0
 * by guess: 0 is returned only when the table answers "no row yet").
 */
export async function getTodayUsage(
  supabase: SupabaseClient,
  userId: string,
  day: string = todayDhaka(),
): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from("user_daily_usage")
      .select("generations")
      .eq("user_id", userId)
      .eq("day", day)
      .maybeSingle();
    if (error) return null;
    if (!data) return 0;
    return typeof data.generations === "number" ? data.generations : 0;
  } catch {
    return null;
  }
}

/**
 * Record ONE successful generation for today. Called exactly once per
 * successful generateOne() call, from the generation loop — never from
 * render or an effect — so a re-render can never double-count.
 * Read-then-write on the (user_id, day) primary key; if the insert
 * loses a race to a row created in between, it retries as an update.
 * Returns false when the table is missing / the write fails; the
 * caller treats that as "unknown", never as a generation failure.
 */
export async function recordGeneration(
  supabase: SupabaseClient,
  userId: string,
  day: string = todayDhaka(),
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("user_daily_usage")
      .select("generations")
      .eq("user_id", userId)
      .eq("day", day)
      .maybeSingle();
    if (error) return false;
    if (data) {
      const { error: updateError } = await supabase
        .from("user_daily_usage")
        .update({ generations: (data.generations || 0) + 1 })
        .eq("user_id", userId)
        .eq("day", day);
      return !updateError;
    }
    const { error: insertError } = await supabase
      .from("user_daily_usage")
      .insert({ user_id: userId, day, generations: 1 });
    if (!insertError) return true;
    // Lost a race: the row appeared between the read and the insert.
    const { data: retry } = await supabase
      .from("user_daily_usage")
      .select("generations")
      .eq("user_id", userId)
      .eq("day", day)
      .maybeSingle();
    if (!retry) return false;
    const { error: retryError } = await supabase
      .from("user_daily_usage")
      .update({ generations: (retry.generations || 0) + 1 })
      .eq("user_id", userId)
      .eq("day", day);
    return !retryError;
  } catch {
    return false;
  }
}

/** The signed-in user's EFFECTIVE plan ('Free' | paid plan name | null when unknown).
 * A paid plan past its plan_expires_at reads as 'Free' (owner,
 * 2026-11-30), so the 10/day limit applies to expired paid users too. */
export async function getUserPlan(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const profile = await readPlanColumns(supabase, userId);
  if (!profile) return null;
  const effective = getEffectivePlan(profile);
  return effective || null;
}

export type DailyQuota = {
  /** Session user id, or null when signed out / Supabase unconfigured. */
  userId: string | null;
  plan: string | null;
  /** True only when the profile plan is exactly 'Free'. */
  isFree: boolean;
  /** True once the plan read has settled (even if it failed). */
  planKnown: boolean;
  /** Free daily limit from app_config (default 10). */
  limit: number;
  /** Today's generations, or null when unknown (table missing / no session). */
  used: number | null;
  /** Re-read today's count from the DB. Returns the fresh count (null = unknown). */
  refreshUsage: () => Promise<number | null>;
  /** Record one successful generation (once per generateOne success). */
  recordOne: () => Promise<boolean>;
};

/**
 * Hook both studios share: loads the session user, their plan, the
 * configured daily limit and today's usage once on mount. Paid users
 * and unknown-plan users are never gated; Free users are gated only
 * when the usage row can actually be read.
 */
export function useDailyQuota(): DailyQuota {
  const [userId, setUserId] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [planKnown, setPlanKnown] = useState(false);
  const [limit, setLimit] = useState<number>(DEFAULT_DAILY_METADATA_LIMIT);
  const [used, setUsed] = useState<number | null>(null);
  const dayRef = useRef(todayDhaka());
  const userIdRef = useRef<string | null>(null);
  const usedRef = useRef<number | null>(null);
  usedRef.current = used;

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setPlanKnown(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id ?? null;
      if (cancelled) return;
      setUserId(id);
      userIdRef.current = id;
      if (!id) {
        setPlanKnown(true);
        return;
      }
      const [planValue, limitValue, usageValue] = await Promise.all([
        getUserPlan(supabase, id),
        getDailyLimit(supabase),
        getTodayUsage(supabase, id, dayRef.current),
      ]);
      if (cancelled) return;
      setPlan(planValue);
      setPlanKnown(true);
      setLimit(limitValue);
      setUsed(usageValue);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshUsage = useCallback(async (): Promise<number | null> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id) return usedRef.current;
    const fresh = await getTodayUsage(supabase, id, dayRef.current);
    if (fresh !== null) setUsed(fresh);
    return fresh;
  }, []);

  const recordOne = useCallback(async (): Promise<boolean> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id) return false;
    const ok = await recordGeneration(supabase, id, dayRef.current);
    if (ok) setUsed((prev) => (prev === null ? 1 : prev + 1));
    return ok;
  }, []);

  return {
    userId,
    plan,
    isFree: plan === "Free",
    planKnown,
    limit,
    used,
    refreshUsage,
    recordOne,
  };
}
