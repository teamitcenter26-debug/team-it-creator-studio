import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";
import { getPricingEnabled } from "@/lib/pricingToggle";

/**
 * Phase 5 — Free-plan daily metadata limit + shared helpers.
 *
 * - The limit comes from public.app_config key
 *   `free_daily_metadata_limit` (default 50 when the row or the table
 *   cannot be read). It applies ONLY to users whose profile plan is
 *   'Free'; paid-plan users are unlimited.
 * - "Today" is the Asia/Dhaka calendar date, matching the dashboard
 *   plan strip.
 * - N3 FIX (2026-12-02, supabase-quota-enforcement.sql): the counter
 *   is NO LONGER written from the browser. The only write path is the
 *   SECURITY DEFINER RPC record_quota_use() (atomic +1, refused at the
 *   limit, never resettable by the user), and the gate reads through
 *   the SECURITY DEFINER RPC check_quota(). Both RPCs compute the
 *   Dhaka day server-side. If an RPC errors or is missing, a Free user
 *   is BLOCKED (fail closed) — never let through on a guess. That is
 *   why supabase-quota-enforcement.sql must run live BEFORE the code
 *   that calls these RPCs is deployed.
 * - Reads (today's count for display) still go through the plain
 *   SELECT on the user's own row, which the RLS policy still allows.
 */

export const DEFAULT_DAILY_METADATA_LIMIT = 50;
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

/** Read the Free daily metadata limit from app_config; 50 when unreadable. */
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

/** Quota kinds the server-side RPCs understand (supabase-quota-enforcement.sql). */
export type QuotaKind = "metadata" | "video" | "event-calendar" | "prompt-engineering" | "image-to-prompt";

export type QuotaCheckResult = { allowed: boolean; used: number | null; limit: number; reason: string | null };

/**
 * Call the server-side check_quota RPC. Returns null when the RPC
 * errors or is missing — the caller MUST treat null as NOT allowed
 * (fail closed, N3). The RPC reads the plan and the counter itself,
 * so the answer cannot be forged from the browser.
 */
export async function checkQuotaRpc(
  supabase: SupabaseClient,
  kind: QuotaKind,
): Promise<QuotaCheckResult | null> {
  try {
    const { data, error } = await supabase.rpc("check_quota", { p_kind: kind });
    if (error || !data) return null;
    const r = data as { allowed?: unknown; used?: unknown; limit?: unknown; reason?: unknown };
    if (typeof r.allowed !== "boolean") return null;
    return {
      allowed: r.allowed,
      used: typeof r.used === "number" ? r.used : null,
      limit: typeof r.limit === "number" ? r.limit : DEFAULT_DAILY_METADATA_LIMIT,
      // The server's refusal reason (e.g. 'paid_only' for video on a
      // Free plan) — callers use it to show the right message instead
      // of a generic limit text.
      reason: typeof r.reason === "string" ? r.reason : null,
    };
  } catch {
    return null;
  }
}

/**
 * Call the server-side record_quota_use RPC (atomic +1, refused at
 * the limit). Returns { ok, used } — used is the fresh count, or null
 * for unlimited (paid / owner) users. A refused/failed call is NOT a
 * generation failure; it only means the count did not move.
 */
export async function recordQuotaUseRpc(
  supabase: SupabaseClient,
  kind: QuotaKind,
): Promise<{ ok: boolean; used: number | null }> {
  try {
    const { data, error } = await supabase.rpc("record_quota_use", { p_kind: kind });
    if (error || !data) return { ok: false, used: null };
    const r = data as { ok?: unknown; used?: unknown };
    return {
      ok: r.ok === true,
      used: typeof r.used === "number" ? r.used : null,
    };
  } catch {
    return { ok: false, used: null };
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
 * N3 FIX: the count goes through the SECURITY DEFINER RPC
 * record_quota_use('metadata') — the browser no longer writes the
 * counter table at all. The `day` argument is kept for callers but
 * ignored: the RPC computes the Asia/Dhaka day server-side.
 * Returns { ok, used } — used is the fresh server count, or null for
 * unlimited (paid / owner) users. ok = false when the RPC refuses
 * (already at the limit) or fails; the caller treats that as "count
 * did not move", never as a generation failure.
 */
export async function recordGeneration(
  supabase: SupabaseClient,
  userId: string,
  day: string = todayDhaka(),
): Promise<{ ok: boolean; used: number | null }> {
  void day;
  void userId;
  return recordQuotaUseRpc(supabase, "metadata");
}

/** The signed-in user's EFFECTIVE plan ('Free' | paid plan name | null when unknown).
 * A paid plan past its plan_expires_at reads as 'Free' (owner,
 * 2026-11-30), so the 50/day limit applies to expired paid users too. */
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
  /** True only when pricing is ON and the profile plan is exactly 'Free'.
   *  Pricing OFF (owner, 2026-12-12) = no cap for anyone. */
  isFree: boolean;
  /** Pricing system toggle: null until read, false = free+ads model. */
  pricingEnabled: boolean | null;
  /** True once the plan read has settled (even if it failed). */
  planKnown: boolean;
  /** Free daily limit from app_config (default 50). */
  limit: number;
  /** Today's generations, or null when unknown (table missing / no session). */
  used: number | null;
  /**
   * Fresh server-side check: is another generation allowed right now?
   * Paid users are never gated. FAIL CLOSED (N3): when the server-side
   * check cannot be read, a Free user is NOT allowed — the action is
   * blocked instead of being let through on a guess.
   */
  checkLimit: () => Promise<{ allowed: boolean; used: number | null; limit: number; reason: string | null }>;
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
  const [pricingEnabled, setPricingEnabled] = useState<boolean | null>(null);
  const userIdRef = useRef<string | null>(null);
  const usedRef = useRef<number | null>(null);
  usedRef.current = used;
  const limitRef = useRef<number>(DEFAULT_DAILY_METADATA_LIMIT);
  limitRef.current = limit;
  const isFreeRef = useRef(false);
  isFreeRef.current = pricingEnabled === true && plan === "Free";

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
        getTodayUsage(supabase, id, todayDhaka()),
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
    const fresh = await getTodayUsage(supabase, id, todayDhaka());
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
    // user instead of letting the action through on a guess.
    const result = await checkQuotaRpc(supabase, "metadata");
    if (result === null) {
      return { allowed: false, used: usedRef.current, limit: lim, reason: null };
    }
    if (result.used !== null) setUsed(result.used);
    return { allowed: result.allowed, used: result.used, limit: result.limit, reason: result.reason };
  }, []);

  const recordOne = useCallback(async (): Promise<boolean> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    // Pricing OFF: no caps, so nothing is recorded either.
    if (!supabase || !id || !isFreeRef.current) return false;
    const result = await recordGeneration(supabase, id, todayDhaka());
    // Use the authoritative server count when there is one; unlimited
    // (paid / owner) users have no count to update.
    if (result.ok && result.used !== null) setUsed(result.used);
    return result.ok;
  }, []);

  return {
    userId,
    plan,
    isFree: pricingEnabled === true && plan === "Free",
    pricingEnabled,
    planKnown,
    limit,
    used,
    checkLimit,
    refreshUsage,
    recordOne,
  };
}
