import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";

/**
 * Free-plan monthly video limit (owner, 2026-11-30 — FINAL video rule).
 *
 * - FREE plan: 10 video renders per calendar month, then auto-lock
 *   until the 1st of next month (or until they buy a paid plan).
 * - PAID plans ('1 Month' / '3 Months' / '6 Months' / '12 Months'):
 *   UNLIMITED videos, no monthly cap. The owner account is unlimited
 *   too (his own profile plan is 'Free', but he must be able to use
 *   his own studio).
 * - One video = one successful MotionStudio render (job status
 *   'done'). Only successful renders are counted; failed renders
 *   cost nothing.
 * - The limit comes from public.app_config key
 *   `free_monthly_video_limit` (default 10 when the row or the table
 *   cannot be read). The count lives in public.user_monthly_usage
 *   (user_id, month 'YYYY-MM', videos).
 * - "This month" is the Asia/Dhaka calendar month, matching the
 *   dashboard plan strip. A new month is a new row, so the count
 *   resets automatically on the 1st.
 * - Everything degrades gracefully while supabase-video-limit.sql
 *   has not been run yet: a missing user_monthly_usage / app_config
 *   table means the usage is unknown (null), rendering is NOT
 *   blocked on a guess, and no fake numbers are shown. The increment
 *   is a best-effort write — a failed increment never fails a render
 *   that already succeeded.
 *
 * Pattern mirrors src/lib/dailyLimit.ts (monthly instead of daily).
 * checkLimit() and recordOne() are stable callbacks that read
 * everything they need through refs, so they are safe to call from
 * MotionStudio's useCallback runJob without stale closures.
 */

export const DEFAULT_MONTHLY_VIDEO_LIMIT = 10;

/** This month in Asia/Dhaka, as YYYY-MM (the user_monthly_usage month key). */
export function monthDhaka(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}`;
}

/** Read the Free monthly video limit from app_config; 10 when unreadable. */
export async function getMonthlyVideoLimit(
  supabase: SupabaseClient,
): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", "free_monthly_video_limit")
      .maybeSingle();
    if (error || !data) return DEFAULT_MONTHLY_VIDEO_LIMIT;
    const n = parseInt(String(data.value), 10);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_MONTHLY_VIDEO_LIMIT;
  } catch {
    return DEFAULT_MONTHLY_VIDEO_LIMIT;
  }
}

/**
 * This month's video count for one user.
 * Returns null when the row/table cannot be read (unknown — never 0
 * by guess: 0 is returned only when the table answers "no row yet").
 */
export async function getMonthUsage(
  supabase: SupabaseClient,
  userId: string,
  month: string = monthDhaka(),
): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from("user_monthly_usage")
      .select("videos")
      .eq("user_id", userId)
      .eq("month", month)
      .maybeSingle();
    if (error) return null;
    if (!data) return 0;
    return typeof data.videos === "number" ? data.videos : 0;
  } catch {
    return null;
  }
}

/**
 * Record ONE successful video render for this month. Called exactly
 * once per successful render, from the render flow — never from
 * render or an effect — so a re-render can never double-count.
 * Read-then-write on the (user_id, month) primary key; if the insert
 * loses a race to a row created in between, it retries as an update.
 * Returns false when the table is missing / the write fails; the
 * caller treats that as "unknown", never as a render failure.
 */
export async function recordVideo(
  supabase: SupabaseClient,
  userId: string,
  month: string = monthDhaka(),
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("user_monthly_usage")
      .select("videos")
      .eq("user_id", userId)
      .eq("month", month)
      .maybeSingle();
    if (error) return false;
    if (data) {
      const { error: updateError } = await supabase
        .from("user_monthly_usage")
        .update({ videos: (data.videos || 0) + 1 })
        .eq("user_id", userId)
        .eq("month", month);
      return !updateError;
    }
    const { error: insertError } = await supabase
      .from("user_monthly_usage")
      .insert({ user_id: userId, month, videos: 1 });
    if (!insertError) return true;
    // Lost a race: the row appeared between the read and the insert.
    const { data: retry } = await supabase
      .from("user_monthly_usage")
      .select("videos")
      .eq("user_id", userId)
      .eq("month", month)
      .maybeSingle();
    if (!retry) return false;
    const { error: retryError } = await supabase
      .from("user_monthly_usage")
      .update({ videos: (retry.videos || 0) + 1 })
      .eq("user_id", userId)
      .eq("month", month);
    return !retryError;
  } catch {
    return false;
  }
}

export type MonthlyVideoQuota = {
  /** Session user id, or null when signed out / Supabase unconfigured. */
  userId: string | null;
  plan: string | null;
  /** True only when the profile plan is exactly 'Free' (and not the owner). */
  isFree: boolean;
  /** True for the owner's account (unlimited, like a paid plan). */
  isOwner: boolean;
  /** True when the user may render without a monthly cap (paid or owner). */
  isUnlimited: boolean;
  /** True once the plan read has settled (even if it failed). */
  planKnown: boolean;
  /** Free monthly limit from app_config (default 10). */
  limit: number;
  /** This month's videos, or null when unknown (table missing / no session). */
  used: number | null;
  /**
   * Fresh check from the DB: is another render allowed right now?
   * Paid/owner users and unknown usage always allow; Free users are
   * allowed only while used < limit. Returns the fresh count too.
   */
  checkLimit: () => Promise<{ allowed: boolean; used: number | null; limit: number }>;
  /** Re-read this month's count from the DB. Returns the fresh count (null = unknown). */
  refreshUsage: () => Promise<number | null>;
  /** Record one successful render (no-op for paid/owner users). */
  recordOne: () => Promise<boolean>;
};

/**
 * Hook MotionStudio uses: loads the session user, their plan, the
 * configured monthly limit and this month's usage once on mount.
 * Paid users and the owner are never gated; Free users are gated
 * only when the usage row can actually be read.
 */
export function useMonthlyVideoQuota(): MonthlyVideoQuota {
  const [userId, setUserId] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [planKnown, setPlanKnown] = useState(false);
  const [limit, setLimit] = useState<number>(DEFAULT_MONTHLY_VIDEO_LIMIT);
  const [used, setUsed] = useState<number | null>(null);
  const userIdRef = useRef<string | null>(null);
  const isFreeRef = useRef(false);
  const limitRef = useRef<number>(DEFAULT_MONTHLY_VIDEO_LIMIT);
  const usedRef = useRef<number | null>(null);
  usedRef.current = used;

  const isFree = plan === "Free" && !isOwner;
  isFreeRef.current = isFree;
  limitRef.current = limit;

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setPlanKnown(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user ?? null;
      const id = sessionUser?.id ?? null;
      if (cancelled) return;
      setUserId(id);
      userIdRef.current = id;
      if (!id || !sessionUser) {
        setPlanKnown(true);
        return;
      }
      const owner =
        !!sessionUser.email &&
        sessionUser.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
      // Effective plan (owner, 2026-11-30): a paid plan past its
      // plan_expires_at reads as 'Free' — the 10/month cap applies.
      const profile = await readPlanColumns(supabase, id);
      const planValue = profile ? getEffectivePlan(profile) || null : null;
      const [limitValue, usageValue] = await Promise.all([
        getMonthlyVideoLimit(supabase),
        getMonthUsage(supabase, id, monthDhaka()),
      ]);
      if (cancelled) return;
      setPlan(planValue);
      setIsOwner(owner);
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
    const fresh = await getMonthUsage(supabase, id, monthDhaka());
    if (fresh !== null) setUsed(fresh);
    return fresh;
  }, []);

  const checkLimit = useCallback(async (): Promise<{
    allowed: boolean;
    used: number | null;
    limit: number;
  }> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    const lim = limitRef.current;
    if (!supabase || !id || !isFreeRef.current) {
      return { allowed: true, used: usedRef.current, limit: lim };
    }
    const fresh = await getMonthUsage(supabase, id, monthDhaka());
    if (fresh !== null) setUsed(fresh);
    return { allowed: fresh === null || fresh < lim, used: fresh, limit: lim };
  }, []);

  const recordOne = useCallback(async (): Promise<boolean> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id || !isFreeRef.current) return false;
    const ok = await recordVideo(supabase, id, monthDhaka());
    if (ok) setUsed((prev) => (prev === null ? 1 : prev + 1));
    return ok;
  }, []);

  return {
    userId,
    plan,
    isFree,
    isOwner,
    isUnlimited: !isFree,
    planKnown,
    limit,
    used,
    checkLimit,
    refreshUsage,
    recordOne,
  };
}
