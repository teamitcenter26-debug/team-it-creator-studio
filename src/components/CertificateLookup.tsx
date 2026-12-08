"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * Certificate lookup — public /certificate page.
 * The student types their registration number in one box and
 * their mobile number in the box after it. BOTH must match: the
 * lookup goes through the SECURITY DEFINER lookup_certificate
 * RPC, which returns a row only for the exact number typed AND
 * the matching mobile number (supabase-id-card-mobile.sql). On
 * a match the matching certificate file downloads (short-lived
 * signed URL, 5 minutes). A wrong or unknown number — or a
 * mobile number that does not match — shows a plain "not found"
 * message. There is no public listing of certificates or
 * registration numbers anywhere, and the saved mobile number is
 * NEVER returned to this page — the check happens server-side
 * inside the function.
 *
 * Mobile is REQUIRED everywhere (owner, 2026-12-08): he has not
 * uploaded any certificate yet, so there are no old records
 * without a mobile number. The mobile box is required, and the
 * lookup has no reg-number-only fallback.
 *
 * ID card (owner, 2026-12-08): the same two values are also
 * looked up with lookup_id_card (supabase-id-cards.sql). When
 * an ID card PDF exists for the number, a second download
 * button appears next to the certificate one — its own 5-minute
 * signed URL from the private id-cards bucket. No ID card for
 * the number means only the certificate shows. The certificate
 * behaviour is unchanged.
 */
export default function CertificateLookup() {
  const { t } = useLanguage();
  const [regNumber, setRegNumber] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<{ fileName: string; downloadUrl: string } | null>(null);
  const [idCard, setIdCard] = useState<{ fileName: string; downloadUrl: string } | null>(null);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFound(null);
    setIdCard(null);
    const reg = regNumber.trim();
    if (!reg) {
      setError(t("cert.emptyError"));
      return;
    }
    // Mobile is REQUIRED (owner, 2026-12-08): both numbers must
    // match, always — there is no reg-number-only fallback.
    const mobile = mobileNumber.trim();
    if (!mobile) {
      setError(t("cert.mobileEmptyError"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("cert.setupError"));
      return;
    }
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc("lookup_certificate", { p_reg: reg, p_mobile: mobile });
    if (rpcError) {
      setBusy(false);
      setError(
        /could not find the function|relation .* does not exist|PGRST/i.test(rpcError.message)
          ? t("cert.setupError")
          : rpcError.message,
      );
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.file_path) {
      setBusy(false);
      setError(t("cert.notFound"));
      return;
    }
    // Short-lived signed URL (5 minutes) from the private bucket.
    const { data: signed, error: signError } = await supabase.storage
      .from("certificates")
      .createSignedUrl(row.file_path as string, 300);
    setBusy(false);
    if (signError || !signed?.signedUrl) {
      setError(t("cert.linkFailed"));
      return;
    }
    setFound({ fileName: (row.file_name as string) || "certificate", downloadUrl: signed.signedUrl });
    // ID card for the same number AND mobile, if one exists —
    // fail-soft: a missing table, no row, or a failed link just
    // means only the certificate shows; the certificate result
    // above is untouched.
    try {
      const { data: cardData } = await supabase.rpc("lookup_id_card", { p_reg: reg, p_mobile: mobile });
      const cardRow = Array.isArray(cardData) ? cardData[0] : cardData;
      if (cardRow?.file_path) {
        const { data: cardSigned } = await supabase.storage
          .from("id-cards")
          .createSignedUrl(cardRow.file_path as string, 300);
        if (cardSigned?.signedUrl) {
          setIdCard({ fileName: (cardRow.file_name as string) || "id-card.pdf", downloadUrl: cardSigned.signedUrl });
        }
      }
    } catch {
      // ID card lookup unavailable — certificate still downloads.
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <form onSubmit={lookup} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-semibold text-navy" htmlFor="certificate-reg">
          {t("cert.regLabel")}
        </label>
        <input
          id="certificate-reg"
          type="text"
          required
          value={regNumber}
          onChange={(e) => setRegNumber(e.target.value)}
          placeholder={t("cert.regPlaceholder")}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />
        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="certificate-mobile">
          {t("cert.mobileLabel")}
        </label>
        <input
          id="certificate-mobile"
          type="tel"
          required
          value={mobileNumber}
          onChange={(e) => setMobileNumber(e.target.value)}
          placeholder={t("cert.mobilePlaceholder")}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />
        <p className="mt-2 text-xs text-slate-500">{t("cert.mobileHint")}</p>
        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
          {busy ? t("cert.checkingBusy") : t("cert.findButton")}
        </button>
      </form>

      {found && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-6 shadow-sm">
          <p className="text-sm font-semibold text-green-800">{t("cert.foundTitle")}</p>
          <p className="mt-2 text-sm text-slate-600">{t("cert.foundDesc")}</p>
          <div className="mt-4 flex flex-col items-start gap-3">
            <a
              href={found.downloadUrl}
              download={found.fileName}
              className="inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark"
            >
              {t("cert.downloadButton")}
            </a>
            {idCard && (
              <a
                href={idCard.downloadUrl}
                download={idCard.fileName}
                className="inline-block rounded-lg border-2 border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg"
              >
                {t("cert.idCardDownloadButton")}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
