"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase, type ClassAccess, type ClassPayment, type PaidClass } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

/**
 * Paid Classes in the contributor dashboard (owner, 2026-12-06
 * ~13:38): students see every paid class with its price and their
 * own lock status here — Unlocked (payment approved), Payment
 * pending (submitted, waiting for the owner's approval) or Locked.
 * The price shown is the one the owner set in the admin panel. When
 * the paid-classes tables are not set up yet this renders nothing
 * instead of breaking the dashboard. Students without an active
 * plan never reach this dashboard (its own gate); they still see
 * classes and prices on the homepage and /paid-classes and can pay
 * from the class page with only a signed-in account.
 */
export default function DashboardPaidClasses({ userId }: { userId: string }) {
  const { t } = useLanguage();
  const [classes, setClasses] = useState<PaidClass[] | null>(null);
  const [grants, setGrants] = useState<Set<string>>(new Set());
  const [pendingPayments, setPendingPayments] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    supabase
      .from("paid_classes")
      .select("id, title, description, price_bdt, video_count, created_at")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          if (!isMissingTableError(error.message)) setClasses([]);
          else setClasses([]);
          return;
        }
        setClasses((data as PaidClass[]) || []);
      });
    supabase
      .from("class_access")
      .select("class_id")
      .eq("user_id", userId)
      .then(({ data }) => {
        if (data) setGrants(new Set((data as ClassAccess[]).map((g) => g.class_id)));
      });
    supabase
      .from("class_payments")
      .select("class_id")
      .eq("user_id", userId)
      .eq("status", "pending")
      .then(({ data }) => {
        if (data) setPendingPayments(new Set((data as ClassPayment[]).map((p) => p.class_id)));
      });
  }, [userId]);

  if (classes === null || classes.length === 0) return null;

  return (
    <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-navy">{t("dash.paidClassesTitle")}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {t("dash.paidClassesDesc")}
      </p>
      <div className="mt-4 space-y-3">
        {classes.map((c) => {
          const unlocked = grants.has(c.id);
          const pending = !unlocked && pendingPayments.has(c.id);
          return (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-bg px-4 py-3">
              <div>
                <p className="font-semibold text-navy">{c.title}</p>
                <p className="text-sm text-slate-600">
                  ৳{c.price_bdt.toLocaleString("en-US")} · {c.video_count === 1 ? t("dash.classVideo", { count: c.video_count }) : t("dash.classVideos", { count: c.video_count })}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {unlocked ? (
                  <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">{t("dash.unlocked")}</span>
                ) : pending ? (
                  <span className="rounded-full bg-yellow-100 px-2.5 py-1 text-xs font-semibold text-yellow-800">{t("dash.paymentPending")}</span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{t("dash.lockedBadge")}</span>
                )}
                <Link href={`/paid-classes/${c.id}`} className="text-sm font-semibold text-cyan-dark hover:underline">
                  {unlocked ? t("dash.watch") : t("dash.viewClass")}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
