"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { PricingGate } from "@/components/PricingGate";
import { StudioGate } from "@/components/StudioGate";
import { useLanguage } from "@/lib/language";
import { getSupabase, isSupabaseConfigured, type Payment } from "@/lib/supabase/client";
import { BKASH_PERSONAL_NUMBER, PRICING_PLANS, type PricingPlan } from "@/lib/site";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

/**
 * Pay — manual bKash payment (Phase 3 step 2).
 * 1. The contributor picks a plan on /pricing and lands here.
 * 2. They send the plan amount via bKash Send Money to our personal
 *    bKash number (shown here, with a Copy button).
 * 3. They submit their own bKash number + the Transaction ID.
 * The submission is saved as a pending row in the payments table and
 * the owner approves it on /admin/payments — only then is the
 * account activated. No gateway, no card, no automatic charge.
 */
function PayPageInner() {
  const { t, lang } = useLanguage();
  const [plan, setPlan] = useState<PricingPlan | null | undefined>(undefined);
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [setupMissing, setSetupMissing] = useState(false);
  const [submitted, setSubmitted] = useState<Payment | null>(null);
  const [existingPending, setExistingPending] = useState<Payment | null>(null);
  // Student discount code from ?code= (owner, 2026-11-30): validated
  // with the validate_discount_code RPC (valid + percent only — the
  // code list is never readable). Validating here does NOT use the
  // code up; it is claimed atomically on submit, before the payment
  // is recorded. codeValid: null = no code given / not checked yet.
  const [codeParam, setCodeParam] = useState("");
  const [codeValid, setCodeValid] = useState<boolean | null>(null);
  const [codePercent, setCodePercent] = useState(0);
  const [codeMessage, setCodeMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const planName = params.get("plan") || "";
    const found = PRICING_PLANS.find((p) => p.name.toLowerCase() === planName.toLowerCase());
    setPlan(found ?? null);
    const code = (params.get("code") || "").trim().toUpperCase();
    setCodeParam(code);
    const supabase = getSupabase();
    if (!supabase) {
      setAuthChecked(true);
      return;
    }
    if (code && found) {
      supabase.rpc("validate_discount_code", { p_code: code }).then(({ data, error }) => {
        if (error) {
          // Most likely supabase-discount-codes.sql has not been run yet.
          setCodeValid(false);
          setCodeMessage(t("pay.codeNotSetup"));
          return;
        }
        const row = Array.isArray(data) ? data[0] : data;
        if (row && row.valid && row.discount_percent > 0) {
          setCodeValid(true);
          setCodePercent(row.discount_percent);
          setCodeMessage("");
        } else {
          setCodeValid(false);
          setCodeMessage(t("pay.codeInvalid"));
        }
      });
    }
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user;
      if (u) {
        setUser({ id: u.id, email: u.email || "" });
        if (found) {
          // Already submitted a payment for this plan? Show it instead
          // of taking a duplicate. A missing payments table just
          // returns no rows here — the submit step reports it plainly.
          const { data: rows } = await supabase
            .from("payments")
            .select("id, user_id, email, plan, amount_bdt, discount_code, sender_bkash_number, trx_id, status, created_at")
            .eq("user_id", u.id)
            .eq("plan", found.name)
            .eq("status", "pending")
            .order("created_at", { ascending: false })
            .limit(1);
          if (rows && rows.length > 0) setExistingPending(rows[0] as Payment);
        }
      }
      setAuthChecked(true);
    });
  }, []);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(BKASH_PERSONAL_NUMBER);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = BKASH_PERSONAL_NUMBER;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSetupMissing(false);
    const supabase = getSupabase();
    if (!supabase || !user || !plan) return;
    const sender = senderNumber.replace(/[\s-]/g, "");
    if (!/^01[3-9]\d{8}$/.test(sender)) {
      setError(t("pay.senderInvalid"));
      return;
    }
    const trx = trxId.trim();
    if (trx.length < 6) {
      setError(t("pay.trxInvalid"));
      return;
    }
    setBusy(true);
    // Student code: claim it atomically FIRST — redeem_discount_code
    // succeeds only when the code is still active and unused, so one
    // code can never pay for two purchases. Only then record the
    // payment. If the claim fails, nothing is recorded and the full
    // price applies instead.
    let discountCode: string | null = null;
    if (codeValid && codeParam) {
      const { data: claimed, error: claimError } = await supabase.rpc("redeem_discount_code", { p_code: codeParam, p_user_id: user.id });
      if (claimError || claimed !== true) {
        setBusy(false);
        setCodeValid(false);
        setCodeMessage(t("pay.codeJustUsed"));
        setError(t("pay.codeUsedError"));
        return;
      }
      discountCode = codeParam;
    }
    const { data, error: insertError } = await supabase
      .from("payments")
      .insert({
        user_id: user.id,
        email: user.email,
        plan: plan.name,
        amount_bdt: amountDue,
        discount_code: discountCode,
        sender_bkash_number: sender,
        trx_id: trx,
        status: "pending",
      })
      .select("id, user_id, email, plan, amount_bdt, discount_code, sender_bkash_number, trx_id, status, created_at")
      .single();
    setBusy(false);
    if (insertError) {
      if (isMissingTableError(insertError.message)) {
        setSetupMissing(true);
        return;
      }
      setError(insertError.message);
      return;
    }
    setSubmitted(data as Payment);
  };

  if (plan === undefined || !authChecked) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">{t("pay.loading")}</p>
      </section>
    );
  }

  if (plan === null) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow={t("pay.chooseEyebrow")} title={t("pay.chooseTitle")} description={t("pay.chooseDesc")} />
          <div className="mt-6 space-y-2">
            {PRICING_PLANS.map((p) => (
              <Link key={p.name} href={`/pay?plan=${encodeURIComponent(p.name)}`} className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-navy">
                <span className="font-semibold text-navy">{p.name}</span>
                <span className="float-right text-sm font-semibold text-slate">BDT {p.priceBdt.toLocaleString("en-US")}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Amount actually due: halved when a valid student code is applied
  // (rounded to whole taka: 199 → 100, 999 → 500). The code rides
  // along through signup/login so it is not lost when a new visitor
  // creates an account first.
  const amountDue =
    codeValid && codePercent > 0
      ? Math.round((plan.priceBdt * (100 - codePercent)) / 100)
      : plan.priceBdt;
  const returnUrl =
    `/pay?plan=${encodeURIComponent(plan.name)}` +
    (codeParam ? `&code=${encodeURIComponent(codeParam)}` : "");

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow={t("pay.eyebrow")} title={t("pay.title", { plan: plan.name })} description={t("pay.desc", { amount: amountDue.toLocaleString("en-US") })} />
        {codeValid && codePercent > 0 && (
          <p className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
            {t("pay.discountApplied", { percent: codePercent, code: codeParam, due: amountDue.toLocaleString("en-US"), full: plan.priceBdt.toLocaleString("en-US") })}
          </p>
        )}
        {codeParam && codeValid === false && codeMessage && (
          <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">{codeMessage}</p>
        )}
        {!codeParam && (
          <p className="mt-4 rounded-md bg-white px-4 py-3 text-sm font-medium text-slate-600 ring-1 ring-slate-200">
            {t("pay.examDiscount1")} <Link href="/pricing" className="font-semibold text-cyan-dark hover:underline">{t("pay.pricingPageLink")}</Link> {t("pay.examDiscount2")}
          </p>
        )}
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">{t("pay.setupInProgress")}</p>
        )}

        {submitted ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">{t("pay.submittedTitle")}</p>
            <p className="mt-2 text-sm text-slate-600">
              {t("pay.submittedDesc", {
                plan: plan.name,
                amount: submitted.amount_bdt.toLocaleString("en-US"),
                trx: submitted.trx_id,
                code: submitted.discount_code
                  ? lang === "bn"
                    ? `, স্টুডেন্ট কোড ${submitted.discount_code}`
                    : `, student code ${submitted.discount_code}`
                  : "",
              })}
            </p>
            <Link href="/pricing" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">{t("pay.backToPricing")}</Link>
          </div>
        ) : existingPending ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">{t("pay.alreadySubmittedTitle")}</p>
            <p className="mt-2 text-sm text-slate-600">
              {t("pay.alreadySubmittedDesc", {
                plan: existingPending.plan,
                amount: existingPending.amount_bdt.toLocaleString("en-US"),
                trx: existingPending.trx_id,
                code: existingPending.discount_code
                  ? lang === "bn"
                    ? `, স্টুডেন্ট কোড ${existingPending.discount_code}`
                    : `, student code ${existingPending.discount_code}`
                  : "",
                sender: existingPending.sender_bkash_number,
              })}
            </p>
            <button type="button" onClick={() => setExistingPending(null)} className="mt-4 text-sm font-semibold text-cyan-dark hover:underline">
              {t("pay.submitAgain")}
            </button>
          </div>
        ) : !user ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">{t("pay.needAccountTitle")}</p>
            <p className="mt-2 text-sm text-slate-600">{t("pay.needAccountDesc", { plan: plan.name })}</p>
            <Link href={`/signup?next=${encodeURIComponent(returnUrl)}`} className="mt-4 block rounded-lg bg-navy px-5 py-3 text-center text-sm font-semibold text-white hover:bg-navyDark">{t("pay.createAccount")}</Link>
            <Link href={`/login?next=${encodeURIComponent(returnUrl)}`} className="mt-3 block rounded-lg border border-navy px-5 py-3 text-center text-sm font-semibold text-navy hover:bg-bg">{t("pay.loginLink")}</Link>
          </div>
        ) : (
          <>
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm text-slate-600">{t("pay.sendAmountLabel")}</p>
              <p className="mt-2 text-2xl font-bold tracking-wide text-navy">{BKASH_PERSONAL_NUMBER}</p>
              <button type="button" onClick={copyNumber} className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
                {copied ? t("pay.copied") : t("pay.copyNumber")}
              </button>
              <p className="mt-4 text-sm text-slate-600">
                {t("pay.amountLabel")}{" "}
                {codeValid && codePercent > 0 ? (
                  <>
                    <span className="text-slate-400 line-through">BDT {plan.priceBdt.toLocaleString("en-US")}</span>{" "}
                    <strong className="text-navy">BDT {amountDue.toLocaleString("en-US")}</strong>
                    <span className="font-semibold text-green-700"> · {t("pay.offWithCode", { percent: codePercent, code: codeParam })}</span>
                  </>
                ) : (
                  <strong className="text-navy">BDT {plan.priceBdt.toLocaleString("en-US")}</strong>
                )}{" "}
                · {t("pay.planLabel")} <strong className="text-navy">{plan.name}</strong>
              </p>
              <p className="mt-2 text-sm text-slate-600">{t("pay.signedInAs", { email: user.email })}</p>
            </div>
            <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <label className="block text-sm font-semibold text-navy" htmlFor="pay-sender">{t("pay.senderLabel")}</label>
              <input id="pay-sender" type="tel" required value={senderNumber} onChange={(e) => setSenderNumber(e.target.value)} placeholder={t("pay.senderPlaceholder")} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="pay-trxid">{t("pay.trxLabel")}</label>
              <input id="pay-trxid" type="text" required value={trxId} onChange={(e) => setTrxId(e.target.value)} placeholder={t("pay.trxPlaceholder")} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
              {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
              {setupMissing && (
                <p className="mt-4 rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">
                  {t("pay.setupMissing")}
                </p>
              )}
              <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {busy ? t("pay.submittingBusy") : t("pay.submitButton")}
              </button>
              <p className="mt-3 text-center text-xs text-slate-500">{t("pay.manualCheck")}</p>
            </form>
          </>
        )}
      </div>
    </section>
  );
}

/** Pricing OFF (owner, 2026-12-12): /pay shows the plain
 *  not-available state; ON restores the payment form exactly. */
export default function PayPage() {
  return (
    <StudioGate>
    <PricingGate>
      <PayPageInner />
    </PricingGate>
    </StudioGate>
  );
}
