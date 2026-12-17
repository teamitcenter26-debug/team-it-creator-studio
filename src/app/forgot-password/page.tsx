"use client";

import { useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { useLanguage } from "@/lib/language";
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
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("auth.forgotSetupError"));
      return;
    }
    setBusy(true);
    // Trim the email: Supabase does not trim it, and a stray space
    // fails the lookup. The password is never involved here.
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      // Same-origin reset link (audit 2026-12-17, L11): the old
      // hardcoded vercel.app host sent reset tokens to the preview
      // domain instead of the site the user asked from. The link
      // lands on /auth/callback, which exchanges the recovery
      // code server-side (HttpOnly session, M9) and forwards to
      // /reset-password with the recovery window marked.
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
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
        <SectionHeading align="left" eyebrow={t("auth.forgotEyebrow")} title={t("auth.forgotTitle")} description={t("auth.forgotDesc")} />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">{t("auth.setupForgot")}</p>
        )}
        {sent ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">{t("auth.checkEmail")}</p>
            <p className="mt-2 text-sm text-slate-600">{t("auth.resetLinkSent1")} <span className="font-semibold text-slate">{email}</span>{t("auth.resetLinkSent2")}</p>
            <p className="mt-3 text-sm text-slate-600"><Link className="font-semibold text-cyan-dark hover:underline" href="/login">{t("auth.backToLogin")}</Link></p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold text-navy" htmlFor="forgot-email">{t("auth.emailLabel")}</label>
            <input id="forgot-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {busy ? t("auth.sendingBusy") : t("auth.sendResetLink")}
            </button>
            <p className="mt-4 text-center text-sm text-slate-600">
              {t("auth.rememberedPassword")} <Link className="font-semibold text-cyan-dark hover:underline" href="/login">{t("auth.loginLink")}</Link>
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
