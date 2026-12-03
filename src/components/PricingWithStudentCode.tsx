"use client";

import { useState } from "react";
import PricingCard, { type StudentDiscount } from "@/components/PricingCard";
import { getSupabase } from "@/lib/supabase/client";
import { FREE_PLAN, PRICING_PLANS } from "@/lib/site";

/**
 * Student discount code box + plan grid (owner, 2026-11-30).
 * Team IT Center students get 50% off ONE paid-plan purchase with
 * their own code (each code is single-use). Entering a code here
 * checks it with the validate_discount_code RPC — the code list is
 * never readable from the client; the RPC only answers valid +
 * discount_percent. A valid code halves the paid-plan prices below
 * (original struck through) and the Buy links carry ?code= to /pay,
 * where the code is claimed. Checking a code here does NOT use it
 * up — only a submitted payment on /pay claims it. The Free plan is
 * unaffected (it is already ৳0).
 */
export default function PricingWithStudentCode() {
  const [codeInput, setCodeInput] = useState("");
  const [discount, setDiscount] = useState<StudentDiscount | null>(null);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"ok" | "bad" | "">("");
  const [busy, setBusy] = useState(false);

  const applyCode = async () => {
    const typed = codeInput.trim().toUpperCase();
    setMessage("");
    setMessageTone("");
    if (!typed) {
      setMessage("Enter your student code first.");
      setMessageTone("bad");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setMessage("Could not check the code right now. Try again.");
      setMessageTone("bad");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("validate_discount_code", { p_code: typed });
    setBusy(false);
    if (error) {
      // Most likely supabase-discount-codes.sql has not been run yet.
      setMessage("Student codes are not set up yet. Try again soon.");
      setMessageTone("bad");
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row && row.valid && row.discount_percent > 0) {
      setDiscount({ code: typed, percent: row.discount_percent });
      setMessage(`${row.discount_percent}% off applied — paid-plan prices below are halved.`);
      setMessageTone("ok");
    } else {
      setDiscount(null);
      setMessage("That code is not valid or has already been used.");
      setMessageTone("bad");
    }
  };

  const clearCode = () => {
    setDiscount(null);
    setCodeInput("");
    setMessage("");
    setMessageTone("");
  };

  return (
    <>
      {/* Admission-exam student offer (owner, 2026-12-02): admission-exam
          students get the student discount through the EXISTING student
          code system — the same 50%-off, single-use, one-code-per-student
          codes the admin creates in the admin panel. No new discount,
          price or plan: the student just enters their code below. */}
      <div className="mx-auto mt-12 max-w-3xl rounded-xl border-2 border-navy bg-white p-6">
        <p className="inline-block rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">Admission-exam student offer</p>
        <h2 className="mt-3 text-lg font-bold text-navy">Took the Team IT Center Admission &amp; Scholarship Exam?</h2>
        <p className="mt-1 text-sm text-slate-600">Admission-exam students get 50% off one paid plan with their own student code — the same single-use student code as other Team IT Center students. Enter your code in the box below and the paid-plan prices halve. One code works for one paid-plan purchase only.</p>
      </div>
      <div className="mx-auto mt-6 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-navy">Have a student code?</h2>
        <p className="mt-1 text-sm text-slate-600">Team IT Center students — including admission-exam students — get 50% off any paid plan with their own student code. Enter it here — paid-plan prices below are halved.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void applyCode();
              }
            }}
            placeholder="Example: STU-XXXXXX"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-slate-700"
          />
          <button type="button" onClick={applyCode} disabled={busy} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
            {busy ? "Checking…" : "Apply code"}
          </button>
          {discount && (
            <button type="button" onClick={clearCode} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
              Remove code
            </button>
          )}
        </div>
        {message && (
          <p className={`mt-3 text-sm font-medium ${messageTone === "ok" ? "text-green-700" : "text-red-700"}`}>{message}</p>
        )}
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <PricingCard plan={FREE_PLAN} />
        {PRICING_PLANS.map((p) => (
          <PricingCard key={p.name} plan={p} discount={discount} />
        ))}
      </div>
    </>
  );
}
