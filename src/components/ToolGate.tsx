"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase } from "@/lib/supabase/client";

/**
 * ToolGate — hides a working tool until the visitor is signed in
 * WITH an active purchased plan (owner's rule, 2026-11-29).
 * Fail closed: the locked screen is the initial render (including
 * server-side), and the tool only appears after the client-side
 * check proves an active plan. Everyone else sees the locked
 * screen with Login (returns here via ?next=) and pricing links.
 */
export default function ToolGate({
  tool,
  next,
  children,
}: {
  tool: string;
  next: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      if (!user) return;
      setEmail(user.email || "");
      const { data: profile } = await supabase
        .from("profiles")
        .select("plan_active")
        .eq("id", user.id)
        .single();
      if (profile?.plan_active) setOpen(true);
    });
  }, []);

  if (open) return <>{children}</>;

  return (
    <div className="mx-auto max-w-md">
      <SectionHeading align="left" eyebrow={tool} title="This tool is locked" description="Log in with an active plan to unlock this tool." />
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {email ? (
          <p className="text-sm text-slate-600">Signed in as <strong className="text-navy">{email}</strong>, but your plan is not active.</p>
        ) : (
          <p className="text-sm text-slate-600">This tool is for contributors with an active plan.</p>
        )}
        <p className="mt-2 text-sm text-slate-600">Buy a plan, then log in to use it.</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Login →</Link>
        <Link href="/pricing" className="mt-3 block text-sm font-semibold text-cyan-dark hover:underline">See plans and buy one →</Link>
      </div>
    </div>
  );
}
