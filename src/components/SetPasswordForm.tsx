"use client";

import { useState } from "react";
import PasswordField from "@/components/PasswordField";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Set password — for a signed-in contributor (owner, 2026-12-06).
 * A contributor who signed up with Google has no password in
 * Supabase Auth, so they can only ever sign in via Google. This
 * form lets them set a password on their own account, while signed
 * in, via supabase.auth.updateUser({ password }) — afterwards they
 * can sign in with email + password too. For an account that
 * already has a password it acts as "change password".
 * The password is set by the contributor themself, never by the
 * admin; it is never shown or stored in plain text anywhere — it
 * goes straight to Supabase Auth in the client call.
 * Mounted on the dashboard (the contributor's account area).
 * A signed-out contributor uses the existing Forgot password flow
 * instead (/forgot-password → /reset-password).
 */
export default function SetPasswordForm({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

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
    const supabase = getSupabase();
    if (!supabase) {
      setError("Password setup is still in progress — please try again very soon.");
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setPassword("");
    setConfirmPassword("");
    setDone(true);
  };

  return (
    <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-semibold text-navy">Set a password</p>
      <p className="mt-2 text-sm text-slate-600">
        Set a password for your account{email ? ` (${email})` : ""} so you can log in with your email and password later — even if you signed up with Google. If your account already has a password, this changes it.
      </p>
      {done ? (
        <>
          <p className="mt-4 text-sm font-semibold text-navy">Password saved ✓</p>
          <p className="mt-2 text-sm text-slate-600">Your password is set. Next time, log in with your email and this password — or keep using Google, both work.</p>
          <button type="button" onClick={() => setDone(false)} className="mt-3 text-sm font-semibold text-cyan-dark hover:underline">
            Set a different password
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="mt-4 max-w-md">
          <PasswordField id="set-password" label="New password" value={password} onChange={setPassword} placeholder="At least 6 characters" minLength={6} />
          <PasswordField id="set-confirm-password" label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Repeat the new password" minLength={6} wrapperClassName="mt-4" />
          {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50 sm:w-auto">
            {busy ? "Saving…" : "Set password"}
          </button>
        </form>
      )}
    </div>
  );
}
