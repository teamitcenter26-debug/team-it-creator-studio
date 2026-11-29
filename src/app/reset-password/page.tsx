"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { OWNER_EMAIL, RECOVERY_EMAIL } from "@/lib/site";

/**
 * Reset password — where the Supabase recovery email link lands.
 * Supabase JS detects the recovery token from the URL hash and opens
 * a recovery session. Only a recovery session (PASSWORD_RECOVERY event
 * or a session with a `type=recovery` hash) makes this page valid —
 * a plain signed-in visit or an expired link shows the invalid message.
 *
 * Second step (owner, 2026-11-29): when the account being reset is
 * the OWNER account (teamitcenter26@gmail.com), the user must also
 * enter the owner's recovery email (RECOVERY_EMAIL) and it must match
 * before the new password is accepted. Any other account resets with
 * the email link only. This is a second knowledge step the owner asked
 * for, not cryptographic two-factor authentication.
 */
export default function ResetPasswordPage() {
  const [status, setStatus] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [accountEmail, setAccountEmail] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setStatus("invalid");
      return;
    }
    // Read the hash BEFORE the client processes it: a recovery link
    // carries type=recovery in the URL fragment.
    const isRecoveryLink =
      typeof window !== "undefined" && window.location.hash.includes("type=recovery");
    let resolved = false;
    const resolve = (session: { user?: { email?: string } } | null, fromRecoveryEvent: boolean) => {
      if (resolved) return;
      // Accept only a real recovery session: either the recovery event
      // fired, or a session exists and the link was a recovery link.
      if (!fromRecoveryEvent && !isRecoveryLink) return;
      resolved = true;
      if (session?.user?.email) {
        setAccountEmail(session.user.email);
        setStatus("ready");
      } else {
        setStatus("invalid");
      }
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") resolve(session, true);
      else if (event === "SIGNED_IN" && session) resolve(session, false);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) resolve(data.session, false);
    });
    // If no recovery session arrives, the link is expired or invalid.
    const timer = setTimeout(() => {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) resolve(data.session, false);
        else resolve(null, false);
      });
    }, 5000);
    return () => {
      subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const needsRecoveryEmail =
    accountEmail.trim().toLowerCase() === OWNER_EMAIL.toLowerCase();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    if (
      needsRecoveryEmail &&
      recoveryEmail.trim().toLowerCase() !== RECOVERY_EMAIL.toLowerCase()
    ) {
      setError("The recovery email does not match. Check the email and try again.");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError("Password reset setup is still in progress — please try again very soon.");
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setStatus("done");
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow="Reset password" title="Set a new password" description="Choose a new password for your account." />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Accounts are being set up right now. Password reset will open as soon as setup finishes.</p>
        )}
        {status === "checking" && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">Checking your reset link…</p>
          </div>
        )}
        {status === "invalid" && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">This reset link is invalid or has expired.</p>
            <p className="mt-2 text-sm text-slate-600">Reset links work once and expire after a while. Request a new one and try again.</p>
            <p className="mt-3 text-sm text-slate-600"><Link className="font-semibold text-cyan-dark hover:underline" href="/forgot-password">Request a new reset link →</Link></p>
          </div>
        )}
        {status === "done" && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">Password changed ✓</p>
            <p className="mt-2 text-sm text-slate-600">Your new password is set. Log in with it now.</p>
            <p className="mt-3 text-sm text-slate-600"><Link className="font-semibold text-cyan-dark hover:underline" href="/login">Log in →</Link></p>
          </div>
        )}
        {status === "ready" && (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">Resetting the password for <span className="font-semibold text-slate-800">{accountEmail}</span>.</p>
            {needsRecoveryEmail && (
              <>
                <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="reset-recovery-email">Recovery email</label>
                <input id="reset-recovery-email" type="email" required value={recoveryEmail} onChange={(e) => setRecoveryEmail(e.target.value)} placeholder="Your recovery email" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
                <p className="mt-2 text-xs text-slate-500">For the owner account, enter the recovery email as a second check.</p>
              </>
            )}
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="reset-password">New password</label>
            <input id="reset-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="reset-confirm-password">Confirm new password</label>
            <input id="reset-confirm-password" type="password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repeat the new password" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {busy ? "Saving…" : "Set new password"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
