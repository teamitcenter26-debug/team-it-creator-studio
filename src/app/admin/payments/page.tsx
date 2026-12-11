"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type Payment } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { useLanguage } from "@/lib/language";
import { activatePaidPlan, formatPaidUntil, isMissingFunctionError } from "@/lib/plan";
import { logAdminAction } from "@/lib/adminAudit";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

/** A DELETE blocked by row-level security (delete policy not set up
    yet — supabase-admin-edit-delete.sql not run) surfaces either as a
    permission error or as a silent 0-row delete. Both are reported
    as "setup needed", never as success. */
function isDeletePermissionError(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42501" || /permission|row-level security|policy/i.test(error.message ?? "");
}

const PLAN_OPTIONS = ["Free", "1 Month", "3 Months", "6 Months", "12 Months"];

type Filter = "pending" | "approved" | "rejected" | "all";

type EditDraft = {
  plan: string;
  amount: string;
  sender: string;
  trx: string;
  discountCode: string;
};

/**
 * Admin — payment review (owner only).
 * Only teamitcenter26@gmail.com may open this page; anyone else sees
 * a plain "not allowed" page. Approve → the contributor's profile
 * gets plan_active = true, plan = the purchased plan and
 * plan_expires_at = the end of the anniversary day (Asia/Dhaka),
 * through the activate_plan() SECURITY DEFINER function (owner,
 * 2026-11-30 — direct profile writes are closed to the
 * authenticated role, finding F4) — and the payment is marked
 * approved. Reject → the payment is marked rejected, and a student
 * discount code used on it is released (used_by/used_at cleared, L4,
 * 2026-12-07) so the student can use it again — the code used to
 * stay burned after a rejection. The login/dashboard gate is
 * untouched: approval is what lets a contributor log in afterwards.
 *
 * Edit / reverse / delete (owner order 2026-12-11):
 * - Edit is pending-only and guarded by status = 'pending'.
 * - Reversing an approval (approved → pending, or delete of an
 *   approved payment) runs, in order: (1) if this is the user's only
 *   approved payment, admin_set_plan() drops them to Free FIRST —
 *   if that function is not set up yet (supabase-admin-edit-delete.sql
 *   not run) everything aborts before anything changes; (2)
 *   reverse_referral_commission() reverses any live commission from
 *   this payment (the credit trigger is idempotent per payment
 *   forever, so re-approving later never re-credits it — the confirm
 *   dialog says so, with an extra warning when the commission was
 *   already paid out); (3) the status flips back to pending, or the
 *   row is deleted. Every failure after step 1 is reported plainly
 *   with what already happened, and the payment stays approved so
 *   the owner can retry.
 * - Delete of pending/rejected releases a burned discount code
 *   first (pending only; a rejected payment's code was already
 *   released on reject) and aborts if the release fails, so a code
 *   is never left burned with no record pointing at it.
 * - Every action (approve/reject included) writes an audit_logs row.
 */
export default function AdminPaymentsPage() {
  const { t } = useLanguage();
  const [state, setState] = useState<"loading" | "denied" | "ready">("loading");
  const [ownerId, setOwnerId] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [setupMissing, setSetupMissing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft>({ plan: "Free", amount: "", sender: "", trx: "", discountCode: "" });

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("payments")
      .select("id, user_id, email, plan, amount_bdt, discount_code, sender_bkash_number, trx_id, status, created_at")
      .order("created_at", { ascending: false });
    if (fetchError) {
      if (isMissingTableError(fetchError.message)) {
        setSetupMissing(true);
        return;
      }
      setError(fetchError.message);
      return;
    }
    setPayments((data as Payment[]) || []);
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

  const audit = async (action: string, p: Payment, details: Record<string, unknown>): Promise<string> => {
    const supabase = getSupabase();
    if (!supabase || !ownerId) return t("admin.payments.auditNote");
    const logged = await logAdminAction(supabase, { id: ownerId, email: ownerEmail }, action, "payment", p.id, {
      user_id: p.user_id,
      email: p.email,
      plan: p.plan,
      amount_bdt: p.amount_bdt,
      ...details,
    });
    return logged ? "" : t("admin.payments.auditNote");
  };

  /** Release the student discount code this payment burned (L4 logic,
      shared by reject / edit / delete). Only the code THIS contributor
      burned is touched (used_by = them, case-insensitive code match).
      Returns an error message, or "" when released / nothing to do. */
  const releaseDiscountCode = async (p: Payment, code: string): Promise<string> => {
    const supabase = getSupabase();
    if (!supabase) return "no connection";
    const pattern = code.replace(/([\\%_])/g, "\\$1");
    const { error: releaseError } = await supabase
      .from("discount_codes")
      .update({ used_by: null, used_at: null })
      .eq("used_by", p.user_id)
      .ilike("code", pattern);
    return releaseError ? releaseError.message : "";
  };

  const approve = async (p: Payment) => {
    if (!window.confirm(t("admin.payments.approveConfirm", { email: p.email || p.user_id, plan: p.plan, amount: p.amount_bdt.toLocaleString("en-US") }))) return;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(p.id);
    // Activate the account first — if this fails, the payment stays pending.
    // activate_plan() is owner-only (SECURITY DEFINER) and sets the
    // plan + plan_active + plan_expires_at in one call.
    const activation = await activatePaidPlan(supabase, p.user_id, p.plan);
    if (!activation.ok) {
      setError(t("admin.payments.activateFailed", { email: p.email || p.user_id, error: activation.error || "activation failed" }));
      setBusyId(null);
      return;
    }
    const { data, error: payError } = await supabase
      .from("payments")
      .update({ status: "approved" })
      .eq("id", p.id)
      .eq("status", "pending")
      .select("id");
    setBusyId(null);
    if (payError || !data || data.length === 0) {
      setError(t("admin.payments.approveMarkFailed", { error: payError?.message || "status changed meanwhile" }));
      await load();
      return;
    }
    const auditNote = await audit("payment_approved", p, { sender_bkash_number: p.sender_bkash_number, trx_id: p.trx_id });
    setMessage((activation.expiresAt ? t("admin.payments.approvedWithUntil", { email: p.email || p.user_id, plan: p.plan, until: formatPaidUntil(activation.expiresAt) }) : t("admin.payments.approved", { email: p.email || p.user_id, plan: p.plan })) + auditNote);
    await load();
  };

  const reject = async (p: Payment) => {
    if (!window.confirm(t("admin.payments.rejectConfirm", { email: p.email || p.user_id, plan: p.plan, amount: p.amount_bdt.toLocaleString("en-US") }))) return;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(p.id);
    const { data, error: payError } = await supabase
      .from("payments")
      .update({ status: "rejected" })
      .eq("id", p.id)
      .eq("status", "pending")
      .select("id");
    setBusyId(null);
    if (payError) {
      setError(payError.message);
      return;
    }
    if (!data || data.length === 0) {
      setError(t("admin.payments.changedMeanwhile"));
      await load();
      return;
    }
    // L4 (2026-12-07): release the burned student code so the student
    // can use it again. A release failure never blocks the rejection
    // itself, it is reported in the message instead.
    let releaseNote = "";
    if (p.discount_code) {
      const releaseError = await releaseDiscountCode(p, p.discount_code);
      releaseNote = releaseError ? t("admin.payments.codeReleaseFailed", { error: releaseError }) : t("admin.payments.codeReleased");
    }
    const auditNote = await audit("payment_rejected", p, { discount_code: p.discount_code });
    setMessage(t("admin.payments.rejectedMsg", { email: p.email || p.user_id }) + releaseNote + auditNote);
    await load();
  };

  const startEdit = (p: Payment) => {
    setError("");
    setMessage("");
    setEditingId(p.id);
    setEditDraft({
      plan: PLAN_OPTIONS.includes(p.plan) ? p.plan : "Free",
      amount: String(p.amount_bdt),
      sender: p.sender_bkash_number,
      trx: p.trx_id,
      discountCode: p.discount_code || "",
    });
  };

  const saveEdit = async (p: Payment) => {
    const amountText = editDraft.amount.trim();
    const amount = /^\d+$/.test(amountText) ? Number(amountText) : NaN;
    if (!Number.isInteger(amount) || amount <= 0) {
      setError(t("admin.payments.editInvalidAmount"));
      return;
    }
    const sender = editDraft.sender.trim();
    const trx = editDraft.trx.trim();
    if (!sender || !trx) {
      setError(t("admin.payments.editMissingFields"));
      return;
    }
    const newCode = editDraft.discountCode.trim() || null;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(p.id);
    const { data, error: updError } = await supabase
      .from("payments")
      .update({ plan: editDraft.plan, amount_bdt: amount, sender_bkash_number: sender, trx_id: trx, discount_code: newCode })
      .eq("id", p.id)
      .eq("status", "pending")
      .select("id");
    setBusyId(null);
    if (updError) {
      setError(t("admin.payments.editFailed", { error: updError.message }));
      return;
    }
    if (!data || data.length === 0) {
      setEditingId(null);
      setError(t("admin.payments.changedMeanwhile"));
      await load();
      return;
    }
    setEditingId(null);
    // If the burned code was changed/cleared, release the old one so
    // the student can use it again (a newly typed code is NOT marked
    // used automatically — the form hint says to check it manually).
    let releaseNote = "";
    if (p.discount_code && p.discount_code !== newCode) {
      const releaseError = await releaseDiscountCode(p, p.discount_code);
      releaseNote = releaseError ? t("admin.payments.codeReleaseFailed", { error: releaseError }) : t("admin.payments.codeReleased");
    }
    const auditNote = await audit("payment_edited", p, {
      old: { plan: p.plan, amount_bdt: p.amount_bdt, sender_bkash_number: p.sender_bkash_number, trx_id: p.trx_id, discount_code: p.discount_code },
      new: { plan: editDraft.plan, amount_bdt: amount, sender_bkash_number: sender, trx_id: trx, discount_code: newCode },
    });
    setMessage(t("admin.payments.editedMsg", { email: p.email || p.user_id }) + releaseNote + auditNote);
    await load();
  };

  /**
   * Shared reversal for "reverse approval" and "delete an approved
   * payment". Looks up the commission first so the confirm dialog can
   * warn when it was already paid out, then: plan removal (only when
   * no other approved payment) → commission reversal → status back
   * to pending, or row deletion. Aborts before changing anything if
   * admin_set_plan is not set up yet.
   */
  const reverseApproval = async (p: Payment, mode: "pending" | "delete") => {
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(p.id);
    // Commission lookup for the confirm warning. A lookup failure
    // does not block: the generic confirm still warns, and the
    // reversal RPC below is the authority.
    let commissionPaid = false;
    let hasLiveCommission = false;
    const { data: commissions } = await supabase
      .from("referral_commissions")
      .select("status")
      .eq("payment_id", p.id);
    if (Array.isArray(commissions)) {
      commissionPaid = commissions.some((c) => (c as { status: string }).status === "paid");
      hasLiveCommission = commissions.some((c) => (c as { status: string }).status !== "reversed");
    }
    setBusyId(null);
    const confirmText =
      t(mode === "delete" ? "admin.payments.deleteApprovedConfirm" : "admin.payments.reverseConfirm", {
        email: p.email || p.user_id,
        plan: p.plan,
        amount: p.amount_bdt.toLocaleString("en-US"),
      }) + (commissionPaid ? t("admin.payments.reversePaidCommissionWarning") : "");
    if (!window.confirm(confirmText)) return;

    setBusyId(p.id);
    // (a) Any other approved payment for this user?
    const { data: others, error: othersError } = await supabase
      .from("payments")
      .select("id")
      .eq("user_id", p.user_id)
      .eq("status", "approved")
      .neq("id", p.id);
    if (othersError) {
      setBusyId(null);
      setError(t("admin.payments.reverseFailed", { error: othersError.message }));
      return;
    }
    const hasOtherApproved = Array.isArray(others) && others.length > 0;
    // (b) Only approved payment → drop the plan FIRST. Missing
    // function (SQL not run yet) aborts everything untouched.
    let planRemoved = false;
    if (!hasOtherApproved) {
      const { data: planData, error: planError } = await supabase.rpc("admin_set_plan", {
        p_user_id: p.user_id,
        p_plan: "Free",
        p_plan_active: true,
        p_plan_expires_at: null,
      });
      if (planError || planData === false) {
        setBusyId(null);
        setError(isMissingFunctionError(planError) ? t("admin.payments.setupNeeded") : t("admin.payments.reverseFailed", { error: planError?.message || "admin_set_plan returned false" }));
        return;
      }
      planRemoved = true;
    }
    const planNote = planRemoved ? t("admin.payments.planRemovedNote") : t("admin.payments.planKeptNote");
    // (c) Reverse any live referral commission from this payment.
    let commissionReversed = false;
    if (hasLiveCommission) {
      const { data: revData, error: revError } = await supabase.rpc("reverse_referral_commission", {
        p_payment_id: p.id,
        p_reason: "admin reversed payment approval",
      });
      if (revError) {
        setBusyId(null);
        // Payment stays approved so this can be retried; say plainly
        // that the plan step already happened.
        setError(t("admin.payments.reverseCommissionFailed", { error: revError.message }) + (planRemoved ? planNote : ""));
        await load();
        return;
      }
      commissionReversed = revData === true;
    }
    const commissionNote = commissionReversed ? t("admin.payments.commissionReversedNote") : t("admin.payments.commissionNoneNote");

    if (mode === "pending") {
      // (d) Status back to pending, guarded on still-approved.
      const { data, error: updError } = await supabase
        .from("payments")
        .update({ status: "pending" })
        .eq("id", p.id)
        .eq("status", "approved")
        .select("id");
      setBusyId(null);
      if (updError || !data || data.length === 0) {
        setError(t("admin.payments.reverseStatusFailed", { error: updError?.message || "status changed meanwhile" }) + planNote + commissionNote);
        await load();
        return;
      }
      const auditNote = await audit("payment_approval_reversed", p, {
        plan_removed: planRemoved,
        commission_reversed: commissionReversed,
        commission_was_paid: commissionPaid,
      });
      setMessage(
        t("admin.payments.reversedMsg", { email: p.email || p.user_id }) +
          planNote +
          commissionNote +
          (p.discount_code ? t("admin.payments.discountStaysNote") : "") +
          auditNote,
      );
      await load();
      return;
    }

    // mode === "delete": reversal done, now delete the row itself.
    const { data, error: delError } = await supabase
      .from("payments")
      .delete()
      .eq("id", p.id)
      .eq("status", "approved")
      .select("id");
    setBusyId(null);
    if (delError || !data || data.length === 0) {
      // The reversal stands and is audit-logged; only the record
      // remains (now effectively reversed-but-approved — retrying
      // Reverse approval finishes the job, then Delete works).
      const auditNote = await audit("payment_approval_reversed", p, {
        plan_removed: planRemoved,
        commission_reversed: commissionReversed,
        commission_was_paid: commissionPaid,
        delete_failed: true,
      });
      setError(
        t("admin.payments.reversedButNotDeleted") +
          " " +
          (isDeletePermissionError(delError) || !delError ? t("admin.payments.deleteSetupNeeded") : t("admin.payments.deleteFailed", { error: delError.message })) +
          planNote +
          commissionNote +
          auditNote,
      );
      await load();
      return;
    }
    const auditNote = await audit("payment_deleted", p, {
      was_status: "approved",
      plan_removed: planRemoved,
      commission_reversed: commissionReversed,
      commission_was_paid: commissionPaid,
    });
    setMessage(
      t("admin.payments.deletedMsg", { email: p.email || p.user_id, plan: p.plan, amount: p.amount_bdt.toLocaleString("en-US") }) +
        planNote +
        commissionNote +
        auditNote,
    );
    await load();
  };

  const moveToPending = async (p: Payment) => {
    if (!window.confirm(t("admin.payments.moveToPendingConfirm", { email: p.email || p.user_id, plan: p.plan, amount: p.amount_bdt.toLocaleString("en-US") }))) return;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(p.id);
    const { data, error: updError } = await supabase
      .from("payments")
      .update({ status: "pending" })
      .eq("id", p.id)
      .eq("status", "rejected")
      .select("id");
    setBusyId(null);
    if (updError) {
      setError(t("admin.payments.moveToPendingFailed", { error: updError.message }));
      return;
    }
    if (!data || data.length === 0) {
      setError(t("admin.payments.changedMeanwhile"));
      await load();
      return;
    }
    const auditNote = await audit("payment_moved_to_pending", p, { from_status: "rejected" });
    setMessage(t("admin.payments.movedToPendingMsg", { email: p.email || p.user_id }) + auditNote);
    await load();
  };

  const deletePayment = async (p: Payment) => {
    if (p.status === "approved") {
      await reverseApproval(p, "delete");
      return;
    }
    if (!window.confirm(t("admin.payments.deleteConfirm", { email: p.email || p.user_id, plan: p.plan, amount: p.amount_bdt.toLocaleString("en-US") }))) return;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(p.id);
    // Pending + discount code: release the code FIRST, and abort the
    // delete if the release fails — otherwise the code stays burned
    // forever with no record left pointing at it. (Rejected payments
    // already had their code released on reject.)
    let releaseNote = "";
    if (p.status === "pending" && p.discount_code) {
      const releaseError = await releaseDiscountCode(p, p.discount_code);
      if (releaseError) {
        setBusyId(null);
        setError(t("admin.payments.deleteFailed", { error: releaseError }) + t("admin.payments.codeReleaseFailed", { error: releaseError }));
        return;
      }
      releaseNote = t("admin.payments.codeReleased");
    }
    const { data, error: delError } = await supabase
      .from("payments")
      .delete()
      .eq("id", p.id)
      .eq("status", p.status)
      .select("id");
    setBusyId(null);
    if (delError || !data || data.length === 0) {
      setError(
        (isDeletePermissionError(delError) || !delError ? t("admin.payments.deleteSetupNeeded") : t("admin.payments.deleteFailed", { error: delError.message })) + releaseNote,
      );
      await load();
      return;
    }
    if (editingId === p.id) setEditingId(null);
    const auditNote = await audit("payment_deleted", p, { was_status: p.status, discount_code: p.discount_code });
    setMessage(
      t("admin.payments.deletedMsg", { email: p.email || p.user_id, plan: p.plan, amount: p.amount_bdt.toLocaleString("en-US") }) + releaseNote + auditNote,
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

  const shown = filter === "all" ? payments : payments.filter((p) => p.status === filter);
  const counts = {
    pending: payments.filter((p) => p.status === "pending").length,
    approved: payments.filter((p) => p.status === "approved").length,
    rejected: payments.filter((p) => p.status === "rejected").length,
  };

  const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700";
  const navyBtn = "rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50";
  const outlineBtn = "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg disabled:opacity-50";
  const redBtn = "rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50";

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-sm">
          <Link className="font-semibold text-cyan-dark hover:underline" href="/admin">{t("admin.common.backToDashboard")}</Link>
        </p>
        <div className="mt-4">
          <SectionHeading align="left" eyebrow="Admin" title={t("admin.payments.title")} description={t("admin.payments.desc")} />
        </div>
        {setupMissing && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            {t("admin.payments.setupMissing")}
          </p>
        )}
        {error && <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        {message && <p className="mt-6 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-800">{message}</p>}
        <div className="mt-6 flex flex-wrap gap-2">
          {(["pending", "approved", "rejected", "all"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === f ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
            >
              {f === "all" ? t("admin.payments.filterAll", { count: payments.length }) : `${t(`admin.payments.filter${f[0].toUpperCase() + f.slice(1)}`)} (${counts[f]})`}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            {filter === "pending" ? t("admin.payments.noPending") : t("admin.payments.noFiltered", { status: filter === "all" ? t("admin.common.allWord") : t(`admin.payments.filter${filter[0].toUpperCase() + filter.slice(1)}`).toLowerCase() })}
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {shown.map((p) => (
              <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-navy">{p.plan} · BDT {p.amount_bdt.toLocaleString("en-US")}</p>
                    <p className="mt-1 text-sm text-slate-600">{p.email || t("admin.common.noEmail")} · {new Date(p.created_at).toLocaleString("en-GB")}</p>
                    <p className="mt-1 text-sm text-slate-600">{t("admin.payments.sentFrom")} <strong className="text-navy">{p.sender_bkash_number}</strong> · TrxID: <strong className="text-navy">{p.trx_id}</strong></p>
                    {p.discount_code && (
                      <p className="mt-1 text-sm text-slate-600">{t("admin.payments.studentCodeLabel")} <strong className="text-navy">{p.discount_code}</strong> · {t("admin.payments.studentCodeNote")}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">{t("admin.payments.statusLabel")} {t(`admin.status.${p.status}`)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {p.status === "pending" && (
                      <>
                        <button type="button" disabled={busyId === p.id} onClick={() => void approve(p)} className={navyBtn}>
                          {busyId === p.id ? t("admin.common.working") : t("admin.common.approve")}
                        </button>
                        <button type="button" disabled={busyId === p.id} onClick={() => startEdit(p)} className={outlineBtn}>{t("admin.payments.edit")}</button>
                        <button type="button" disabled={busyId === p.id} onClick={() => void reject(p)} className={redBtn}>{t("admin.common.reject")}</button>
                      </>
                    )}
                    {p.status === "approved" && (
                      <button type="button" disabled={busyId === p.id} onClick={() => void reverseApproval(p, "pending")} className={outlineBtn}>
                        {busyId === p.id ? t("admin.common.working") : t("admin.payments.reverseApproval")}
                      </button>
                    )}
                    {p.status === "rejected" && (
                      <button type="button" disabled={busyId === p.id} onClick={() => void moveToPending(p)} className={outlineBtn}>
                        {busyId === p.id ? t("admin.common.working") : t("admin.payments.moveToPending")}
                      </button>
                    )}
                    <button type="button" disabled={busyId === p.id} onClick={() => void deletePayment(p)} className={redBtn}>{t("admin.payments.deleteBtn")}</button>
                  </div>
                </div>
                {editingId === p.id && p.status === "pending" && (
                  <div className="mt-4 rounded-lg border border-slate-200 bg-bg p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-medium text-navy">
                        {t("admin.payments.planLabel")}
                        <select
                          value={editDraft.plan}
                          onChange={(e) => setEditDraft((prev) => ({ ...prev, plan: e.target.value }))}
                          className={`${inputClass} mt-1`}
                        >
                          {PLAN_OPTIONS.map((plan) => (
                            <option key={plan} value={plan}>{plan}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-sm font-medium text-navy">
                        {t("admin.payments.amountLabel")}
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editDraft.amount}
                          onChange={(e) => setEditDraft((prev) => ({ ...prev, amount: e.target.value }))}
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                      <label className="text-sm font-medium text-navy">
                        {t("admin.payments.senderLabel")}
                        <input
                          type="text"
                          value={editDraft.sender}
                          onChange={(e) => setEditDraft((prev) => ({ ...prev, sender: e.target.value }))}
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                      <label className="text-sm font-medium text-navy">
                        {t("admin.payments.trxLabel")}
                        <input
                          type="text"
                          value={editDraft.trx}
                          onChange={(e) => setEditDraft((prev) => ({ ...prev, trx: e.target.value }))}
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                      <label className="text-sm font-medium text-navy sm:col-span-2">
                        {t("admin.payments.discountCodeLabel")}
                        <input
                          type="text"
                          value={editDraft.discountCode}
                          onChange={(e) => setEditDraft((prev) => ({ ...prev, discountCode: e.target.value }))}
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{t("admin.payments.discountCodeHint")}</p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" disabled={busyId === p.id} onClick={() => void saveEdit(p)} className={navyBtn}>
                        {busyId === p.id ? t("admin.common.saving") : t("admin.payments.saveChanges")}
                      </button>
                      <button type="button" disabled={busyId === p.id} onClick={() => setEditingId(null)} className={outlineBtn}>{t("admin.common.cancel")}</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
