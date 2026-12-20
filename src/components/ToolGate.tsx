"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";
import { useLanguage } from "@/lib/language";
import { getPricingEnabled } from "@/lib/pricingToggle";

/**
 * ToolGate — hides a working tool until the visitor is signed in
 * WITH an active plan (owner's rule, 2026-11-29; Free Plan, Phase 2:
 * plan 'Free' with plan_active = true opens the tool exactly like a
 * paid plan). Fail closed: a neutral loading line is the initial
 * render (including server-side), and the tool only appears after the
 * client-side check proves an active plan. The locked screen appears
 * only after the check settles with no active plan — so a paid
 * customer never flashes the lock while the check is running
 * (owner, 2026-12-02). Everyone else sees the locked screen with
 * Login (returns here via ?next=) and pricing links.
 *
 * paidOnly (owner, 2026-11-30): for tools that are on paid plans
 * only — currently Metadata Remover (Metadata Remover paid-only,
 * owner 2026-12-02) and Video Studio (owner, 2026-12-06: LOCKED
 * for Free, paid only — supersedes the 2026-11-30 Free 10
 * videos/month rule). Script Collection was paid-only until
 * 2026-12-10, when the owner moved some scripts to the Free plan:
 * it now opens for any active plan, Free included, and Free users
 * only ever receive free rows (RLS, supabase-scripts-free.sql).
 * Opens only when the profile has
 * plan_active = true AND plan != 'Free'. The owner account is exempt
 * (his own profile plan is 'Free', but he must be able to open his
 * own tools). A signed-in Free user sees a locked screen saying the
 * tool is on paid plans, with a /pricing upgrade link — NOT a
 * 'sign up free' prompt. A signed-out visitor sees the existing
 * login prompt. The IP Risk Checker is gated inside its own
 * component instead (IpRiskDemo).
 */
export default function ToolGate({
  tool,
  next,
  paidOnly,
  children,
}: {
  tool: string;
  next: string;
  paidOnly?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState("");
  const [planActive, setPlanActive] = useState(false);
  /** Pricing system toggle (owner, 2026-12-12; access model
   *  2026-12-20): OFF = tools free for any signed-in account;
   *  ON = signed-in + active plan. Null until read. */
  const [pricingEnabled, setPricingEnabled] = useState<boolean | null>(null);
  /** True once the session + profile check has settled. */
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setChecked(true);
      return;
    }
    Promise.all([supabase.auth.getSession(), getPricingEnabled(supabase)]).then(async ([{ data }, pricingOn]) => {
      setPricingEnabled(pricingOn);
      const user = data.session?.user;
      // Pricing OFF (owner, 2026-12-20 access model): tools are
      // FREE but require an email sign-in — any signed-in account
      // opens the tool (no plan, no payment); signed-out visitors
      // get the free sign-in prompt below. Pricing ON restores the
      // sign-in + plan gate below exactly.
      if (!pricingOn) {
        setEmail(user?.email || "");
        if (user) setOpen(true);
        setChecked(true);
        return;
      }
      if (!user) {
        setChecked(true);
        return;
      }
      setEmail(user.email || "");
      // Effective plan (owner, 2026-11-30): a paid plan past its
      // plan_expires_at reads as 'Free' — paid-only tools lock and
      // free limits apply, with no admin action needed.
      const profile = await readPlanColumns(supabase, user.id);
      const planValue = getEffectivePlan(profile ?? { plan: "", plan_expires_at: null });
      const active = profile?.plan_active === true;
      setPlan(planValue);
      setPlanActive(active);
      const isOwner =
        !!user.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
      if (active && (!paidOnly || planValue !== "Free" || isOwner)) setOpen(true);
      setChecked(true);
    });
  }, [paidOnly]);

  if (open) return <>{children}</>;

  // Wait for the plan check before showing any lock, so nobody
  // flashes the lock screen while the check is still running —
  // a paid customer opens the tool directly and never sees the
  // lock at all. (Paid-only tools had this guard already; the
  // general path did not — owner, 2026-12-02.)
  if (!checked) {
    return (
      <div className="mx-auto max-w-md">
        <p className="text-sm text-slate-600">{t("toolgate.checking")}</p>
      </div>
    );
  }

  // Paid-only lock, shown only to a signed-in Free user (a signed-out
  // visitor gets the login prompt below, as before).
  if (pricingEnabled && paidOnly && email && planActive && plan === "Free") {
    return (
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow={tool} title={t("toolgate.paidOnlyTitle")} description={t("toolgate.paidOnlyDesc")} />
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-600">{t("toolgate.signedInFree", { email, tool })}</p>
          <p className="mt-2 text-sm text-slate-600">{t("toolgate.upgrade")}</p>
          <Link href="/pricing" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">{t("common.seePricing")}</Link>
        </div>
      </div>
    );
  }

  // Pricing OFF + signed out (owner, 2026-12-20 access model):
  // the tool is free — it only needs a free email sign-in. The
  // page around this prompt stays public for SEO; running the
  // tool is what needs the account.
  if (pricingEnabled === false && !email) {
    return (
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow={tool} title={t("toolgate.freeSignInTitle")} description={t("toolgate.freeSignInDesc")} />
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-600">{t("toolgate.freeSignInNote")}</p>
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">{t("toolgate.loginBtn")}</Link>
          <p className="mt-3 text-sm text-slate-600">{t("toolgate.noAccount")} <Link className="font-semibold text-cyan-dark hover:underline" href={`/signup?next=${encodeURIComponent(next)}`}>{t("toolgate.signupFree")}</Link></p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <SectionHeading align="left" eyebrow={tool} title={t("toolgate.lockedTitle")} description={t("toolgate.lockedDesc")} />
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {email ? (
          <p className="text-sm text-slate-600">{t("toolgate.noPlan", { email })}</p>
        ) : (
          <p className="text-sm text-slate-600">{t("toolgate.forContributors")}</p>
        )}
        {pricingEnabled ? (
          <>
            <p className="mt-2 text-sm text-slate-600">{t("toolgate.buyPrompt")}</p>
            <p className="mt-3 text-sm font-semibold text-navy">{t("toolgate.buyOrSignup")}</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-slate-600">{t("pricingOff.freeNow")}</p>
        )}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">{t("toolgate.loginBtn")}</Link>
        <p className="mt-3 text-sm text-slate-600">{t("toolgate.noAccount")} <Link className="font-semibold text-cyan-dark hover:underline" href="/signup">{t("toolgate.signupFree")}</Link></p>
      </div>
    </div>
  );
}
