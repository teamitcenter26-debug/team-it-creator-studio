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
 * Box 2 — ID card + student registration card (owner,
 * voice call 2026-12-10 ~18:54: "একই রেজিস্ট্রেশন নাম্বারে একই
 * সাথে PDF আইডি কার্ড ও ওপেন হবে এবং তার রেজিস্ট্রেশন কার্ডটাও
 * একই ক্লিক এ ডাউনলোড হবে"): the student types the SAME
 * registration number + mobile number ONCE and one search finds
 * BOTH files — the ID card PDF (lookup_id_card RPC, private
 * id-cards bucket) and the student registration card PDF
 * (lookup_registration_card RPC, private registration-cards
 * bucket). Mobile must match on both. If only one of the two
 * files exists for that number, only that one downloads and the
 * page says clearly which one is not uploaded yet. Both
 * downloads auto-download ({ download: fileName } on the signed
 * URL, owner order 2026-12-10 ~18:35) — no viewer.
 *
 * SEPARATE download buttons (owner, voice call 2026-12-11
 * ~15:28: "একসাথে করতে অসুবিধা হলে আলাদা বটন রাখতে পারো"): the
 * original single combined button triggered both downloads from
 * one click, but on the owner's machine only the registration
 * card actually downloaded (live check the same day confirmed
 * the page found both files). So when both files are found the
 * page now shows TWO buttons — one per card, each a plain
 * anchor to its own signed URL. One search, two buttons.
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
 *
 * Link hardening (owner report 2026-12-10 ~21:10, confirmed by
 * him ~21:26 — the error appears right at the Find step, twice on
 * his device, while a signed-in test browser succeeded once):
 * signing a link (createSignedUrl) can fail even when the lookup
 * found the file — it is session-dependent (a signed-out visitor
 * signs as the anon role; a signed-in test signs as the owner)
 * and intermittent. So every signing call is now retried once,
 * the real error is logged (bucket + path + message) and shown
 * naming the card and the reason, and one file's failure never
 * blocks the other file. The full audit the same night was clean
 * (all stored files exist at their stored paths) — no file was
 * missing; the failure was in making the link, not in finding
 * the file.
 */

type FoundFile = { fileName: string; downloadUrl: string };
/** ID card box result: one or both files, same number + mobile. */
type FoundPair = { idCard: FoundFile | null; regCard: FoundFile | null };
/** Result of signing one file. A failure carries the REAL reason —
 *  it is logged and shown, never swallowed into a generic message. */
type SignResult =
  | { ok: true; file: FoundFile }
  | { ok: false; reason: string };

type LookupRow = { file_path?: string; file_name?: string | null } | null | undefined;

/** Security fix 2026-12-11 (audit H1): the private card buckets
 *  used to be listable by anyone signed out, because signing a
 *  download link needed a SELECT policy on the whole bucket. The
 *  certificate-download Edge Function now verifies registration +
 *  mobile server-side (service role) and returns the signed URL,
 *  so the bucket policies can be dropped
 *  (supabase-security-fixes-2026-12-11.sql section 12).
 *  Returns the found file, "not_found" when the function answered
 *  definitively, or null when the function is not deployed yet /
 *  unreachable — the caller then falls back to the old lookup RPC
 *  + sign path, so downloads keep working before go-live. */
async function viaEdgeFunction(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  kind: "certificate" | "id_card" | "registration_card",
  reg: string,
  mobile: string,
): Promise<FoundFile | "not_found" | null> {
  try {
    const { data, error } = await supabase.functions.invoke("certificate-download", {
      body: { kind, reg, mobile },
    });
    if (error) return null;
    const res = data as
      | { ok?: boolean; found?: boolean; fileName?: string; downloadUrl?: string }
      | null;
    if (!res?.ok) return null;
    if (!res.found) return "not_found";
    if (res.downloadUrl) {
      return { fileName: res.fileName || "download.pdf", downloadUrl: res.downloadUrl };
    }
    return null;
  } catch {
    return null;
  }
}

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
  /** One file signed but the other did not — shown as a warning
   *  under the success panel, naming the failed card + reason. */
  const [pairWarning, setPairWarning] = useState("");

  const isCertificate = kind === "certificate";
  const regId = isCertificate ? "certificate-reg" : "id-card-reg";
  const mobileId = isCertificate ? "certificate-mobile" : "id-card-mobile";

  /** Sign one found file into an auto-downloading URL (5 minutes).
   *  Hardened 2026-12-10 (owner report ~21:10 — the link failed at
   *  the Find step even though the card was found, twice on his
   *  device, while a signed-in test browser succeeded once):
   *  the signing call is retried ONCE after a short pause, because
   *  the failure is intermittent / session-dependent. A failure is
   *  NEVER swallowed: it is logged with the bucket + path + real
   *  error, and the caller is told the reason so the message can
   *  name the card and the cause. One file's failure never blocks
   *  the other file. */
  const signOne = async (
    supabase: NonNullable<ReturnType<typeof getSupabase>>,
    bucket: string,
    row: NonNullable<LookupRow>,
    fallbackName: string,
  ): Promise<SignResult> => {
    const fileName = (row.file_name as string) || fallbackName;
    const path = row.file_path as string;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const { data: signed, error: signError } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, 300, { download: fileName });
      if (!signError && signed?.signedUrl) {
        return { ok: true, file: { fileName, downloadUrl: signed.signedUrl } };
      }
      const reason = signError?.message || "no signed URL was returned";
      // Log the REAL error every time — the old code returned null
      // silently, which is why the 2026-12-10 failure could only be
      // reported as "please try again" with no cause attached.
      console.error("[cert-download] createSignedUrl failed", {
        bucket,
        path,
        attempt,
        reason,
      });
      if (attempt === 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 500));
      } else {
        return { ok: false, reason };
      }
    }
    return { ok: false, reason: "signing failed" };
  };

  /** ID card box — paired lookup (owner, 2026-12-10 ~18:54):
   *  one number + mobile, one search, both files found; each
   *  file then downloads from its OWN button (separate buttons,
   *  owner permission 2026-12-11 ~15:28 — the old single
   *  combined button lost one download on his machine). The
   *  registration card lookup must never break the ID card
   *  download: if its RPC is not set up yet (SQL not run) or no
   *  row exists, it simply finds nothing and only the ID card
   *  downloads. */
  const lookupPair = async (
    reg: string,
    mobile: string,
    supabase: NonNullable<ReturnType<typeof getSupabase>>,
  ) => {
    setBusy(true);
    // Edge Function first (security fix 2026-12-11): if it answers
    // for both cards, no lookup RPC / direct signing is needed.
    const [edgeId, edgeReg] = await Promise.all([
      viaEdgeFunction(supabase, "id_card", reg, mobile),
      viaEdgeFunction(supabase, "registration_card", reg, mobile),
    ]);
    if (edgeId !== null && edgeReg !== null) {
      setBusy(false);
      const idFile = edgeId === "not_found" ? null : edgeId;
      const regFile = edgeReg === "not_found" ? null : edgeReg;
      if (!idFile && !regFile) {
        setError(t("cert.idCardRegCardNotFound"));
        return;
      }
      setFoundPair({ idCard: idFile, regCard: regFile });
      return;
    }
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
    // Each file signs on its own (sequential, never parallel — no
    // race between the two sign calls): one file's failure must
    // never block the other file's download.
    const idResult = idRow?.file_path
      ? await signOne(supabase, "id-cards", idRow, "id-card.pdf")
      : null;
    const regResult = regRow?.file_path
      ? await signOne(supabase, "registration-cards", regRow, "registration-card.pdf")
      : null;
    setBusy(false);
    const idFile = idResult?.ok ? idResult.file : null;
    const regFile = regResult?.ok ? regResult.file : null;
    if (!idFile && !regFile) {
      // Both links failed — say so, with the real reason(s), never
      // the old generic "please try again" alone.
      const reasons = [
        idResult && !idResult.ok ? `ID card: ${idResult.reason}` : null,
        regResult && !regResult.ok ? `registration card: ${regResult.reason}` : null,
      ]
        .filter(Boolean)
        .join("; ");
      setError(t("cert.bothLinksFailed", { reason: reasons || "unknown error" }));
      return;
    }
    // One file signed, the other did not: the good file still
    // downloads, and a warning names the failed card + the reason
    // (it is NOT "not uploaded" — the file was found, its link
    // could not be made).
    if (idResult && !idResult.ok) {
      setPairWarning(t("cert.partialIdCardLinkWarning", { reason: idResult.reason }));
    } else if (regResult && !regResult.ok) {
      setPairWarning(t("cert.partialRegCardLinkWarning", { reason: regResult.reason }));
    }
    setFoundPair({ idCard: idFile, regCard: regFile });
  };

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFound(null);
    setFoundPair(null);
    setPairWarning("");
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
    // ID card box: one search finds both files; each downloads
    // from its own separate button.
    if (!isCertificate) {
      await lookupPair(reg, mobile, supabase);
      return;
    }
    setBusy(true);
    // Edge Function first (security fix 2026-12-11); fall back to
    // the lookup RPC + sign path until it is deployed.
    const edge = await viaEdgeFunction(supabase, "certificate", reg, mobile);
    if (edge === "not_found") {
      setBusy(false);
      setError(t("cert.notFound"));
      return;
    }
    if (edge) {
      setBusy(false);
      setFound(edge);
      return;
    }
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
    // Hardened 2026-12-10 like the ID card box: retried once,
    // logged, and the failure names the real reason.
    const fileName = (row.file_name as string) || "certificate";
    const certResult = await signOne(supabase, "certificates", row as NonNullable<LookupRow>, "certificate");
    setBusy(false);
    if (!certResult.ok) {
      setError(t("cert.linkFailedDetail", { reason: certResult.reason }));
      return;
    }
    setFound({
      fileName: certResult.file.fileName,
      downloadUrl: certResult.file.downloadUrl,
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
          {pairWarning && (
            <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">{pairWarning}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            {foundPair.idCard && foundPair.regCard ? (
              <>
                {/* Separate buttons, one per card (owner permission
                    2026-12-11 ~15:28) — the old single combined
                    button triggered both downloads from one click
                    and one of them was lost on his machine. Each
                    anchor goes straight to its own signed URL,
                    which already carries Content-Disposition:
                    attachment, so it auto-downloads, no viewer. */}
                <a
                  href={foundPair.idCard.downloadUrl}
                  download={foundPair.idCard.fileName}
                  className="inline-block rounded-lg border-2 border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg"
                >
                  {t("cert.idCardDownloadButton")}
                </a>
                <a
                  href={foundPair.regCard.downloadUrl}
                  download={foundPair.regCard.fileName}
                  className="inline-block rounded-lg border-2 border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg"
                >
                  {t("cert.regCardDownloadButton")}
                </a>
              </>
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
