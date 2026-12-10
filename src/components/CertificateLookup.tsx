"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * Certificate + ID card lookup — public /certificate page.
 *
 * TWO boxes, fully independent (owner, 2026-12-08 ~18:06: "আলাদা
 * করে দিলেই বেস্ট হয়" — separate is best). Typing or searching
 * in one box never affects the other.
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
 * Box 2 — ID card + student registration card, COMBINED (owner,
 * voice call 2026-12-10 ~18:54: "একই রেজিস্ট্রেশন নাম্বারে একই
 * সাথে PDF আইডি কার্ড ও ওপেন হবে এবং তার রেজিস্ট্রেশন কার্ডটাও
 * একই ক্লিক এ ডাউনলোড হবে"): the student types the SAME
 * registration number + mobile number ONCE and clicks ONCE, and
 * BOTH files download together — the ID card PDF (lookup_id_card
 * RPC, private id-cards bucket) and the student registration
 * card PDF (lookup_registration_card RPC, private
 * registration-cards bucket). Mobile must match on both. If only
 * one of the two files exists for that number, only that one
 * downloads and the page says clearly which one is not uploaded
 * yet. Both downloads auto-download ({ download: fileName } on
 * the signed URL, owner order 2026-12-10 ~18:35) — no viewer.
 *
 * The registration-card lookup must never break the ID card
 * download: if its RPC is not set up yet (the SQL has not run),
 * it simply finds nothing and only the ID card downloads.
 *
 * Mobile is REQUIRED everywhere (owner, 2026-12-08): he has not
 * uploaded any certificate yet, so there are no old records
 * without a mobile number. The mobile box is required in both
 * boxes, and neither lookup has a reg-number-only fallback.
 *
 * There is no public listing of certificates, ID cards,
 * registration cards, or registration numbers anywhere, and the
 * saved mobile number is NEVER returned to this page — the check
 * happens server-side inside the functions.
 */

type FoundFile = { fileName: string; downloadUrl: string };
/** ID card box result: one or both files, same number + mobile. */
type FoundPair = { idCard: FoundFile | null; regCard: FoundFile | null };

type LookupRow = { file_path?: string; file_name?: string | null } | null | undefined;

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
  const [foundPair, setFoundPair] = useState<FoundPair | null>(null);

  const isCertificate = kind === "certificate";
  const regId = isCertificate ? "certificate-reg" : "id-card-reg";
  const mobileId = isCertificate ? "certificate-mobile" : "id-card-mobile";

  /** Sign one found file into an auto-downloading URL (5 minutes).
   *  Returns null when signing fails — the other file still
   *  downloads. */
  const signOne = async (
    supabase: NonNullable<ReturnType<typeof getSupabase>>,
    bucket: string,
    row: NonNullable<LookupRow>,
    fallbackName: string,
  ): Promise<FoundFile | null> => {
    const fileName = (row.file_name as string) || fallbackName;
    const { data: signed, error: signError } = await supabase.storage
      .from(bucket)
      .createSignedUrl(row.file_path as string, 300, { download: fileName });
    if (signError || !signed?.signedUrl) return null;
    return { fileName, downloadUrl: signed.signedUrl };
  };

  /** ID card box — COMBINED lookup (owner, 2026-12-10 ~18:54):
   *  one number + mobile, one click, both files. The registration
   *  card lookup must never break the ID card download: if its RPC
   *  is not set up yet (SQL not run) or no row exists, it simply
   *  finds nothing and only the ID card downloads. */
  const lookupPair = async (
    reg: string,
    mobile: string,
    supabase: NonNullable<ReturnType<typeof getSupabase>>,
  ) => {
    setBusy(true);
    const { data: idData, error: idError } = await supabase.rpc(
      "lookup_id_card",
      { p_reg: reg, p_mobile: mobile },
    );
    if (idError) {
      setBusy(false);
      setError(
        /could not find the function|relation .* does not exist|PGRST/i.test(idError.message)
          ? t("cert.idCardSetupError")
          : idError.message,
      );
      return;
    }
    const idRow = (Array.isArray(idData) ? idData[0] : idData) as LookupRow;
    let regRow: LookupRow = null;
    try {
      const { data: regData, error: regError } = await supabase.rpc(
        "lookup_registration_card",
        { p_reg: reg, p_mobile: mobile },
      );
      if (!regError) regRow = (Array.isArray(regData) ? regData[0] : regData) as LookupRow;
    } catch {
      // RPC not set up yet or unreachable — the ID card still downloads.
      regRow = null;
    }
    if ((!idRow || !idRow.file_path) && (!regRow || !regRow.file_path)) {
      setBusy(false);
      setError(t("cert.idCardRegCardNotFound"));
      return;
    }
    const idFile = idRow?.file_path
      ? await signOne(supabase, "id-cards", idRow, "id-card.pdf")
      : null;
    const regFile = regRow?.file_path
      ? await signOne(supabase, "registration-cards", regRow, "registration-card.pdf")
      : null;
    setBusy(false);
    if (!idFile && !regFile) {
      setError(t("cert.idCardLinkFailed"));
      return;
    }
    setFoundPair({ idCard: idFile, regCard: regFile });
  };

  /** Trigger both pair downloads from the one click. The signed
   *  URLs already carry Content-Disposition: attachment, so each
   *  programmatic click downloads instead of navigating. The
   *  small stagger keeps the browser from dropping the second
   *  download. */
  const downloadBoth = () => {
    if (!foundPair) return;
    const trigger = (f: FoundFile) => {
      const a = document.createElement("a");
      a.href = f.downloadUrl;
      a.download = f.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    if (foundPair.idCard) trigger(foundPair.idCard);
    if (foundPair.regCard) window.setTimeout(() => trigger(foundPair.regCard as FoundFile), 300);
  };

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFound(null);
    setFoundPair(null);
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
    // ID card box: combined download, one click for both files.
    if (!isCertificate) {
      await lookupPair(reg, mobile, supabase);
      return;
    }
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc(
      "lookup_certificate",
      { p_reg: reg, p_mobile: mobile },
    );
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
    // { download: fileName } makes the browser AUTO-DOWNLOAD the
    // PDF instead of opening it in the viewer (owner order
    // 2026-12-10 ~18:35): the signed URL is cross-origin
    // (*.supabase.co), so the anchor's `download` attribute alone
    // is ignored. Same pattern as MasterPromptBox / NichePdfBox.
    const fileName = (row.file_name as string) || "certificate";
    const { data: signed, error: signError } = await supabase.storage
      .from("certificates")
      .createSignedUrl(row.file_path as string, 300, { download: fileName });
    setBusy(false);
    if (signError || !signed?.signedUrl) {
      setError(t("cert.linkFailed"));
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

      {isCertificate && found && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-6 shadow-sm">
          <p className="text-sm font-semibold text-green-800">
            {t("cert.foundTitle")}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            {t("cert.foundDesc")}
          </p>
          <div className="mt-4">
            <a
              href={found.downloadUrl}
              download={found.fileName}
              className="inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark"
            >
              {t("cert.downloadButton")}
            </a>
          </div>
        </div>
      )}

      {!isCertificate && foundPair && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-6 shadow-sm">
          <p className="text-sm font-semibold text-green-800">
            {foundPair.idCard && foundPair.regCard
              ? t("cert.idCardRegCardFoundTitle")
              : foundPair.idCard
                ? t("cert.idCardFoundTitle")
                : t("cert.regCardFoundTitle")}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            {foundPair.idCard && foundPair.regCard
              ? t("cert.idCardRegCardFoundDesc")
              : foundPair.idCard
                ? t("cert.idCardFoundDesc")
                : t("cert.regCardFoundDesc")}
          </p>
          {foundPair.idCard && !foundPair.regCard && (
            <p className="mt-2 text-sm text-slate-600">{t("cert.regCardMissingNote")}</p>
          )}
          {foundPair.regCard && !foundPair.idCard && (
            <p className="mt-2 text-sm text-slate-600">{t("cert.idCardMissingNote")}</p>
          )}
          <div className="mt-4">
            {foundPair.idCard && foundPair.regCard ? (
              <button
                type="button"
                onClick={downloadBoth}
                className="inline-block rounded-lg border-2 border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg"
              >
                {t("cert.idCardRegCardDownloadButton")}
              </button>
            ) : (
              <a
                href={(foundPair.idCard ?? foundPair.regCard)!.downloadUrl}
                download={(foundPair.idCard ?? foundPair.regCard)!.fileName}
                className="inline-block rounded-lg border-2 border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg"
              >
                {foundPair.idCard ? t("cert.idCardDownloadButton") : t("cert.regCardDownloadButton")}
              </a>
            )}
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
