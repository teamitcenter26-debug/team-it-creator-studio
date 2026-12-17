"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Owner two-factor authentication (audit 2026-12-17, M10).
 * Enrolls a TOTP authenticator factor for the signed-in owner
 * account. After enrollment, sign-in asks for the 6-digit code
 * from the authenticator app. The middleware enforces the
 * second factor for /admin once OWNER_MFA_REQUIRED=1 is set in
 * Vercel env (flipped only after enrollment is confirmed, so
 * the owner can never be locked out mid-setup).
 */
export default function OwnerMfa() {
  const [factors, setFactors] = useState<{ id: string; status: string }[]>([]);
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp ?? []).map((f) => ({ id: f.id, status: f.status })));
  };

  useEffect(() => {
    void load();
  }, []);

  const enroll = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setDone("");
    const { data, error: err } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Team IT Center owner",
    });
    setBusy(false);
    if (err || !data) {
      setError(err?.message || "Enrollment could not start.");
      return;
    }
    setFactorId(data.id);
    setQr(data.totp.qr_code);
    setSecret(data.totp.secret);
  };

  const verify = async () => {
    const supabase = getSupabase();
    if (!supabase || !factorId) return;
    setBusy(true);
    setError("");
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error || !challenge.data) {
      setBusy(false);
      setError(challenge.error?.message || "Challenge failed.");
      return;
    }
    const { error: err } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.data.id,
      code: code.trim(),
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setQr("");
    setSecret("");
    setCode("");
    setDone("Two-factor authentication is ON for your account. Keep the authenticator app safe — sign-in will ask for its 6-digit code.");
    await load();
  };

  const unenroll = async (id: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    const { error: err } = await supabase.auth.mfa.unenroll({ factorId: id });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setDone("Two-factor authentication removed.");
    await load();
  };

  const verified = factors.filter((f) => f.status === "verified");

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-base font-semibold text-slate-900">Owner two-factor authentication</h3>
      <p className="mt-1 text-sm text-slate-600">
        Protects the owner account with a 6-digit code from an authenticator app
        (Google Authenticator / Microsoft Authenticator) at sign-in.
      </p>
      {verified.length > 0 ? (
        <div className="mt-3">
          <p className="text-sm font-medium text-emerald-700">Status: ON ({verified.length} authenticator enrolled)</p>
          {verified.map((f) => (
            <button
              key={f.id}
              onClick={() => void unenroll(f.id)}
              disabled={busy}
              className="mt-2 rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 disabled:opacity-50"
            >
              Remove authenticator
            </button>
          ))}
        </div>
      ) : qr ? (
        <div className="mt-3">
          <p className="text-sm text-slate-700">1. Scan this QR code with your authenticator app:</p>
          {/* Supabase returns the QR as an SVG data URI. */}
          <img src={qr} alt="Authenticator QR code" className="mt-2 h-44 w-44" />
          <p className="mt-2 break-all text-xs text-slate-500">Or type this key manually: {secret}</p>
          <p className="mt-3 text-sm text-slate-700">2. Type the 6-digit code from the app:</p>
          <div className="mt-2 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              placeholder="123456"
              className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              onClick={() => void verify()}
              disabled={busy || code.trim().length < 6}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              Verify and turn ON
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => void enroll()}
          disabled={busy}
          className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          Set up authenticator app
        </button>
      )}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {done && <p className="mt-3 text-sm text-emerald-700">{done}</p>}
    </div>
  );
}
