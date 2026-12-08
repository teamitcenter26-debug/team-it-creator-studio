"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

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
 * Fields (from the paper form, 3-page.pdf): date (auto-filled),
 * name, father, mother, date of birth IN WORDS, address, educational
 * qualification, mobile, email, passport-size photo (max 2 MB),
 * signature, declaration to follow the centre's rules.
 *
 * NO fee / money content anywhere on this form (owner, voice call
 * 2026-12-08) — no fee amounts, no payment fields, no payment text.
 * The terms bullet about the one-time fee is dropped entirely.
 *
 * Needs supabase-offline-admissions.sql run live first — until it
 * runs, inserts fail and the visitor sees the error message below.
 * Spam guard: a hidden honeypot field — if a bot fills it, the form
 * pretends success but stores nothing.
 */

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB (owner, 2026-12-08)
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Signature pad — fixed internal size; CSS scales it to the box. */
const PAD_WIDTH = 600;
const PAD_HEIGHT = 220;

export default function OfflineAdmissionApplyForm() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Passport-size photo (data URL, max 2 MB).
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState("");
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Signature: drawn on the pad (finger/mouse) or uploaded as an
  // image — both land in the same signatureData (PNG data URL).
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const strokeRef = useRef(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [signatureFromUpload, setSignatureFromUpload] = useState(false);
  const signatureInputRef = useRef<HTMLInputElement | null>(null);

  // Today's date, auto-filled (the paper form's তারিখ field).
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayDisplay = new Date().toLocaleDateString("en-GB", {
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
      // Upload replaces the pad drawing (and vice versa — drawing
      // after an upload overwrites it on the next stroke).
      clearPad();
      setSignatureData(dataUrl);
      setSignatureFromUpload(true);
      setHasSignature(true);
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
        <p className="text-lg font-bold">{t("offlineAdmission.formSentTitle")}</p>
        <p className="mt-1">{t("offlineAdmission.formSentDesc")}</p>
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
      </div>
    );
  }

  const inputClass = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base";
  const labelClass = "block text-base font-semibold text-navy";

  return (
    <form className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:shadow-none sm:p-8" onSubmit={handleSubmit}>
      {/* Form header — like the paper form (3-page.pdf): Team IT Center
          logo + name first, passport-size photo place top-right. On
          mobile the photo box stacks above the fields. */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <Image src="/team-it-centre-logo.jpg" alt="Team IT Center" width={64} height={64} className="h-14 w-14 rounded-xl sm:h-16 sm:w-16" />
          <p className="text-2xl font-bold text-navy sm:text-3xl">Team IT Center</p>
        </div>
        <div className="shrink-0">
          <p className={labelClass}>{t("offlineAdmission.formPhoto")}</p>
          <p className="mt-1 text-sm text-slate-500">{t("offlineAdmission.formPhotoHint")}</p>
          {photoData ? (
            <div className="mt-3 flex items-start gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoData} alt={photoName || "photo"} className="h-32 w-28 rounded-lg border border-slate-300 object-cover" />
              <div className="flex flex-col gap-2 print:hidden">
                <p className="break-all text-sm text-slate-600">{photoName}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => photoInputRef.current?.click()} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-bg">
                    {t("offlineAdmission.formPhotoChange")}
                  </button>
                  <button type="button" onClick={() => { setPhotoData(null); setPhotoName(""); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50">
                    {t("offlineAdmission.formPhotoRemove")}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => photoInputRef.current?.click()} className="mt-3 flex h-32 w-28 flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 px-2 text-center text-sm font-semibold text-navy hover:border-cyan hover:bg-bg">
              {t("offlineAdmission.formPhoto")}
            </button>
          )}
          <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={onPhotoChange} className="hidden" aria-label={t("offlineAdmission.formPhoto")} />
        </div>
      </div>
      <div>
        <p className={labelClass}>{t("offlineAdmission.formDate")}</p>
        <p className="mt-1 rounded-lg border border-slate-200 bg-bg px-3 py-2 text-base text-slate-700">{todayDisplay}</p>
      </div>
      <div>
        <label htmlFor="oa-name" className={labelClass}>{t("offlineAdmission.formName")}</label>
        <input id="oa-name" name="name" required autoComplete="name" className={inputClass} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="oa-father" className={labelClass}>{t("offlineAdmission.formFather")}</label>
          <input id="oa-father" name="father_name" required className={inputClass} />
        </div>
        <div>
          <label htmlFor="oa-mother" className={labelClass}>{t("offlineAdmission.formMother")}</label>
          <input id="oa-mother" name="mother_name" required className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="oa-dob" className={labelClass}>{t("offlineAdmission.formDob")} <span className="font-normal text-slate-500">({t("offlineAdmission.formDobHint")})</span></label>
        <input id="oa-dob" name="dob_words" required className={inputClass} />
      </div>
      <div>
        <p className={labelClass}>{t("offlineAdmission.formAddress")}</p>
        <div className="mt-1 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="oa-village" className={labelClass}>{t("offlineAdmission.formVillage")}</label>
            <input id="oa-village" name="village" required placeholder={t("offlineAdmission.formVillagePlaceholder")} className={inputClass} />
          </div>
          <div>
            <label htmlFor="oa-post-office" className={labelClass}>{t("offlineAdmission.formPostOffice")}</label>
            <input id="oa-post-office" name="post_office" required placeholder={t("offlineAdmission.formPostOfficePlaceholder")} className={inputClass} />
          </div>
          <div>
            <label htmlFor="oa-upazila" className={labelClass}>{t("offlineAdmission.formUpazila")}</label>
            <input id="oa-upazila" name="upazila" required placeholder={t("offlineAdmission.formUpazilaPlaceholder")} className={inputClass} />
          </div>
          <div>
            <label htmlFor="oa-district" className={labelClass}>{t("offlineAdmission.formDistrict")}</label>
            <input id="oa-district" name="district" required placeholder={t("offlineAdmission.formDistrictPlaceholder")} className={inputClass} />
          </div>
        </div>
      </div>
      <div>
        <label htmlFor="oa-education" className={labelClass}>{t("offlineAdmission.formEducation")} <span className="font-normal text-slate-500">{t("admission.formOptional")}</span></label>
        <input id="oa-education" name="education" className={inputClass} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="oa-mobile" className={labelClass}>{t("offlineAdmission.formMobile")}</label>
          <input id="oa-mobile" name="mobile" required autoComplete="tel" inputMode="tel" className={inputClass} />
        </div>
        <div>
          <label htmlFor="oa-email" className={labelClass}>{t("offlineAdmission.formEmail")} <span className="font-normal text-slate-500">{t("admission.formOptional")}</span></label>
          <input id="oa-email" name="email" type="email" autoComplete="email" className={inputClass} />
        </div>
      </div>

      {/* Declaration — paper form order (3-page.pdf): declaration
          first, then the signature below it. */}
      <div>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input id="oa-declaration" name="declaration" type="checkbox" required className="mt-1 h-5 w-5 shrink-0 accent-cyan" />
          <span className="text-base text-slate-700">
            {t("offlineAdmission.formDeclaration")}
          </span>
        </label>
      </div>

      {/* Signature pad — draw with finger or mouse; or upload. */}
      <div>
        <p className={labelClass}>{t("offlineAdmission.formSignature")}</p>
        <p className="mt-1 text-sm text-slate-500">{t("offlineAdmission.formSignatureHint")}</p>
        <canvas
          ref={canvasRef}
          aria-label={t("offlineAdmission.formSignature")}
          className="mt-3 h-[180px] w-full touch-none rounded-lg border border-slate-300 bg-white"
          onPointerDown={onPadDown}
          onPointerMove={onPadMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={finishStroke}
        />
        {signatureFromUpload && signatureData && (
          <div className="mt-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={signatureData} alt="signature" className="h-20 w-auto rounded-lg border border-slate-300 bg-white object-contain" />
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={clearPad} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
            {t("offlineAdmission.formSignatureClear")}
          </button>
          <button type="button" onClick={() => signatureInputRef.current?.click()} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
            {t("offlineAdmission.formSignatureUpload")}
          </button>
        </div>
        <input ref={signatureInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={onSignatureUpload} className="hidden" aria-label={t("offlineAdmission.formSignatureUpload")} />
      </div>
      {/* Honeypot — hidden from real visitors, catches bots. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="oa-website">Website</label>
        <input id="oa-website" name="website" autoComplete="off" tabIndex={-1} />
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-base font-medium text-red-700">{error}</p>}
      <button type="submit" disabled={sending} className="w-full rounded-lg bg-cyan px-6 py-3 text-lg font-semibold text-white shadow-lg shadow-cyan/30 transition hover:bg-cyan-dark disabled:opacity-50 print:hidden">
        {sending ? t("offlineAdmission.formSending") : t("offlineAdmission.formSubmit")}
      </button>
    </form>
  );
}
