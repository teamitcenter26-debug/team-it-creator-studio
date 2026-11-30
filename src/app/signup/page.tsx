"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import PasswordField from "@/components/PasswordField";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

/** Only same-site paths may be used as a return destination. */
function safeNext(raw: string | null): string {
  if (!raw) return "";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "";
  if (raw === "/login" || raw === "/signup" || raw.startsWith("/login?") || raw.startsWith("/signup?")) return "";
  return raw;
}

/**
 * Sign-up — real accounts (Supabase Auth).
 * Free Plan (Phase 2): after a successful sign-up the contributor is
 * granted the Contributor Free Plan automatically — plan 'Free',
 * plan_active = true — so they can log in and use the tools within
 * the daily limit (10 metadata generations a day) with no payment.
 * The handle_new_user trigger creates the profile row with
 * plan_active = false, so we upsert the Free plan onto it here
 * (upsert, not update, in case the trigger row is not there yet).
 * If this grant ever fails (e.g. email confirmation is switched on
 * and there is no session yet), the account simply stays inactive
 * and the login rule below applies — nothing here breaks sign-up.
 * ?next=… returns the contributor to the payment step after sign-up.
 */
export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("");

  useEffect(() => {
    setNext(safeNext(new URLSearchParams(window.location.search).get("next")));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setError("Sign-up setup is still in progress — please try again very soon.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name.trim() } },
    });
    setBusy(false);
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    // Grant the Contributor Free Plan automatically (Phase 2).
    // Best effort: a failure here must not fail the sign-up itself.
    if (data.user) {
      await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          full_name: name.trim() || null,
          plan: "Free",
          plan_active: true,
        },
        { onConflict: "id" },
      );
    }
    setDone(true);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow="Sign up" title="Create your account" description="Create your contributor account. The Contributor Free Plan (৳0) is active on your account right away — log in and use the tools within the daily limit of 10 metadata generations a day. No payment needed." />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Accounts are being set up right now. Sign-up will open as soon as setup finishes.</p>
        )}
        {done ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">Account created ✓ — your Contributor Free Plan is active</p>
            <p className="mt-2 text-sm text-slate-600">Your Free Plan (৳0) is active. Log in and use the tools within the daily limit of 10 metadata generations per day, with CSV export. No payment needed — upgrade to a paid plan any time for unlimited use.</p>
            {next ? (
              <Link href={next} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Continue →</Link>
            ) : (
              <Link href="/login" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Log in and start →</Link>
            )}
            <p className="mt-3 text-sm text-slate-600">Want a paid plan instead? <Link className="font-semibold text-cyan-dark hover:underline" href="/pricing">See plans →</Link></p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold text-navy" htmlFor="signup-name">Your name</label>
            <input id="signup-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="signup-email">Email</label>
            <input id="signup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <PasswordField id="signup-password" label="Password" value={password} onChange={setPassword} placeholder="At least 6 characters" minLength={6} wrapperClassName="mt-4" />
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {busy ? "Creating…" : "Create account"}
            </button>
            <p className="mt-4 text-center text-sm text-slate-600">
              Already have an account? <Link className="font-semibold text-cyan-dark hover:underline" href="/login">Log in →</Link>
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
