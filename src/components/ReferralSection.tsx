"use client";

import { useEffect, useState } from "react";
import { getSupabase, type ReferralCommission, type WithdrawalRequest } from "@/lib/supabase/client";
import ReferralLeaderboard from "@/components/ReferralLeaderboard";
import { buildReferralLink } from "@/lib/referral";
import { useLanguage } from "@/lib/language";
import {
  DEFAULT_MIN_WITHDRAWAL_BDT,
  getAppConfigInt,
  isValidBkashNumber,
} from "@/lib/dailyLimit";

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
 *   so no other user's email is ever displayed.
 * - Withdrawal form (Phase 5): the user's saved bKash number
 *   (profiles.bkash_number, editable here), their Available Balance
 *   (same computation as above), an amount and a Submit button. The
 *   minimum comes from app_config min_withdrawal_bdt (default 500).
 *   On submit the balance is re-read fresh from the DB immediately
 *   before the insert, so a double-click cannot create two requests
 *   that together exceed the balance; the button is disabled while
 *   submitting. Exactly ONE withdrawal_requests row is inserted
 *   (status 'pending', user_id = the signed-in user's own id).
 *   Approval / payment is admin-only (Phase 6) — the client never
 *   writes status 'approved' or 'paid', and never inserts a request
 *   for another user. A paid request shows its admin_trx_id in the
 *   history list.
 * - If the tables do not exist yet (supabase-referrals.sql not run),
 *   every query fails gracefully: stats show "—", lists show a plain
 *   note, the dashboard never crashes and no numbers are invented.
 */
export default function ReferralSection({
  userId,
  referralCode,
  referralColumnMissing,
  bkashNumber,
  referralSuspended,
  isOwner,
}: {
  userId: string;
  referralCode: string | null;
  referralColumnMissing: boolean;
  /** Saved payout number (profiles.bkash_number). Null until the DB update is run / none saved yet. */
  bkashNumber: string | null;
  /** True when the owner suspended this user's referral benefits (Phase 6): the link is hidden and no new commissions are earned. */
  referralSuspended?: boolean | null;
  /** True when the signed-in user is the owner — only the owner can read every referrer's rows, so only they see the full leaderboard. */
  isOwner?: boolean;
}) {
  const { t } = useLanguage();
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
  /** Collapse/expand the whole referral box (owner, 2026-11-30): "My Referral Link" is a bold toggle — click to open, click again to hide. Open by default. */
  const [open, setOpen] = useState(true);

  // ---- Phase 5: bKash withdrawal form ----
  /** Minimum withdrawal in taka, from app_config (default 500). */
  const [minWithdrawal, setMinWithdrawal] = useState(DEFAULT_MIN_WITHDRAWAL_BDT);
  /** Saved payout number; starts from the profile prop. */
  const [savedBkash, setSavedBkash] = useState<string | null>(bkashNumber);
  const [editingBkash, setEditingBkash] = useState(false);
  const [bkashDraft, setBkashDraft] = useState("");
  const [bkashSaving, setBkashSaving] = useState(false);
  const [bkashNote, setBkashNote] = useState("");
  const [bkashError, setBkashError] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  useEffect(() => {
    setSavedBkash(bkashNumber);
  }, [bkashNumber]);

  // Minimum withdrawal from app_config; default 500 when unreadable.
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let cancelled = false;
    void getAppConfigInt(supabase, "min_withdrawal_bdt", DEFAULT_MIN_WITHDRAWAL_BDT).then(
      (v) => {
        if (!cancelled) setMinWithdrawal(v);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  /** Fresh available balance, re-read from the DB (all rows, not the
      display-limited 20): available commissions minus locked
      (pending/approved) withdrawals, floored at 0. Null when either
      side cannot be read. */
  const readFreshAvailable = async (): Promise<number | null> => {
    const supabase = getSupabase();
    if (!supabase) return null;
    const [cRes, wRes] = await Promise.all([
      supabase
        .from("referral_commissions")
        .select("amount_bdt, status")
        .eq("referrer_id", userId),
      supabase
        .from("withdrawal_requests")
        .select("amount_bdt, status")
        .eq("user_id", userId),
    ]);
    if (cRes.error || wRes.error || !Array.isArray(cRes.data) || !Array.isArray(wRes.data))
      return null;
    const availableSum = (cRes.data as { amount_bdt: number; status: string }[])
      .filter((c) => c.status === "available")
      .reduce((total, c) => total + (c.amount_bdt || 0), 0);
    const locked = (wRes.data as { amount_bdt: number; status: string }[])
      .filter((w) => w.status === "pending" || w.status === "approved")
      .reduce((total, w) => total + (w.amount_bdt || 0), 0);
    return Math.max(0, availableSum - locked);
  };

  const saveBkash = async () => {
    setBkashError("");
    setBkashNote("");
    const cleaned = bkashDraft.replace(/[\s-]/g, "");
    if (!isValidBkashNumber(cleaned)) {
      setBkashError(t("dash.bkashInvalid"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase || !userId) {
      setBkashError(t("dash.couldNotConnect"));
      return;
    }
    setBkashSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ bkash_number: cleaned })
      .eq("id", userId);
    setBkashSaving(false);
    if (error) {
      setBkashError(error.message);
      return;
    }
    setSavedBkash(cleaned);
    setEditingBkash(false);
    setBkashNote(t("dash.bkashUpdated"));
  };

  const submitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError("");
    setFormSuccess("");
    const supabase = getSupabase();
    if (!supabase || !userId) {
      setFormError(t("dash.couldNotConnect"));
      return;
    }
    if (!savedBkash) {
      setFormError(t("dash.addBkashFirst"));
      return;
    }
    if (!isValidBkashNumber(savedBkash)) {
      setFormError(t("dash.bkashInvalidSaved"));
      return;
    }
    const amount = Math.floor(Number(amountInput));
    if (!Number.isFinite(amount) || amount < minWithdrawal) {
      setFormError(t("dash.minWithdrawal", { min: minWithdrawal.toLocaleString("en-US") }));
      return;
    }
    // First-pass checks against the displayed balance (fast feedback).
    if (availableBalance === null) {
      setFormError(t("dash.balanceUnknown"));
      return;
    }
    if (availableBalance < minWithdrawal) {
      setFormError(
        t("dash.balanceBelowMin", { balance: availableBalance.toLocaleString("en-US"), min: minWithdrawal.toLocaleString("en-US") }),
      );
      return;
    }
    if (amount > availableBalance) {
      setFormError(t("dash.amountOverBalance"));
      return;
    }
    setSubmitting(true);
    try {
      // Re-check the balance immediately before the insert, so a
      // double-click (or a second tab) cannot create two requests
      // that together exceed the balance.
      const freshAvailable = await readFreshAvailable();
      if (freshAvailable === null) {
        setFormError(t("dash.balanceCheckFailed"));
        return;
      }
      setAvailableBalance(freshAvailable);
      if (freshAvailable < minWithdrawal) {
        setFormError(
          t("dash.balanceBelowMin", { balance: freshAvailable.toLocaleString("en-US"), min: minWithdrawal.toLocaleString("en-US") }),
        );
        return;
      }
      if (amount > freshAvailable) {
        setFormError(t("dash.balanceChanged"));
        return;
      }
      // The database recomputes the balance and refuses
      // over-amount requests (audit 2026-12-17, M3): the RPC is
      // the only way in; direct inserts are revoked.
      const { data: rpcData, error: rpcError } = await supabase.rpc("request_withdrawal", {
        p_amount_bdt: amount,
        p_bkash_number: savedBkash,
      });
      const result = rpcData as { ok?: boolean; id?: string; reason?: string } | null;
      if (rpcError || !result?.ok || !result.id) {
        setFormError(
          result?.reason === "insufficient_balance"
            ? t("dash.balanceChanged")
            : rpcError?.message || t("dash.withdrawalSubmitFailed"),
        );
        return;
      }
      const { data, error } = await supabase
        .from("withdrawal_requests")
        .select(
          "id, user_id, amount_bdt, bkash_number, status, admin_trx_id, requested_at, decided_at, paid_at, admin_note",
        )
        .eq("id", result.id)
        .single();
      if (error || !data) {
        setFormError(error?.message || t("dash.withdrawalSubmitFailed"));
        return;
      }
      const row = data as WithdrawalRequest;
      setWithdrawals((prev) => (prev === null ? [row] : [row, ...prev]));
      setWithdrawalsTotal((prev) => (prev === null ? 1 : prev + 1));
      setAvailableBalance(freshAvailable - amount);
      setAmountInput("");
      setFormSuccess(
        t("dash.withdrawalSubmitted", { amount: amount.toLocaleString("en-US") }),
      );
    } finally {
      setSubmitting(false);
    }
  };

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
      <button
        type="button"
        id="referral-title"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left text-lg font-extrabold text-navy"
      >
        <span>{t("dash.referralTitle")}</span>
        <span aria-hidden="true">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
      <>
      <p className="mt-1 text-sm text-slate-600">
        {t("dash.referralIntro")}
      </p>
      {referralSuspended ? (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {t("dash.referralSuspended")}
        </p>
      ) : referralColumnMissing || !referralCode ? (
        <p className="mt-4 rounded-md bg-bg px-3 py-2 text-sm text-slate-600">
          {t("dash.referralNotReady")}
        </p>
      ) : (
        <>
          <p className="mt-4 text-sm text-slate-600">
            {t("dash.yourReferralCodeBefore")}<strong className="text-navy">{referralCode}</strong>
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={link}
              aria-label={t("dash.referralLinkLabel")}
              onFocus={(e) => e.target.select()}
              className="w-full flex-1 rounded-lg border border-slate-300 bg-bg px-3 py-2 text-sm text-slate-700"
            />
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={onCopy}
                className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark"
              >
                {copied ? t("dash.copied") : t("dash.copy")}
              </button>
              <button
                type="button"
                onClick={onShare}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
              >
                {shared ? t("dash.linkCopiedShare") : t("dash.share")}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Referral earnings (Phase 4) — real DB rows only, "—" when unknown. */}
      <h3 className="mt-6 text-sm font-bold text-navy">{t("dash.referralEarnings")}</h3>
      <p className="mt-1 text-sm text-slate-600">
        {t("dash.referralEarningsDesc")}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Stat label={t("dash.statClicks")} value={count(clicks)} />
        <Stat label={t("dash.statRegistered")} value={count(referrals)} />
        <Stat label={t("dash.statPaid")} value={count(paidReferrals)} />
        <Stat label={t("dash.statEarned")} value={money(totalEarned)} />
        <Stat label={t("dash.statPending")} value={money(pendingCommission)} />
        <Stat label={t("dash.statAvailable")} value={money(availableBalance)} />
        <Stat label={t("dash.statWithdrawn")} value={money(totalWithdrawn)} />
      </div>
      {referralCode && clicks === 0 && referrals === 0 && (
        <p className="mt-2 text-sm text-slate-600">{t("dash.noReferralsYet")}</p>
      )}
      {referralCode && (clicks === null || referrals === null) && (
        <p className="mt-2 text-sm text-slate-600">{t("dash.referralCountsPending")}</p>
      )}
      {commissions === null && withdrawals === null && (
        <p className="mt-2 text-sm text-slate-600">{t("dash.earningsPending")}</p>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-bold text-navy">{t("dash.commissionHistory")}</h3>
          {commissions === null ? (
            <p className="mt-2 text-sm text-slate-600">{t("dash.commissionHistoryPending")}</p>
          ) : commissions.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">{t("dash.noCommissionsYet")}</p>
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
                        · {t("dash.customer")} · {c.rate_percent}%
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">{formatDate(c.created_at)}</p>
                  </div>
                  <StatusPill status={c.status} t={t} />
                </li>
              ))}
            </ul>
          )}
          {commissions !== null &&
            commissionsTotal !== null &&
            commissionsTotal > commissions.length && (
              <p className="mt-2 text-xs text-slate-500">
                {t("dash.showingCommissions", { shown: commissions.length, total: commissionsTotal })}
              </p>
            )}
        </div>

        <div>
          <h3 className="text-sm font-bold text-navy">{t("dash.withdrawalHistory")}</h3>
          {withdrawals === null ? (
            <p className="mt-2 text-sm text-slate-600">{t("dash.withdrawalHistoryPending")}</p>
          ) : withdrawals.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">{t("dash.noWithdrawalsYet")}</p>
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
                  <StatusPill status={w.status} t={t} />
                </li>
              ))}
            </ul>
          )}
          {withdrawals !== null &&
            withdrawalsTotal !== null &&
            withdrawalsTotal > withdrawals.length && (
              <p className="mt-2 text-xs text-slate-500">
                {t("dash.showingWithdrawals", { shown: withdrawals.length, total: withdrawalsTotal })}
              </p>
            )}
        </div>
      </div>

      {/* Top Referrers leaderboard — read-only; the full board is
          readable only for the owner (RLS), everyone else sees only
          their own count. See ReferralLeaderboard.tsx. */}
      <ReferralLeaderboard userId={userId} isOwner={isOwner ?? false} />

      {/* Withdrawal request form (Phase 5). Payouts go to the bKash
          number below; the admin verifies the number and pays
          manually — there is no automatic bKash payment. */}
      <div className="mt-6 border-t border-slate-200 pt-6">
        <h3 className="text-sm font-bold text-navy">{t("dash.requestWithdrawal")}</h3>
        <p className="mt-1 text-sm text-slate-600">
          {t("dash.withdrawalIntroBefore")}
          <strong className="text-navy">{money(availableBalance)}</strong>
          {t("dash.withdrawalIntroAfter", { min: minWithdrawal.toLocaleString("en-US") })}
        </p>

        <div className="mt-3">
          <p className="text-sm font-semibold text-navy">{t("dash.bkashNumber")}</p>
          {editingBkash ? (
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="tel"
                inputMode="numeric"
                value={bkashDraft}
                onChange={(e) => setBkashDraft(e.target.value)}
                placeholder="017XXXXXXXX"
                aria-label={t("dash.bkashNumber")}
                className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:max-w-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void saveBkash()}
                  disabled={bkashSaving}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-40"
                >
                  {bkashSaving ? t("dash.saving") : t("dash.save")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingBkash(false);
                    setBkashError("");
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                >
                  {t("dash.cancel")}
                </button>
              </div>
            </div>
          ) : savedBkash ? (
            <p className="mt-2 text-sm text-slate-700">
              {savedBkash}{" "}
              <button
                type="button"
                onClick={() => {
                  setBkashDraft(savedBkash);
                  setBkashError("");
                  setBkashNote("");
                  setEditingBkash(true);
                }}
                className="font-semibold text-cyan-dark hover:underline"
              >
                {t("dash.edit")}
              </button>
            </p>
          ) : (
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="tel"
                inputMode="numeric"
                value={bkashDraft}
                onChange={(e) => setBkashDraft(e.target.value)}
                placeholder="017XXXXXXXX"
                aria-label={t("dash.bkashNumber")}
                className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:max-w-xs"
              />
              <button
                type="button"
                onClick={() => void saveBkash()}
                disabled={bkashSaving}
                className="shrink-0 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-40"
              >
                {bkashSaving ? t("dash.saving") : t("dash.saveBkash")}
              </button>
            </div>
          )}
          {bkashError && <p className="mt-2 text-sm font-medium text-red-600">{bkashError}</p>}
          {bkashNote && <p className="mt-2 text-sm text-slate-600">{bkashNote}</p>}
        </div>

        <form onSubmit={(e) => void submitWithdrawal(e)} className="mt-4">
          <label htmlFor="withdrawal-amount" className="text-sm font-semibold text-navy">
            {t("dash.amountLabel")}
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id="withdrawal-amount"
              type="number"
              min={minWithdrawal}
              step={1}
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder={t("dash.amountPlaceholder", { min: minWithdrawal })}
              className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:max-w-xs"
            />
            <button
              type="submit"
              disabled={
                submitting ||
                !savedBkash ||
                availableBalance === null ||
                availableBalance < minWithdrawal
              }
              className="shrink-0 rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-40"
            >
              {submitting ? t("dash.submitting") : t("dash.submitWithdrawal")}
            </button>
          </div>
          {availableBalance !== null && availableBalance < minWithdrawal && (
            <p className="mt-2 text-sm text-slate-600">
              {t("dash.balanceBelowMinNote", { min: minWithdrawal.toLocaleString("en-US") })}
            </p>
          )}
          {availableBalance === null && (
            <p className="mt-2 text-sm text-slate-600">
              {t("dash.balancePendingNote")}
            </p>
          )}
          {formError && <p className="mt-2 text-sm font-medium text-red-600">{formError}</p>}
          {formSuccess && <p className="mt-2 text-sm font-medium text-green-700">{formSuccess}</p>}
        </form>
      </div>
      </>
      )}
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

function StatusPill({ status, t }: { status: string; t: (key: string) => string }) {
  const styles: Record<string, string> = {
    available: "border-cyan/40 bg-cyan/10 text-cyan-dark",
    paid: "border-green-200 bg-green-50 text-green-700",
    approved: "border-green-200 bg-green-50 text-green-700",
    pending: "border-amber-200 bg-amber-50 text-amber-700",
    payable: "border-amber-200 bg-amber-50 text-amber-700",
    rejected: "border-red-200 bg-red-50 text-red-700",
    reversed: "border-slate-200 bg-slate-100 text-slate-500",
  };
  const labelKeys: Record<string, string> = {
    available: "dash.statusAvailable",
    paid: "dash.statusPaid",
    approved: "dash.statusApproved",
    pending: "dash.statusPending",
    payable: "dash.statusPayable",
    rejected: "dash.statusRejected",
    reversed: "dash.statusReversed",
  };
  const style = styles[status] || "border-slate-200 bg-slate-100 text-slate-500";
  return (
    <span
      className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${style}`}
    >
      {labelKeys[status] ? t(labelKeys[status]) : status}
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
