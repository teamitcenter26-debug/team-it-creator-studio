"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";
import {
  getOfflinePaymentSettings,
  OFFLINE_BKASH_NUMBER_DEFAULT,
  OFFLINE_PAYMENT_AMOUNT_DEFAULT,
} from "@/lib/offlinePayment";

/**
 * Offline admission form — Team IT Centre in-person course
 * "Computer Basics with Graphics Design + AI Course" (owner, voice
 * call 2026-12-08 ~18:19): the paper form's fields, as a public
 * self-service form. STUDENTS fill it in themselves, from their own
 * mobile or computer — no sign-in, no account. On submit the
 * application is stored in public.offline_admission_applications
 * (status starts as pending) and the owner reviews it in the admin
 * panel's separate "Offline Admission" section.
 *
 * Layout matches today's 3-page paper form
 * (src/components/OfflineAdmissionPrintSheet.tsx, source
 * workspace/user/files/3-page-2.pdf) — owner order 2026-12-09
 * ~18:44: today's form REPLACES the old public form online.
 * Same field order, bilingual (Bengali / English) labels, centred
 * paper-form header, passport-size photo box top-right,
 * declaration, student signature block. It stays a usable web form
 * (not fixed Letter pages) so students can fill it on a mobile or
 * computer.
 *
 * Fields (paper form order): date (auto-filled), name, father,
 * mother, date of birth IN WORDS, address (4 boxes: গ্রাম, পোস্ট
 * অফিস, উপজেলা, জেলা), educational qualification, mobile, email,
 * passport-size photo (max 2 MB), signature, declaration to follow
 * the centre's rules.
 *
 * NO fee-term content anywhere on this form (owner, voice call
 * 2026-12-08, re-confirmed 2026-12-09) — the fee term sentence
 * (৳20,000 one-time / ৳10,000 to confirm) and the office-use part
 * stay ADMIN-ONLY (admin panel box + admin print sheet). EXCEPTION
 * (owner, voice call 2026-12-09 ~19:03): the PAYMENT box below —
 * the student clicks it, chooses bKash or Cash; bKash shows the
 * receiving bKash number + sender-mobile + TrxID fields, Cash
 * shows only the amount. The amount is EDITABLE (owner, voice
 * call 2026-12-09 ~19:08): many students pay less than the full
 * ৳10,000, so the student types the amount they actually paid,
 * prefilled with the admin amount. The number + default amount
 * are admin-controlled (app_config, Offline Admission section).
 *
 * Needs supabase-offline-admissions.sql run live first — until it
 * runs, inserts fail and the visitor sees the error message below.
 * Spam guard: a hidden honeypot field — if a bot fills it, the form
 * pretends success but stores nothing.
 */

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB (owner, 2026-12-08)
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Signature pad — SMALL and compact (owner, voice call
 *  2026-12-09 ~18:44): a student on mobile signs on white paper,
 *  takes a photo/screenshot of it and uploads it here, so the pad
 *  only needs to be big enough for a quick finger/mouse signature.
 *  Fixed internal size; CSS scales it to the box. */
const PAD_WIDTH = 600;
const PAD_HEIGHT = 120;

/** Bilingual field label — Bengali first, English second, exactly
 *  like the paper form's table (Bengali left / English right). */
function FieldLabel({ bn, en }: { bn: string; en: string }) {
  return (
    <>
      {bn} <span className="font-normal text-slate-500">/ {en}</span>
    </>
  );
}

/** Student-editable fields of a sent-back offline application,
 *  returned by get_offline_application_for_edit (Send Back,
 *  owner 2026-12-11). Office/admin-only fields never come here. */
export type OfflineEditApplication = {
  application_date: string;
  name: string;
  father_name: string;
  mother_name: string;
  dob_words: string;
  address: string;
  education: string | null;
  mobile: string;
  email: string | null;
  photo_data: string;
  signature_data: string;
  guardian_signature_data: string | null;
  declaration: boolean;
  payment_method: "bkash" | "cash" | null;
  payment_mobile: string | null;
  payment_trxid: string | null;
  payment_amount: number | null;
  session_from_month: string | null;
  session_to_month: string | null;
  session_year: number | null;
};

/** Split the stored joined address back into the 4 form boxes
 *  (গ্রাম, পোস্ট অফিস, উপজেলা, জেলা) — last three parts are post
 *  office / upazila / district, everything before is the village. */
function splitAddress(address: string) {
  const parts = address.split(",").map((x) => x.trim()).filter(Boolean);
  if (parts.length >= 4) {
    return {
      village: parts.slice(0, -3).join(", "),
      postOffice: parts[parts.length - 3],
      upazila: parts[parts.length - 2],
      district: parts[parts.length - 1],
    };
  }
  return { village: address, postOffice: "", upazila: "", district: "" };
}

export default function OfflineAdmissionApplyForm({
  editApplication,
  editIdentity,
  correctionNote,
}: {
  /** Send Back edit mode: the sent-back application, prefilled. */
  editApplication?: OfflineEditApplication;
  /** Original mobile + DOB from the status check — the identity
   *  the resubmit RPC verifies (the student may correct either). */
  editIdentity?: { mobile: string; dobWords: string };
  correctionNote?: string | null;
} = {}) {
  const isEdit = Boolean(editApplication && editIdentity);
  const initialAddress = editApplication ? splitAddress(editApplication.address) : null;
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Passport-size photo (data URL, max 2 MB).
  const [photoData, setPhotoData] = useState<string | null>(editApplication?.photo_data ?? null);
  const [photoName, setPhotoName] = useState("");
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Signature: drawn on the pad (finger/mouse) or uploaded as an
  // image — both land in the same signatureData (PNG data URL), so
  // an uploaded signature flows into the submission exactly like a
  // drawn one and appears on the admin print sheet.
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const strokeRef = useRef(false);
  const [hasSignature, setHasSignature] = useState(Boolean(editApplication?.signature_data));
  const [signatureData, setSignatureData] = useState<string | null>(editApplication?.signature_data ?? null);
  // In edit mode the kept signature shows as a preview (same as an
  // uploaded one) until the student draws/uploads a new one.
  const [signatureFromUpload, setSignatureFromUpload] = useState(Boolean(editApplication?.signature_data));
  const signatureInputRef = useRef<HTMLInputElement | null>(null);

  // Guardian signature — SAME as the student's (owner, voice call
  // 2026-12-09 ~19:13): small pad or an uploaded photo of the
  // signature on white paper (auto-trimmed to the box, same rule).
  // OPTIONAL: the guardian may not be present when the student
  // fills the form — the print sheet shows a blank guardian line
  // when none was given.
  const guardianCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const guardianDrawingRef = useRef(false);
  const guardianLastPointRef = useRef<{ x: number; y: number } | null>(null);
  const guardianStrokeRef = useRef(false);
  const [guardianHasSignature, setGuardianHasSignature] = useState(Boolean(editApplication?.guardian_signature_data));
  const [guardianSignatureData, setGuardianSignatureData] = useState<string | null>(editApplication?.guardian_signature_data ?? null);
  const [guardianFromUpload, setGuardianFromUpload] = useState(Boolean(editApplication?.guardian_signature_data));
  const guardianInputRef = useRef<HTMLInputElement | null>(null);

  // Payment box (owner, voice call 2026-12-09 ~19:03): the student
  // clicks the box, then chooses bKash or Cash. bKash shows the
  // receiving number + amount + sender-mobile + TrxID fields; Cash
  // shows only the amount. The number + amount come from app_config
  // (owner-controlled in the admin panel) with the current values
  // as fallback.
  const [paymentOpen, setPaymentOpen] = useState(isEdit);
  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "cash" | null>(editApplication?.payment_method ?? null);
  const [bkashNumber, setBkashNumber] = useState(OFFLINE_BKASH_NUMBER_DEFAULT);
  const [paymentAmount, setPaymentAmount] = useState(editApplication?.payment_amount ?? OFFLINE_PAYMENT_AMOUNT_DEFAULT);
  // Session picker (owner, voice call 2026-12-10 ~14:20): the
  // student chooses from which month to which month + year they
  // will take the course — 3 months, 6 months or 1 year, years
  // 2026–2040. Stored as English month names + year.
  const [sessionFrom, setSessionFrom] = useState(editApplication?.session_from_month ?? "");
  const [sessionTo, setSessionTo] = useState(editApplication?.session_to_month ?? "");
  const [sessionYear, setSessionYear] = useState(editApplication?.session_year ? String(editApplication.session_year) : "");

  // Today's date, auto-filled (the paper form's তারিখ field),
  // shown in Bengali like on the paper form.
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayDisplay = new Date().toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Set the pad up once: crisp lines on high-DPI screens.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = PAD_WIDTH * dpr;
    canvas.height = PAD_HEIGHT * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#08276A";
  }, []);

  // Guardian pad — same setup as the student's pad above.
  useEffect(() => {
    const canvas = guardianCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = PAD_WIDTH * dpr;
    canvas.height = PAD_HEIGHT * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#08276A";
  }, []);

  // Payment settings (owner-controlled in admin): the bKash
  // receiving number + amount the payment box shows.
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    void getOfflinePaymentSettings(supabase).then((v) => {
      setBkashNumber(v.bkashNumber);
      // Edit mode keeps the amount the student already paid.
      if (!isEdit) setPaymentAmount(v.amount);
    });
  }, []);

  const padPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * PAD_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * PAD_HEIGHT,
    };
  };

  const onPadDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPointRef.current = padPoint(e);
  };

  const onPadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !lastPointRef.current) return;
    const p = padPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastPointRef.current = p;
    strokeRef.current = true;
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    if (strokeRef.current) {
      const canvas = canvasRef.current;
      if (canvas) {
        setSignatureData(canvas.toDataURL("image/png"));
        setSignatureFromUpload(false);
        setHasSignature(true);
      }
    }
  };

  const clearPad = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    }
    strokeRef.current = false;
    setSignatureData(null);
    setSignatureFromUpload(false);
    setHasSignature(false);
  };

  const readImageFile = (
    file: File,
    onOk: (dataUrl: string) => void,
  ) => {
    if (!PHOTO_TYPES.includes(file.type)) {
      setError(t("offlineAdmission.formPhotoInvalid"));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError(t("offlineAdmission.formPhotoTooBig"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onOk(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Auto-trim an uploaded signature photo (owner, voice call
  // 2026-12-09 ~19:12): the student/guardian signs on white paper
  // and photographs it — the photo carries big white margins. This
  // finds the dark ink, crops the white paper away (plus a small
  // margin), and returns just the signature, so it fits the small
  // signature box exactly — even when the uploaded photo is much
  // bigger than the box. A blank photo or a load failure keeps the
  // original image unchanged.
  const trimSignatureImage = async (dataUrl: string): Promise<string> => {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const img = await createImageBitmap(blob);
      try {
        // Downscale huge photos for the pixel scan; the crop
        // itself is taken from the full-size image below.
        const scanW = Math.min(img.width, 800);
        const scanH = Math.max(1, Math.round((img.height * scanW) / img.width));
        const scan = document.createElement("canvas");
        scan.width = scanW;
        scan.height = scanH;
        const sctx = scan.getContext("2d");
        if (!sctx) return dataUrl;
        sctx.drawImage(img, 0, 0, scanW, scanH);
        const { data } = sctx.getImageData(0, 0, scanW, scanH);
        let minX = scanW;
        let minY = scanH;
        let maxX = -1;
        let maxY = -1;
        // Ink = a pixel clearly darker than white paper. 240
        // leaves room for paper shading and JPEG noise.
        for (let y = 0; y < scanH; y++) {
          for (let x = 0; x < scanW; x++) {
            const i = (y * scanW + x) * 4;
            if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        // No ink found (blank photo) — keep the original.
        if (maxX < 0 || maxY < 0) return dataUrl;
        const pad = Math.max(4, Math.round(Math.min(scanW, scanH) * 0.02));
        minX = Math.max(0, minX - pad);
        minY = Math.max(0, minY - pad);
        maxX = Math.min(scanW - 1, maxX + pad);
        maxY = Math.min(scanH - 1, maxY + pad);
        // Crop from the FULL-size image for a crisp result,
        // capped at 1200px wide to keep the stored data sane.
        const scale = img.width / scanW;
        const sx = Math.round(minX * scale);
        const sy = Math.round(minY * scale);
        const sw = Math.round((maxX - minX + 1) * scale);
        const sh = Math.round((maxY - minY + 1) * scale);
        const outW = sw > 1200 ? 1200 : sw;
        const outH = Math.max(1, Math.round((sh * outW) / sw));
        const out = document.createElement("canvas");
        out.width = outW;
        out.height = outH;
        const octx = out.getContext("2d");
        if (!octx) return dataUrl;
        octx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        return out.toDataURL("image/png");
      } finally {
        img.close();
      }
    } catch {
      return dataUrl;
    }
  };

  const onPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    readImageFile(file, (dataUrl) => {
      setPhotoData(dataUrl);
      setPhotoName(file.name);
    });
    e.target.value = "";
  };

  const onSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    readImageFile(file, (dataUrl) => {
      // Auto-trim the white paper away (owner, 2026-12-09 ~19:12),
      // then store the trimmed signature like a drawn one.
      void trimSignatureImage(dataUrl).then((trimmed) => {
        // Upload replaces the pad drawing (and vice versa — drawing
        // after an upload overwrites it on the next stroke).
        clearPad();
        setSignatureData(trimmed);
        setSignatureFromUpload(true);
        setHasSignature(true);
      });
    });
    e.target.value = "";
  };

  // Guardian pad — same handlers as the student's pad above.
  const guardianPadPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = guardianCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * PAD_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * PAD_HEIGHT,
    };
  };

  const onGuardianPadDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = guardianCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    guardianDrawingRef.current = true;
    guardianLastPointRef.current = guardianPadPoint(e);
  };

  const onGuardianPadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!guardianDrawingRef.current) return;
    e.preventDefault();
    const canvas = guardianCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !guardianLastPointRef.current) return;
    const p = guardianPadPoint(e);
    ctx.beginPath();
    ctx.moveTo(guardianLastPointRef.current.x, guardianLastPointRef.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    guardianLastPointRef.current = p;
    guardianStrokeRef.current = true;
  };

  const finishGuardianStroke = () => {
    if (!guardianDrawingRef.current) return;
    guardianDrawingRef.current = false;
    guardianLastPointRef.current = null;
    if (guardianStrokeRef.current) {
      const canvas = guardianCanvasRef.current;
      if (canvas) {
        setGuardianSignatureData(canvas.toDataURL("image/png"));
        setGuardianFromUpload(false);
        setGuardianHasSignature(true);
      }
    }
  };

  const clearGuardianPad = () => {
    const canvas = guardianCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    }
    guardianStrokeRef.current = false;
    setGuardianSignatureData(null);
    setGuardianFromUpload(false);
    setGuardianHasSignature(false);
  };

  const onGuardianSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    readImageFile(file, (dataUrl) => {
      // Same auto-trim as the student's signature (owner, 2026-12-09
      // ~19:13): a bigger photo is cropped to the ink and fits the box.
      void trimSignatureImage(dataUrl).then((trimmed) => {
        clearGuardianPad();
        setGuardianSignatureData(trimmed);
        setGuardianFromUpload(true);
        setGuardianHasSignature(true);
      });
    });
    e.target.value = "";
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const fatherName = String(data.get("father_name") || "").trim();
    const motherName = String(data.get("mother_name") || "").trim();
    const dobWords = String(data.get("dob_words") || "").trim();
    const village = String(data.get("village") || "").trim();
    const postOffice = String(data.get("post_office") || "").trim();
    const upazila = String(data.get("upazila") || "").trim();
    const district = String(data.get("district") || "").trim();
    const address = [village, postOffice, upazila, district].filter(Boolean).join(", ");
    const education = String(data.get("education") || "").trim();
    const mobile = String(data.get("mobile") || "").trim();
    const email = String(data.get("email") || "").trim();
    const declaration = data.get("declaration") === "on";
    // Payment (owner, voice call 2026-12-09 ~19:03): the student
    // must pick bKash or Cash. bKash also needs the sender's bKash
    // number + TrxID; Cash needs nothing more.
    const paymentMobile = String(data.get("payment_mobile") || "").trim();
    const paymentTrxid = String(data.get("payment_trxid") || "").trim();
    // The amount is what the student actually paid — many pay less
    // than the full ৳10,000 (owner, voice call 2026-12-09 ~19:08),
    // so it is an editable field, prefilled with the admin amount.
    const paymentAmountValue = String(data.get("payment_amount") || "").trim().replace(/[^\d]/g, "");
    if (!paymentMethod) {
      setError(t("offlineAdmission.formPaymentMethodRequired"));
      return;
    }
    if (!paymentAmountValue || Number(paymentAmountValue) <= 0) {
      setError(t("offlineAdmission.formPaymentAmountRequired"));
      return;
    }
    if (paymentMethod === "bkash" && (!paymentMobile || !paymentTrxid)) {
      setError(t("offlineAdmission.formPaymentBkashIncomplete"));
      return;
    }
    // Session (owner, voice call 2026-12-10 ~14:20): all three
    // boxes required; the end month cannot be before the start
    // month (one year per session).
    if (!sessionFrom || !sessionTo || !sessionYear) {
      setError(t("offlineAdmission.sessionRequired"));
      return;
    }
    const sessionFromIdx = SESSION_MONTHS.indexOf(sessionFrom);
    const sessionToIdx = SESSION_MONTHS.indexOf(sessionTo);
    if (sessionToIdx < sessionFromIdx) {
      setError(t("offlineAdmission.sessionOrderError"));
      return;
    }
    // Honeypot — a bot that fills the hidden "website" field is ignored.
    if (String(data.get("website") || "").trim() !== "") {
      setSent(true);
      return;
    }
    if (!name || !fatherName || !motherName || !dobWords || !village || !postOffice || !upazila || !district || !mobile || !photoData || !hasSignature || !signatureData || !declaration) {
      setError(t("offlineAdmission.formIncomplete"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("offlineAdmission.formUnavailable"));
      return;
    }
    setSending(true);
    if (isEdit && editIdentity) {
      // Send Back resubmit: update the SAME row via the SECURITY
      // DEFINER RPC (verified by the original mobile + DOB, only
      // while status is sent_back) — back to pending, no duplicate.
      const res = await supabase.rpc("resubmit_offline_application", {
        p_mobile: editIdentity.mobile,
        p_dob_words: editIdentity.dobWords,
        p_fields: {
          name,
          father_name: fatherName,
          mother_name: motherName,
          dob_words: dobWords,
          address,
          education: education || null,
          mobile,
          email: email || null,
          declaration: true,
          application_date: todayIso,
          photo_data: photoData,
          signature_data: signatureData,
          guardian_signature_data: guardianSignatureData,
          payment_method: paymentMethod,
          payment_mobile: paymentMethod === "bkash" ? paymentMobile : null,
          payment_trxid: paymentMethod === "bkash" ? paymentTrxid : null,
          payment_amount: Number(paymentAmountValue),
          session_from_month: sessionFrom,
          session_to_month: sessionTo,
          session_year: Number(sessionYear),
        },
      });
      setSending(false);
      const ok = !res.error && (res.data as { ok?: boolean } | null)?.ok === true;
      if (!ok) {
        setError(
          res.error && /resubmit_offline_application|function|PGRST/i.test(res.error.message)
            ? t("offlineAdmission.sendBackSetupNeeded")
            : t("offlineAdmission.formFailed"),
        );
        return;
      }
      setSent(true);
      return;
    }
    const { error: insertError } = await supabase
      .from("offline_admission_applications")
      .insert({
        name,
        father_name: fatherName,
        mother_name: motherName,
        dob_words: dobWords,
        address,
        education: education || null,
        mobile,
        email: email || null,
        declaration: true,
        application_date: todayIso,
        photo_data: photoData,
        signature_data: signatureData,
        // Guardian signature (owner, voice call 2026-12-09 ~19:13):
        // optional — null when the guardian was not present.
        // Needs supabase-offline-guardian-signature.sql run live first.
        guardian_signature_data: guardianSignatureData,
        // Payment (owner, voice call 2026-12-09 ~19:03): the
        // student's choice travels to admin with the application.
        // Sender mobile + TrxID only for bKash; Cash has neither.
        // Needs supabase-offline-payment.sql run live first.
        payment_method: paymentMethod,
        payment_mobile: paymentMethod === "bkash" ? paymentMobile : null,
        payment_trxid: paymentMethod === "bkash" ? paymentTrxid : null,
        // The amount the student actually paid (editable field above).
        payment_amount: Number(paymentAmountValue),
        // Session (owner, voice call 2026-12-10 ~14:20): the
        // student's chosen months + year, shown on the admin card.
        // Needs supabase-offline-session.sql run live first.
        session_from_month: sessionFrom,
        session_to_month: sessionTo,
        session_year: Number(sessionYear),
      });
    setSending(false);
    if (insertError) {
      setError(t("offlineAdmission.formFailed"));
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div role="status" className="rounded-xl border border-green-600 bg-green-50 p-6 text-green-900">
        <p className="text-lg font-bold">{t(isEdit ? "offlineAdmission.formResentTitle" : "offlineAdmission.formSentTitle")}</p>
        <p className="mt-1">{t(isEdit ? "offlineAdmission.formResentDesc" : "offlineAdmission.formSentDesc")}</p>
        {!isEdit && (
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setPhotoData(null);
            setPhotoName("");
            clearPad();
          }}
          className="mt-4 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100 print:hidden"
        >
          {t("offlineAdmission.formAnother")}
        </button>
        )}
      </div>
    );
  }

  const inputClass = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base";
  const labelClass = "block text-base font-semibold text-navy";

  /** Session picker options (owner, voice call 2026-12-10 ~14:20):
   *  English month names are the stored values; the form shows
   *  them via the offlineAdmission.month1..12 i18n keys. Years
   *  run 2026–2040, month by month. */
  const SESSION_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const SESSION_YEARS = Array.from({ length: 15 }, (_, i) => 2026 + i);
  const sessionFromIdx = SESSION_MONTHS.indexOf(sessionFrom);
  const sessionToIdx = SESSION_MONTHS.indexOf(sessionTo);
  const sessionMonthCount =
    sessionFrom && sessionTo && sessionToIdx >= sessionFromIdx ? sessionToIdx - sessionFromIdx + 1 : 0;

  return (
    <form className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:shadow-none sm:p-8" onSubmit={handleSubmit}>
      {isEdit && (
        <div className="rounded-xl border border-orange-300 bg-orange-50 p-4 print:hidden">
          <p className="text-lg font-bold text-navy">{t("offlineAdmission.editTitle")}</p>
          <p className="mt-1 text-base text-slate-700">{t("offlineAdmission.editDesc")}</p>
          {correctionNote && (
            <p className="mt-2 text-base font-medium text-orange-900">{correctionNote}</p>
          )}
        </div>
      )}
      {/* Form header — centred exactly like the paper form
          (3-page-2.pdf p1): form title, our logo, Team IT Center,
          address, mobile, email, motto, course. Passport-size
          photo box top-right. On mobile the photo box sits above
          the header, centred. */}
      <div className="relative">
        <div className="sm:px-32">
          <p className="text-center text-lg font-bold text-[#2e75b6]">📄 ভর্তি আবেদন ফরম 📄</p>
          <div className="mt-1 flex justify-center">
            <Image src="/team-it-centre-logo.webp" alt="Team IT Center" width={44} height={44} className="h-11 w-11 rounded-lg object-cover" />
          </div>
          <p className="mt-1 text-center font-serif text-3xl font-bold leading-tight text-[#2f5597]">Team IT Center</p>
          <p className="mt-1 text-center text-sm text-[#7030a0]">সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ</p>
          <p className="text-center text-sm text-[#7030a0]">মোবাইল: 01618-422240</p>
          <p className="text-center text-sm text-[#7030a0]">ইমেইল: teamitcenter26@gmail.com</p>
          <p className="mt-1 text-center text-base font-bold text-[#7030a0]">দক্ষতা ও বিশ্বস্ততায় আমরা প্রতিজ্ঞাবদ্ধ</p>
          <p className="text-center text-base font-bold text-[#7030a0]">Computer Basics with Graphics Design + AI Course</p>
        </div>
        <div className="mx-auto mt-4 w-[128px] sm:absolute sm:right-0 sm:top-0 sm:mx-0 sm:mt-0">
          <p className="text-center text-sm font-semibold text-navy">
            <FieldLabel bn="পাসপোর্ট সাইজ ছবি" en="Passport-size photo" />
          </p>
          <p className="mt-0.5 text-center text-xs text-slate-500">JPG, PNG অথবা WebP, সর্বোচ্চ 2 MB / JPG, PNG or WebP, maximum 2 MB</p>
          {photoData ? (
            <div className="mt-2 flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoData} alt={photoName || "photo"} className="h-[110px] w-[112px] rounded-lg border border-slate-300 object-cover" />
              <p className="w-full break-all text-center text-xs text-slate-600">{photoName}</p>
              <div className="flex w-full flex-col gap-1.5 print:hidden">
                <button type="button" onClick={() => photoInputRef.current?.click()} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold text-navy hover:bg-bg">
                  {t("offlineAdmission.formPhotoChange")}
                </button>
                <button type="button" onClick={() => { setPhotoData(null); setPhotoName(""); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">
                  {t("offlineAdmission.formPhotoRemove")}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => photoInputRef.current?.click()} className="mt-2 flex h-[110px] w-[112px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 px-2 text-center text-xs font-semibold text-navy hover:border-cyan hover:bg-bg">
              Passport Size Photo
            </button>
          )}
          <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={onPhotoChange} className="hidden" aria-label={t("offlineAdmission.formPhoto")} />
        </div>
      </div>
      <div>
        <p className={labelClass}><FieldLabel bn="তারিখঃ" en="Date" /></p>
        <p className="mt-1 rounded-lg border border-slate-200 bg-bg px-3 py-2 text-base text-slate-700">{todayDisplay}</p>
      </div>
      <div>
        <label htmlFor="oa-name" className={labelClass}><FieldLabel bn="নামঃ" en="Name" /></label>
        <input id="oa-name" name="name" defaultValue={editApplication?.name ?? ""} required autoComplete="name" className={inputClass} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="oa-father" className={labelClass}><FieldLabel bn="পিতার নামঃ" en="Father" /></label>
          <input id="oa-father" name="father_name" defaultValue={editApplication?.father_name ?? ""} required className={inputClass} />
        </div>
        <div>
          <label htmlFor="oa-mother" className={labelClass}><FieldLabel bn="মাতার নামঃ" en="Mother" /></label>
          <input id="oa-mother" name="mother_name" defaultValue={editApplication?.mother_name ?? ""} required className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="oa-dob" className={labelClass}>
          <FieldLabel bn="জন্ম তারিখঃ" en="In Word" />{" "}
          <span className="font-normal text-slate-500">(কথায় লিখুন / In words)</span>
        </label>
        <input id="oa-dob" name="dob_words" defaultValue={editApplication?.dob_words ?? ""} required className={inputClass} />
      </div>
      <div>
        <p className={labelClass}><FieldLabel bn="ঠিকানা" en="Address" /></p>
        <div className="mt-1 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="oa-village" className={labelClass}><FieldLabel bn="গ্রামঃ" en="Village" /></label>
            <input id="oa-village" name="village" defaultValue={initialAddress?.village ?? ""} required placeholder="গ্রাম / Village" className={inputClass} />
          </div>
          <div>
            <label htmlFor="oa-post-office" className={labelClass}><FieldLabel bn="পোস্ট অফিসঃ" en="Post Office" /></label>
            <input id="oa-post-office" name="post_office" defaultValue={initialAddress?.postOffice ?? ""} required placeholder="পোস্ট অফিস / Post Office" className={inputClass} />
          </div>
          <div>
            <label htmlFor="oa-upazila" className={labelClass}><FieldLabel bn="উপজেলাঃ" en="Upazila" /></label>
            <input id="oa-upazila" name="upazila" defaultValue={initialAddress?.upazila ?? ""} required placeholder="উপজেলা / Upazila" className={inputClass} />
          </div>
          <div>
            <label htmlFor="oa-district" className={labelClass}><FieldLabel bn="জেলাঃ" en="District" /></label>
            <input id="oa-district" name="district" defaultValue={initialAddress?.district ?? ""} required placeholder="জেলা / District" className={inputClass} />
          </div>
        </div>
      </div>
      <div>
        <label htmlFor="oa-education" className={labelClass}>
          <FieldLabel bn="শিক্ষাগত যোগ্যতাঃ" en="Educational qualification" />{" "}
          <span className="font-normal text-slate-500">(ঐচ্ছিক / Optional)</span>
        </label>
        <input id="oa-education" name="education" defaultValue={editApplication?.education ?? ""} className={inputClass} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="oa-mobile" className={labelClass}><FieldLabel bn="মোবাইলঃ" en="Mobile" /></label>
          <input id="oa-mobile" name="mobile" defaultValue={editApplication?.mobile ?? ""} required autoComplete="tel" inputMode="tel" className={inputClass} />
        </div>
        <div>
          <label htmlFor="oa-email" className={labelClass}>
            <FieldLabel bn="ইমেইল" en="Email" />{" "}
            <span className="font-normal text-slate-500">(ঐচ্ছিক / Optional)</span>
          </label>
          <input id="oa-email" name="email" defaultValue={editApplication?.email ?? ""} type="email" autoComplete="email" className={inputClass} />
        </div>
      </div>

      {/* Course contents, right above the payment box (owner, voice call
          2026-12-10 ~14:07) — HIDDEN from the website (owner, voice call
          2026-12-10 ~16:19): the same 6 items stay only in the 3-page
          print sheet (OfflineAdmissionPrintSheet CONTENTS, page 2), so
          they still appear on the admin print / PDF download. */}
      <div className="hidden rounded-2xl border border-slate-200 bg-bg p-5 print:hidden sm:p-6">
        <h3 className="text-lg font-bold text-navy">{t("offlineAdmission.formCourseContentsTitle")}</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-base text-slate-700">
          {[
            "offlineAdmission.contents1",
            "offlineAdmission.contents2",
            "offlineAdmission.contents3",
            "offlineAdmission.contents4",
            "offlineAdmission.contents5",
            "offlineAdmission.contents6",
          ].map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ol>
      </div>

      {/* Session picker (owner, voice call 2026-12-10 ~14:20): three
          boxes — start month, end month, year (2026–2040). The
          student picks e.g. January to June for the 6-month course,
          or January to December for 1 year; the total months show
          below once all three are chosen. Hidden when printing, so
          the 3-page print sheet stays exactly as it is. */}
      <div className="rounded-2xl border border-slate-200 bg-bg p-5 print:hidden sm:p-6">
        <h3 className="text-lg font-bold text-navy">{t("offlineAdmission.sessionTitle")}</h3>
        <p className="mt-1 text-sm text-slate-600">{t("offlineAdmission.sessionDesc")}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="oa-session-from" className={labelClass}>{t("offlineAdmission.sessionFromMonth")}</label>
            <select id="oa-session-from" value={sessionFrom} onChange={(e) => setSessionFrom(e.target.value)} className={inputClass}>
              <option value="">{t("offlineAdmission.sessionChooseMonth")}</option>
              {SESSION_MONTHS.map((m, i) => (
                <option key={m} value={m}>{t(`offlineAdmission.month${i + 1}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="oa-session-to" className={labelClass}>{t("offlineAdmission.sessionToMonth")}</label>
            <select id="oa-session-to" value={sessionTo} onChange={(e) => setSessionTo(e.target.value)} className={inputClass}>
              <option value="">{t("offlineAdmission.sessionChooseMonth")}</option>
              {SESSION_MONTHS.map((m, i) => (
                <option key={m} value={m}>{t(`offlineAdmission.month${i + 1}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="oa-session-year" className={labelClass}>{t("offlineAdmission.sessionYear")}</label>
            <select id="oa-session-year" value={sessionYear} onChange={(e) => setSessionYear(e.target.value)} className={inputClass}>
              <option value="">{t("offlineAdmission.sessionChooseYear")}</option>
              {SESSION_YEARS.map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
          </div>
        </div>
        {sessionFrom && sessionTo && sessionYear && sessionMonthCount > 0 && (
          <p className="mt-3 text-base font-semibold text-navy">
            {t(`offlineAdmission.month${sessionFromIdx + 1}`)} – {t(`offlineAdmission.month${sessionToIdx + 1}`)} {sessionYear} • {t("offlineAdmission.sessionTotal")} {sessionMonthCount} {t("offlineAdmission.sessionMonths")}
          </p>
        )}
      </div>

      {/* Payment box (owner, voice call 2026-12-09 ~19:03): the
          student clicks the box, then two options appear — bKash
          or Cash. bKash shows the receiving number + amount +
          sender-mobile + TrxID fields; Cash shows only the amount.
          The number + amount are admin-controlled (app_config). */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setPaymentOpen((v) => !v)}
          aria-expanded={paymentOpen}
          className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left"
        >
          <span className="text-base font-semibold text-navy">
            <FieldLabel bn="পেমেন্ট মাধ্যম" en="Payment method" />
          </span>
          <span aria-hidden="true" className="text-lg text-navy">{paymentOpen ? "▾" : "▸"}</span>
        </button>
        {paymentOpen && (
          <div className="border-t border-slate-200 px-4 py-4">
            <p className="text-sm text-slate-500">{t("offlineAdmission.formPaymentHint")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("bkash")}
                aria-pressed={paymentMethod === "bkash"}
                className={`rounded-lg border px-5 py-2.5 text-base font-semibold ${paymentMethod === "bkash" ? "border-pink-600 bg-pink-600 text-white" : "border-slate-300 text-navy hover:bg-bg"}`}
              >
                {t("offlineAdmission.formPaymentBkash")}
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("cash")}
                aria-pressed={paymentMethod === "cash"}
                className={`rounded-lg border px-5 py-2.5 text-base font-semibold ${paymentMethod === "cash" ? "border-green-600 bg-green-600 text-white" : "border-slate-300 text-navy hover:bg-bg"}`}
              >
                {t("offlineAdmission.formPaymentCash")}
              </button>
            </div>
            <input type="hidden" name="payment_method" value={paymentMethod ?? ""} />
            {paymentMethod === "bkash" && (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg bg-pink-50 px-4 py-3">
                  <p className="text-sm font-semibold text-navy">{t("offlineAdmission.formPaymentNumber")}: <span className="text-base font-bold">{bkashNumber}</span></p>
                  <p className="mt-1 text-sm text-slate-600">{t("offlineAdmission.formPaymentNumberHint")}</p>
                  <div className="mt-3">
                    <label htmlFor="oa-payment-amount" className={labelClass}><FieldLabel bn="টাকার পরিমাণ" en="Amount" /></label>
                    <input id="oa-payment-amount" name="payment_amount" defaultValue={paymentAmount} required inputMode="numeric" className={inputClass} />
                    <p className="mt-1 text-sm text-slate-500">{t("offlineAdmission.formPaymentAmountHint")}</p>
                  </div>
                </div>
                <div>
                  <label htmlFor="oa-payment-mobile" className={labelClass}><FieldLabel bn="যে বিকাশ নম্বর থেকে টাকা পাঠিয়েছেন" en="bKash number you sent from" /></label>
                  <input id="oa-payment-mobile" name="payment_mobile" defaultValue={editApplication?.payment_mobile ?? ""} required={paymentMethod === "bkash"} inputMode="tel" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="oa-payment-trxid" className={labelClass}><FieldLabel bn="ট্রানজেকশন আইডি (TrxID)" en="Transaction ID (TrxID)" /></label>
                  <input id="oa-payment-trxid" name="payment_trxid" defaultValue={editApplication?.payment_trxid ?? ""} required={paymentMethod === "bkash"} className={inputClass} />
                </div>
              </div>
            )}
            {paymentMethod === "cash" && (
              <div className="mt-4 rounded-lg bg-green-50 px-4 py-3">
                <label htmlFor="oa-payment-amount-cash" className={labelClass}><FieldLabel bn="টাকার পরিমাণ" en="Amount" /></label>
                <input id="oa-payment-amount-cash" name="payment_amount" defaultValue={paymentAmount} required inputMode="numeric" className={inputClass} />
                <p className="mt-1 text-sm text-slate-500">{t("offlineAdmission.formPaymentAmountHint")}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Declaration — paper form wording (3-page-2.pdf p1), then
          the student signature block below it, paper form order. */}
      <div>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input id="oa-declaration" name="declaration" type="checkbox" required defaultChecked={isEdit} className="mt-1 h-5 w-5 shrink-0 accent-cyan" />
          <span className="text-base text-slate-700">
            আমি এই মর্মে অঙ্গীকার করছি যে, উপরোক্ত সকল তথ্য সঠিক এবং TEAM IT Center-এর সকল নিয়মাবলী ও শর্তাবলী মেনে চলতে বাধ্য থাকব।
            <span className="mt-1 block text-sm text-slate-500">
              I declare that all the information above is correct, and I am bound to follow all the rules and terms of TEAM IT Center.
            </span>
          </span>
        </label>
      </div>

      {/* Student signature — SMALL pad (owner 2026-12-09): the pad
          is compact; beside/below it a small upload option takes a
          photo/screenshot of a signature on white paper from the
          student's phone. Uploaded image lands in the same
          signatureData as a drawn signature. */}
      <div>
        <p className={labelClass}><FieldLabel bn="শিক্ষার্থীর স্বাক্ষর :" en="Student's signature" /></p>
        <p className="mt-1 text-sm text-slate-500">{t("offlineAdmission.formSignatureHint")}</p>
        <canvas
          ref={canvasRef}
          aria-label={t("offlineAdmission.formSignature")}
          className="mt-3 h-[100px] w-full touch-none rounded-lg border border-slate-300 bg-white"
          onPointerDown={onPadDown}
          onPointerMove={onPadMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={finishStroke}
        />
        {signatureFromUpload && signatureData && (
          <div className="mt-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={signatureData} alt="signature" className="h-12 w-auto rounded-lg border border-slate-300 bg-white object-contain" />
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={clearPad} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-bg">
            {t("offlineAdmission.formSignatureClear")}
          </button>
          <button type="button" onClick={() => signatureInputRef.current?.click()} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-bg">
            {t("offlineAdmission.formSignatureUpload")}
          </button>
        </div>
        <input ref={signatureInputRef} type="file" accept="image/*" onChange={onSignatureUpload} className="hidden" aria-label={t("offlineAdmission.formSignatureUpload")} />
      </div>

      {/* Guardian signature — SAME as the student's (owner, voice
          call 2026-12-09 ~19:13): small pad + upload of a photo of
          the signature on white paper; the upload is auto-trimmed
          to the box, even when the photo is much bigger. Optional —
          the guardian may not be present when the student fills the
          form; the print sheet shows a blank guardian line then. */}
      <div>
        <p className={labelClass}><FieldLabel bn="অভিভাবকের স্বাক্ষর :" en="Guardian's signature" /></p>
        <p className="mt-1 text-sm text-slate-500">{t("offlineAdmission.formGuardianSignatureHint")}</p>
        <canvas
          ref={guardianCanvasRef}
          aria-label={t("offlineAdmission.formGuardianSignature")}
          className="mt-3 h-[100px] w-full touch-none rounded-lg border border-slate-300 bg-white"
          onPointerDown={onGuardianPadDown}
          onPointerMove={onGuardianPadMove}
          onPointerUp={finishGuardianStroke}
          onPointerCancel={finishGuardianStroke}
          onPointerLeave={finishGuardianStroke}
        />
        {guardianFromUpload && guardianSignatureData && (
          <div className="mt-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={guardianSignatureData} alt="guardian signature" className="h-12 w-auto rounded-lg border border-slate-300 bg-white object-contain" />
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={clearGuardianPad} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-bg">
            {t("offlineAdmission.formSignatureClear")}
          </button>
          <button type="button" onClick={() => guardianInputRef.current?.click()} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-bg">
            {t("offlineAdmission.formSignatureUpload")}
          </button>
        </div>
        <input ref={guardianInputRef} type="file" accept="image/*" onChange={onGuardianSignatureUpload} className="hidden" aria-label={t("offlineAdmission.formSignatureUpload")} />
      </div>
      {/* Honeypot — hidden from real visitors, catches bots. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="oa-website">Website</label>
        <input id="oa-website" name="website" autoComplete="off" tabIndex={-1} />
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-base font-medium text-red-700">{error}</p>}
      <button type="submit" disabled={sending} className="w-full rounded-lg bg-cyan px-6 py-3 text-lg font-semibold text-white shadow-lg shadow-cyan/30 transition hover:bg-cyan-dark disabled:opacity-50 print:hidden">
        {sending ? t("offlineAdmission.formSending") : t(isEdit ? "offlineAdmission.formResubmit" : "offlineAdmission.formSubmit")}
      </button>
    </form>
  );
}
