"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type Payment } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

type DashboardProfile = {
  id: string;
  full_name: string | null;
  plan: string | null;
  plan_active: boolean;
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

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, plan, plan_active, created_at")
      .order("created_at", { ascending: false });
    if (profileError) {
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
      .select("id, user_id, email, plan, amount_bdt, sender_bkash_number, trx_id, status, created_at")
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
  // RLS hides other users' rows if the owner SELECT policy was never
  // run: payments exist (so contributors exist) but no profiles load.
  const profilesBlocked = state === "ready" && payments.length > 0 && profiles.length === 0;

  const stats = [
    { label: "Total contributors", value: state === "loading" ? "…" : String(totalContributors) },
    { label: "Active plans", value: state === "loading" ? "…" : String(activePlans) },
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

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-600">{s.label}</p>
              <p className="mt-2 text-2xl font-bold text-navy">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          <Link href="/admin/payments" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Payments review →</Link>
          <Link href="/" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">View site →</Link>
          <Link href="/pricing" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">Pricing →</Link>
        </div>

        <h2 className="mt-10 text-lg font-bold text-navy">Contributors</h2>
        {state === "loading" ? (
          <p className="mt-4 text-sm text-slate-600">Loading contributors…</p>
        ) : profiles.length === 0 ? (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No contributors yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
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
      </div>
    </section>
  );
}
