"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type Payment } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { useLanguage } from "@/lib/language";
import { activatePaidPlan, formatPaidUntil } from "@/lib/plan";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

type Filter = "pending" | "approved" | "rejected" | "all";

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
 */
export default function AdminPaymentsPage() {
  const { t } = useLanguage();
  const [state, setState] = useState<"loading" | "denied" | "ready">("loading");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [setupMissing, setSetupMissing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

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
      setState("ready");
      await load();
    });
  }, []);

  const approve = async (p: Payment) => {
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
    const { error: payError } = await supabase.from("payments").update({ status: "approved" }).eq("id", p.id);
    setBusyId(null);
    if (payError) {
      setError(t("admin.payments.approveMarkFailed", { error: payError.message }));
      return;
    }
    setMessage(activation.expiresAt ? t("admin.payments.approvedWithUntil", { email: p.email || p.user_id, plan: p.plan, until: formatPaidUntil(activation.expiresAt) }) : t("admin.payments.approved", { email: p.email || p.user_id, plan: p.plan }));
    await load();
  };

  const reject = async (p: Payment) => {
    if (!window.confirm(t("admin.payments.rejectConfirm", { email: p.email || p.user_id, plan: p.plan, amount: p.amount_bdt.toLocaleString("en-US") }))) return;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(p.id);
    const { error: payError } = await supabase.from("payments").update({ status: "rejected" }).eq("id", p.id);
    setBusyId(null);
    if (payError) {
      setError(payError.message);
      return;
    }
    // L4 (2026-12-07): a student discount code stays burned when the
    // payment is rejected — release it so the student can use it
    // again. Only the code THIS contributor burned is touched
    // (used_by = them, case-insensitive code match); a release
    // failure never blocks the rejection itself, it is reported in
    // the message instead. No new SQL needed: the owner-only UPDATE
    // policy on discount_codes (supabase-discount-codes.sql) already
    // allows this page (owner only) to clear used_by/used_at.
    let releaseNote = "";
    if (p.discount_code) {
      const pattern = p.discount_code.replace(/([\\%_])/g, "\\$1");
      const { error: releaseError } = await supabase
        .from("discount_codes")
        .update({ used_by: null, used_at: null })
        .eq("used_by", p.user_id)
        .ilike("code", pattern);
      if (releaseError) {
        releaseNote = t("admin.payments.codeReleaseFailed", { error: releaseError.message });
      } else {
        releaseNote = t("admin.payments.codeReleased");
      }
    }
    setMessage(t("admin.payments.rejectedMsg", { email: p.email || p.user_id }) + releaseNote);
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
                  {p.status === "pending" && (
                    <div className="flex gap-2">
                      <button type="button" disabled={busyId === p.id} onClick={() => approve(p)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                        {busyId === p.id ? t("admin.common.working") : t("admin.common.approve")}
                      </button>
                      <button type="button" disabled={busyId === p.id} onClick={() => reject(p)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{t("admin.common.reject")}</button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
