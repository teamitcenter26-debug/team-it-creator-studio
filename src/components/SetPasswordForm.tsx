"use client";

import { useState } from "react";
import PasswordField from "@/components/PasswordField";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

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
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError(t("dash.passwordTooShort"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("dash.passwordsMismatch"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("dash.passwordSetupPending"));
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
      <p className="text-sm font-semibold text-navy">{t("dash.setPasswordTitle")}</p>
      <p className="mt-2 text-sm text-slate-600">
        {t("dash.setPasswordDesc", { email: email ? ` (${email})` : "" })}
      </p>
      {done ? (
        <>
          <p className="mt-4 text-sm font-semibold text-navy">{t("dash.passwordSaved")}</p>
          <p className="mt-2 text-sm text-slate-600">{t("dash.passwordSavedDesc")}</p>
          <button type="button" onClick={() => setDone(false)} className="mt-3 text-sm font-semibold text-cyan-dark hover:underline">
            {t("dash.setDifferentPassword")}
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="mt-4 max-w-md">
          <PasswordField id="set-password" label={t("dash.newPassword")} value={password} onChange={setPassword} placeholder={t("dash.newPasswordPlaceholder")} minLength={6} />
          <PasswordField id="set-confirm-password" label={t("dash.confirmNewPassword")} value={confirmPassword} onChange={setConfirmPassword} placeholder={t("dash.confirmPasswordPlaceholder")} minLength={6} wrapperClassName="mt-4" />
          {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50 sm:w-auto">
            {busy ? t("dash.saving") : t("dash.setPasswordBtn")}
          </button>
        </form>
      )}
    </div>
  );
}
