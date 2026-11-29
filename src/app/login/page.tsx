"use client";

import { useState } from "react";
import SectionHeading from "@/components/SectionHeading";

/**
 * Login page — placeholder for a later phase.
 * There are no accounts yet: login and sign-up open in a later phase,
 * when auth is built. The rule for that login is already fixed:
 * only a contributor with an ACTIVE PURCHASED PLAN can log in —
 * without a plan, there is no entry. The form below does not sign
 * anyone in and stores nothing; it only explains the rule.
 */
export default function LoginPage() {
  const [notice, setNotice] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice("Login is not available yet — accounts open in a later phase. When they open, only contributors with an active purchased plan will be able to log in. Nothing was submitted or saved.");
  };
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow="Login" title="Login to your account" description="Login is for contributors with an active plan. If you have not bought a plan, you cannot enter — buy a plan first, then log in." />
        <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Accounts are not open yet. Login and sign-up will open in a later phase — and when they open, entry will require an active purchased plan.</p>
        <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <label className="block text-sm font-semibold text-navy" htmlFor="login-email">Email</label>
          <input id="login-email" type="email" required placeholder="you@example.com" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
          <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="login-password">Password</label>
          <input id="login-password" type="password" required placeholder="Your password" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
          <button type="submit" className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">
            Login
          </button>
          {notice && <p className="mt-4 rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">{notice}</p>}
          <p className="mt-4 text-center text-sm text-slate-600">
            No plan yet? <a className="font-semibold text-cyan-dark hover:underline" href="/pricing">See plans and buy one →</a>
          </p>
          <p className="mt-2 text-center text-sm text-slate-600">
            No account yet? <span className="font-semibold text-navy">Sign-up opens in a later phase.</span>
          </p>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Meanwhile, the tools work without login: <a className="font-semibold text-cyan-dark hover:underline" href="/video-studio">Video Studio</a>, <a className="font-semibold text-cyan-dark hover:underline" href="/image-upscaler">Image Upscaler</a>, <a className="font-semibold text-cyan-dark hover:underline" href="/metadata-generator">Metadata Generator</a> and <a className="font-semibold text-cyan-dark hover:underline" href="/vector-scripts">Vector Scripts</a>.
        </p>
      </div>
    </section>
  );
}
