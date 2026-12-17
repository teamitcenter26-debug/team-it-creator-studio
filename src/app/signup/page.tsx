"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import { useLanguage } from "@/lib/language";
import PasswordField from "@/components/PasswordField";
import GoogleSignIn from "@/components/GoogleSignIn";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { captureReferralFromUrl, normalizeReferralCode } from "@/lib/referral";
import { claimFreePlan } from "@/lib/plan";
import { PricingOnly } from "@/components/PricingGate";

/** Only same-site paths may be used as a return destination. */
function safeNext(raw: string | null): string {
  if (!raw) return "";
  // Backslashes too: "/\evil.com" normalises to "//evil.com" in
  // some URL parsers (open-redirect edge, audit 2026-12-11).
  // Control characters (tab/newline/CR) can smuggle a protocol-relative
  // URL past the prefix check under WHATWG parsing ("/<TAB>/evil.com"
  // resolves off-site) — reject them outright (audit 2026-12-17, L1).
  if (/[\u0000-\u001f\u007f]/.test(raw)) return "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "";
  // Final gate: the value must resolve to this origin.
  try {
    if (new URL(raw, window.location.origin).origin !== window.location.origin) return "";
  } catch { return ""; }
  if (raw === "/login" || raw === "/signup" || raw.startsWith("/login?") || raw.startsWith("/signup?")) return "";
  return raw;
}

/**
 * Sign-up — real accounts (Supabase Auth).
 * Free Plan (Phase 2): after a successful sign-up the contributor is
 * granted the Contributor Free Plan automatically — plan 'Free',
 * plan_active = true — so they can log in and use the tools within
 * the daily limit (50 metadata generations a day) with no payment.
 * The handle_new_user trigger creates the profile row with
 * plan_active = false, so we upsert the Free plan onto it here
 * (upsert, not update, in case the trigger row is not there yet).
 * If this grant ever fails (e.g. email confirmation is switched on
 * and there is no session yet), the account simply stays inactive
 * and the login rule below applies — nothing here breaks sign-up.
 * ?next=… returns the contributor to the payment step after sign-up.
 * Referral code (Phase 3): an optional field, prefilled from the stored
 * ?ref= code. The code is validated by looking up profiles by
 * referral_code, and attribution is applied after sign-up via the
 * SECURITY DEFINER RPC apply_referral_code() (supabase-referrals.sql).
 * A bad / missing / already-used code never blocks the account: the
 * account is still created and Free-granted, and a plain note explains
 * what happened with the referral. If the RPC does not exist yet (SQL
 * not run), signup continues normally with a plain note.
 */
export default function SignupPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [referralNote, setReferralNote] = useState("");
  const [planWarning, setPlanWarning] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("");

  useEffect(() => {
    const rawNext = safeNext(new URLSearchParams(window.location.search).get("next"));
    setNext(rawNext);
    // Prefill the referral code from the stored ?ref= code (first wins).
    const stored = captureReferralFromUrl();
    if (stored) setReferralCode(stored);
    // Already signed in: this form has nothing to do — go to the
    // dashboard (or the requested safe destination) instead of
    // showing the sign-up form again.
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) router.replace(rawNext || "/dashboard");
    });
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("auth.signupSetupError"));
      return;
    }
    if (password.length < 6) {
      setError(t("auth.passwordTooShort"));
      return;
    }
    setBusy(true);
    const code = normalizeReferralCode(referralCode);
    // Soft pre-check: does the code exist? A lookup failure (e.g. the
    // profiles.referral_code column does not exist yet) is NOT an error
    // — the RPC after sign-up is authoritative, and a missing code
    // never blocks the account.
    if (code) {
      try {
        const { data: referrer, error: lookupError } = await supabase
          .from("profiles")
          .select("id")
          .eq("referral_code", code)
          .maybeSingle();
        if (!lookupError && !referrer) {
          setReferralNote(t("auth.referralNotFoundPre", { code }));
        }
      } catch {
        // Unverifiable — proceed; the RPC result below decides the note.
      }
    }
    const { data, error: signUpError } = await supabase.auth.signUp({
      // Trim the email: Supabase does not trim it, and a stray space
      // fails the lookup later at login. The password is passed
      // exactly as typed — passwords are never trimmed.
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
        // Confirmation links land on /auth/callback, which
        // exchanges the code server-side (HttpOnly session, M9)
        // and routes the new contributor on.
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setBusy(false);
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    // Grant the Contributor Free Plan automatically (Phase 2).
    // Best effort: a failure here must not fail the sign-up itself.
    // (2026-11-30: the grant used to fail silently while the page
    // still claimed the Free Plan was active — now it is verified
    // and a failure is shown honestly. The database trigger also
    // grants the Free Plan at sign-up, so this is a second path.)
    // The grant goes through claim_free_plan() (SECURITY DEFINER,
    // own row only — direct profile writes are closed to the
    // authenticated role, finding F4, owner 2026-11-30). The read
    // below is what decides whether the grant worked — the trigger
    // may already have granted it before this call runs.
    if (data.user) {
      await claimFreePlan(supabase);
      const { data: granted } = await supabase
        .from("profiles")
        .select("plan_active")
        .eq("id", data.user.id)
        .single();
      const grantOk = !!granted?.plan_active;
      if (!grantOk) {
        setPlanWarning(t("auth.planWarning"));
      }
      // Referral attribution (Phase 3): apply the code, if one was
      // supplied / stored. apply_referral_code() returns 'ok' |
      // 'invalid_code' | 'self_referral' | 'already_referred' and is the
      // only write path for referral_attributions. Any failure (RPC
      // missing because the SQL has not been run yet, no session yet,
      // network error) leaves the account + Free plan untouched — the
      // note below is plain text only.
      if (code) {
        try {
          const { data: rpcResult, error: rpcError } = await supabase.rpc(
            "apply_referral_code",
            { p_referee_id: data.user.id, p_referral_code: code },
          );
          if (rpcError) {
            setReferralNote(t("auth.referralSavePending"));
          } else if (rpcResult === "ok") {
            setReferralNote(t("auth.referralApplied", { code }));
          } else if (rpcResult === "invalid_code") {
            setReferralNote(t("auth.referralNotFound", { code }));
          } else if (rpcResult === "self_referral") {
            setReferralNote(t("auth.referralSelf"));
          } else if (rpcResult === "already_referred") {
            setReferralNote(t("auth.referralAlready"));
          } else {
            setReferralNote(t("auth.referralSaveFailed"));
          }
        } catch {
          setReferralNote(t("auth.referralSavePending"));
        }
      }
    }
    setDone(true);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow={t("auth.signupEyebrow")} title={t("auth.signupTitle")} description={t("auth.signupDesc")} />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">{t("auth.setupSignup")}</p>
        )}
        {done ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">{t("auth.accountCreated")}{planWarning ? "" : t("auth.freePlanActiveSuffix")}</p>
            {planWarning ? (
              <p className="mt-2 rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">{planWarning}</p>
            ) : (
              <p className="mt-2 text-sm text-slate-600">{t("auth.freePlanActiveDesc")}</p>
            )}
            {referralNote && <p className="mt-3 rounded-md bg-bg px-3 py-2 text-sm text-slate-600">{referralNote}</p>}
            {next ? (
              <Link href={next} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">{t("auth.continueButton")}</Link>
            ) : (
              <Link href="/login" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">{t("auth.loginAndStart")}</Link>
            )}
            <PricingOnly>
              <p className="mt-3 text-sm text-slate-600">{t("auth.wantPaidPlan")} <Link className="font-semibold text-cyan-dark hover:underline" href="/pricing">{t("auth.seePlans")}</Link></p>
            </PricingOnly>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold text-navy" htmlFor="signup-name">{t("auth.nameLabel")}</label>
            <input id="signup-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder={t("auth.namePlaceholder")} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="signup-email">{t("auth.emailLabel")}</label>
            <input id="signup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <PasswordField id="signup-password" label={t("auth.passwordLabel")} value={password} onChange={setPassword} placeholder={t("auth.passwordSignupPlaceholder")} minLength={6} wrapperClassName="mt-4" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="signup-referral">{t("auth.referralLabel")}</label>
            <input id="signup-referral" type="text" value={referralCode} onChange={(e) => setReferralCode(normalizeReferralCode(e.target.value))} placeholder="e.g. CON100001" autoComplete="off" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <p className="mt-1 text-xs text-slate-500">{t("auth.referralHelp")}</p>
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {busy ? t("auth.creatingBusy") : t("auth.createAccountButton")}
            </button>
            <p className="mt-4 text-center text-sm text-slate-600">
              {t("auth.alreadyHaveAccount")} <Link className="font-semibold text-cyan-dark hover:underline" href="/login">{t("auth.loginLink")}</Link>
            </p>
            <GoogleSignIn next={next} />
          </form>
        )}
      </div>
    </section>
  );
}
