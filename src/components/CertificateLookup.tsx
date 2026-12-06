"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Certificate lookup — public /certificate page.
 * The student types their registration number in one box. On an
 * exact match the matching certificate file downloads (short-lived
 * signed URL, 5 minutes). A wrong or unknown number shows a plain
 * "not found" message. There is no public listing of certificates
 * or registration numbers anywhere — the lookup goes through the
 * SECURITY DEFINER lookup_certificate RPC, which returns a row only
 * for the exact number typed (supabase-certificates.sql).
 */
export default function CertificateLookup() {
  const [regNumber, setRegNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<{ fileName: string; downloadUrl: string } | null>(null);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFound(null);
    const reg = regNumber.trim();
    if (!reg) {
      setError("Enter your registration number first.");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError("Certificate lookup is not set up yet — please try again soon.");
      return;
    }
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc("lookup_certificate", { p_reg: reg });
    if (rpcError) {
      setBusy(false);
      setError(
        /could not find the function|relation .* does not exist|PGRST/i.test(rpcError.message)
          ? "Certificate lookup is not set up yet — please try again soon."
          : rpcError.message,
      );
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.file_path) {
      setBusy(false);
      setError("No certificate found for this registration number. Check the number and try again.");
      return;
    }
    // Short-lived signed URL (5 minutes) from the private bucket.
    const { data: signed, error: signError } = await supabase.storage
      .from("certificates")
      .createSignedUrl(row.file_path as string, 300);
    setBusy(false);
    if (signError || !signed?.signedUrl) {
      setError("Your certificate was found but the download link could not be made — please try again.");
      return;
    }
    setFound({ fileName: (row.file_name as string) || "certificate", downloadUrl: signed.signedUrl });
  };

  return (
    <div className="mx-auto max-w-md">
      <form onSubmit={lookup} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-semibold text-navy" htmlFor="certificate-reg">
          Registration number
        </label>
        <input
          id="certificate-reg"
          type="text"
          required
          value={regNumber}
          onChange={(e) => setRegNumber(e.target.value)}
          placeholder="Example: TIC-2026-001"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />
        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
          {busy ? "Checking…" : "Find my certificate"}
        </button>
      </form>

      {found && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-6 shadow-sm">
          <p className="text-sm font-semibold text-green-800">Certificate found ✓</p>
          <p className="mt-2 text-sm text-slate-600">Your certificate is ready to download. The link expires in 5 minutes.</p>
          <a
            href={found.downloadUrl}
            download={found.fileName}
            className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark"
          >
            Download certificate ↓
          </a>
        </div>
      )}
    </div>
  );
}
