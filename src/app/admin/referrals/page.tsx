"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type AuditLog, type ReferralCommission } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { logAdminAction } from "@/lib/adminAudit";
import { setReferralSuspended } from "@/lib/plan";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

function isMissingColumnError(message: string): boolean {
  return /column .* does not exist|PGRST204/i.test(message);
}

type ReferrerRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  referral_code: string | null;
  referral_suspended: boolean;
};

type ConfigValues = {
  commission_rate_percent: string;
  min_withdrawal_bdt: string;
  free_daily_metadata_limit: string;
};

const CONFIG_LABELS: { key: keyof ConfigValues; label: string; hint: string; min: number; max: number }[] = [
  { key: "commission_rate_percent", label: "Commission rate (%)", hint: "Percent of the referee's first approved payment. 0–100.", min: 0, max: 100 },
  { key: "min_withdrawal_bdt", label: "Minimum withdrawal (BDT)", hint: "Lowest amount a contributor may request. Whole taka.", min: 1, max: 100000 },
  { key: "free_daily_metadata_limit", label: "Free-plan daily metadata limit", hint: "Metadata generations per day for the Contributor Free Plan.", min: 1, max: 1000 },
];

/**
 * Admin — referral management (owner only, Phase 6).
 * Only teamitcenter26@gmail.com may open this page; anyone else sees
 * a plain "not allowed" page. Everything is real DB data only:
 * - Stats: contributors, referral links, clicks, registered and paid
 *   referrals, commission totals (generated / pending / available)
 *   and withdrawal counts by status.
 * - Per-referrer table: code, clicks, registered referrals, paid
 *   referrals, commission earned, available balance (available
 *   commissions minus pending/approved withdrawals — the same
 *   formula the contributor dashboard uses), a plain fraud SIGNAL
 *   (not a verdict: many clicks with no signups, or clicks from very
 *   few sources), and a Suspend / Unsuspend control.
 * - Per-referrer commission history: click a referrer to load their
 *   commissions (newest first). The referee is shown only as
 *   "Customer" — never another user's email or name.
 * - Config controls (owner-only, writing app_config): commission
 *   rate, minimum withdrawal, free-plan daily limit. Each change
 *   writes an audit_logs row.
 * - Recent audit log (latest 20 admin/user actions).
 * - Suspend: sets profiles.referral_suspended. Suspended users do
 *   not earn new commissions — the commission trigger in
 *   supabase-referrals.sql skips suspended referrers, and the
 *   dashboard hides their referral link. Until that SQL is run, the
 *   column does not exist and the button reports that honestly.
 * - No demo/fake data: when supabase-referrals.sql has not been run,
 *   stats show "—" and lists show a plain setup note.
 */
export default function AdminReferralsPage() {
  const [state, setState] = useState<"loading" | "denied" | "ready">("loading");
  const [ownerId, setOwnerId] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [setupMissing, setSetupMissing] = useState(false);
  const [suspendColumnMissing, setSuspendColumnMissing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ---- Stats (null = unknown / tables not set up) ----
  const [totalContributors, setTotalContributors] = useState<number | null>(null);
  const [totalLinks, setTotalLinks] = useState<number | null>(null);
  const [totalClicks, setTotalClicks] = useState<number | null>(null);
  const [totalRegistered, setTotalRegistered] = useState<number | null>(null);
  const [totalPaid, setTotalPaid] = useState<number | null>(null);
  const [totalGenerated, setTotalGenerated] = useState<number | null>(null);
  const [pendingCommission, setPendingCommission] = useState<number | null>(null);
  const [availableCommission, setAvailableCommission] = useState<number | null>(null);
  const [withdrawalCounts, setWithdrawalCounts] = useState<Record<string, number> | null>(null);

  // ---- Per-referrer data ----
  const [referrers, setReferrers] = useState<ReferrerRow[]>([]);
  const [clicksByUser, setClicksByUser] = useState<Record<string, number>>({});
  const [distinctSourcesByUser, setDistinctSourcesByUser] = useState<Record<string, number>>({});
  const [registeredByUser, setRegisteredByUser] = useState<Record<string, number>>({});
  const [commissionsByUser, setCommissionsByUser] = useState<Record<string, ReferralCommission[]>>({});
  const [availableByUser, setAvailableByUser] = useState<Record<string, number>>({});

  // ---- Per-referrer commission history (loaded on demand) ----
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [history, setHistory] = useState<ReferralCommission[] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // ---- Config ----
  const [config, setConfig] = useState<ConfigValues>({
    commission_rate_percent: "",
    min_withdrawal_bdt: "",
    free_daily_metadata_limit: "",
  });
  const [configKnown, setConfigKnown] = useState(false);
  const [configBusy, setConfigBusy] = useState<string | null>(null);

  // ---- Audit log ----
  const [audit, setAudit] = useState<AuditLog[] | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const settle = <T,>(p: PromiseLike<T>): Promise<T | null> =>
      Promise.resolve(p).then(
        (v) => v,
        () => null,
      );

    const [profilesRes, clicksRes, attrRes, commRes, wdRes, cfgRes, auditRes] = await Promise.all([
      settle(
        supabase
          .from("profiles")
          .select("id, full_name, email, referral_code, referral_suspended")
          .order("created_at", { ascending: false }),
      ),
      settle(supabase.from("referral_clicks").select("referrer_id, ip_hash")),
      settle(supabase.from("referral_attributions").select("referrer_id, status")),
      settle(
        supabase
          .from("referral_commissions")
          .select("id, referrer_id, referee_id, payment_id, amount_bdt, rate_percent, status, created_at")
          .order("created_at", { ascending: false }),
      ),
      settle(supabase.from("withdrawal_requests").select("user_id, amount_bdt, status")),
      settle(supabase.from("app_config").select("key, value")),
      settle(
        supabase
          .from("audit_logs")
          .select("id, actor_id, actor_email, action, entity_type, entity_id, details, created_at")
          .order("created_at", { ascending: false })
          .limit(20),
      ),
    ]);

    // Profiles (with fallback when the suspend column is missing).
    let profiles: ReferrerRow[] | null = null;
    if (profilesRes && !profilesRes.error && Array.isArray(profilesRes.data)) {
      profiles = (profilesRes.data as ReferrerRow[]).map((p) => ({
        ...p,
        referral_suspended: Boolean(p.referral_suspended),
      }));
    } else if (profilesRes?.error && isMissingColumnError(profilesRes.error.message)) {
      setSuspendColumnMissing(true);
      const fallback = await supabase
        .from("profiles")
        .select("id, full_name, email, referral_code")
        .order("created_at", { ascending: false });
      if (!fallback.error && Array.isArray(fallback.data)) {
        profiles = (fallback.data as { id: string; full_name: string | null; email: string | null; referral_code: string | null }[]).map(
          (p) => ({ ...p, referral_suspended: false }),
        );
      }
    } else if (profilesRes?.error && isMissingTableError(profilesRes.error.message)) {
      setSetupMissing(true);
    } else if (profilesRes?.error) {
      setError(profilesRes.error.message);
    }
    if (profiles) {
      setReferrers(profiles);
      setTotalContributors(profiles.length);
      setTotalLinks(profiles.filter((p) => p.referral_code).length);
    }

    if (clicksRes && !clicksRes.error && Array.isArray(clicksRes.data)) {
      const rows = clicksRes.data as { referrer_id: string | null; ip_hash: string | null }[];
      setTotalClicks(rows.length);
      const perUser: Record<string, number> = {};
      const sources: Record<string, Set<string>> = {};
      for (const r of rows) {
        if (!r.referrer_id) continue;
        perUser[r.referrer_id] = (perUser[r.referrer_id] || 0) + 1;
        if (!sources[r.referrer_id]) sources[r.referrer_id] = new Set();
        if (r.ip_hash) sources[r.referrer_id].add(r.ip_hash);
      }
      setClicksByUser(perUser);
      const distinct: Record<string, number> = {};
      for (const [k, v] of Object.entries(sources)) distinct[k] = v.size;
      setDistinctSourcesByUser(distinct);
    } else if (clicksRes?.error && isMissingTableError(clicksRes.error.message)) {
      setSetupMissing(true);
    }

    if (attrRes && !attrRes.error && Array.isArray(attrRes.data)) {
      const rows = attrRes.data as { referrer_id: string; status: string }[];
      setTotalRegistered(rows.length);
      const perUser: Record<string, number> = {};
      for (const r of rows) perUser[r.referrer_id] = (perUser[r.referrer_id] || 0) + 1;
      setRegisteredByUser(perUser);
    } else if (attrRes?.error && isMissingTableError(attrRes.error.message)) {
      setSetupMissing(true);
    }

    let commissions: ReferralCommission[] = [];
    if (commRes && !commRes.error && Array.isArray(commRes.data)) {
      commissions = commRes.data as ReferralCommission[];
      const live = commissions.filter((c) => c.status !== "reversed");
      setTotalPaid(live.length);
      setTotalGenerated(live.reduce((s, c) => s + (c.amount_bdt || 0), 0));
      setPendingCommission(
        commissions.filter((c) => c.status === "pending" || c.status === "payable").reduce((s, c) => s + (c.amount_bdt || 0), 0),
      );
      setAvailableCommission(
        commissions.filter((c) => c.status === "available").reduce((s, c) => s + (c.amount_bdt || 0), 0),
      );
      const perUser: Record<string, ReferralCommission[]> = {};
      for (const c of commissions) {
        if (!perUser[c.referrer_id]) perUser[c.referrer_id] = [];
        perUser[c.referrer_id].push(c);
      }
      setCommissionsByUser(perUser);
    } else if (commRes?.error && isMissingTableError(commRes.error.message)) {
      setSetupMissing(true);
    }

    if (wdRes && !wdRes.error && Array.isArray(wdRes.data)) {
      const rows = wdRes.data as { user_id: string; amount_bdt: number; status: string }[];
      const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0, paid: 0 };
      for (const r of rows) counts[r.status] = (counts[r.status] || 0) + 1;
      setWithdrawalCounts({ ...counts, total: rows.length });
      // Available per referrer = available commissions minus
      // pending/approved withdrawals (same formula as the dashboard).
      const avail: Record<string, number> = {};
      for (const c of commissions) {
        if (c.status !== "available") continue;
        avail[c.referrer_id] = (avail[c.referrer_id] || 0) + (c.amount_bdt || 0);
      }
      for (const r of rows) {
        if (r.status !== "pending" && r.status !== "approved") continue;
        avail[r.user_id] = Math.max(0, (avail[r.user_id] || 0) - (r.amount_bdt || 0));
      }
      setAvailableByUser(avail);
    } else if (wdRes?.error && isMissingTableError(wdRes.error.message)) {
      setSetupMissing(true);
    }

    if (cfgRes && !cfgRes.error && Array.isArray(cfgRes.data)) {
      const next: ConfigValues = { ...config };
      let known = false;
      for (const row of cfgRes.data as { key: string; value: string }[]) {
        if (row.key in next) {
          next[row.key as keyof ConfigValues] = row.value;
          known = true;
        }
      }
      setConfig(next);
      setConfigKnown(known);
    } else if (cfgRes?.error && isMissingTableError(cfgRes.error.message)) {
      setSetupMissing(true);
    }

    if (auditRes && !auditRes.error && Array.isArray(auditRes.data)) {
      setAudit(auditRes.data as AuditLog[]);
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
    // load() is stable for this page's lifetime; run once on owner check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleHistory = async (userId: string) => {
    if (expandedId === userId) {
      setExpandedId(null);
      setHistory(null);
      return;
    }
    setExpandedId(userId);
    setHistoryLoading(true);
    const supabase = getSupabase();
    if (supabase) {
      const { data, error } = await supabase
        .from("referral_commissions")
        .select("id, referrer_id, referee_id, payment_id, amount_bdt, rate_percent, status, created_at")
        .eq("referrer_id", userId)
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) setHistory(data as ReferralCommission[]);
      else setHistory(commissionsByUser[userId] || []);
    } else {
      setHistory(commissionsByUser[userId] || []);
    }
    setHistoryLoading(false);
  };

  const setSuspended = async (user: ReferrerRow, suspended: boolean) => {
    if (
      !window.confirm(
        suspended
          ? `Suspend referral benefits for ${user.email || user.referral_code || user.id}? They will earn no new commissions and their referral link will be hidden on their dashboard.`
          : `Lift the referral suspension for ${user.email || user.referral_code || user.id}? They will earn commissions again.`,
      )
    )
      return;
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase || !ownerId) return;
    setBusyId(user.id);
    // Suspend through set_referral_suspended() (SECURITY DEFINER,
    // owner only — direct profile writes are closed to the
    // authenticated role, finding F4, owner 2026-11-30).
    const result = await setReferralSuspended(supabase, user.id, suspended);
    setBusyId(null);
    if (!result.ok) {
      if (result.error && isMissingColumnError(result.error)) {
        setSuspendColumnMissing(true);
        setError(
          "The referral_suspended column does not exist yet — run the updated supabase-referrals.sql in the Supabase dashboard (SQL Editor), then try again.",
        );
      } else {
        setError(result.error || "Could not update the suspension.");
      }
      return;
    }
    const logged = await logAdminAction(
      supabase,
      { id: ownerId, email: ownerEmail },
      suspended ? "referral_suspended" : "referral_unsuspended",
      "profile",
      user.id,
      { referral_code: user.referral_code, email: user.email },
    );
    setReferrers((prev) => prev.map((p) => (p.id === user.id ? { ...p, referral_suspended: suspended } : p)));
    setMessage(
      suspended
        ? `Referral benefits suspended for ${user.email || user.referral_code || user.id}. They earn no new commissions.${logged ? "" : " (Audit log could not be saved — run supabase-referrals.sql.)"}`
        : `Referral suspension lifted for ${user.email || user.referral_code || user.id}.${logged ? "" : " (Audit log could not be saved — run supabase-referrals.sql.)"}`,
    );
  };

  const saveConfig = async (key: keyof ConfigValues) => {
    const meta = CONFIG_LABELS.find((c) => c.key === key);
    if (!meta) return;
    const raw = config[key].trim();
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n < meta.min || n > meta.max) {
      setError(`${meta.label} must be a whole number from ${meta.min} to ${meta.max}.`);
      return;
    }
    setError("");
    setMessage("");
    const supabase = getSupabase();
    if (!supabase || !ownerId) return;
    setConfigBusy(key);
    const { error: updError } = await supabase
      .from("app_config")
      .update({ value: String(n), updated_at: new Date().toISOString() })
      .eq("key", key);
    setConfigBusy(null);
    if (updError) {
      if (isMissingTableError(updError.message)) {
        setSetupMissing(true);
        setError("The app_config table is not set up yet — run supabase-referrals.sql, then try again.");
      } else {
        setError(updError.message);
      }
      return;
    }
    const logged = await logAdminAction(
      supabase,
      { id: ownerId, email: ownerEmail },
      "config_changed",
      "app_config",
      key,
      { new_value: String(n) },
    );
    setMessage(
      `${meta.label} is now ${n}.${logged ? "" : " (Audit log could not be saved — run supabase-referrals.sql.)"}`,
    );
    await load();
  };

  if (state === "loading") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">Checking…</p>
      </section>
    );
  }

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

  const money = (v: number | null) => (v === null ? "—" : `৳${v.toLocaleString("en-US")}`);
  const count = (v: number | null) => (v === null ? "—" : v.toLocaleString("en-US"));
  const stats: { label: string; value: string }[] = [
    { label: "Total Contributors", value: count(totalContributors) },
    { label: "Total Referral Links", value: count(totalLinks) },
    { label: "Total Referral Clicks", value: count(totalClicks) },
    { label: "Total Registered Referrals", value: count(totalRegistered) },
    { label: "Successful Paid Referrals", value: count(totalPaid) },
    { label: "Total Commission Generated", value: money(totalGenerated) },
    { label: "Pending Commission", value: money(pendingCommission) },
    { label: "Available Commission", value: money(availableCommission) },
    { label: "Total Withdrawal Requests", value: withdrawalCounts ? String(withdrawalCounts.total ?? 0) : "—" },
    { label: "Pending Withdrawals", value: withdrawalCounts ? String(withdrawalCounts.pending ?? 0) : "—" },
    { label: "Approved Withdrawals", value: withdrawalCounts ? String(withdrawalCounts.approved ?? 0) : "—" },
    { label: "Rejected Withdrawals", value: withdrawalCounts ? String(withdrawalCounts.rejected ?? 0) : "—" },
    { label: "Paid Withdrawals", value: withdrawalCounts ? String(withdrawalCounts.paid ?? 0) : "—" },
  ];

  /** Fraud SIGNAL, not a verdict — plain language, computed from clicks vs attributions. */
  const fraudSignal = (userId: string): string => {
    const clicks = clicksByUser[userId] || 0;
    const registered = registeredByUser[userId] || 0;
    const sources = distinctSourcesByUser[userId];
    if (clicks >= 10 && registered === 0) return `Signal: ${clicks} clicks, 0 signups`;
    if (clicks >= 10 && sources !== undefined && sources <= 2)
      return `Signal: ${clicks} clicks from only ${sources} source${sources === 1 ? "" : "s"}`;
    return "—";
  };

  const earnedByUser = (userId: string) =>
    (commissionsByUser[userId] || [])
      .filter((c) => c.status === "available" || c.status === "paid")
      .reduce((s, c) => s + (c.amount_bdt || 0), 0);
  const paidByUser = (userId: string) =>
    (commissionsByUser[userId] || []).filter((c) => c.status !== "reversed").length;

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-sm">
          <Link className="font-semibold text-cyan-dark hover:underline" href="/admin">← Back to dashboard</Link>
          {" · "}
          <Link className="font-semibold text-cyan-dark hover:underline" href="/admin/withdrawals">Withdrawals →</Link>
        </p>
        <div className="mt-4">
          <SectionHeading
            align="left"
            eyebrow="Admin"
            title="Referral management"
            description="Referral stats, per-contributor earnings, fraud signals, suspensions and referral settings — all from the live database."
          />
        </div>
        {setupMissing && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            The referral tables are not set up yet. Run supabase-referrals.sql in the Supabase dashboard (SQL Editor), then reload this page. Numbers show “—” until then.
          </p>
        )}
        {suspendColumnMissing && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            The referral_suspended column is not in the database yet. Run the updated supabase-referrals.sql (it adds the column), then reload this page. Suspend buttons will report this until then.
          </p>
        )}
        {error && <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        {message && <p className="mt-6 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-800">{message}</p>}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-600">{s.label}</p>
              <p className="mt-2 text-2xl font-bold text-navy">{s.value}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-10 text-lg font-bold text-navy">Referrers</h2>
        <p className="mt-1 text-sm text-slate-600">
          Fraud signals are hints from clicks vs signups, not verdicts — check before acting. Suspended referrers earn no new
          commissions and their referral link is hidden on their dashboard.
        </p>
        {referrers.length === 0 ? (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            {setupMissing ? "No referrers — the referral tables are not set up yet." : "No contributors yet."}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Referrer</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Clicks</th>
                  <th className="px-4 py-3 font-semibold">Registered</th>
                  <th className="px-4 py-3 font-semibold">Paid</th>
                  <th className="px-4 py-3 font-semibold">Earned</th>
                  <th className="px-4 py-3 font-semibold">Available</th>
                  <th className="px-4 py-3 font-semibold">Fraud signal</th>
                  <th className="px-4 py-3 font-semibold">Status / Action</th>
                </tr>
              </thead>
              <tbody>
                {referrers.map((r) => (
                  <Fragment key={r.id}>
                    <tr className="border-b border-slate-100">
                      <td className="px-4 py-3">
                        <p className="font-medium text-navy">{r.full_name || "—"}</p>
                        <p className="text-xs text-slate-500">{r.email || "No email"}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{r.referral_code || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{clicksByUser[r.id] ?? 0}</td>
                      <td className="px-4 py-3 text-slate-600">{registeredByUser[r.id] ?? 0}</td>
                      <td className="px-4 py-3 text-slate-600">{paidByUser(r.id)}</td>
                      <td className="px-4 py-3 text-slate-600">৳{earnedByUser(r.id).toLocaleString("en-US")}</td>
                      <td className="px-4 py-3 text-slate-600">৳{(availableByUser[r.id] ?? 0).toLocaleString("en-US")}</td>
                      <td className="px-4 py-3 text-slate-600">{fraudSignal(r.id)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-2">
                          <span
                            className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${r.referral_suspended ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}
                          >
                            {r.referral_suspended ? "Suspended" : "Active"}
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => void toggleHistory(r.id)}
                              className="text-xs font-semibold text-cyan-dark hover:underline"
                            >
                              {expandedId === r.id ? "Hide history" : "View history"}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => void setSuspended(r, !r.referral_suspended)}
                              className="text-xs font-semibold text-red-700 hover:underline disabled:opacity-50"
                            >
                              {busyId === r.id ? "Working…" : r.referral_suspended ? "Unsuspend" : "Suspend"}
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                    {expandedId === r.id && (
                      <tr key={`${r.id}-history`} className="border-b border-slate-100 bg-bg">
                        <td colSpan={9} className="px-4 py-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Commission history — {r.referral_code || r.email || "referrer"}
                          </p>
                          {historyLoading ? (
                            <p className="mt-2 text-sm text-slate-600">Loading…</p>
                          ) : !history || history.length === 0 ? (
                            <p className="mt-2 text-sm text-slate-600">No commissions yet.</p>
                          ) : (
                            <ul className="mt-2 space-y-2">
                              {history.map((c) => (
                                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                                  <p className="text-sm text-slate-700">
                                    <strong className="text-navy">৳{(c.amount_bdt || 0).toLocaleString("en-US")}</strong>
                                    {" · Customer · "}
                                    {c.rate_percent}% ·{" "}
                                    {new Date(c.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                                  </p>
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize text-slate-600">
                                    {c.status}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h2 className="mt-10 text-lg font-bold text-navy">Referral settings</h2>
        <p className="mt-1 text-sm text-slate-600">
          Changes write to app_config and are logged in the audit trail below. Current values are read from the database.
        </p>
        {configKnown ? (
          <div className="mt-4 space-y-4">
            {CONFIG_LABELS.map((c) => (
              <div key={c.key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <label htmlFor={`cfg-${c.key}`} className="block text-sm font-semibold text-navy">
                  {c.label}
                </label>
                <p className="mt-1 text-xs text-slate-500">{c.hint}</p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    id={`cfg-${c.key}`}
                    type="number"
                    min={c.min}
                    max={c.max}
                    step={1}
                    inputMode="numeric"
                    value={config[c.key]}
                    onChange={(e) => setConfig((prev) => ({ ...prev, [c.key]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:max-w-xs"
                  />
                  <button
                    type="button"
                    disabled={configBusy === c.key}
                    onClick={() => void saveConfig(c.key)}
                    className="shrink-0 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                  >
                    {configBusy === c.key ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Settings will appear here once the database update is live (app_config table).
          </p>
        )}

        <h2 className="mt-10 text-lg font-bold text-navy">Recent audit log</h2>
        {audit === null ? (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Audit log will appear here once the database update is live.
          </p>
        ) : audit.length === 0 ? (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No audit entries yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {audit.map((a) => (
              <li key={a.id} className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                <p>
                  <strong className="text-navy">{a.action}</strong>
                  {a.entity_type ? ` · ${a.entity_type}` : ""}
                  {a.entity_id ? ` · ${a.entity_id.slice(0, 8)}…` : ""} · {a.actor_email || "—"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(a.created_at).toLocaleString("en-GB")}
                  {a.details && Object.keys(a.details).length > 0 ? ` · ${JSON.stringify(a.details)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
