"use client";

import { useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Forgot password — send a reset link to the account email.
 * Supabase Auth sends the email; the link lands on /reset-password.
 * The redirect URL must be allowlisted in the Supabase dashboard
 * (Authentication → URL Configuration → Redirect URLs):
 * https://team-it-creator-studio.vercel.app/reset-password
 * Note: Supabase does not reveal whether an email has an account —
 * the "check your email" message shows either way.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setError("Password reset setup is still in progress — please try again very soon.");
      return;
    }
    setBusy(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "https://team-it-creator-studio.vercel.app/reset-password",
    });
    setBusy(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setSent(true);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow="Forgot password" title="Reset your password" description="Enter the email of your account and we will send you a link to set a new password." />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Accounts are being set up right now. Password reset will open as soon as setup finishes.</p>
        )}
        {sent ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">Check your email ✓</p>
            <p className="mt-2 text-sm text-slate-600">We sent a password reset link to <span className="font-semibold text-slate-800">{email}</span>. Open it to set a new password. If you do not see it, check your spam folder.</p>
            <p className="mt-3 text-sm text-slate-600"><Link className="font-semibold text-cyan-dark hover:underline" href="/login">Back to login →</Link></p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold text-navy" htmlFor="forgot-email">Email</label>
            <input id="forgot-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {busy ? "Sending…" : "Send reset link"}
            </button>
            <p className="mt-4 text-center text-sm text-slate-600">
              Remembered your password? <Link className="font-semibold text-cyan-dark hover:underline" href="/login">Log in →</Link>
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
