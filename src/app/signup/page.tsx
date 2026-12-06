"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import PasswordField from "@/components/PasswordField";
import GoogleSignIn from "@/components/GoogleSignIn";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { captureReferralFromUrl, normalizeReferralCode } from "@/lib/referral";
import { claimFreePlan } from "@/lib/plan";

/** Only same-site paths may be used as a return destination. */
function safeNext(raw: string | null): string {
  if (!raw) return "";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "";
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
      setError("Sign-up setup is still in progress — please try again very soon.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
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
          setReferralNote(`Referral code ${code} was not found, so no referrer will be recorded — your account will still be created.`);
        }
      } catch {
        // Unverifiable — proceed; the RPC result below decides the note.
      }
    }
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name.trim() } },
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
        setPlanWarning("Your account is created, but the Free Plan could not be activated automatically. Log in — you will be sent to the Pricing page to book the Free Plan (৳0) with one click.");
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
            setReferralNote("Referral attribution could not be saved yet (database update pending) — your account and Free Plan are still active.");
          } else if (rpcResult === "ok") {
            setReferralNote(`Referral code ${code} applied — thanks for joining through a referral.`);
          } else if (rpcResult === "invalid_code") {
            setReferralNote(`Referral code ${code} was not found, so no referrer was recorded — your account and Free Plan are still active.`);
          } else if (rpcResult === "self_referral") {
            setReferralNote("You cannot use your own referral code — your account and Free Plan are still active.");
          } else if (rpcResult === "already_referred") {
            setReferralNote("This account already has a referrer — your account and Free Plan are still active.");
          } else {
            setReferralNote("Referral attribution could not be saved — your account and Free Plan are still active.");
          }
        } catch {
          setReferralNote("Referral attribution could not be saved yet (database update pending) — your account and Free Plan are still active.");
        }
      }
    }
    setDone(true);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow="Sign up" title="Create your account" description="Create your contributor account. The Contributor Free Plan (৳0) is active on your account right away — log in and use the tools within the daily limit of 50 metadata generations a day. No payment needed." />
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Accounts are being set up right now. Sign-up will open as soon as setup finishes.</p>
        )}
        {done ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">Account created ✓{planWarning ? "" : " — your Contributor Free Plan is active"}</p>
            {planWarning ? (
              <p className="mt-2 rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">{planWarning}</p>
            ) : (
              <p className="mt-2 text-sm text-slate-600">Your Free Plan (৳0) is active. Log in and use the tools within the daily limit of 50 metadata generations per day, with CSV export. No payment needed — upgrade to a paid plan any time for unlimited use.</p>
            )}
            {referralNote && <p className="mt-3 rounded-md bg-bg px-3 py-2 text-sm text-slate-600">{referralNote}</p>}
            {next ? (
              <Link href={next} className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Continue →</Link>
            ) : (
              <Link href="/login" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Log in and start →</Link>
            )}
            <p className="mt-3 text-sm text-slate-600">Want a paid plan instead? <Link className="font-semibold text-cyan-dark hover:underline" href="/pricing">See plans →</Link></p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold text-navy" htmlFor="signup-name">Your name</label>
            <input id="signup-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="signup-email">Email</label>
            <input id="signup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <PasswordField id="signup-password" label="Password" value={password} onChange={setPassword} placeholder="At least 6 characters" minLength={6} wrapperClassName="mt-4" />
            <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="signup-referral">Referral code (optional)</label>
            <input id="signup-referral" type="text" value={referralCode} onChange={(e) => setReferralCode(normalizeReferralCode(e.target.value))} placeholder="e.g. CON100001" autoComplete="off" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
            <p className="mt-1 text-xs text-slate-500">If someone shared their referral link with you, their code is filled in here. Leave it blank if you do not have one.</p>
            {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {busy ? "Creating…" : "Create account"}
            </button>
            <p className="mt-4 text-center text-sm text-slate-600">
              Already have an account? <Link className="font-semibold text-cyan-dark hover:underline" href="/login">Log in →</Link>
            </p>
            <GoogleSignIn next={next} />
          </form>
        )}
      </div>
    </section>
  );
}
