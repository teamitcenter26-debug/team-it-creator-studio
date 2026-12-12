import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";
import { getPricingEnabled } from "@/lib/pricingToggle";
import { getAppConfigInt, todayDhaka } from "@/lib/dailyLimit";

/**
 * Free-plan DAILY image-upscale quota for the WEB upscaler (H1,
 * 2026-12-07 audit: the web Image Upscaler had NO quota — Free users
 * got unlimited upscales while the pricing page promised 50/day).
 *
 * - FREE plan: 50 upscales per Asia/Dhaka calendar day
 *   (app_config `free_daily_upscale_limit`, default 50), then the
 *   action locks until tomorrow (or until they buy a paid plan).
 * - PAID plans: UNLIMITED. The owner account is unlimited too.
 * - One use = ONE successful upscale (choosing an image, the sample
 *   image, or the "Upscale image" button — every path runs through
 *   the same gate, so no path bypasses the count).
 * - The counter lives in public.user_daily_upscale_usage
 *   (user_id, day 'YYYY-MM-DD', uses) — the SAME table and RPCs the
 *   Windows desktop app already uses
 *   (supabase-upscaler-daily-50.sql, run live 2026-12-06), so web
 *   and desktop share one 50/day allowance per user.
 * - N3 pattern (same as toolQuota.ts): the counter is NEVER written
 *   from the browser. The only write path is the SECURITY DEFINER
 *   RPC record_upscale_use() (atomic +1, refused at the limit), and
 *   the gate reads through the SECURITY DEFINER RPC
 *   check_upscale_use(). Both compute the Dhaka day server-side.
 *   If an RPC errors or is missing, a Free user is BLOCKED (fail
 *   closed) — never let through on a guess.
 * - Reads (today's count for display) still go through the plain
 *   SELECT on the user's own row, which the RLS policy allows.
 *
 * Pattern mirrors src/lib/toolQuota.ts (useToolDailyQuota) and
 * src/lib/dailyLimit.ts (checkQuotaRpc / recordQuotaUseRpc) — same
 * hook shape, so the upscaler wires it the same way MetadataStudio
 * wires its quota.
 */

export const DEFAULT_UPSCALE_DAILY_LIMIT = 50;

/** app_config key holding the Free daily upscale limit. */
const LIMIT_KEY = "free_daily_upscale_limit";

/** Read the Free daily upscale limit from app_config; 50 when unreadable. */
export async function getUpscaleDailyLimit(
  supabase: SupabaseClient,
): Promise<number> {
  return getAppConfigInt(supabase, LIMIT_KEY, DEFAULT_UPSCALE_DAILY_LIMIT);
}

/**
 * Today's upscale count for one user.
 * Returns null when the row/table cannot be read (unknown — never 0
 * by guess: 0 is returned only when the table answers "no row yet").
 */
export async function getTodayUpscaleUsage(
  supabase: SupabaseClient,
  userId: string,
  day: string = todayDhaka(),
): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from("user_daily_upscale_usage")
      .select("uses")
      .eq("user_id", userId)
      .eq("day", day)
      .maybeSingle();
    if (error) return null;
    if (!data) return 0;
    return typeof data.uses === "number" ? data.uses : 0;
  } catch {
    return null;
  }
}

export type UpscaleCheckResult = { allowed: boolean; used: number | null; limit: number };

/**
 * Call the server-side check_upscale_use RPC (no arguments).
 * Returns null when the RPC errors or is missing — the caller MUST
 * treat null as NOT allowed (fail closed, N3). The RPC reads the
 * plan and the counter itself, so the answer cannot be forged from
 * the browser.
 */
export async function checkUpscaleUseRpc(
  supabase: SupabaseClient,
): Promise<UpscaleCheckResult | null> {
  try {
    const { data, error } = await supabase.rpc("check_upscale_use");
    if (error || !data) return null;
    const r = data as { allowed?: unknown; used?: unknown; limit?: unknown };
    if (typeof r.allowed !== "boolean") return null;
    return {
      allowed: r.allowed,
      used: typeof r.used === "number" ? r.used : null,
      limit: typeof r.limit === "number" ? r.limit : DEFAULT_UPSCALE_DAILY_LIMIT,
    };
  } catch {
    return null;
  }
}

/**
 * Call the server-side record_upscale_use RPC (atomic +1, refused at
 * the limit). Returns { ok, used } — used is the fresh count, or null
 * for unlimited (paid / owner) users. A refused/failed call is NOT
 * an upscale failure; it only means the count did not move.
 */
export async function recordUpscaleUseRpc(
  supabase: SupabaseClient,
): Promise<{ ok: boolean; used: number | null }> {
  try {
    const { data, error } = await supabase.rpc("record_upscale_use");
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

/**
 * Record ONE successful upscale for today. Called exactly once per
 * successful upscale, from the upscale handler — never from render
 * or an effect — so a re-render can never double-count.
 * N3: the count goes through the SECURITY DEFINER RPC
 * record_upscale_use() — the browser never writes the counter
 * table at all.
 * Returns { ok, used } — used is the fresh server count. ok = false
 * when the RPC refuses (already at the limit) or fails; the caller
 * treats that as "count did not move", never as an upscale failure.
 */
export async function recordUpscaleUse(
  supabase: SupabaseClient,
  userId: string,
  day: string = todayDhaka(),
): Promise<{ ok: boolean; used: number | null }> {
  void userId;
  void day;
  return recordUpscaleUseRpc(supabase);
}

export type UpscaleDailyQuota = {
  /** Session user id, or null when signed out / Supabase unconfigured. */
  userId: string | null;
  plan: string | null;
  /** True only when the profile plan is exactly 'Free' (and not the owner). */
  isFree: boolean;
  /** True for the owner's account (unlimited, like a paid plan). */
  isOwner: boolean;
  /** True when the user may act without a daily cap (paid or owner). */
  isUnlimited: boolean;
  /** True once the plan read has settled (even if it failed). */
  planKnown: boolean;
  /** Free daily limit from app_config (default 50). */
  limit: number;
  /** Today's upscales, or null when unknown (table missing / no session). */
  used: number | null;
  /**
   * Fresh server-side check: is another upscale allowed right now?
   * Paid/owner users always allow. FAIL CLOSED (N3): when the
   * server-side check cannot be read, a Free user is NOT allowed.
   * Returns the fresh count too.
   */
  checkLimit: () => Promise<{ allowed: boolean; used: number | null; limit: number }>;
  /** Re-read today's count from the DB. Returns the fresh count (null = unknown). */
  refreshUsage: () => Promise<number | null>;
  /** Record one successful upscale (no-op for paid/owner users). */
  recordOne: () => Promise<boolean>;
};

/**
 * Hook the web upscaler uses: loads the session user, their plan,
 * the configured daily limit and today's usage once on mount.
 * Paid users and the owner are never gated; Free users are gated
 * only when the usage row can actually be read.
 */
export function useUpscaleDailyQuota(): UpscaleDailyQuota {
  const [userId, setUserId] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [planKnown, setPlanKnown] = useState(false);
  const [limit, setLimit] = useState<number>(DEFAULT_UPSCALE_DAILY_LIMIT);
  const [used, setUsed] = useState<number | null>(null);
  const [pricingEnabled, setPricingEnabled] = useState<boolean | null>(null);
  const userIdRef = useRef<string | null>(null);
  const isFreeRef = useRef(false);
  const limitRef = useRef<number>(DEFAULT_UPSCALE_DAILY_LIMIT);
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
      // plan_expires_at reads as 'Free' — the per-day cap applies.
      const profile = await readPlanColumns(supabase, id);
      const planValue = profile ? getEffectivePlan(profile) || null : null;
      const [limitValue, usageValue] = await Promise.all([
        getUpscaleDailyLimit(supabase),
        getTodayUpscaleUsage(supabase, id, todayDhaka()),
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
    const fresh = await getTodayUpscaleUsage(supabase, id, todayDhaka());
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
    // N3 fail-closed: a missing/erroring server check blocks a Free
    // user instead of letting the action through on a guess.
    const result = await checkUpscaleUseRpc(supabase);
    if (result === null) {
      return { allowed: false, used: usedRef.current, limit: lim };
    }
    if (result.used !== null) setUsed(result.used);
    return { allowed: result.allowed, used: result.used, limit: result.limit };
  }, []);

  const recordOne = useCallback(async (): Promise<boolean> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id || !isFreeRef.current) return false;
    const result = await recordUpscaleUse(supabase, id, todayDhaka());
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
