"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type Payment, type Script } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { formatPaidUntil, isPaidPlanName, isPlanExpired } from "@/lib/plan";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

/** Display label for a script category. Null / anything else counts as Vector. */
function scriptCategoryLabel(category: string | null | undefined): "Vector" | "Photoshop" {
  return category === "photoshop" ? "Photoshop" : "Vector";
}

type DashboardProfile = {
  id: string;
  full_name: string | null;
  plan: string | null;
  plan_active: boolean;
  /** Paid-plan expiry (profiles.plan_expires_at, supabase-plan-expiry.sql). Null until the DB update is run. */
  plan_expires_at: string | null;
  created_at: string;
};

type DiscountCode = {
  id: string;
  code: string;
  discount_percent: number;
  active: boolean;
  used_by: string | null;
  used_at: string | null;
  created_at: string;
};

/**
 * Admin dashboard (owner only).
 * Only teamitcenter26@gmail.com may open this page; anyone else sees
 * a plain "not allowed" page. Shows contributor + payment stats,
 * the contributors table and the latest payments. Approval itself
 * still happens on /admin/payments — this page never changes data.
 * Needs the "Owner can view all profiles" SELECT policy from
 * supabase-admin.sql, otherwise the contributor list comes back
 * empty (RLS hides other users' rows).
 */
export default function AdminDashboardPage() {
  const [state, setState] = useState<"loading" | "denied" | "ready">("loading");
  const [profiles, setProfiles] = useState<DashboardProfile[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");
  const [setupMissing, setSetupMissing] = useState(false);
  // Scripts uploaded from here (public.scripts, site-wide) — Vector
  // and Photoshop, chosen per upload (public.scripts.category).
  const [scripts, setScripts] = useState<Script[]>([]);
  const [scriptsMissing, setScriptsMissing] = useState(false);
  const [sTitle, setSTitle] = useState("");
  const [sDescription, setSDescription] = useState("");
  const [sCategory, setSCategory] = useState<"vector" | "photoshop">("vector");
  const [sCode, setSCode] = useState("");
  const [sFileName, setSFileName] = useState("");
  const [sError, setSError] = useState("");
  const [sSaved, setSSaved] = useState("");
  const [sBusy, setSBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Student discount codes (owner, 2026-11-30) — the list stays
  // empty when the discount-codes table is not set up yet.
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [codesMissing, setCodesMissing] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState("");
  const [codeSaved, setCodeSaved] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  // Referral summary (Phase 6) — null when the referral tables are
  // not set up yet; the dashboard never crashes on missing tables.
  const [refSummary, setRefSummary] = useState<{
    paidReferrals: number;
    availableCommission: number;
    pendingWithdrawals: number;
  } | null>(null);

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, plan, plan_active, plan_expires_at, created_at")
      .order("created_at", { ascending: false });
    if (profileError && /plan_expires_at|column/i.test(profileError.message)) {
      // plan_expires_at column not set up yet (supabase-plan-expiry.sql
      // not run) — fall back to the base columns; expiry shows as "—".
      const fallback = await supabase
        .from("profiles")
        .select("id, full_name, plan, plan_active, created_at")
        .order("created_at", { ascending: false });
      if (!fallback.error && fallback.data) {
        setProfiles(
          ((fallback.data as Omit<DashboardProfile, "plan_expires_at">[]) || []).map((p) => ({
            ...p,
            plan_expires_at: null,
          })),
        );
      } else if (fallback.error) {
        if (isMissingTableError(fallback.error.message)) {
          setSetupMissing(true);
        } else {
          setError(fallback.error.message);
        }
      }
    } else if (profileError) {
      if (isMissingTableError(profileError.message)) {
        setSetupMissing(true);
      } else {
        setError(profileError.message);
      }
    } else {
      setProfiles((profileData as DashboardProfile[]) || []);
    }
    const { data: paymentData, error: paymentError } = await supabase
      .from("payments")
      .select("id, user_id, email, plan, amount_bdt, discount_code, sender_bkash_number, trx_id, status, created_at")
      .order("created_at", { ascending: false });
    if (paymentError) {
      if (isMissingTableError(paymentError.message)) {
        setSetupMissing(true);
      } else {
        setError(paymentError.message);
      }
    } else {
      setPayments((paymentData as Payment[]) || []);
    }
    const { data: scriptData, error: scriptError } = await supabase
      .from("scripts")
      .select("id, title, description, code, category, created_at")
      .order("created_at", { ascending: false });
    if (scriptError && /category|column/i.test(scriptError.message)) {
      // category column not set up yet (supabase-scripts-category.sql
      // not run) — fall back to the base columns; every script counts
      // as Vector until the file is run.
      const fallback = await supabase
        .from("scripts")
        .select("id, title, description, code, created_at")
        .order("created_at", { ascending: false });
      if (!fallback.error && fallback.data) {
        setScripts((fallback.data as Script[]) || []);
      } else if (fallback.error) {
        if (isMissingTableError(fallback.error.message)) {
          setScriptsMissing(true);
        }
      }
    } else if (scriptError) {
      if (isMissingTableError(scriptError.message)) {
        setScriptsMissing(true);
      }
    } else {
      setScripts((scriptData as Script[]) || []);
    }
    // Student discount codes: a missing table leaves the list empty
    // instead of breaking the dashboard.
    const { data: codeData, error: codeFetchError } = await supabase
      .from("discount_codes")
      .select("id, code, discount_percent, active, used_by, used_at, created_at")
      .order("created_at", { ascending: false });
    if (codeFetchError) {
      if (isMissingTableError(codeFetchError.message)) {
        setCodesMissing(true);
      }
    } else {
      setCodes((codeData as DiscountCode[]) || []);
    }
    // Referral summary (Phase 6): live commission + withdrawal counts.
    // Each query settles on its own — a missing referral table leaves
    // the summary as "not set up" instead of breaking the dashboard.
    const [commRes, wdRes] = await Promise.all([
      supabase.from("referral_commissions").select("amount_bdt, status"),
      supabase.from("withdrawal_requests").select("status"),
    ]);
    if (!commRes.error && !wdRes.error && Array.isArray(commRes.data) && Array.isArray(wdRes.data)) {
      const commissions = commRes.data as { amount_bdt: number; status: string }[];
      const withdrawals = wdRes.data as { status: string }[];
      setRefSummary({
        paidReferrals: commissions.filter((c) => c.status !== "reversed").length,
        availableCommission: commissions
          .filter((c) => c.status === "available")
          .reduce((sum, c) => sum + (c.amount_bdt || 0), 0),
        pendingWithdrawals: withdrawals.filter((w) => w.status === "pending").length,
      });
    }
  };

  const loadCodesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("discount_codes")
      .select("id, code, discount_percent, active, used_by, used_at, created_at")
      .order("created_at", { ascending: false });
    if (!fetchError && data) setCodes(data as DiscountCode[]);
  };

  const loadScriptsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("scripts")
      .select("id, title, description, code, category, created_at")
      .order("created_at", { ascending: false });
    if (!fetchError && data) {
      setScripts(data as Script[]);
      return;
    }
    if (fetchError && /category|column/i.test(fetchError.message)) {
      // Category column not set up yet — retry without it.
      const fallback = await supabase
        .from("scripts")
        .select("id, title, description, code, created_at")
        .order("created_at", { ascending: false });
      if (!fallback.error && fallback.data) setScripts(fallback.data as Script[]);
    }
  };

  const onScriptFile = (file: File | undefined) => {
    if (!file) return;
    if (!/\.jsx?$|\.txt$/i.test(file.name)) {
      setSError("Please choose a .jsx, .js or .txt script file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSCode(String(reader.result || ""));
      setSFileName(file.name);
      setSError("");
      if (!sTitle) setSTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    };
    reader.onerror = () => setSError("That file could not be read. Please try again.");
    reader.readAsText(file);
  };

  const uploadScript = async () => {
    setSError("");
    setSSaved("");
    if (!sTitle.trim()) {
      setSError("Please give the script a title.");
      return;
    }
    if (!sCode.trim()) {
      setSError("Please paste the script code, or upload a .jsx file.");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) return;
    setSBusy(true);
    const categoryLabel = scriptCategoryLabel(sCategory);
    const { error: insertError } = await supabase.from("scripts").insert({
      title: sTitle.trim(),
      description: sDescription.trim(),
      code: sCode.trim(),
      category: sCategory,
    });
    if (insertError && /category|column/i.test(insertError.message)) {
      // Category column not set up yet (supabase-scripts-category.sql
      // not run) — save without it so the upload still works. The
      // script shows under Vector Scripts until that file is run.
      const retry = await supabase.from("scripts").insert({
        title: sTitle.trim(),
        description: sDescription.trim(),
        code: sCode.trim(),
      });
      setSBusy(false);
      if (retry.error) {
        setSError(retry.error.message);
        return;
      }
      setSSaved(`“${sTitle.trim()}” uploaded — it now shows in the Script Collection for all contributors. Note: it shows under Vector Scripts until supabase-scripts-category.sql is run in the Supabase dashboard; run it to enable the ${categoryLabel} category.`);
      setSTitle("");
      setSDescription("");
      setSCode("");
      setSFileName("");
      await loadScriptsOnly();
      return;
    }
    setSBusy(false);
    if (insertError) {
      if (isMissingTableError(insertError.message)) {
        setScriptsMissing(true);
        setSError("The scripts table is not set up yet. Run supabase-scripts.sql in the Supabase dashboard (SQL Editor), then try again.");
      } else {
        setSError(insertError.message);
      }
      return;
    }
    setSSaved(`“${sTitle.trim()}” uploaded under ${categoryLabel} — it now shows in the ${categoryLabel} Scripts tab of the Script Collection for all contributors.`);
    setSTitle("");
    setSDescription("");
    setSCode("");
    setSFileName("");
    await loadScriptsOnly();
  };

  const deleteScript = async (id: string, title: string) => {
    if (!window.confirm(`Delete the script “${title}”? It will disappear from the Script Collection for everyone.`)) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setDeletingId(id);
    const { error: deleteError } = await supabase.from("scripts").delete().eq("id", id);
    setDeletingId(null);
    if (deleteError) {
      setSError(deleteError.message);
      return;
    }
    setScripts(scripts.filter((s) => s.id !== id));
  };

  /** Random code in the shape STU-XXXXXX (letters + digits, no look-alikes). */
  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const suffix = Array.from(bytes, (b) => chars[b % chars.length]).join("");
    setCodeInput(`STU-${suffix}`);
    setCodeError("");
    setCodeSaved("");
  };

  const createCode = async () => {
    setCodeError("");
    setCodeSaved("");
    const code = codeInput.trim().toUpperCase();
    if (!code) {
      setCodeError("Type a code, or generate one.");
      return;
    }
    if (!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(code)) {
      setCodeError("Codes use letters, digits and hyphens only (3–32 characters).");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) return;
    setCodeBusy(true);
    const { error: insertError } = await supabase.from("discount_codes").insert({
      code,
      discount_percent: 50,
    });
    setCodeBusy(false);
    if (insertError) {
      if (isMissingTableError(insertError.message)) {
        setCodesMissing(true);
        setCodeError("The discount-codes table is not set up yet. Run supabase-discount-codes.sql in the Supabase dashboard (SQL Editor), then try again.");
      } else if (/duplicate key|already exists/i.test(insertError.message)) {
        setCodeError(`The code “${code}” already exists — pick another one.`);
      } else {
        setCodeError(insertError.message);
      }
      return;
    }
    setCodeSaved(`Code “${code}” created — 50% off one paid-plan purchase, single use.`);
    setCodeInput("");
    await loadCodesOnly();
  };

  const deactivateCode = async (id: string, code: string) => {
    if (!window.confirm(`Deactivate the code “${code}”? It will stop working at once — nobody can use it afterwards.`)) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setDeactivatingId(id);
    const { error: updateError } = await supabase.from("discount_codes").update({ active: false }).eq("id", id);
    setDeactivatingId(null);
    if (updateError) {
      setCodeError(updateError.message);
      return;
    }
    setCodeSaved(`Code “${code}” deactivated.`);
    await loadCodesOnly();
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

  if (state === "denied") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow="Admin" title="Not allowed" description="You are not allowed to view this page." />
          <p className="mt-6 text-sm text-slate-600">
            This page is for the site owner only. <Link className="font-semibold text-cyan-dark hover:underline" href="/login">Log in →</Link>
          </p>
        </div>
      </section>
    );
  }

  const totalContributors = profiles.length;
  const activePlans = profiles.filter((p) => p.plan_active).length;
  // Free Plan count (owner, 2026-11-30): every contributor whose
  // stored plan is 'Free', counted together.
  const freePlanCount = profiles.filter((p) => p.plan === "Free").length;
  const pendingPayments = payments.filter((p) => p.status === "pending").length;
  const approvedRevenue = payments
    .filter((p) => p.status === "approved")
    .reduce((sum, p) => sum + p.amount_bdt, 0);
  const recentPayments = payments.slice(0, 10);
  // Profiles store no email; show the email from a payment where known.
  const paymentEmailByUser: Record<string, string> = {};
  for (const p of payments) {
    if (p.email && !paymentEmailByUser[p.user_id]) paymentEmailByUser[p.user_id] = p.email;
  }
  // Discount codes: who used a code, by the email on their payment.
  const codeUserEmailByCode: Record<string, string> = {};
  for (const p of payments) {
    if (p.discount_code && p.email && !codeUserEmailByCode[p.discount_code.toUpperCase()]) {
      codeUserEmailByCode[p.discount_code.toUpperCase()] = p.email;
    }
  }
  // RLS hides other users' rows if the owner SELECT policy was never
  // run: payments exist (so contributors exist) but no profiles load.
  const profilesBlocked = state === "ready" && payments.length > 0 && profiles.length === 0;

  const stats = [
    { label: "Total contributors", value: state === "loading" ? "…" : String(totalContributors) },
    { label: "Active plans", value: state === "loading" ? "…" : String(activePlans) },
    { label: "Free Plan", value: state === "loading" ? "…" : String(freePlanCount) },
    { label: "Pending payments", value: state === "loading" ? "…" : String(pendingPayments) },
    { label: "Total approved revenue (BDT)", value: state === "loading" ? "…" : `BDT ${approvedRevenue.toLocaleString("en-US")}` },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <SectionHeading align="left" eyebrow="Admin" title="Admin dashboard" description="Overview of contributors, plans and payments." />
        {(setupMissing || profilesBlocked) && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            The contributor list is not set up yet. Run supabase-admin.sql in the Supabase dashboard (SQL Editor), then reload this page.
          </p>
        )}
        {error && <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-600">{s.label}</p>
              <p className="mt-2 text-2xl font-bold text-navy">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          <Link href="/admin/payments" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Payments review →</Link>
          <Link href="/admin/referrals" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Referral management →</Link>
          <Link href="/admin/withdrawals" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Withdrawal review →</Link>
        </div>

        <h2 className="mt-10 text-lg font-bold text-navy">Referrals</h2>
        {refSummary === null ? (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Referral stats will appear here once the database update is live (run supabase-referrals.sql).
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-600">Successful paid referrals</p>
              <p className="mt-2 text-2xl font-bold text-navy">{refSummary.paidReferrals}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-600">Available commission (BDT)</p>
              <p className="mt-2 text-2xl font-bold text-navy">৳{refSummary.availableCommission.toLocaleString("en-US")}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-600">Pending withdrawals</p>
              <p className="mt-2 text-2xl font-bold text-navy">{refSummary.pendingWithdrawals}</p>
            </div>
          </div>
        )}

        <h2 className="mt-10 text-lg font-bold text-navy">Student discount codes</h2>
        <p className="mt-1 text-sm text-slate-600">One code per Team IT Center student — each code gives 50% off one paid-plan purchase, single use. Create a code here and give it to the student.</p>
        {codesMissing && (
          <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            The discount-codes table is not set up yet. Run supabase-discount-codes.sql in the Supabase dashboard (SQL Editor), then reload this page.
          </p>
        )}
        <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
          <label className="block text-sm font-semibold text-navy" htmlFor="admin-discount-code">New code</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              id="admin-discount-code"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Example: STU-XXXXXX"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-slate-700"
            />
            <button type="button" onClick={generateCode} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
              Generate one
            </button>
            <button type="button" onClick={createCode} disabled={codeBusy} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {codeBusy ? "Creating…" : "Create code"}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Fixed 50% off, single use. The code works until it is used once or deactivated.</p>
          {codeError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{codeError}</p>}
          {codeSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{codeSaved}</p>}
        </div>

        <h3 className="mt-8 text-base font-bold text-navy">Codes ({codes.length})</h3>
        {codes.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No codes created yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {codes.map((c) => (
              <article key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <p className="font-semibold text-navy">{c.code} <span className="text-sm font-normal text-slate-500">· {c.discount_percent}% off</span></p>
                  <p className="mt-1 text-sm text-slate-600">
                    {c.used_by ? (
                      <>Used{c.used_at ? ` on ${new Date(c.used_at).toLocaleDateString("en-GB")}` : ""}{codeUserEmailByCode[c.code.toUpperCase()] ? ` by ${codeUserEmailByCode[c.code.toUpperCase()]}` : ""}</>
                    ) : c.active ? (
                      "Unused"
                    ) : (
                      "Inactive"
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Created {new Date(c.created_at).toLocaleDateString("en-GB")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-1 text-xs font-semibold ${c.used_by ? "bg-slate-100 text-slate-600" : c.active ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                    {c.used_by ? "Used" : c.active ? "Unused" : "Inactive"}
                  </span>
                  {c.active && !c.used_by && (
                    <button type="button" disabled={deactivatingId === c.id} onClick={() => deactivateCode(c.id, c.code)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                      {deactivatingId === c.id ? "Deactivating…" : "Deactivate"}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <h2 className="mt-10 text-lg font-bold text-navy">Contributors</h2>
        {state === "loading" ? (
          <p className="mt-4 text-sm text-slate-600">Loading contributors…</p>
        ) : profiles.length === 0 ? (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No contributors yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Paid until</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3 font-medium text-navy">{p.full_name || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{paymentEmailByUser[p.id] || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{p.plan || "No plan"}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {isPaidPlanName(p.plan)
                        ? isPlanExpired(p.plan_expires_at)
                          ? `Expired ${formatPaidUntil(p.plan_expires_at)}`
                          : formatPaidUntil(p.plan_expires_at)
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.plan_active ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
                        {p.plan_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{new Date(p.created_at).toLocaleDateString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h2 className="mt-10 text-lg font-bold text-navy">Recent payments</h2>
        {state === "loading" ? (
          <p className="mt-4 text-sm text-slate-600">Loading payments…</p>
        ) : recentPayments.length === 0 ? (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No payments yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {recentPayments.map((p) => (
              <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-navy">{p.plan} · BDT {p.amount_bdt.toLocaleString("en-US")}</p>
                    <p className="mt-1 text-sm text-slate-600">{p.email || "No email"} · {new Date(p.created_at).toLocaleString("en-GB")}</p>
                    <p className="mt-1 text-sm text-slate-600">Sent from bKash: <strong className="text-navy">{p.sender_bkash_number}</strong> · TrxID: <strong className="text-navy">{p.trx_id}</strong></p>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.status === "approved" ? "bg-green-100 text-green-800" : p.status === "pending" ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}`}>
                    {p.status[0].toUpperCase() + p.status.slice(1)}
                  </span>
                </div>
              </article>
            ))}
            <p className="pt-2 text-sm text-slate-600">
              <Link className="font-semibold text-cyan-dark hover:underline" href="/admin/payments">Review all payments and approve →</Link>
            </p>
          </div>
        )}

        <h2 className="mt-10 text-lg font-bold text-navy">Script Collection</h2>
        <p className="mt-1 text-sm text-slate-600">Upload a script here and it appears in the Script Collection for all contributors — under Vector Scripts or Photoshop Scripts, whichever category you pick below.</p>
        {scriptsMissing && (
          <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            The scripts table is not set up yet. Run supabase-scripts.sql in the Supabase dashboard (SQL Editor), then reload this page.
          </p>
        )}
        <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
          <label className="block text-sm font-semibold text-navy" htmlFor="admin-script-title">Script title</label>
          <input
            id="admin-script-title"
            type="text"
            value={sTitle}
            onChange={(e) => setSTitle(e.target.value)}
            placeholder="Example: Export all artboards as PNG"
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          />

          <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-script-desc">Description — what does this script do?</label>
          <textarea
            id="admin-script-desc"
            value={sDescription}
            onChange={(e) => setSDescription(e.target.value)}
            rows={3}
            placeholder="Write a short description contributors will read before they download it."
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          />

          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-navy">Category — where will this script appear?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              <label className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold ${sCategory === "vector" ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}>
                <input
                  type="radio"
                  name="admin-script-category"
                  value="vector"
                  checked={sCategory === "vector"}
                  onChange={() => setSCategory("vector")}
                  className="mr-2 accent-navy"
                />
                Vector
              </label>
              <label className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold ${sCategory === "photoshop" ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}>
                <input
                  type="radio"
                  name="admin-script-category"
                  value="photoshop"
                  checked={sCategory === "photoshop"}
                  onChange={() => setSCategory("photoshop")}
                  className="mr-2 accent-navy"
                />
                Photoshop
              </label>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {sCategory === "vector"
                ? "Shows under Vector Scripts in the Script Collection (Illustrator scripts)."
                : "Shows under Photoshop Scripts in the Script Collection (Photoshop scripts)."}
            </p>
          </fieldset>

          <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-script-code">Script code</label>
          <textarea
            id="admin-script-code"
            value={sCode}
            onChange={(e) => setSCode(e.target.value)}
            rows={8}
            placeholder="Paste your ExtendScript (.jsx) code here…"
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-700"
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
              Upload a .jsx file
              <input type="file" accept=".jsx,.js,.txt" className="hidden" onChange={(e) => onScriptFile(e.target.files?.[0])} />
            </label>
            {sFileName && <span className="text-xs text-slate-500">Loaded: {sFileName}</span>}
          </div>

          {sError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{sError}</p>}
          {sSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{sSaved}</p>}

          <button type="button" onClick={uploadScript} disabled={sBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
            {sBusy ? "Uploading…" : "Upload script"}
          </button>
        </div>

        <h3 className="mt-8 text-base font-bold text-navy">Uploaded scripts ({scripts.length})</h3>
        {scripts.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No scripts uploaded yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {scripts.map((s) => (
              <article key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                    {s.title}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.category === "photoshop" ? "bg-cyan/15 text-cyan-dark" : "bg-navy/10 text-navy"}`}>
                      {scriptCategoryLabel(s.category)}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{new Date(s.created_at).toLocaleDateString("en-GB")}</p>
                </div>
                <button type="button" disabled={deletingId === s.id} onClick={() => deleteScript(s.id, s.title)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                  {deletingId === s.id ? "Deleting…" : "Delete"}
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
