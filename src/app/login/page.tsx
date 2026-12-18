"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import { useLanguage } from "@/lib/language";
import PasswordField from "@/components/PasswordField";
import GoogleSignIn from "@/components/GoogleSignIn";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getPricingEnabled } from "@/lib/pricingToggle";
import { PricingOnly } from "@/components/PricingGate";
import { StudioOnly } from "@/components/StudioGate";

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
 * Login — real accounts (Supabase Auth).
 * Rule (owner, 2026-11-29; Free Plan, Phase 2): only a contributor
 * with an ACTIVE plan can enter — a paid plan, or the Contributor
 * Free Plan (plan 'Free', granted automatically at sign-up, ৳0).
 * After sign-in we read their profile: no active plan → the
 * contributor stays signed in and is sent to /pricing, where the
 * Free Plan (৳0) can be booked with one click — or a paid plan
 * bought. (Changed 2026-11-30: the old behaviour signed them out
 * here, which left a plan-less account with no way back in — the
 * Pricing page could only offer "Sign up free" to a signed-out
 * visitor. The dashboard and the tools still refuse entry without
 * an active plan, so this changes no gate, only the way back.)
 * Exception for paying: ?next=/pay?plan=… — a contributor without a
 * plan yet is sent back to the payment page (still signed in, so the
 * payment is linked to their account). The dashboard gate is
 * untouched: without a plan they still cannot enter the dashboard.
 * Owner exception (2026-11-29): the owner (OWNER_EMAIL) has no bought
 * plan and must still reach /admin, so the plan check is skipped for
 * that email and the owner is sent to /admin.
 */
export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("");
  // Shown when the sign-in fails with "Invalid login credentials"
  // (email/password login fix, owner 2026-12-08): an account created
  // with "Continue with Google" has NO password in Supabase Auth, so
  // no password can ever match — the user needs the hint below, not
  // just the raw error. It is only a hint ("may have been"): the same
  // error also appears for a mistyped password.
  const [showNoPasswordHint, setShowNoPasswordHint] = useState(false);
  // Owner MFA (audit 2026-12-17, M10): when the account has a
  // verified authenticator factor, password sign-in lands at
  // aal1 and this step collects the 6-digit code before routing.
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [pendingUser, setPendingUser] = useState<{ id: string; email?: string | null } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawNext = safeNext(params.get("next"));
    setNext(rawNext);
    // /auth/callback sends failed Google/email-link sign-ins here.
    if (params.get("error") === "google-signin") {
      setError(t("auth.googleFailed"));
    }
    // Already signed in: this form has nothing to do — go to the
    // dashboard (or the requested safe destination) instead of
    // showing the login form again.
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session?.user) return;
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal && aal.nextLevel === "aal2" && aal.currentLevel === "aal1") {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const totp = factors?.totp?.find((f) => f.status === "verified");
        if (totp) {
          setMfaFactorId(totp.id);
          setPendingUser({ id: data.session.user.id, email: data.session.user.email });
          return;
        }
      }
      router.replace(rawNext || "/dashboard");
    });
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setShowNoPasswordHint(false);
    const supabase = getSupabase();
    if (!supabase) {
      setNotice(t("auth.loginSetupNotice"));
      return;
    }
    setBusy(true);
    // Trim the email: Supabase does not trim it, and a stray space
    // fails the lookup. The password is passed exactly as typed —
    // passwords are never trimmed.
    const cleanEmail = email.trim();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (signInError || !data.user) {
      setError(signInError?.message || t("auth.loginFailed"));
      // "Invalid login credentials" is also what Supabase returns
      // when the account has no password at all (created with
      // Google) — show the hint so the user is not left guessing.
      if (signInError?.message?.includes("Invalid login credentials")) {
        setShowNoPasswordHint(true);
      }
      setBusy(false);
      return;
    }
    // The session now lives in HttpOnly cookies set by the BFF
    // proxy (M9) — the middleware reads it directly, so no
    // client-side cookie mirroring is needed before routing.
    // MFA step (M10): a verified authenticator factor means this
    // aal1 session must be raised to aal2 before routing.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel === "aal1") {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const totp = factors?.totp?.find((f) => f.status === "verified");
      if (totp) {
        setMfaFactorId(totp.id);
        setPendingUser({ id: data.user.id, email: data.user.email });
        setBusy(false);
        return;
      }
    }
    await finishLogin(data.user.id, data.user.email);
  };

  const finishLogin = async (userId: string, userEmail?: string | null) => {
    const supabase = getSupabase();
    if (!supabase) return;
    // Owner bypass: the owner has no bought plan and must still reach
    // /admin, so the plan check is skipped for OWNER_EMAIL.
    if (userEmail && userEmail.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
      router.push(next || "/admin");
      return;
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan_active")
      .eq("id", userId)
      .single();
    // Pricing OFF (owner, 2026-12-12): no plan needed at all —
    // straight to the destination/dashboard, never to Pricing.
    if (!profile?.plan_active && (await getPricingEnabled(supabase))) {
      if (next.startsWith("/pay")) {
        router.push(next);
        return;
      }
      router.push("/pricing?noplan=1");
      return;
    }
    router.push(next || "/dashboard");
  };

  const submitMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase || !mfaFactorId || !pendingUser) return;
    setBusy(true);
    setError("");
    const challenge = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
    if (challenge.error || !challenge.data) {
      setError(challenge.error?.message || t("auth.loginFailed"));
      setBusy(false);
      return;
    }
    const { data: verified, error: verifyError } = await supabase.auth.mfa.verify({
      factorId: mfaFactorId,
      challengeId: challenge.data.id,
      code: mfaCode.trim(),
    });
    if (verifyError || !verified) {
      setError(verifyError?.message || t("auth.loginFailed"));
      setBusy(false);
      return;
    }
    setMfaFactorId("");
    await finishLogin(pendingUser.id, pendingUser.email);
  };

  // MFA step escape (owner, 2026-12-18): the code screen names
  // the account it belongs to and offers a way out — without
  // it, anyone landing here on the owner's aal1 session (the
  // owner testing as a student included) is stuck with no
  // visible route to a different account.
  const cancelMfa = async () => {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    setMfaFactorId("");
    setMfaCode("");
    setPendingUser(null);
    setError("");
    setBusy(false);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow={t("auth.loginEyebrow")} title={t("auth.loginTitle")} description={t("auth.loginDesc")} />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">{t("auth.setupLogin")}</p>
        )}
        {mfaFactorId ? (
          <form onSubmit={submitMfa} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold text-navy" htmlFor="login-mfa">Authenticator code</label>
            <p className="mt-1 text-sm text-slate-600">Enter the 6-digit code from your authenticator app.</p>
            {pendingUser?.email ? (
              <p className="mt-2 text-sm text-slate-600">Signed in as <span className="font-semibold text-navy">{pendingUser.email}</span></p>
            ) : null}
            <input id="login-mfa" inputMode="numeric" required value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} placeholder="123456" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy || mfaCode.trim().length < 6} className="mt-4 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              Verify
            </button>
            <button type="button" onClick={cancelMfa} disabled={busy} className="mt-3 w-full text-center text-sm font-semibold text-cyan-dark hover:underline disabled:opacity-50">
              Sign out and use another account
            </button>
          </form>
        ) : (
        <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <label className="block text-sm font-semibold text-navy" htmlFor="login-email">{t("auth.emailLabel")}</label>
          <input id="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
          <PasswordField id="login-password" label={t("auth.passwordLabel")} value={password} onChange={setPassword} placeholder={t("auth.passwordPlaceholder")} wrapperClassName="mt-4" />
          {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          {showNoPasswordHint && (
            <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
              <span className="font-semibold">{t("auth.noPasswordHintTitle")}</span> {t("auth.noPasswordHint")}{" "}
              <Link className="font-semibold text-cyan-dark hover:underline" href="/forgot-password">{t("auth.forgotPassword")}</Link>
            </p>
          )}
          {notice && <p className="mt-4 rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">{notice}</p>}
          <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
            {busy ? t("auth.checkingBusy") : t("auth.loginButton")}
          </button>
          <p className="mt-3 text-center text-sm text-slate-600">
            <Link className="font-semibold text-cyan-dark hover:underline" href="/forgot-password">{t("auth.forgotPassword")}</Link>
          </p>
          <StudioOnly>
          <PricingOnly>
            <p className="mt-4 text-center text-sm text-slate-600">
              {t("auth.noPlanYet")} <Link className="font-semibold text-cyan-dark hover:underline" href="/pricing">{t("auth.seePlans")}</Link> {t("auth.orSignup")} <Link className="font-semibold text-cyan-dark hover:underline" href="/signup">{t("auth.signupFree")}</Link> {t("auth.freePlanSuffix")}
            </p>
          </PricingOnly>
          </StudioOnly>
          <p className="mt-2 text-center text-sm text-slate-600">
            {t("auth.noAccountYet")} <Link className="font-semibold text-cyan-dark hover:underline" href="/signup">{t("auth.createAccount")}</Link>
          </p>
          <GoogleSignIn next={next} showOneTap />
        </form>
        )}
        <StudioOnly>
        <p className="mt-4 text-center text-sm text-slate-500">
          {t("auth.toolsNeedLogin")}{" "}
          {/* Per-section switches (owner, 2026-12-12 ~13:04): a hidden tool's link disappears here too. */}
          <StudioOnly section="video-studio"><a className="font-semibold text-cyan-dark hover:underline" href="/video-studio">Video Studio</a>, </StudioOnly>
          <StudioOnly section="image-upscaler"><a className="font-semibold text-cyan-dark hover:underline" href="/image-upscaler">Image Upscaler</a>, </StudioOnly>
          <StudioOnly section="metadata-generator"><a className="font-semibold text-cyan-dark hover:underline" href="/metadata-generator">Metadata Generator</a> </StudioOnly>
          <StudioOnly section="vector-scripts">{t("auth.and")} <a className="font-semibold text-cyan-dark hover:underline" href="/vector-scripts">Script Collection</a></StudioOnly>.
        </p>
        </StudioOnly>
      </div>
    </section>
  );
}
