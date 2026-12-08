"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";
import { claimFreePlan } from "@/lib/plan";

/**
 * "Continue with Free" on the Pricing page (owner, 2026-11-30, label
 * owner 2026-12-06, screenshot cards).
 * Signed out → the button takes the visitor to /signup, where they can
 * sign up (Google or email/password) — or sign in from the "Already
 * have an account? Log in" link there if they already have an account.
 * A new sign-up gets the Free plan automatically; a signed-in visitor
 * lands on the dashboard with the Free plan. Signed in, no active
 * plan → the button activates the Contributor Free Plan (plan 'Free',
 * plan_active = true, ৳0 — no payment, no admin approval) on their
 * own account, then links to the dashboard. Signed in with an active
 * plan → shows it.
 */
export default function BookFreePlan() {
  const { t } = useLanguage();
  const [state, setState] = useState<"loading" | "signedOut" | "noPlan" | "active">("loading");
  const [planName, setPlanName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState("signedOut");
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session?.user) {
        setState("signedOut");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("plan, plan_active")
        .eq("id", data.session.user.id)
        .single();
      if (profile?.plan_active) {
        setPlanName(profile.plan || "");
        setState("active");
      } else {
        setState("noPlan");
      }
    });
  }, []);

  const book = async () => {
    setError("");
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) {
      setState("signedOut");
      setBusy(false);
      return;
    }
    // Claim through claim_free_plan() (SECURITY DEFINER, own row
    // only — direct profile writes are closed to the authenticated
    // role, finding F4, owner 2026-11-30).
    const ok = await claimFreePlan(supabase);
    setBusy(false);
    if (!ok) {
      setError(t("auth.freeBookError"));
      return;
    }
    setPlanName("Free");
    setState("active");
  };

  if (state === "loading") {
    return (
      <span className="mt-5 rounded-lg bg-slate-100 px-4 py-2 text-center text-sm font-semibold text-slate-500">
        {t("auth.freeChecking")}
      </span>
    );
  }
  if (state === "signedOut") {
    return (
      <Link
        href="/signup"
        className="mt-5 rounded-lg bg-cyan px-4 py-2 text-center text-sm font-semibold text-white hover:bg-cyan-dark"
      >
        {t("auth.continueFree")}
      </Link>
    );
  }
  if (state === "active") {
    return (
      <div className="mt-5">
        <p className="rounded-lg bg-emerald-50 px-4 py-2 text-center text-sm font-semibold text-emerald-700">
          ✓ {planName ? t("auth.planActiveNamed", { plan: planName }) : t("auth.planActiveGeneric")}
        </p>
        <Link
          href="/dashboard"
          className="mt-2 block rounded-lg bg-navy px-4 py-2 text-center text-sm font-semibold text-white hover:bg-navyDark"
        >
          {t("auth.goToDashboard")}
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={book}
        disabled={busy}
        className="w-full rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark disabled:opacity-50"
      >
        {busy ? t("auth.bookingBusy") : t("auth.continueFree")}
      </button>
      {error && <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
      <p className="mt-2 text-center text-xs text-slate-500">{t("auth.freeNoPayment")}</p>
    </div>
  );
}
