"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { useLanguage } from "@/lib/language";
import PasswordField from "@/components/PasswordField";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { OWNER_EMAIL, RECOVERY_EMAIL } from "@/lib/site";

/**
 * Reset password — where the Supabase recovery email link lands
 * (via /auth/callback, which exchanges the recovery code
 * server-side and marks the recovery window with the ti_recovery
 * HttpOnly cookie). Only a recovery session makes this page
 * valid — a plain signed-in visit or an expired link shows the
 * invalid message. The recovery flag is read from
 * /api/auth/session (the cookie itself is HttpOnly).
 *
 * Second step (owner, 2026-11-29): when the account being reset is
 * the OWNER account (teamitcenter26@gmail.com), the user must also
 * enter the owner's recovery email (RECOVERY_EMAIL) and it must match
 * before the new password is accepted. Any other account resets with
 * the email link only. This is a second knowledge step the owner asked
 * for, not cryptographic two-factor authentication.
 */
export default function ResetPasswordPage() {
  const { t } = useLanguage();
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
    let isRecoveryLink =
      typeof window !== "undefined" && window.location.hash.includes("type=recovery");
    let resolved = false;
    const resolve = (session: { user?: { email?: string } } | null, fromRecoveryEvent: boolean) => {
      if (resolved) return;
      // Accept only a real recovery session: either the recovery
      // event fired, or the server marked this session as coming
      // from a recovery link (ti_recovery cookie, read through
      // /api/auth/session).
      if (!fromRecoveryEvent && !isRecoveryLink) return;
      resolved = true;
      if (session?.user?.email) {
        setAccountEmail(session.user.email);
        setStatus("ready");
      } else {
        setStatus("invalid");
      }
    };
    const checkRecoverySession = async () => {
      try {
        const res = await fetch("/api/auth/session", {
          credentials: "same-origin",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;
        const body = (await res.json()) as {
          session?: { user?: { email?: string } } | null;
          recovery?: boolean;
        };
        if (body.recovery) isRecoveryLink = true;
        if (body.session) resolve(body.session, false);
      } catch { /* fall through to the invalid timer below */ }
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") resolve(session, true);
      else if (event === "SIGNED_IN" && session) resolve(session, false);
    });
    void checkRecoverySession();
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) resolve(data.session, false);
    });
    // If no recovery session arrives, the link is expired or invalid.
    const timer = setTimeout(() => {
      void checkRecoverySession().then(() => {
        if (!resolved) resolve(null, true);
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
      setError(t("auth.passwordTooShort"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("auth.passwordsNoMatch"));
      return;
    }
    if (
      needsRecoveryEmail &&
      recoveryEmail.trim().toLowerCase() !== RECOVERY_EMAIL.toLowerCase()
    ) {
      setError(t("auth.recoveryEmailNoMatch"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("auth.forgotSetupError"));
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
        <SectionHeading align="left" eyebrow={t("auth.resetEyebrow")} title={t("auth.resetTitle")} description={t("auth.resetDesc")} />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">{t("auth.setupForgot")}</p>
        )}
        {status === "checking" && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">{t("auth.checkingLink")}</p>
          </div>
        )}
        {status === "invalid" && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">{t("auth.invalidLinkTitle")}</p>
            <p className="mt-2 text-sm text-slate-600">{t("auth.invalidLinkDesc")}</p>
            <p className="mt-3 text-sm text-slate-600"><Link className="font-semibold text-cyan-dark hover:underline" href="/forgot-password">{t("auth.requestNewLink")}</Link></p>
          </div>
        )}
        {status === "done" && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">{t("auth.passwordChanged")}</p>
            <p className="mt-2 text-sm text-slate-600">{t("auth.passwordChangedDesc")}</p>
            <p className="mt-3 text-sm text-slate-600"><Link className="font-semibold text-cyan-dark hover:underline" href="/login">{t("auth.loginLink")}</Link></p>
          </div>
        )}
        {status === "ready" && (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">{t("auth.resettingFor", { email: accountEmail })}</p>
            {needsRecoveryEmail && (
              <>
                <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="reset-recovery-email">{t("auth.recoveryEmailLabel")}</label>
                <input id="reset-recovery-email" type="email" required value={recoveryEmail} onChange={(e) => setRecoveryEmail(e.target.value)} placeholder={t("auth.recoveryEmailPlaceholder")} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
                <p className="mt-2 text-xs text-slate-500">{t("auth.recoveryEmailHelp")}</p>
              </>
            )}
            <PasswordField id="reset-password" label={t("auth.newPasswordLabel")} value={password} onChange={setPassword} placeholder={t("auth.passwordSignupPlaceholder")} minLength={6} wrapperClassName="mt-4" />
            <PasswordField id="reset-confirm-password" label={t("auth.confirmPasswordLabel")} value={confirmPassword} onChange={setConfirmPassword} placeholder={t("auth.confirmPasswordPlaceholder")} minLength={6} wrapperClassName="mt-4" />
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {busy ? t("auth.savingBusy") : t("auth.setNewPassword")}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
