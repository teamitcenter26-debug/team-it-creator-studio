import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";
import { getAppConfigInt, todayDhaka } from "@/lib/dailyLimit";

/**
 * Free-plan DAILY quota for the two newest tools (owner, 2026-12-02):
 * Event Calendar (10 downloads/day) and Prompt Engineering
 * (10 prompt generations/day). PricingCard already promises both
 * limits on the Free card; this module enforces them.
 *
 * - FREE plan: 10 uses per Asia/Dhaka calendar day, then the action
 *   locks until tomorrow (or until they buy a paid plan).
 * - PAID plans ('1 Month' / '3 Months' / '6 Months' / '12 Months'):
 *   UNLIMITED, no daily cap. The owner account is unlimited too
 *   (his own profile plan is 'Free', but he must be able to use his
 *   own tools — same exemption as monthlyVideoLimit and ToolGate).
 * - One use = ONE Generate click (Prompt Engineering, however many
 *   prompts it produces) or ONE download (Event Calendar, CSV or
 *   Word File). Copy keywords, filtering, browsing and viewing cost
 *   nothing. Only SUCCESSFUL actions are counted; a blocked or
 *   failed action costs nothing.
 * - The limit comes from public.app_config keys
 *   `free_daily_event_calendar_limit` / `free_daily_prompt_limit`
 *   (default 10 when the row or the table cannot be read). The count
 *   lives in public.user_daily_tool_usage (user_id, day 'YYYY-MM-DD',
 *   tool, uses) — a NEW table, NOT the user_daily_usage.generations
 *   column: that column belongs to metadata generations, and sharing
 *   it would let metadata use eat these tools' quota. One row per
 *   (user, day, tool) also means a future tool needs no schema
 *   change — just a new tool key and an app_config row.
 * - "Today" is the Asia/Dhaka calendar date, matching the dashboard
 *   plan strip. A new day is a new row, so the count resets
 *   automatically at midnight.
 * - Everything degrades gracefully while supabase-tool-quotas.sql
 *   has not been run yet: a missing user_daily_tool_usage /
 *   app_config table means the usage is unknown (null), the action
 *   is NOT blocked on a guess, and no fake numbers are shown. The
 *   increment is a best-effort write — a failed increment never
 *   fails an action that already succeeded.
 *
 * Pattern mirrors src/lib/monthlyVideoLimit.ts (per-tool quota with
 * checkLimit + recordOne). checkLimit() and recordOne() are stable
 * callbacks that read everything they need through refs, so they are
 * safe to call from the tools' event handlers without stale closures.
 */

export const DEFAULT_TOOL_DAILY_LIMIT = 10;

export type ToolQuotaKind = "event-calendar" | "prompt-engineering";

/** app_config key holding the Free daily limit for each tool. */
const LIMIT_KEYS: Record<ToolQuotaKind, string> = {
  "event-calendar": "free_daily_event_calendar_limit",
  "prompt-engineering": "free_daily_prompt_limit",
};

/** Noun used in the counter and lock messages for each tool. */
export const TOOL_USE_NOUNS: Record<ToolQuotaKind, string> = {
  "event-calendar": "downloads",
  "prompt-engineering": "prompt generations",
};

/** Read the Free daily limit for one tool from app_config; 10 when unreadable. */
export async function getToolDailyLimit(
  supabase: SupabaseClient,
  tool: ToolQuotaKind,
): Promise<number> {
  return getAppConfigInt(supabase, LIMIT_KEYS[tool], DEFAULT_TOOL_DAILY_LIMIT);
}

/**
 * Today's use count for one user and one tool.
 * Returns null when the row/table cannot be read (unknown — never 0
 * by guess: 0 is returned only when the table answers "no row yet").
 */
export async function getTodayToolUsage(
  supabase: SupabaseClient,
  userId: string,
  tool: ToolQuotaKind,
  day: string = todayDhaka(),
): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from("user_daily_tool_usage")
      .select("uses")
      .eq("user_id", userId)
      .eq("day", day)
      .eq("tool", tool)
      .maybeSingle();
    if (error) return null;
    if (!data) return 0;
    return typeof data.uses === "number" ? data.uses : 0;
  } catch {
    return null;
  }
}

/**
 * Record ONE successful use for today. Called exactly once per
 * successful action, from the action handler — never from render or
 * an effect — so a re-render can never double-count. Read-then-write
 * on the (user_id, day, tool) primary key; if the insert loses a race
 * to a row created in between, it retries as an update. Returns false
 * when the table is missing / the write fails; the caller treats that
 * as "unknown", never as an action failure.
 */
export async function recordToolUse(
  supabase: SupabaseClient,
  userId: string,
  tool: ToolQuotaKind,
  day: string = todayDhaka(),
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("user_daily_tool_usage")
      .select("uses")
      .eq("user_id", userId)
      .eq("day", day)
      .eq("tool", tool)
      .maybeSingle();
    if (error) return false;
    if (data) {
      const { error: updateError } = await supabase
        .from("user_daily_tool_usage")
        .update({ uses: (data.uses || 0) + 1 })
        .eq("user_id", userId)
        .eq("day", day)
        .eq("tool", tool);
      return !updateError;
    }
    const { error: insertError } = await supabase
      .from("user_daily_tool_usage")
      .insert({ user_id: userId, day, tool, uses: 1 });
    if (!insertError) return true;
    // Lost a race: the row appeared between the read and the insert.
    const { data: retry } = await supabase
      .from("user_daily_tool_usage")
      .select("uses")
      .eq("user_id", userId)
      .eq("day", day)
      .eq("tool", tool)
      .maybeSingle();
    if (!retry) return false;
    const { error: retryError } = await supabase
      .from("user_daily_tool_usage")
      .update({ uses: (retry.uses || 0) + 1 })
      .eq("user_id", userId)
      .eq("day", day)
      .eq("tool", tool);
    return !retryError;
  } catch {
    return false;
  }
}

export type ToolDailyQuota = {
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
  /** Free daily limit from app_config (default 10). */
  limit: number;
  /** Today's uses, or null when unknown (table missing / no session). */
  used: number | null;
  /**
   * Fresh check from the DB: is another use allowed right now?
   * Paid/owner users and unknown usage always allow; Free users are
   * allowed only while used < limit. Returns the fresh count too.
   */
  checkLimit: () => Promise<{ allowed: boolean; used: number | null; limit: number }>;
  /** Re-read today's count from the DB. Returns the fresh count (null = unknown). */
  refreshUsage: () => Promise<number | null>;
  /** Record one successful use (no-op for paid/owner users). */
  recordOne: () => Promise<boolean>;
};

/**
 * Hook the two new tools use: loads the session user, their plan,
 * the configured daily limit and today's usage once on mount.
 * Paid users and the owner are never gated; Free users are gated
 * only when the usage row can actually be read.
 */
export function useToolDailyQuota(tool: ToolQuotaKind): ToolDailyQuota {
  const [userId, setUserId] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [planKnown, setPlanKnown] = useState(false);
  const [limit, setLimit] = useState<number>(DEFAULT_TOOL_DAILY_LIMIT);
  const [used, setUsed] = useState<number | null>(null);
  const userIdRef = useRef<string | null>(null);
  const isFreeRef = useRef(false);
  const limitRef = useRef<number>(DEFAULT_TOOL_DAILY_LIMIT);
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
      // plan_expires_at reads as 'Free' — the 10/day cap applies.
      const profile = await readPlanColumns(supabase, id);
      const planValue = profile ? getEffectivePlan(profile) || null : null;
      const [limitValue, usageValue] = await Promise.all([
        getToolDailyLimit(supabase, tool),
        getTodayToolUsage(supabase, id, tool, todayDhaka()),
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
    // `tool` is fixed per component instance; re-running on a tool
    // change would only matter if one component switched tools.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshUsage = useCallback(async (): Promise<number | null> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id) return usedRef.current;
    const fresh = await getTodayToolUsage(supabase, id, tool, todayDhaka());
    if (fresh !== null) setUsed(fresh);
    return fresh;
  }, [tool]);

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
    const fresh = await getTodayToolUsage(supabase, id, tool, todayDhaka());
    if (fresh !== null) setUsed(fresh);
    return { allowed: fresh === null || fresh < lim, used: fresh, limit: lim };
  }, [tool]);

  const recordOne = useCallback(async (): Promise<boolean> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id || !isFreeRef.current) return false;
    const ok = await recordToolUse(supabase, id, tool, todayDhaka());
    if (ok) setUsed((prev) => (prev === null ? 1 : prev + 1));
    return ok;
  }, [tool]);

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
