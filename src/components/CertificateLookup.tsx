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
/** Security fix 2026-12-11 (audit H1): the private card buckets
 *  used to be listable by anyone signed out, because signing a
 *  download link needed a SELECT policy on the whole bucket. The
 *  certificate-download Edge Function now verifies registration +
 *  mobile server-side (service role) and returns the signed URL,
 *  so the bucket policies can be dropped
 *  (supabase-security-fixes-2026-12-11.sql section 12).
 *  Returns the found file, "not_found" when the function answered
 *  definitively, or null when it is unreachable — the caller then
 *  shows an error. There is NO lookup-RPC fallback (audit
 *  2026-12-17, M4): the RPCs are unthrottled. */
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
    // No RPC fallback (audit 2026-12-17, M4): the lookup RPCs have
    // no rate limit, so falling back to them on any Edge error —
    // including the Edge Function's own 429 — would reopen the
    // brute-force path the Edge Function exists to close. An Edge
    // failure is an error, never a downgrade.
    setBusy(false);
    setError(t("cert.idCardSetupError"));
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
    // No RPC fallback (audit 2026-12-17, M4) — see lookupPair.
    setBusy(false);
    setError(t("cert.setupError"));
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
