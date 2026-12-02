"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Referral Leaderboard — read-only top-referrers list on the dashboard.
 *
 * Ranked by count of successful paid referrals: one live (non-reversed)
 * referral_commissions row per referee, so the count is the number of
 * referees whose first payment was approved. Only a referrer's display
 * name or referral code is ever shown — never emails or private data.
 *
 * RLS limits what this can show (supabase-referrals.sql):
 * - referral_commissions: each user reads ONLY their own rows
 *   (auth.uid() = referrer_id); only the owner
 *   (teamitcenter26@gmail.com) reads all rows.
 * - profiles: each user reads only their own row; only the owner reads
 *   all rows (supabase-admin.sql).
 * So the full board is readable ONLY for the owner. For every other
 * signed-in user the component shows only their own successful paid
 * referral count, with an honest note that the full board is
 * admin-only — it never invents other referrers' numbers. No new
 * tables, no SQL, no writes; commission rules and payout logic are
 * untouched.
 * If the referral tables do not exist yet (supabase-referrals.sql not
 * run), every read fails gracefully and the section shows a plain
 * note instead of crashing or inventing data.
 */

const TOP_N = 10;
/** Supabase returns at most 1000 rows per request; page through them. */
const PAGE_SIZE = 1000;

type LeaderboardEntry = {
  referrerId: string;
  paidReferrals: number;
  /** Display name (profiles.full_name) or referral code — never an email. */
  display: string;
  isMe: boolean;
};

export default function ReferralLeaderboard({
  userId,
  isOwner,
}: {
  userId: string;
  isOwner: boolean;
}) {
  /** null = not loaded / tables unreadable; [] = loaded, no paid referrals yet. */
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  /** The signed-in user's own successful paid referral count (readable for everyone). */
  const [myCount, setMyCount] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let cancelled = false;

    (async () => {
      // Own commissions are readable for every user — this is the
      // one number the leaderboard can always show honestly.
      const { data: mine, error: mineError } = await supabase
        .from("referral_commissions")
        .select("status")
        .eq("referrer_id", userId);
      if (cancelled) return;
      if (mineError || !Array.isArray(mine)) {
        // Tables missing (SQL not run) or unreadable: nothing is
        // known — leave both states null so the UI says so.
        return;
      }
      const myPaid = (mine as { status: string }[]).filter(
        (c) => c.status !== "reversed",
      ).length;
      setMyCount(myPaid);

      if (!isOwner) {
        // Non-owners cannot read other referrers' rows under RLS, so
        // there is no fair ranking to build from here. entries stays
        // null and the UI shows only the user's own count + the note.
        return;
      }

      // Owner path: read every commission row, count live ones per
      // referrer. Paginate because one request returns at most 1000.
      const counts = new Map<string, number>();
      let from = 0;
      for (;;) {
        const { data, error } = await supabase
          .from("referral_commissions")
          .select("referrer_id, status")
          .range(from, from + PAGE_SIZE - 1);
        if (error || !Array.isArray(data)) break;
        for (const row of data as { referrer_id: string; status: string }[]) {
          if (row.status !== "reversed") {
            counts.set(row.referrer_id, (counts.get(row.referrer_id) || 0) + 1);
          }
        }
        if (data.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }
      if (cancelled) return;

      const ranked = [...counts.entries()]
        .map(([referrerId, paidReferrals]) => ({ referrerId, paidReferrals }))
        .sort((a, b) => b.paidReferrals - a.paidReferrals)
        .slice(0, TOP_N);
      if (ranked.length === 0) {
        setEntries([]);
        return;
      }

      // Resolve display names. The owner can read all profile rows
      // (supabase-admin.sql); if that read fails, fall back to a
      // neutral label so no email or private data ever leaks in.
      const ids = ranked.map((r) => r.referrerId);
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, referral_code")
        .in("id", ids);
      if (cancelled) return;
      const byId = new Map<string, { full_name: string | null; referral_code: string | null }>();
      if (!profilesError && Array.isArray(profiles)) {
        for (const p of profiles as {
          id: string;
          full_name: string | null;
          referral_code: string | null;
        }[]) {
          byId.set(p.id, p);
        }
      }
      setEntries(
        ranked.map(({ referrerId, paidReferrals }) => {
          const profile = byId.get(referrerId);
          const name = profile?.full_name?.trim();
          const code = profile?.referral_code?.trim();
          return {
            referrerId,
            paidReferrals,
            display:
              name || (code ? `Referrer ${code}` : `Referrer ${referrerId.slice(0, 8)}`),
            isMe: referrerId === userId,
          };
        }),
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, isOwner]);

  return (
    <div className="mt-6 border-t border-slate-200 pt-6">
      <h3 className="text-sm font-bold text-navy">Top Referrers</h3>
      <p className="mt-1 text-sm text-slate-600">
        Ranked by successful paid referrals — referees whose first payment was approved.
      </p>

      {myCount === null && entries === null ? (
        <p className="mt-2 text-sm text-slate-600">
          The leaderboard will appear here once the database update is live.
        </p>
      ) : !isOwner ? (
        <>
          <p className="mt-3 text-sm text-slate-700">
            Your successful paid referrals:{" "}
            <strong className="text-navy">{myCount ?? "—"}</strong>
          </p>
          <p className="mt-2 text-sm text-slate-600">
            The full leaderboard is visible to the admin only — referral earnings are
            private, so each contributor can see only their own referrals.
          </p>
        </>
      ) : entries === null ? (
        <p className="mt-2 text-sm text-slate-600">Loading the leaderboard…</p>
      ) : entries.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No successful paid referrals yet.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {entries.map((entry, index) => (
            <li
              key={entry.referrerId}
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                entry.isMe
                  ? "border-cyan/40 bg-cyan/10"
                  : "border-slate-200 bg-bg"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${
                    index === 0
                      ? "bg-navy"
                      : index === 1
                        ? "bg-cyan"
                        : index === 2
                          ? "bg-navyDark"
                          : "bg-slate-400"
                  }`}
                >
                  {index + 1}
                </span>
                <p className="truncate text-sm font-semibold text-navy">
                  {entry.display}
                  {entry.isMe && (
                    <span className="ml-2 rounded-full bg-cyan px-2 py-0.5 text-xs font-bold text-white">
                      You
                    </span>
                  )}
                </p>
              </div>
              <p className="shrink-0 text-sm text-slate-600">
                <strong className="text-navy">{entry.paidReferrals}</strong>{" "}
                {entry.paidReferrals === 1 ? "referral" : "referrals"}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
