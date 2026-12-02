"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";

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
 * only — currently Script Collection and Remove Background
 * (Remove Background paid-only, owner 2026-12-02). Opens only when the profile has
 * plan_active = true AND plan != 'Free'. The owner account is exempt
 * (his own profile plan is 'Free', but he must be able to open his
 * own tools). A signed-in Free user sees a locked screen saying the
 * tool is on paid plans, with a /pricing upgrade link — NOT a
 * 'sign up free' prompt. A signed-out visitor sees the existing
 * login prompt. Video Studio is NOT paid-only (final video rule,
 * owner 2026-11-30: Free gets 10 videos/month, capped inside
 * MotionStudio) — it uses this gate without paidOnly. The IP Risk
 * Checker is gated inside its own component instead (IpRiskDemo).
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
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState("");
  const [planActive, setPlanActive] = useState(false);
  /** True once the session + profile check has settled. */
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setChecked(true);
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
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
        <p className="text-sm text-slate-600">Checking your plan…</p>
      </div>
    );
  }

  // Paid-only lock, shown only to a signed-in Free user (a signed-out
  // visitor gets the login prompt below, as before).
  if (paidOnly && email && planActive && plan === "Free") {
    return (
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow={tool} title="This tool is on paid plans" description="This tool is available on paid plans only." />
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-600">Signed in as <strong className="text-navy">{email}</strong> on the Contributor Free Plan — {tool} needs a paid plan.</p>
          <p className="mt-2 text-sm text-slate-600">Upgrade to a paid plan to unlock it.</p>
          <Link href="/pricing" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">See pricing →</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <SectionHeading align="left" eyebrow={tool} title="This tool is locked" description="Log in with an active plan to unlock this tool — a paid plan, or the free Contributor Free Plan (৳0)." />
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {email ? (
          <p className="text-sm text-slate-600">Signed in as <strong className="text-navy">{email}</strong>, but your plan is not active.</p>
        ) : (
          <p className="text-sm text-slate-600">This tool is for contributors with an active plan.</p>
        )}
        <p className="mt-2 text-sm text-slate-600">Buy a plan — or sign up free (Free Plan, ৳0) — then log in to use it.</p>
        <p className="mt-3 text-sm font-semibold text-navy">Buy a plan, or sign up free, to unlock this tool.</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Login →</Link>
        <p className="mt-3 text-sm text-slate-600">No account yet? <Link className="font-semibold text-cyan-dark hover:underline" href="/signup">Sign up free →</Link></p>
      </div>
    </div>
  );
}
