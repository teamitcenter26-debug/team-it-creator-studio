"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * Offline student login setup — rendered below the "Check your
 * admission status" box on /offline-admission (owner, voice call
 * 2026-12-10 ~12:59): the same facility as online students, so
 * offline students are not left out. An APPROVED offline student
 * enters the email + mobile number from their application and sets
 * a password (show/hide toggle); afterwards they log in with that
 * email + password and watch the recorded classes on YouTube from
 * home. If they forget the password, the login page's Forgot
 * password sends a reset link to this email.
 *
 * Identity is proved by the SECURITY DEFINER RPC
 * setup_offline_student_login (supabase-admission-student-login.sql):
 * check-only first (no write), then signUp, then link. The password
 * lives only in Supabase Auth, never in our tables. Only approved
 * applications can be linked, and the recorded-classes page only
 * lets approved linked students in.
 */
type SetupRpcResult = {
  ok?: boolean;
  reason?: "not_found" | "not_approved" | "already_linked";
  name?: string;
};

export default function OfflineStudentLoginSetup() {
  const { t } = useLanguage();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const reasonMessage = (reason: SetupRpcResult["reason"]): string => {
    if (reason === "not_approved") return t("offlineAdmission.loginSetupNotApproved");
    if (reason === "already_linked") return t("offlineAdmission.loginSetupAlreadyLinked");
    return t("offlineAdmission.loginSetupNotFound");
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim();
    const mobile = String(data.get("mobile") || "").trim();
    const password = String(data.get("password") || "");
    if (!email || !mobile) {
      setError(t("admission.formIncomplete"));
      return;
    }
    if (password.length < 6) {
      setError(t("admission.formPasswordShort"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("admission.formUnavailable"));
      return;
    }
    setBusy(true);
    // 1. Check-only: is there an approved application for this
    //    email + mobile, and is it still unlinked?
    const check = await supabase.rpc("setup_offline_student_login", {
      p_email: email,
      p_mobile: mobile,
      p_user_id: null,
    });
    const checkData = check.data as SetupRpcResult | null;
    if (check.error || !checkData?.ok) {
      setBusy(false);
      setError(check.error ? t("admission.formUnavailable") : reasonMessage(checkData?.reason));
      return;
    }
    // 2. The login account. If the student is already signed in
    //    with this same email (e.g. they applied online too), reuse
    //    that account instead of creating a second one.
    let userId: string | null = null;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user && session.user.email?.toLowerCase() === email.toLowerCase()) {
      userId = session.user.id;
    } else {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        // The password is passed exactly as typed — never trimmed.
        password,
        options: { data: { full_name: (checkData.name || "").trim() || undefined } },
      });
      if (signUpError || !signUpData.user) {
        setBusy(false);
        if (signUpError?.message?.toLowerCase().includes("already registered")) {
          setError(t("admission.formEmailExists"));
        } else {
          setError(t("admission.formAccountFailed"));
        }
        return;
      }
      userId = signUpData.user.id;
      // Security fix 2026-12-11: the link RPC now requires the
      // caller to be signed in as this email (knowing email+mobile
      // alone no longer claims the account). Email confirmation is
      // off, so signUp normally returns a session; if it did not,
      // sign in with the password just chosen.
      if (!signUpData.session) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) {
          setBusy(false);
          setError(t("admission.formAccountFailed"));
          return;
        }
      }
    }
    // 3. Link the approved application to the account (the RPC
    //    re-checks everything before writing).
    const link = await supabase.rpc("setup_offline_student_login", {
      p_email: email,
      p_mobile: mobile,
      p_user_id: userId,
    });
    setBusy(false);
    const linkData = link.data as SetupRpcResult | null;
    if (link.error || !linkData?.ok) {
      setError(link.error ? t("admission.formAccountFailed") : reasonMessage(linkData?.reason));
      return;
    }
    setDone(true);
  };

  if (done) {
    return (
      <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-green-600 bg-green-50 p-6 shadow-sm sm:p-8">
        <p className="text-xl font-bold text-green-900">{t("offlineAdmission.loginSetupDoneTitle")}</p>
        <p className="mt-1 text-base text-green-800">{t("offlineAdmission.loginSetupDoneDesc")}</p>
        <p className="mt-2 text-sm text-green-800">{t("admission.formForgotNote")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/recorded-classes" className="rounded-lg bg-cyan px-5 py-2 text-sm font-semibold text-white hover:bg-cyan-dark">
            {t("admission.formViewClasses")}
          </Link>
          <Link href="/login" className="rounded-lg border border-green-700 px-5 py-2 text-sm font-semibold text-green-800 hover:bg-green-100">
            {t("recordedClasses.loginButton")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-cyan/40 bg-cyan/5 p-6 shadow-sm sm:p-8">
      <h3 className="text-2xl font-bold text-navy">{t("offlineAdmission.loginSetupTitle")}</h3>
      <p className="mt-2 text-base text-slate-600">{t("offlineAdmission.loginSetupDesc")}</p>
      <p className="mt-2 text-sm text-slate-600">{t("admission.formLoginNote")}</p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="oa-login-email" className="text-base font-semibold text-navy">
            {t("offlineAdmission.loginSetupEmail")}
          </label>
          <input
            id="oa-login-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
          />
        </div>
        <div>
          <label htmlFor="oa-login-mobile" className="text-base font-semibold text-navy">
            {t("offlineAdmission.loginSetupMobile")}
          </label>
          <input
            id="oa-login-mobile"
            name="mobile"
            required
            inputMode="tel"
            autoComplete="tel"
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
          />
        </div>
        <div>
          <label htmlFor="oa-login-password" className="text-base font-semibold text-navy">
            {t("admission.formPassword")}
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="oa-login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="new-password"
              placeholder={t("admission.formPasswordHint")}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              {showPassword ? t("admission.formPasswordHide") : t("admission.formPasswordShow")}
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600">{t("admission.formForgotNote")}</p>
        </div>
        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-base font-medium text-red-700">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-cyan px-6 py-3 text-base font-semibold text-white shadow-lg shadow-cyan/30 transition hover:bg-cyan-dark disabled:opacity-50"
        >
          {busy ? t("offlineAdmission.loginSetupSetting") : t("offlineAdmission.loginSetupButton")}
        </button>
      </form>
    </div>
  );
}
