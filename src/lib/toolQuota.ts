import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";
import { getPricingEnabled } from "@/lib/pricingToggle";
import { checkQuotaRpc, getAppConfigInt, recordQuotaUseRpc, todayDhaka } from "@/lib/dailyLimit";

/**
 * Free-plan DAILY quota for the newer tools (owner, 2026-12-02;
 * limits owner-updated 2026-12-06):
 * Event Calendar (10 downloads/day), Prompt Engineering
 * (50 prompt generations/day, owner 2026-12-06 — was 10/day, and
 * NOT Unlimited: the pricing card's "Unlimited Prompt Engine" copy
 * was wrong) and Image to Prompt (50 image prompts per day, owner
 * 2026-12-06 — was 10/day; its own counter, separate from the
 * Metadata Generator counter, H3 fix). PricingCard already promises
 * these limits on the Free card; this module enforces them.
 *
 * - FREE plan: per-tool uses per Asia/Dhaka calendar day (see
 *   DEFAULT_TOOL_LIMITS below), then the action locks until
 *   tomorrow (or until they buy a paid plan).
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
 *   `free_daily_event_calendar_limit` / `free_daily_prompt_limit` /
 *   `free_daily_image_to_prompt_limit` (per-tool default when the row
 *   or the table cannot be read — see DEFAULT_TOOL_LIMITS). The count
 *   lives in public.user_daily_tool_usage (user_id, day 'YYYY-MM-DD',
 *   tool, uses) — a NEW table, NOT the user_daily_usage.generations
 *   column: that column belongs to metadata generations, and sharing
 *   it would let metadata use eat these tools' quota. One row per
 *   (user, day, tool) also means a future tool needs no schema
 *   change — just a new tool key and an app_config row.
 * - "Today" is the Asia/Dhaka calendar date, matching the dashboard
 *   plan strip. A new day is a new row, so the count resets
 *   automatically at midnight.
 * - N3 FIX (2026-12-02, supabase-quota-enforcement.sql): the counter
 *   is NO LONGER written from the browser. The only write path is the
 *   SECURITY DEFINER RPC record_quota_use() (atomic +1, refused at the
 *   limit, never resettable by the user), and the gate reads through
 *   the SECURITY DEFINER RPC check_quota(). If an RPC errors or is
 *   missing, a Free user is BLOCKED (fail closed) — never let through
 *   on a guess. That is why supabase-quota-enforcement.sql must run
 *   live BEFORE the code that calls these RPCs is deployed.
 * - Reads (today's count for display) still go through the plain
 *   SELECT on the user's own row, which the RLS policy still allows.
 *
 * Pattern mirrors src/lib/monthlyVideoLimit.ts (per-tool quota with
 * checkLimit + recordOne). checkLimit() and recordOne() are stable
 * callbacks that read everything they need through refs, so they are
 * safe to call from the tools' event handlers without stale closures.
 */

export const DEFAULT_TOOL_DAILY_LIMIT = 10;

/**
 * Per-tool fallback limit when the app_config row cannot be read
 * (owner, 2026-12-06: Prompt Engineering and Image to Prompt are
 * 50/day for Free; Event Calendar stays 10/day). The server-side
 * check_quota/record_quota_use RPCs read the same keys from
 * app_config (default 10 when the row is missing) — so the matching
 * SQL (supabase-prompt-image-to-prompt-daily-50.sql) must run live
 * BEFORE code with these defaults goes live, or the display would
 * say 50 while the server still enforces 10.
 */
const DEFAULT_TOOL_LIMITS: Record<ToolQuotaKind, number> = {
  "event-calendar": 10,
  "prompt-engineering": 50,
  "image-to-prompt": 50,
};

export type ToolQuotaKind = "event-calendar" | "prompt-engineering" | "image-to-prompt";

/** app_config key holding the Free daily limit for each tool. */
const LIMIT_KEYS: Record<ToolQuotaKind, string> = {
  "event-calendar": "free_daily_event_calendar_limit",
  "prompt-engineering": "free_daily_prompt_limit",
  "image-to-prompt": "free_daily_image_to_prompt_limit",
};

/** Noun used in the counter and lock messages for each tool. */
export const TOOL_USE_NOUNS: Record<ToolQuotaKind, string> = {
  "event-calendar": "downloads",
  "prompt-engineering": "prompt generations",
  "image-to-prompt": "image prompts",
};

/** Read the Free daily limit for one tool from app_config; the per-tool default when unreadable. */
export async function getToolDailyLimit(
  supabase: SupabaseClient,
  tool: ToolQuotaKind,
): Promise<number> {
  return getAppConfigInt(supabase, LIMIT_KEYS[tool], DEFAULT_TOOL_LIMITS[tool]);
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
 * an effect — so a re-render can never double-count.
 * N3 FIX: the count goes through the SECURITY DEFINER RPC
 * record_quota_use(tool) — the browser no longer writes the counter
 * table at all. The `day` argument is kept for callers but ignored:
 * the RPC computes the Asia/Dhaka day server-side.
 * Returns { ok, used } — used is the fresh server count. ok = false
 * when the RPC refuses (already at the limit) or fails; the caller
 * treats that as "count did not move", never as an action failure.
 */
export async function recordToolUse(
  supabase: SupabaseClient,
  userId: string,
  tool: ToolQuotaKind,
  day: string = todayDhaka(),
): Promise<{ ok: boolean; used: number | null }> {
  void userId;
  void day;
  return recordQuotaUseRpc(supabase, tool);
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
  /** Free daily limit from app_config (per-tool default). */
  limit: number;
  /** Today's uses, or null when unknown (table missing / no session). */
  used: number | null;
  /**
   * Fresh server-side check: is another use allowed right now?
   * Paid/owner users always allow. FAIL CLOSED (N3): when the
   * server-side check cannot be read, a Free user is NOT allowed.
   * Returns the fresh count too.
   */
  checkLimit: () => Promise<{ allowed: boolean; used: number | null; limit: number }>;
  /** Re-read today's count from the DB. Returns the fresh count (null = unknown). */
  refreshUsage: () => Promise<number | null>;
  /** Record one successful use (no-op for paid/owner users). */
  recordOne: () => Promise<boolean>;
};

/**
 * Hook the newer tools use: loads the session user, their plan,
 * the configured daily limit and today's usage once on mount.
 * Paid users and the owner are never gated; Free users are gated
 * only when the usage row can actually be read.
 */
export function useToolDailyQuota(tool: ToolQuotaKind): ToolDailyQuota {
  const [userId, setUserId] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [planKnown, setPlanKnown] = useState(false);
  const [limit, setLimit] = useState<number>(DEFAULT_TOOL_LIMITS[tool]);
  const [used, setUsed] = useState<number | null>(null);
  const [pricingEnabled, setPricingEnabled] = useState<boolean | null>(null);
  const userIdRef = useRef<string | null>(null);
  const isFreeRef = useRef(false);
  const limitRef = useRef<number>(DEFAULT_TOOL_LIMITS[tool]);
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
      // plan_expires_at reads as 'Free' — the per-tool daily cap applies.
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
    // N3 fail-closed: a missing/erroring server check blocks a Free
    // user instead of letting the action through on a guess.
    const result = await checkQuotaRpc(supabase, tool);
    if (result === null) {
      return { allowed: false, used: usedRef.current, limit: lim };
    }
    if (result.used !== null) setUsed(result.used);
    return { allowed: result.allowed, used: result.used, limit: result.limit };
  }, [tool]);

  const recordOne = useCallback(async (): Promise<boolean> => {
    const supabase = getSupabase();
    const id = userIdRef.current;
    if (!supabase || !id || !isFreeRef.current) return false;
    const result = await recordToolUse(supabase, id, tool, todayDhaka());
    if (result.ok && result.used !== null) setUsed(result.used);
    return result.ok;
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
