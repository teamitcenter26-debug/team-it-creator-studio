"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * Certificate + ID card lookup — public /certificate page.
 *
 * TWO FULLY SEPARATE lookups (owner, 2026-12-08 ~18:06: "আলাদা
 * করে দিলেই বেস্ট হয়" — separate is best). Each box is fully
 * independent: its own registration-number input, its own
 * mobile-number input, its own search button, its own loading /
 * not-found state. Typing or searching in one box never affects
 * the other.
 *
 * Box 1 — Certificate: the student types their registration
 * number and mobile number. BOTH must match: the lookup goes
 * through the SECURITY DEFINER lookup_certificate RPC, which
 * returns a row only for the exact number typed AND the matching
 * mobile number (supabase-id-card-mobile.sql). On a match ONLY
 * the certificate download button shows (short-lived signed URL,
 * 5 minutes, from the private certificates bucket). A wrong or
 * unknown number — or a mobile number that does not match —
 * shows a plain "not found" message.
 *
 * Box 2 — ID card: the same two values are looked up with the
 * SECURITY DEFINER lookup_id_card RPC (supabase-id-cards.sql),
 * again with mobile-number matching. On a match ONLY the ID card
 * download button shows — its own 5-minute signed URL from the
 * private id-cards bucket. ID card is PDF only, never JPG.
 *
 * Mobile is REQUIRED everywhere (owner, 2026-12-08): he has not
 * uploaded any certificate yet, so there are no old records
 * without a mobile number. The mobile box is required in both
 * boxes, and neither lookup has a reg-number-only fallback.
 *
 * There is no public listing of certificates, ID cards, or
 * registration numbers anywhere, and the saved mobile number is
 * NEVER returned to this page — the check happens server-side
 * inside the functions.
 */

type FoundFile = { fileName: string; downloadUrl: string };

function LookupBox({
  kind,
}: {
  kind: "certificate" | "idCard";
}) {
  const { t } = useLanguage();
  const [regNumber, setRegNumber] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<FoundFile | null>(null);

  const isCertificate = kind === "certificate";
  const regId = isCertificate ? "certificate-reg" : "id-card-reg";
  const mobileId = isCertificate ? "certificate-mobile" : "id-card-mobile";

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFound(null);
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
      setError(t(isCertificate ? "cert.setupError" : "cert.idCardSetupError"));
      return;
    }
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc(
      isCertificate ? "lookup_certificate" : "lookup_id_card",
      { p_reg: reg, p_mobile: mobile },
    );
    if (rpcError) {
      setBusy(false);
      setError(
        /could not find the function|relation .* does not exist|PGRST/i.test(rpcError.message)
          ? t(isCertificate ? "cert.setupError" : "cert.idCardSetupError")
          : rpcError.message,
      );
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.file_path) {
      setBusy(false);
      setError(t(isCertificate ? "cert.notFound" : "cert.idCardNotFound"));
      return;
    }
    // Short-lived signed URL (5 minutes) from the private bucket.
    // { download: fileName } makes the browser AUTO-DOWNLOAD the
    // PDF instead of opening it in the viewer (owner order
    // 2026-12-10 ~18:35): the signed URL is cross-origin
    // (*.supabase.co), so the anchor's `download` attribute alone
    // is ignored. Same pattern as MasterPromptBox / NichePdfBox.
    const fileName = (row.file_name as string) || (isCertificate ? "certificate" : "id-card.pdf");
    const { data: signed, error: signError } = await supabase.storage
      .from(isCertificate ? "certificates" : "id-cards")
      .createSignedUrl(row.file_path as string, 300, { download: fileName });
    setBusy(false);
    if (signError || !signed?.signedUrl) {
      setError(t(isCertificate ? "cert.linkFailed" : "cert.idCardLinkFailed"));
      return;
    }
    setFound({
      fileName,
      downloadUrl: signed.signedUrl,
    });
  };

  return (
    <div>
      <form onSubmit={lookup} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-navy">
          {t(isCertificate ? "cert.boxTitle" : "cert.idCardBoxTitle")}
        </h2>
        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor={regId}>
          {t("cert.regLabel")}
        </label>
        <input
          id={regId}
          type="text"
          required
          value={regNumber}
          onChange={(e) => setRegNumber(e.target.value)}
          placeholder={t("cert.regPlaceholder")}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />
        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor={mobileId}>
          {t("cert.mobileLabel")}
        </label>
        <input
          id={mobileId}
          type="tel"
          required
          value={mobileNumber}
          onChange={(e) => setMobileNumber(e.target.value)}
          placeholder={t("cert.mobilePlaceholder")}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />
        <p className="mt-2 text-xs text-slate-500">{t("cert.mobileHint")}</p>
        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
        >
          {busy ? t("cert.checkingBusy") : t(isCertificate ? "cert.findButton" : "cert.idCardFindButton")}
        </button>
      </form>

      {found && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-6 shadow-sm">
          <p className="text-sm font-semibold text-green-800">
            {t(isCertificate ? "cert.foundTitle" : "cert.idCardFoundTitle")}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            {t(isCertificate ? "cert.foundDesc" : "cert.idCardFoundDesc")}
          </p>
          <div className="mt-4">
            <a
              href={found.downloadUrl}
              download={found.fileName}
              className={
                isCertificate
                  ? "inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark"
                  : "inline-block rounded-lg border-2 border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg"
              }
            >
              {t(isCertificate ? "cert.downloadButton" : "cert.idCardDownloadButton")}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CertificateLookup() {
  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
      <LookupBox kind="certificate" />
      <LookupBox kind="idCard" />
    </div>
  );
}
