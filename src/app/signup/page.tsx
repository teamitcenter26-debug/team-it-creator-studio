"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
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
 * Creates the account; a database trigger creates the profile row
 * (plan_active = false). A new account alone does NOT open entry —
 * the contributor must buy a plan first (see the login rule).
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
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name.trim() } },
    });
    setBusy(false);
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    setDone(true);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow="Sign up" title="Create your account" description="Create your contributor account. An account alone does not open entry — you will need an active plan to log in." />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Accounts are being set up right now. Sign-up will open as soon as setup finishes.</p>
        )}
        {done ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">Account created ✓</p>
            <p className="mt-2 text-sm text-slate-600">Your account is ready. To enter, you need an active plan — buy one, then log in.</p>
            {next ? (
              <Link href={next} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Continue to payment →</Link>
            ) : (
              <Link href="/pricing" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">See plans →</Link>
            )}
            <p className="mt-3 text-sm text-slate-600">Already bought a plan? <Link className="font-semibold text-cyan-dark hover:underline" href="/login">Log in →</Link></p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold text-navy" htmlFor="signup-name">Your name</label>
            <input id="signup-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="signup-email">Email</label>
            <input id="signup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="signup-password">Password</label>
            <input id="signup-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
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
