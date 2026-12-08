"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type WithdrawalRequest } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { useLanguage } from "@/lib/language";
import { logAdminAction } from "@/lib/adminAudit";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

type Filter = "pending" | "approved" | "rejected" | "paid" | "all";

/** Available balance per user, computed exactly like the contributor
    dashboard (ReferralSection.readFreshAvailable): available
    commissions minus withdrawals locked in pending/approved, floored
    at 0. Rejecting a request therefore returns its money to the
    user's available balance automatically — no balance row is ever
    edited by hand. */
function computeAvailable(
  commissions: { userId: string; amount: number; status: string }[],
  withdrawals: { userId: string; amount: number; status: string }[],
): Record<string, number> {
  const available: Record<string, number> = {};
  for (const c of commissions) {
    if (c.status !== "available") continue;
    available[c.userId] = (available[c.userId] || 0) + c.amount;
  }
  for (const w of withdrawals) {
    if (w.status !== "pending" && w.status !== "approved") continue;
    available[w.userId] = Math.max(0, (available[w.userId] || 0) - w.amount);
  }
  return available;
}

/**
 * Admin — withdrawal review (owner only, Phase 6).
 * Only teamitcenter26@gmail.com may open this page; anyone else sees
 * a plain "not allowed" page. Lists every withdrawal_requests row
 * (newest first, filterable by status) with the user's email,
 * amount, bKash number, status and dates.
 *
 * - Approve: pending -> approved (guarded by the current status).
 * - Reject: pending/approved -> rejected (guarded). The locked money
 *   returns to the user's available balance automatically, because
 *   that balance is computed as available commissions minus
 *   pending/approved withdrawals (see computeAvailable above and
 *   ReferralSection) — no balance row is edited.
 * - Mark Paid: approved -> paid ONLY. Requires a bKash TrxID, saved
 *   as admin_trx_id with paid_at. A paid request can NEVER be paid
 *   again: the Paid button does not render for paid rows, and the
 *   update is guarded by .eq("status", "approved") — if another
 *   admin already paid it, the guarded update touches 0 rows and
 *   reports that instead of paying twice.
 * - On Mark Paid the referrer's 'available' commissions (oldest
 *   first) are flipped to 'paid' up to the withdrawal amount. This
 *   is what keeps the dashboard maths honest: paid withdrawals no
 *   longer lock the balance, so without flipping the commissions the
 *   paid amount would pop back into the available balance and could
 *   be withdrawn a second time.
 * - Every action writes an audit_logs row (actor = owner session).
 *   If the audit table does not exist yet, the action still happens
 *   and the message says so honestly.
 * - No demo/fake data: when supabase-referrals.sql has not been run,
 *   the page shows a plain setup note and empty lists, never numbers.
 */
export default function AdminWithdrawalsPage() {
  const { t } = useLanguage();
  const [state, setState] = useState<"loading" | "denied" | "ready">("loading");
  const [ownerId, setOwnerId] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [profileEmailByUser, setProfileEmailByUser] = useState<Record<string, string>>({});
  const [profileNameByUser, setProfileNameByUser] = useState<Record<string, string>>({});
  const [availableByUser, setAvailableByUser] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<Filter>("pending");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [setupMissing, setSetupMissing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  /** Per-row TrxID draft for the Mark Paid action. */
  const [trxDrafts, setTrxDrafts] = useState<Record<string, string>>({});

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const [wRes, pRes, cRes, payRes] = await Promise.all([
      supabase
        .from("withdrawal_requests")
        .select("id, user_id, amount_bdt, bkash_number, status, admin_trx_id, requested_at, decided_at, paid_at, admin_note")
        .order("requested_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, email"),
      supabase.from("referral_commissions").select("referrer_id, amount_bdt, status"),
      supabase.from("payments").select("user_id, email"),
    ]);
    if (wRes.error) {
      if (isMissingTableError(wRes.error.message)) {
        setSetupMissing(true);
        return;
      }
      setError(wRes.error.message);
      return;
    }
    setWithdrawals((wRes.data as WithdrawalRequest[]) || []);
    const emails: Record<string, string> = {};
    const names: Record<string, string> = {};
    if (!pRes.error && Array.isArray(pRes.data)) {
      for (const p of pRes.data as { id: string; full_name: string | null; email: string | null }[]) {
        if (p.email) emails[p.id] = p.email;
        if (p.full_name) names[p.id] = p.full_name;
      }
    }
    // Fallback: email from a payment where the profile has none.
    if (!payRes.error && Array.isArray(payRes.data)) {
      for (const p of payRes.data as { user_id: string; email: string | null }[]) {
        if (p.email && !emails[p.user_id]) emails[p.user_id] = p.email;
      }
    }
    setProfileEmailByUser(emails);
    setProfileNameByUser(names);
    if (!cRes.error && Array.isArray(cRes.data)) {
      const commissions = (cRes.data as { referrer_id: string; amount_bdt: number; status: string }[]).map(
        (c) => ({ userId: c.referrer_id, amount: c.amount_bdt || 0, status: c.status }),
      );
      const allWithdrawals = ((wRes.data as WithdrawalRequest[]) || []).map((w) => ({
        userId: w.user_id,
        amount: w.amount_bdt || 0,
        status: w.status,
      }));
      setAvailableByUser(computeAvailable(commissions, allWithdrawals));
    }
  };

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState("denied");
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      const email = data.session?.user?.email || "";
      if (!data.session?.user || email.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
        setState("denied");
        return;
      }
      setOwnerId(data.session.user.id);
      setOwnerEmail(email);
      setState("ready");
      await load();
    });
  }, []);

  /** Flip the user's oldest 'available' commissions to 'paid' until
      `amount` is covered. Returns how much was flipped. Guarded per
      row by status = 'available', so a concurrent flip cannot
      double-count a commission. */
  const flipCommissionsToPaid = async (userId: string, amount: number): Promise<number> => {
    const supabase = getSupabase();
    if (!supabase) return 0;
    const { data, error } = await supabase
      .from("referral_commissions")
      .select("id, amount_bdt")
      .eq("referrer_id", userId)
      .eq("status", "available")
      .order("created_at", { ascending: true });
    if (error || !Array.isArray(data)) return 0;
    let covered = 0;
    for (const row of data as { id: string; amount_bdt: number }[]) {
      if (covered >= amount) break;
      const { error: flipError } = await supabase
        .from("referral_commissions")
        .update({ status: "paid" })
        .eq("id", row.id)
        .eq("status", "available");
      if (!flipError) covered += row.amount_bdt || 0;
    }
    return covered;
  };

  const approve = async (w: WithdrawalRequest) => {
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase || !ownerId) return;
    setBusyId(w.id);
    const { data, error: updError } = await supabase
      .from("withdrawal_requests")
      .update({ status: "approved", decided_at: new Date().toISOString() })
      .eq("id", w.id)
      .eq("status", "pending")
      .select("id, status")
      .single();
    setBusyId(null);
    if (updError || !data) {
      setError(
        t("admin.withdrawals.approveFailed", { error: updError?.message || "no row updated" }),
      );
      await load();
      return;
    }
    const logged = await logAdminAction(
      supabase,
      { id: ownerId, email: ownerEmail },
      "withdrawal_approved",
      "withdrawal_request",
      w.id,
      { user_id: w.user_id, amount_bdt: w.amount_bdt, bkash_number: w.bkash_number },
    );
    setMessage(
      t("admin.withdrawals.approvedMsg", { amount: w.amount_bdt.toLocaleString("en-US"), bkash: w.bkash_number, audit: logged ? "" : t("admin.withdrawals.auditNote") }),
    );
    await load();
  };

  const reject = async (w: WithdrawalRequest) => {
    if (
      !window.confirm(
        t("admin.withdrawals.rejectConfirm", { amount: w.amount_bdt.toLocaleString("en-US"), bkash: w.bkash_number }),
      )
    )
      return;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase || !ownerId) return;
    setBusyId(w.id);
    const { data, error: updError } = await supabase
      .from("withdrawal_requests")
      .update({ status: "rejected", decided_at: new Date().toISOString() })
      .eq("id", w.id)
      .in("status", ["pending", "approved"])
      .select("id, status")
      .single();
    setBusyId(null);
    if (updError || !data) {
      setError(
        t("admin.withdrawals.rejectFailed", { error: updError?.message || "no row updated" }),
      );
      await load();
      return;
    }
    const logged = await logAdminAction(
      supabase,
      { id: ownerId, email: ownerEmail },
      "withdrawal_rejected",
      "withdrawal_request",
      w.id,
      { user_id: w.user_id, amount_bdt: w.amount_bdt, bkash_number: w.bkash_number },
    );
    setMessage(
      t("admin.withdrawals.rejectedMsg", { amount: w.amount_bdt.toLocaleString("en-US"), audit: logged ? "" : t("admin.withdrawals.auditNote") }),
    );
    await load();
  };

  const markPaid = async (w: WithdrawalRequest) => {
    const trxId = (trxDrafts[w.id] || "").trim();
    if (!trxId) {
      setError(t("admin.withdrawals.trxRequired"));
      return;
    }
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase || !ownerId) return;
    setBusyId(w.id);
    // Guarded: only an 'approved' row can become 'paid'. If another
    // admin already paid it, this touches 0 rows.
    const { data, error: updError } = await supabase
      .from("withdrawal_requests")
      .update({
        status: "paid",
        admin_trx_id: trxId,
        paid_at: new Date().toISOString(),
        decided_at: new Date().toISOString(),
      })
      .eq("id", w.id)
      .eq("status", "approved")
      .select("id, status")
      .single();
    if (updError || !data) {
      setBusyId(null);
      setError(
        t("admin.withdrawals.markPaidFailed", { error: updError?.message || "no row updated" }),
      );
      await load();
      return;
    }
    // Flip the referrer's available commissions to 'paid' so the paid
    // amount does not pop back into their available balance.
    const flipped = await flipCommissionsToPaid(w.user_id, w.amount_bdt);
    setBusyId(null);
    const logged = await logAdminAction(
      supabase,
      { id: ownerId, email: ownerEmail },
      "withdrawal_paid",
      "withdrawal_request",
      w.id,
      {
        user_id: w.user_id,
        amount_bdt: w.amount_bdt,
        bkash_number: w.bkash_number,
        admin_trx_id: trxId,
        commissions_marked_paid_bdt: flipped,
      },
    );
    setTrxDrafts((prev) => {
      const next = { ...prev };
      delete next[w.id];
      return next;
    });
    setMessage(
      t("admin.withdrawals.paidMsg", { amount: w.amount_bdt.toLocaleString("en-US"), bkash: w.bkash_number, trx: trxId }) +
        (flipped >= w.amount_bdt
          ? t("admin.withdrawals.commissionsUpdated")
          : t("admin.withdrawals.commissionsPartial", { flipped: flipped.toLocaleString("en-US") })) +
        (logged ? "" : t("admin.withdrawals.auditNote")),
    );
    await load();
  };

  if (state === "loading") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">{t("admin.common.checking")}</p>
      </section>
    );
  }

  if (state === "denied") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow="Admin" title={t("admin.common.notAllowed")} description={t("admin.common.notAllowedDesc")} />
          <p className="mt-6 text-sm text-slate-600">
            {t("admin.common.ownerOnly")} <Link className="font-semibold text-cyan-dark hover:underline" href="/login">{t("admin.common.loginLink")}</Link>
          </p>
        </div>
      </section>
    );
  }

  const shown = filter === "all" ? withdrawals : withdrawals.filter((w) => w.status === filter);
  const counts = {
    pending: withdrawals.filter((w) => w.status === "pending").length,
    approved: withdrawals.filter((w) => w.status === "approved").length,
    rejected: withdrawals.filter((w) => w.status === "rejected").length,
    paid: withdrawals.filter((w) => w.status === "paid").length,
  };
  const pendingTotal = withdrawals
    .filter((w) => w.status === "pending")
    .reduce((sum, w) => sum + (w.amount_bdt || 0), 0);

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-sm">
          <Link className="font-semibold text-cyan-dark hover:underline" href="/admin">{t("admin.common.backToDashboard")}</Link>
          {" · "}
          <Link className="font-semibold text-cyan-dark hover:underline" href="/admin/referrals">{t("admin.withdrawals.referralsLink")}</Link>
        </p>
        <div className="mt-4">
          <SectionHeading
            align="left"
            eyebrow="Admin"
            title={t("admin.withdrawals.title")}
            description={t("admin.withdrawals.desc")}
          />
        </div>
        {setupMissing && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            {t("admin.withdrawals.setupMissing")}
          </p>
        )}
        {error && <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        {message && <p className="mt-6 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-800">{message}</p>}

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-600">{t("admin.withdrawals.pendingRequests")}</p>
            <p className="mt-2 text-2xl font-bold text-navy">{counts.pending}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-600">{t("admin.withdrawals.pendingAmount")}</p>
            <p className="mt-2 text-2xl font-bold text-navy">৳{pendingTotal.toLocaleString("en-US")}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {(["pending", "approved", "rejected", "paid", "all"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === f ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
            >
              {f === "all" ? t("admin.payments.filterAll", { count: withdrawals.length }) : `${t(`admin.payments.filter${f[0].toUpperCase() + f.slice(1)}`)} (${counts[f]})`}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            {setupMissing
              ? t("admin.withdrawals.noWithdrawalsSetup")
              : filter === "pending"
                ? t("admin.withdrawals.noPending")
                : t("admin.withdrawals.noFiltered", { status: filter === "all" ? t("admin.common.allWord") : t(`admin.payments.filter${filter[0].toUpperCase() + filter.slice(1)}`).toLowerCase() })}
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {shown.map((w) => (
              <article key={w.id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-navy">৳{(w.amount_bdt || 0).toLocaleString("en-US")}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {profileNameByUser[w.user_id] ? `${profileNameByUser[w.user_id]} · ` : ""}
                      {profileEmailByUser[w.user_id] || t("admin.common.noEmailOnFile")}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      bKash: <strong className="text-navy">{w.bkash_number}</strong>
                      {" · "}{t("admin.withdrawals.requestedOn", { date: new Date(w.requested_at).toLocaleString("en-GB") })}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {t("admin.withdrawals.availableNow", {
                        balance: availableByUser[w.user_id] === undefined ? "—" : `৳${availableByUser[w.user_id].toLocaleString("en-US")}`,
                      })}
                      {w.decided_at ? ` · ${t("admin.withdrawals.decidedOn", { date: new Date(w.decided_at).toLocaleString("en-GB") })}` : ""}
                      {w.paid_at ? ` · ${t("admin.withdrawals.paidOn", { date: new Date(w.paid_at).toLocaleString("en-GB") })}` : ""}
                      {w.admin_trx_id ? ` · TrxID: ${w.admin_trx_id}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${w.status === "paid" || w.status === "approved" ? "bg-green-100 text-green-800" : w.status === "pending" ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}`}
                  >
                    {t(`admin.status.${w.status}`)}
                  </span>
                </div>
                {w.status === "pending" && (
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === w.id}
                      onClick={() => void approve(w)}
                      className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                    >
                      {busyId === w.id ? t("admin.common.working") : t("admin.common.approve")}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === w.id}
                      onClick={() => void reject(w)}
                      className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >{t("admin.common.reject")}</button>
                  </div>
                )}
                {w.status === "approved" && (
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={trxDrafts[w.id] || ""}
                      onChange={(e) => setTrxDrafts((prev) => ({ ...prev, [w.id]: e.target.value }))}
                      placeholder={t("admin.withdrawals.trxPlaceholder")}
                      aria-label="bKash TrxID"
                      className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:max-w-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => void markPaid(w)}
                        className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                      >
                        {busyId === w.id ? t("admin.common.working") : t("admin.withdrawals.markPaid")}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => void reject(w)}
                        className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >{t("admin.common.reject")}</button>
                    </div>
                  </div>
                )}
                {w.status === "paid" && (
                  <p className="mt-4 text-sm text-slate-600">
                    {t("admin.withdrawals.paidNoteA")} <strong className="text-navy">{w.admin_trx_id || "—"}</strong>{t("admin.withdrawals.paidNoteB")}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
        <p className="mt-6 text-xs text-slate-500">
          {t("admin.withdrawals.bottomNote")}
        </p>
      </div>
    </section>
  );
}
