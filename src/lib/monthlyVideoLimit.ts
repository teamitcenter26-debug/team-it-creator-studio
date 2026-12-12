import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { checkQuotaRpc, recordQuotaUseRpc } from "@/lib/dailyLimit";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";
import { getPricingEnabled } from "@/lib/pricingToggle";

/**
 * Free-plan monthly video limit (owner, 2026-11-30 — SUPERSEDED
 * 2026-12-06: Video Studio is now LOCKED for Free, paid only, so
 * this monthly cap is unreachable for Free users — the paid-only
 * ToolGate on /video-studio blocks them first. The hook is kept as
 * a backstop (and for the owner/paid unlimited path), not removed.
 *
 * - FREE plan: NO video renders at all — Video Studio is paid-only
 *   (owner, 2026-12-06; server backstop M2, 2026-12-07: check_quota
 *   returns allowed:false, reason 'paid_only'). The old 10/month Free
 *   allowance is gone; the 'paid_only' reason is surfaced to the user
 *   so the message says "paid feature", not "monthly limit reached".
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
 * - N3 FIX (2026-12-02, supabase-quota-enforcement.sql): the counter
 *   is NO LONGER written from the browser. The only write path is the
 *   SECURITY DEFINER RPC record_quota_use() (atomic +1, refused at the
 *   limit, never resettable by the user), and the gate reads through
 *   the SECURITY DEFINER RPC check_quota(). If an RPC errors or is
 *   missing, a Free user is BLOCKED (fail closed) — never let through
 *   on a guess. That is why supabase-quota-enforcement.sql must run
 *   live BEFORE the code that calls these RPCs is deployed.
 * - Reads (this month's count for display) still go through the plain
 *   SELECT on the user's own row, which the RLS policy still allows.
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
 * N3 FIX: the count goes through the SECURITY DEFINER RPC
 * record_quota_use('video') — the browser no longer writes the
 * counter table at all. The `month` argument is kept for callers but
 * ignored: the RPC computes the Asia/Dhaka month server-side.
 * Returns { ok, used } — used is the fresh server count. ok = false
 * when the RPC refuses (already at the limit) or fails; the caller
 * treats that as "count did not move", never as a render failure.
 */
export async function recordVideo(
  supabase: SupabaseClient,
  userId: string,
  month: string = monthDhaka(),
): Promise<{ ok: boolean; used: number | null }> {
  void userId;
  void month;
  return recordQuotaUseRpc(supabase, "video");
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
   * Fresh server-side check: is another render allowed right now?
   * Paid/owner users always allow. FAIL CLOSED (N3): when the
   * server-side check cannot be read, a Free user is NOT allowed.
   * Returns the fresh count too.
   */
  checkLimit: () => Promise<{ allowed: boolean; used: number | null; limit: number; reason: string | null }>;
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
  const [pricingEnabled, setPricingEnabled] = useState<boolean | null>(null);
  const userIdRef = useRef<string | null>(null);
  const isFreeRef = useRef(false);
  const limitRef = useRef<number>(DEFAULT_MONTHLY_VIDEO_LIMIT);
  const usedRef = useRef<number | null>(null);
  usedRef.current = used;

  // Pricing OFF (owner, 2026-12-12): no caps for anyone.
  const isFree = pricingEnabled === true && plan === "Free" && !isOwner;
  isFreeRef.current = isFree;
  limitRef.current = limit;

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setPlanKnown(true);
      return;
    }
    let cancelled = false;
    void getPricingEnabled(supabase).then((v) => {
      if (!cancelled) setPricingEnabled(v);
    });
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
    reason: string | null;
  }> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    const lim = limitRef.current;
    if (!supabase || !id || !isFreeRef.current) {
      return { allowed: true, used: usedRef.current, limit: lim, reason: null };
    }
    // N3 fail-closed: a missing/erroring server check blocks a Free
    // user instead of letting the render through on a guess.
    const result = await checkQuotaRpc(supabase, "video");
    if (result === null) {
      return { allowed: false, used: usedRef.current, limit: lim, reason: null };
    }
    if (result.used !== null) setUsed(result.used);
    return { allowed: result.allowed, used: result.used, limit: result.limit, reason: result.reason };
  }, []);

  const recordOne = useCallback(async (): Promise<boolean> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id || !isFreeRef.current) return false;
    const result = await recordVideo(supabase, id, monthDhaka());
    if (result.ok && result.used !== null) setUsed(result.used);
    return result.ok;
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
