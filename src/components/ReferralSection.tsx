"use client";

import { useEffect, useState } from "react";
import {
  getSupabase,
  type ReferralCommission,
  type WithdrawalRequest,
} from "@/lib/supabase/client";
import { buildReferralLink } from "@/lib/referral";

/**
 * My Referral Link + Referral Earnings — dashboard section (Phase 3 + Phase 4).
 * Rendered on /dashboard ABOVE the PanelWorkspace, never as workspace
 * children. Serves every logged-in user with an active plan (Free or
 * paid, contributor or approved customer) — the dashboard is shared.
 * - Link / Copy / Share UI (Phase 3, unchanged): the user's own
 *   referral code + full link, with a Copy button (clipboard, with
 *   copied feedback) and a Share button that also copies the link.
 *   Stay-inside rule: NO outbound social-share links leaving the panel.
 * - Earnings (Phase 4): every number is computed client-side from the
 *   logged-in user's OWN rows only (every query filters by their id;
 *   RLS also limits each table to their own rows). No demo or fake
 *   data — unknown values show "—" and empty lists show an honest
 *   empty state. The code never inserts/updates commissions, ledger
 *   rows or withdrawals: commissions are credited only by the DB
 *   trigger on payments.status -> approved (supabase-referrals.sql).
 *   - Total Referral Clicks: referral_clicks where referrer_id = me.
 *   - Total Registered Referrals: referral_attributions where
 *     referrer_id = me.
 *   - Successful Paid Referrals: my referral_commissions rows with
 *     status != 'reversed' (one live commission per referee, so this
 *     counts referees whose first payment was approved). Falls back
 *     to attributions with status 'used' only when the commissions
 *     table cannot be read at all.
 *   - Total Commission Earned: sum of my commissions amount_bdt
 *     where status in ('available', 'paid').
 *   - Pending Commission: sum where status in ('pending', 'payable').
 *   - Available Balance: sum where status = 'available' MINUS the
 *     amounts locked in my withdrawal_requests with status in
 *     ('pending', 'approved'), floored at 0. Unknown when either
 *     side cannot be read (never guessed).
 *   - Total Withdrawn: sum of my withdrawal_requests amount_bdt
 *     where status = 'paid'.
 * - History lists show the user's own referral_commissions (newest
 *   first, latest 20) and withdrawal_requests (newest first, latest
 *   20). The referee is shown only as "Customer" — the referrer
 *   cannot read other users' profiles (profiles RLS: own row only),
 *   so no other user's email is ever displayed. The withdrawal FORM
 *   is Phase 5; this section shows history only.
 * - If the tables do not exist yet (supabase-referrals.sql not run),
 *   every query fails gracefully: stats show "—", lists show a plain
 *   note, the dashboard never crashes and no numbers are invented.
 */
export default function ReferralSection({
  userId,
  referralCode,
  referralColumnMissing,
}: {
  userId: string;
  referralCode: string | null;
  referralColumnMissing: boolean;
}) {
  const [clicks, setClicks] = useState<number | null>(null);
  const [referrals, setReferrals] = useState<number | null>(null);
  const [paidReferrals, setPaidReferrals] = useState<number | null>(null);
  const [totalEarned, setTotalEarned] = useState<number | null>(null);
  const [pendingCommission, setPendingCommission] = useState<number | null>(null);
  const [availableBalance, setAvailableBalance] = useState<number | null>(null);
  const [totalWithdrawn, setTotalWithdrawn] = useState<number | null>(null);
  /** null = not loaded / tables missing; [] = loaded, no rows yet. */
  const [commissions, setCommissions] = useState<ReferralCommission[] | null>(null);
  const [commissionsTotal, setCommissionsTotal] = useState<number | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[] | null>(null);
  const [withdrawalsTotal, setWithdrawalsTotal] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      // Each query settles on its own: one missing table must not
      // hide the numbers the other tables can still provide.
      const settle = <T,>(p: PromiseLike<T>): Promise<T | null> =>
        Promise.resolve(p).then(
          (v) => v,
          () => null,
        );
      const [clickRes, referralRes, usedRes, commissionRes, withdrawalRes] =
        await Promise.all([
          settle(
            supabase
              .from("referral_clicks")
              .select("id", { count: "exact", head: true })
              .eq("referrer_id", userId),
          ),
          settle(
            supabase
              .from("referral_attributions")
              .select("id", { count: "exact", head: true })
              .eq("referrer_id", userId),
          ),
          settle(
            supabase
              .from("referral_attributions")
              .select("id", { count: "exact", head: true })
              .eq("referrer_id", userId)
              .eq("status", "used"),
          ),
          settle(
            supabase
              .from("referral_commissions")
              .select(
                "id, referee_id, payment_id, amount_bdt, rate_percent, status, created_at",
                { count: "exact" },
              )
              .eq("referrer_id", userId)
              .order("created_at", { ascending: false })
              .limit(20),
          ),
          settle(
            supabase
              .from("withdrawal_requests")
              .select(
                "id, user_id, amount_bdt, bkash_number, status, admin_trx_id, requested_at, decided_at, paid_at, admin_note",
                { count: "exact" },
              )
              .eq("user_id", userId)
              .order("requested_at", { ascending: false })
              .limit(20),
          ),
        ]);
      if (cancelled) return;

      if (clickRes && !clickRes.error && typeof clickRes.count === "number")
        setClicks(clickRes.count);
      if (referralRes && !referralRes.error && typeof referralRes.count === "number")
        setReferrals(referralRes.count);

      // Commissions: parse first into locals — the available balance
      // below needs both the available sum and the locked withdrawals.
      let commissionsLoaded = false;
      let availableSum: number | null = null;
      if (
        commissionRes &&
        !commissionRes.error &&
        Array.isArray(commissionRes.data)
      ) {
        const rows = commissionRes.data as ReferralCommission[];
        commissionsLoaded = true;
        setCommissions(rows);
        if (typeof commissionRes.count === "number")
          setCommissionsTotal(commissionRes.count);
        const sum = (statuses: string[]) =>
          rows
            .filter((c) => statuses.includes(c.status))
            .reduce((total, c) => total + (c.amount_bdt || 0), 0);
        availableSum = sum(["available"]);
        setTotalEarned(availableSum + sum(["paid"]));
        setPendingCommission(sum(["pending", "payable"]));
        // One live (non-reversed) commission per referee.
        setPaidReferrals(rows.filter((c) => c.status !== "reversed").length);
      }

      // Fallback only when the commissions table could not be read at
      // all: attributions marked 'used' mean the referee's first
      // payment was approved (the trigger flips active -> used).
      if (
        !commissionsLoaded &&
        usedRes &&
        !usedRes.error &&
        typeof usedRes.count === "number"
      ) {
        setPaidReferrals(usedRes.count);
      }

      let locked: number | null = null;
      if (
        withdrawalRes &&
        !withdrawalRes.error &&
        Array.isArray(withdrawalRes.data)
      ) {
        const rows = withdrawalRes.data as WithdrawalRequest[];
        setWithdrawals(rows);
        if (typeof withdrawalRes.count === "number")
          setWithdrawalsTotal(withdrawalRes.count);
        locked = rows
          .filter((w) => w.status === "pending" || w.status === "approved")
          .reduce((total, w) => total + (w.amount_bdt || 0), 0);
        setTotalWithdrawn(
          rows
            .filter((w) => w.status === "paid")
            .reduce((total, w) => total + (w.amount_bdt || 0), 0),
        );
      }

      // Available = available commissions minus locked withdrawals,
      // floored at 0. Unknown when either side could not be read.
      if (availableSum !== null && locked !== null) {
        setAvailableBalance(Math.max(0, availableSum - locked));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const copyText = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Clipboard API unavailable (e.g. non-secure context) — fallback.
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        return true;
      } catch {
        return false;
      }
    }
  };

  const link = referralCode ? buildReferralLink(referralCode) : "";

  const onCopy = async () => {
    if (!link) return;
    if (await copyText(link)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  // Share stays inside the panel: it copies the link for the user to
  // paste anywhere — no outbound social-share link leaves the panel.
  const onShare = async () => {
    if (!link) return;
    if (await copyText(link)) {
      setShared(true);
      window.setTimeout(() => setShared(false), 2000);
    }
  };

  const money = (value: number | null) =>
    value === null ? "—" : `৳${value.toLocaleString("en-US")}`;
  const count = (value: number | null) =>
    value === null ? "—" : value.toLocaleString("en-US");

  return (
    <section aria-labelledby="referral-title" className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 id="referral-title" className="text-base font-bold text-navy">My Referral Link</h2>
      <p className="mt-1 text-sm text-slate-600">
        Share your link — when someone signs up through it, they are counted as your referral.
      </p>
      {referralColumnMissing || !referralCode ? (
        <p className="mt-4 rounded-md bg-bg px-3 py-2 text-sm text-slate-600">
          Referral codes activate after the database update — your referral link will appear here then.
        </p>
      ) : (
        <>
          <p className="mt-4 text-sm text-slate-600">
            Your referral code: <strong className="text-navy">{referralCode}</strong>
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={link}
              aria-label="Your referral link"
              onFocus={(e) => e.target.select()}
              className="w-full flex-1 rounded-lg border border-slate-300 bg-bg px-3 py-2 text-sm text-slate-700"
            />
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={onCopy}
                className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark"
              >
                {copied ? "Copied ✓" : "Copy"}
              </button>
              <button
                type="button"
                onClick={onShare}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
              >
                {shared ? "Link copied — paste it anywhere ✓" : "Share"}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Referral earnings (Phase 4) — real DB rows only, "—" when unknown. */}
      <h3 className="mt-6 text-sm font-bold text-navy">Referral Earnings</h3>
      <p className="mt-1 text-sm text-slate-600">
        You earn 20% of each referred customer&apos;s first approved payment. All amounts are in taka (৳).
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Stat label="Total Referral Clicks" value={count(clicks)} />
        <Stat label="Total Registered Referrals" value={count(referrals)} />
        <Stat label="Successful Paid Referrals" value={count(paidReferrals)} />
        <Stat label="Total Commission Earned" value={money(totalEarned)} />
        <Stat label="Pending Commission" value={money(pendingCommission)} />
        <Stat label="Available Balance" value={money(availableBalance)} />
        <Stat label="Total Withdrawn" value={money(totalWithdrawn)} />
      </div>
      {referralCode && clicks === 0 && referrals === 0 && (
        <p className="mt-2 text-sm text-slate-600">No referrals yet.</p>
      )}
      {referralCode && (clicks === null || referrals === null) && (
        <p className="mt-2 text-sm text-slate-600">Referral counts will appear here once the database update is live.</p>
      )}
      {commissions === null && withdrawals === null && (
        <p className="mt-2 text-sm text-slate-600">Earnings will appear here once the database update is live.</p>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-bold text-navy">Commission History</h3>
          {commissions === null ? (
            <p className="mt-2 text-sm text-slate-600">Commission history will appear here once the database update is live.</p>
          ) : commissions.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No commissions yet</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {commissions.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-bg px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy">
                      ৳{(c.amount_bdt || 0).toLocaleString("en-US")}{" "}
                      <span className="font-normal text-slate-600">
                        · Customer · {c.rate_percent}%
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">{formatDate(c.created_at)}</p>
                  </div>
                  <StatusPill status={c.status} />
                </li>
              ))}
            </ul>
          )}
          {commissions !== null &&
            commissionsTotal !== null &&
            commissionsTotal > commissions.length && (
              <p className="mt-2 text-xs text-slate-500">
                Showing the latest {commissions.length} of {commissionsTotal} commissions.
              </p>
            )}
        </div>

        <div>
          <h3 className="text-sm font-bold text-navy">Withdrawal History</h3>
          {withdrawals === null ? (
            <p className="mt-2 text-sm text-slate-600">Withdrawal history will appear here once the database update is live.</p>
          ) : withdrawals.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No withdrawal requests yet</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {withdrawals.map((w) => (
                <li
                  key={w.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-bg px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy">
                      ৳{(w.amount_bdt || 0).toLocaleString("en-US")}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(w.requested_at)}
                      {w.status === "paid" && w.admin_trx_id
                        ? ` · Trx: ${w.admin_trx_id}`
                        : ""}
                    </p>
                  </div>
                  <StatusPill status={w.status} />
                </li>
              ))}
            </ul>
          )}
          {withdrawals !== null &&
            withdrawalsTotal !== null &&
            withdrawalsTotal > withdrawals.length && (
              <p className="mt-2 text-xs text-slate-500">
                Showing the latest {withdrawals.length} of {withdrawalsTotal} withdrawal requests.
              </p>
            )}
          <p className="mt-2 text-xs text-slate-500">
            The withdrawal request form comes in a later update — this section shows your history only.
          </p>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-bg px-3 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-navy">{value}</p>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    available: "border-cyan/40 bg-cyan/10 text-cyan-dark",
    paid: "border-green-200 bg-green-50 text-green-700",
    approved: "border-green-200 bg-green-50 text-green-700",
    pending: "border-amber-200 bg-amber-50 text-amber-700",
    payable: "border-amber-200 bg-amber-50 text-amber-700",
    rejected: "border-red-200 bg-red-50 text-red-700",
    reversed: "border-slate-200 bg-slate-100 text-slate-500",
  };
  const style = styles[status] || "border-slate-200 bg-slate-100 text-slate-500";
  return (
    <span
      className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${style}`}
    >
      {status}
    </span>
  );
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
