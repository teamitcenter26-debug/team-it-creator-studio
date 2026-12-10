"use client";

import type { ReactNode } from "react";
import { useLanguage, type Language } from "@/lib/language";

/**
 * Offline admission print/PDF sheet — the owner's paper form
 * (workspace/user/files/3-page-2.pdf, 3 pages, Letter size), filled
 * with one student's application data.
 *
 * Owner order 2026-12-09 (voice call): the student's offline
 * application, when printed or downloaded as PDF from the admin
 * panel, must be হুবহু (exactly) the paper form — 3 pages, same
 * layout, same text, same signature spots. Source of truth is ONLY
 * 3-page-2.pdf (duration 6 months). The old 2-page
 * ADMISON-FROM.pdf (৳15,000, 4 months) is superseded — do not use
 * it. Nothing is copied from any website.
 *
 * EXCEPTIONS — ADMIN-ONLY, never on the student's public page
 *  (owner rule 2026-12-08, re-confirmed 2026-12-09 after seeing
 *  the sample): (1) the fee term (FEE_TERM below) — it lives only
 *  in the admin panel's "অফিস কর্তৃক পূরণীয়" section; (2) the
 *  office half below the ✂ cut line — it appears ONLY on this
 *  sheet, which is rendered solely from the admin panel's
 *  Print/PDF buttons, and shows the saved office values when the
 *  admin filled them (supabase-office-fields.sql, owner 2026-12-09
 *  ~15:42), blank lines otherwise. The public /offline-admission
 *  page keeps its no-money rule too. The blue fee box and the fee
 *  term stay OUT of this sheet.
 *
 * Address: the page-1 table shows the 4 boxes separately (গ্রাম,
 * পোস্ট অফিস, উপজেলা, জেলা), split from the stored joined
 * address — the web form joins the 4 boxes with ", " in that
 * order. Empty comma-parts are dropped first, so a stray double
 * comma still splits into the right 4 boxes (owner, 2026-12-10).
 *
 * LANGUAGE (owner order 2026-12-10, voice call): the sheet follows
 * the site's language toggle — the viewer's toggle governs (the
 * student's own download uses their toggle, admin print uses the
 * admin's toggle). Bengali mode renders the ENTIRE sheet in
 * Bengali; English mode renders the ENTIRE sheet in English —
 * labels, headings, Mission & Vision, the 5 principles, the 6
 * course contents, the terms, Code of Conduct §§1–5, office-section
 * labels, and signature labels. Student-entered values (name,
 * address, DOB in words, etc.) are shown exactly as typed.
 * Brand and tool names (Team IT Center, MS Word, Adobe Photoshop,
 * Adobestock, ChatGpt, Fiverr.com, …) stay as-is in both modes.
 * The old fixed-Bengali rule for this sheet is superseded by this
 * order. Dates are Bengali-digits in Bengali mode, English in
 * English mode.
 *
 * PAGE 3 (owner-reported 2026-12-10, confirmed in the real
 * downloaded PDF): the signature block used to run off the bottom
 * edge of the Letter page, so page-3 type and spacing are tightened
 * just enough that all four signature lines fit inside page 3.
 * Exactly 3 pages, Letter — do not remove any content.
 *
 * Logo: ONLY our logo (public/team-it-centre-logo.jpg) — in the
 * header and as the faint watermark. Never the PDF's old
 * "TEAM IT Centre" text watermark.
 *
 * Page size: Letter (8.5in x 11in = 816px x 1056px at 96dpi).
 * Each page is one fixed-size div with data-print-page so the admin
 * PDF effect captures one PDF page per sheet page, and window.print
 * breaks after each page.
 */

export type OfflineAdmissionPrintData = {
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
  /** Guardian signature (owner, voice call 2026-12-09 ~19:13):
   *  collected on the public form (pad or uploaded photo,
   *  auto-trimmed). Optional — null when the guardian was not
   *  present; the sheet shows a blank guardian line then. */
  guardian_signature_data?: string | null;
  /** Admin-only office-use fields (supabase-office-fields.sql):
   *  saved values when the admin filled them, null/blank
   *  otherwise. Optional: rows fetched before the SQL runs have
   *  none. */
  office_serial_no?: string | null;
  office_receiver_signature?: string | null;
  office_date?: string | null;
  /** First payment the student submitted (supabase-offline-payment.sql):
   *  amount + method (+TrxID for bKash). Printed in the office
   *  section of the sheet (owner order 2026-12-10 ~18:31) so the
   *  student can see what she first paid. Optional: rows fetched
   *  before the payment SQL runs have none. Both call sites pass
   *  the application row through, so these arrive with it. */
  payment_method?: "bkash" | "cash" | null;
  payment_amount?: number | null;
  payment_trxid?: string | null;
};

const PURPLE = "#7030a0";
const BLUE = "#2e75b6";
const TITLE_BLUE = "#2f5597";
const FRAME_BLUE = "#1f4e79";
const ZEBRA = "#d9e2f3";

/** One translatable string: Bengali + faithful English. */
type LP = { bn: string; en: string };

function formatSheetDate(iso: string, lang: Language): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  if (lang === "bn") {
    return d
      .toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" })
      .replace(/,/g, "");
  }
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** First-payment amount with the taka sign: Bengali digits in bn
 *  mode ("৳৫,০০০"), Western digits in en mode ("৳5,000"). */
function formatSheetAmount(amount: number, lang: Language): string {
  const digits = amount.toLocaleString(lang === "bn" ? "bn-BD" : "en-US");
  return `৳${digits}`;
}

/** The office section's first-payment line, in the sheet's
 *  language: amount + method, TrxID too for bKash. Null when no
 *  payment was submitted — the sheet shows a blank line then,
 *  like its other unfilled office fields. */
function firstPaymentText(a: OfflineAdmissionPrintData, T: { firstPayment: string; paymentCash: string; paymentBkash: string }, lang: Language): string | null {
  if (a.payment_amount == null) return null;
  const method =
    a.payment_method === "bkash" ? T.paymentBkash : a.payment_method === "cash" ? T.paymentCash : "";
  const amount = formatSheetAmount(a.payment_amount, lang);
  const trx = a.payment_method === "bkash" && a.payment_trxid ? ` · TrxID: ${a.payment_trxid}` : "";
  return `${amount}${method ? ` (${method})` : ""}${trx}`;
}

/** One Letter page of the paper form: double blue frame + faint logo watermark. */
function PrintPage({ children, last }: { children: ReactNode; last?: boolean }) {
  return (
    <div
      data-print-page
      className="relative h-[1056px] w-[816px] shrink-0 overflow-hidden bg-white text-black"
      style={last ? undefined : { breakAfter: "page" }}
    >
      <div className="h-full w-full p-[30px]">
        <div className="h-full w-full border-[4px] border-[#1f4e79] p-[3px]">
          <div className="relative h-full w-full border-[1.5px] border-[#2e75b6] px-[20px] py-[13px]">
            {/* Faint watermark — our logo only. */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/team-it-centre-logo.jpg" alt="" className="w-[400px] opacity-[0.07]" />
            </div>
            <div className="relative z-10 flex h-full flex-col">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <p className="text-center text-[16px] font-bold underline" style={{ color: BLUE }}>
      {children}
    </p>
  );
}

function SubHeading({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1 text-center text-[14px] font-bold underline" style={{ color: PURPLE }}>
      {children}
    </p>
  );
}

function BlueHeading({ children, small }: { children: ReactNode; small?: boolean }) {
  return (
    <p className={small ? "text-[13px] font-bold" : "text-[14px] font-bold"} style={{ color: BLUE }}>
      {children}
    </p>
  );
}

/** "Student's Signature:" + signature image sitting on its line (right-aligned). */
function SignatureLine({ signature, label }: { signature: string; label: string }) {
  return (
    <div className="flex items-end justify-end gap-2">
      <span className="text-[13px] font-bold" style={{ color: PURPLE }}>
        {label}
      </span>
      <span className="relative inline-block">
        {signature ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={signature} alt="" className="mb-[-4px] h-[36px] w-auto max-w-[200px] object-contain" />
        ) : null}
        <span className="block w-[200px] border-b border-slate-900" />
      </span>
    </div>
  );
}

/** Bottom-block field: label + dotted handwriting line (page 3). */
function DottedField({
  label,
  value,
  signature,
}: {
  label: string;
  value?: string;
  signature?: string;
}) {
  return (
    <div className="flex items-end gap-2">
      <span className="shrink-0 text-[12.5px]" style={{ color: PURPLE }}>
        {label}
      </span>
      <span className="relative min-w-0 flex-1">
        {signature ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={signature} alt="" className="absolute bottom-[2px] left-1 h-[24px] w-auto max-w-[220px] object-contain" />
        ) : null}
        <span className="block border-b border-dotted pl-1 text-[12.5px] font-medium text-slate-900" style={{ borderColor: PURPLE }}>
          {value || " "}
        </span>
      </span>
    </div>
  );
}

/** Every fixed label on the sheet, in both languages. */
const SHEET_TEXT: Record<
  Language,
  {
    formTitle: string;
    headerAddress: string;
    mobileLine: string;
    emailLine: string;
    motto: string;
    course: string;
    dateLabel: string;
    name: string;
    father: string;
    mother: string;
    dob: string;
    village: string;
    postOffice: string;
    upazila: string;
    district: string;
    education: string;
    mobile: string;
    email: string;
    photoPlaceholder: string;
    declaration: string;
    studentSignature: string;
    goalsHeading: string;
    goalsSub: string;
    missionHeading: string;
    visionHeading: string;
    principlesHeading: string;
    contentsHeading: string;
    termsHeading: string;
    officeHeading: string;
    serialNo: string;
    receiverSignature: string;
    officeDate: string;
    firstPayment: string;
    paymentCash: string;
    paymentBkash: string;
    conductFooter: string;
    conductIntro: string;
    studentName: string;
    batchNo: string;
    guardianSignature: string;
  }
> = {
  bn: {
    formTitle: "📄 ভর্তি আবেদন ফরম 📄",
    headerAddress: "সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ",
    mobileLine: "মোবাইল: 01618-422240",
    emailLine: "ইমেইল: teamitcenter26@gmail.com",
    motto: "দক্ষতা ও বিশ্বস্ততায় আমরা প্রতিজ্ঞাবদ্ধ",
    course: "Computer Basics with Graphics Design + AI Course",
    dateLabel: "তারিখঃ",
    name: "নামঃ",
    father: "পিতার নামঃ",
    mother: "মাতার নামঃ",
    dob: "জন্ম তারিখঃ",
    village: "গ্রামঃ",
    postOffice: "পোস্ট অফিসঃ",
    upazila: "উপজেলাঃ",
    district: "জেলাঃ",
    education: "শিক্ষাগত যোগ্যতাঃ",
    mobile: "মোবাইলঃ",
    email: "ইমেইলঃ",
    photoPlaceholder: "পাসপোর্ট সাইজ ছবি",
    declaration:
      "আমি এই মর্মে অঙ্গীকার করছি যে, উপরোক্ত সকল তথ্য সঠিক এবং TEAM IT Center- এর সকল নিয়মাবলী ও শর্তাবলী মেনে চলতে বাধ্য থাকব।",
    studentSignature: "শিক্ষার্থীর স্বাক্ষর :",
    goalsHeading: "TEAM IT Center এর লক্ষ্য ও উদ্দেশ্য",
    goalsSub: "আমাদের লক্ষ্য ও উদ্দেশ্য",
    missionHeading: "🎯 আমাদের লক্ষ্য",
    visionHeading: "🌍 আমাদের উদ্দেশ্য",
    principlesHeading: "💡 আমাদের মূলনীতি",
    contentsHeading: "আমাদের কোর্সে যা যা থাকছে",
    termsHeading: "আমাদের শর্তাবলী",
    officeHeading: "✂ অফিস কর্তৃক পূরণীয়",
    serialNo: "ভর্তি ক্রমিক নং : ",
    receiverSignature: "গ্রহণকারীর স্বাক্ষর : ",
    officeDate: "তারিখ : ",
    firstPayment: "প্রথম জমা : ",
    paymentCash: "ক্যাশ",
    paymentBkash: "বিকাশ",
    conductFooter: "শিক্ষার্থী আচরণবিধি, শৃঙ্খলা ও অঙ্গীকারনামা",
    conductIntro:
      "টিম আইটি সেন্টারে একটি নিরাপদ, সুশৃঙ্খল, সম্মানজনক ও হয়রানিমুক্ত শিক্ষার পরিবেশ বজায় রাখার লক্ষ্যে প্রত্যেক শিক্ষার্থীকে নিম্নলিখিত নিয়মাবলি মেনে চলতে হবে।",
    studentName: "শিক্ষার্থীর নাম :",
    batchNo: "ব্যাচ নং :",
    guardianSignature: "অভিভাবকের স্বাক্ষর :",
  },
  en: {
    formTitle: "📄 Admission Application Form 📄",
    headerAddress: "Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj",
    mobileLine: "Mobile: 01618-422240",
    emailLine: "Email: teamitcenter26@gmail.com",
    motto: "Committed through skill and trust.",
    course: "Computer Basics with Graphics Design + AI Course",
    dateLabel: "Date:",
    name: "Name:",
    father: "Father's Name:",
    mother: "Mother's Name:",
    dob: "Date of Birth (In Words):",
    village: "Village:",
    postOffice: "Post Office:",
    upazila: "Upazila:",
    district: "District:",
    education: "Educational Qualification:",
    mobile: "Mobile:",
    email: "Email:",
    photoPlaceholder: "Passport Size Photo",
    declaration:
      "I hereby declare that all the information given above is correct and that I shall abide by all the rules and conditions of TEAM IT Center.",
    studentSignature: "Student's Signature:",
    goalsHeading: "TEAM IT Center's Goals and Objectives",
    goalsSub: "Our Goals and Objectives",
    missionHeading: "🎯 Our Mission",
    visionHeading: "🌍 Our Vision",
    principlesHeading: "💡 Our Principles",
    contentsHeading: "What Our Course Includes",
    termsHeading: "Our Terms and Conditions",
    officeHeading: "✂ To Be Filled by the Office",
    serialNo: "Admission Serial No.: ",
    receiverSignature: "Receiver's Signature: ",
    officeDate: "Date: ",
    firstPayment: "First payment: ",
    paymentCash: "Cash",
    paymentBkash: "bKash",
    conductFooter: "Student Code of Conduct, Discipline and Declaration",
    conductIntro:
      "To maintain a safe, disciplined, respectful and harassment-free learning environment at Team IT Center, every student must follow the rules below.",
    studentName: "Student's Name:",
    batchNo: "Batch No.:",
    guardianSignature: "Guardian's Signature:",
  },
};

const MISSION: LP[] = [
  {
    bn: "আধুনিক প্রযুক্তি ও কৃত্রিম বুদ্ধিমত্তা (AI) ভিত্তিক দক্ষ জনশক্তি তৈরি করা।",
    en: "To build a skilled workforce based on modern technology and artificial intelligence (AI).",
  },
  {
    bn: "গ্রাফিক ডিজাইন ও ডিজিটাল স্কিলের মাধ্যমে তরুণদের আত্মকর্মসংস্থানের উপযোগী করে তোলা।",
    en: "To make young people fit for self-employment through graphic design and digital skills.",
  },
  {
    bn: "মানসম্মত প্রশিক্ষণ ও বাস্তবভিত্তিক শিক্ষা প্রদান।",
    en: "To provide quality training and practical, real-world education.",
  },
  {
    bn: "সততা, বিশ্বস্ততা ও পেশাদারিত্ব বজায় রেখে সেবা প্রদান।",
    en: "To serve with honesty, trustworthiness and professionalism.",
  },
  {
    bn: "প্রযুক্তিকে সহজ ও সবার জন্য গ্রহণযোগ্য করে তোলা।",
    en: "To make technology simple and accessible for everyone.",
  },
];

const VISION: LP[] = [
  {
    bn: "দক্ষ ডিজাইনার ও ফ্রিল্যান্সার তৈরি করা যারা দেশ-বিদেশে কাজ করতে সক্ষম।",
    en: "To create skilled designers and freelancers who can work at home and abroad.",
  },
  {
    bn: "ডিজিটাল শিক্ষার মাধ্যমে বেকারত্ব কমানো।",
    en: "To reduce unemployment through digital education.",
  },
  {
    bn: "শিক্ষার্থীদের বাস্তব প্রজেক্ট ও মার্কেটপ্লেস ভিত্তিক প্রশিক্ষণ দেওয়া।",
    en: "To train students through real projects and marketplace-based learning.",
  },
  {
    bn: "প্রযুক্তিনির্ভর ভবিষ্যৎ গড়ার জন্য স্থানীয় পর্যায়ে একটি নির্ভরযোগ্য আইটি প্ল্যাটফর্ম তৈরি করা।",
    en: "To build a reliable local IT platform for a technology-driven future.",
  },
  {
    bn: "নৈতিকতা ও দায়িত্ববোধ সম্পন্ন পেশাজীবী তৈরি করা।",
    en: "To create professionals with ethics and a sense of responsibility.",
  },
];

const PRINCIPLES: LP[] = [
  { bn: "দক্ষতা", en: "Skill" },
  { bn: "সততা", en: "Integrity" },
  { bn: "বিশ্বস্ততা", en: "Trust" },
  { bn: "মানসম্পন্ন সেবা", en: "Quality Service" },
  { bn: "সময়নিষ্ঠতা", en: "Punctuality" },
];

const CONTENTS: LP[] = [
  { bn: "কম্পিউটার বেসিক (MS Word, MS Excel)", en: "Computer Basics (MS Word, MS Excel)" },
  {
    bn: "বেসিক গ্রাফিক ডিজাইন (Adobe Photoshop, Adobe Illustrator, T-Shirt)",
    en: "Basic Graphic Design (Adobe Photoshop, Adobe Illustrator, T-Shirt)",
  },
  {
    bn: "স্টক মার্কেট একাউন্ট (Adobestock, Shutterstock, Dreamstime)",
    en: "Stock Market Accounts (Adobestock, Shutterstock, Dreamstime)",
  },
  {
    bn: "AI Tools (ChatGpt, Leonardo, Ideogram, Google Flow, Master Prompt Engineering)",
    en: "AI Tools (ChatGpt, Leonardo, Ideogram, Google Flow, Master Prompt Engineering)",
  },
  {
    bn: "ডিজিটাল মার্কেটিং (Bihance, Dribbble, Facebook, Instagram, Pinterest)",
    en: "Digital Marketing (Bihance, Dribbble, Facebook, Instagram, Pinterest)",
  },
  {
    bn: "Fiverr.com/ Freelancer.com মার্কেট প্লেইস পরিচিতি ও কাজের গাইড লাইন।",
    en: "Introduction to the Fiverr.com / Freelancer.com marketplaces and work guidelines.",
  },
];

/** Fee term — ADMIN-ONLY (owner rule 2026-12-08, re-confirmed by
 *  voice call 2026-12-09 after seeing the sample): students never
 *  see it. It lives only in the admin panel's "অফিস কর্তৃক পূরণীয়"
 *  section. Exported so the admin card shows the exact same text
 *  the paper form has. */
export const FEE_TERM =
  "এককালীন ২০,০০০/- টাকা অথবা ১০,০০০/- টাকা দিয়ে ভর্তি নিশ্চিত করতে হবে এবং কোর্স চলাকালীন ১৫ দিনের মধ্যে অবশিষ্ট ১০,০০০/- টাকা পরিশোধ করে নিজের আইডি বুঝে নিতে হবে।";

/** Terms shown on the student's sheet (fee term excluded). */
const STUDENT_TERMS: LP[] = [
  { bn: "কোর্স সময়সীমা ৬ মাস, সপ্তাহে ৩ দিন।", en: "Course duration is 6 months, 3 days a week." },
  {
    bn: "কোর্সের রুটিন অনুযায়ী নিয়মিত উপস্থিত থাকতে হবে।",
    en: "Regular attendance is required as per the course routine.",
  },
];

const BN_NUM = ["১", "২", "৩", "৪", "৫", "৬"];

/** Code of Conduct §§1–5, copied from the paper form (Bengali) with
 *  faithful English translations. Section 4.2's bullets belong to
 *  item ৪.২; section 5 has plain paragraphs (no sub-numbers). */
const CONDUCT: {
  no: LP;
  title: LP;
  items: { sub?: LP; text: LP; bullets?: LP[] }[];
}[] = [
  {
    no: { bn: "১", en: "1" },
    title: { bn: "আচরণ ও শৃঙ্খলা", en: "Conduct and Discipline" },
    items: [
      {
        sub: { bn: "১.১", en: "1.1" },
        text: {
          bn: "প্রত্যেক শিক্ষার্থীকে শিক্ষক, কর্মকর্তা, কর্মচারী, সহপাঠী, দর্শনার্থী এবং সংশ্লিষ্ট সকল ব্যক্তির প্রতি সম্মানজনক ও শালীন আচরণ করতে হবে।",
          en: "Every student must behave respectfully and politely towards teachers, officers, staff, classmates, visitors and all concerned persons.",
        },
      },
      {
        sub: { bn: "১.২", en: "1.2" },
        text: {
          bn: "প্রতিষ্ঠানের পরিবেশ, সুনাম, নিরাপত্তা ও শৃঙ্খলা ক্ষুণ্ণ করে এমন কোনো কর্মকাণ্ডে জড়িত হওয়া যাবে না।",
          en: "No student shall engage in any activity that harms the institution's environment, reputation, security or discipline.",
        },
      },
    ],
  },
  {
    no: { bn: "২", en: "2" },
    title: { bn: "যৌন হয়রানি ও অসদাচরণ প্রতিরোধ", en: "Prevention of Sexual Harassment and Misconduct" },
    items: [
      {
        sub: { bn: "২.১", en: "2.1" },
        text: {
          bn: "কোনো শিক্ষার্থী বা ব্যক্তির প্রতি যৌন হয়রানি, অশালীন মন্তব্য, অনাকাঙ্ক্ষিত যৌন প্রস্তাব, অশোভন ইঙ্গিত কিংবা অপমানজনক আচরণ করা সম্পূর্ণ নিষিদ্ধ।",
          en: "Sexual harassment, obscene remarks, unwanted sexual proposals, indecent gestures or insulting behaviour towards any student or person is strictly prohibited.",
        },
      },
      {
        sub: { bn: "২.২", en: "2.2" },
        text: {
          bn: "কোনো অবস্থায় কারও শরীরে স্পর্শ করা, শারীরিকভাবে হয়রানি করা, অনুসরণ করা বা ভয়ভীতি প্রদর্শন করা যাবে না।",
          en: "Touching anyone's body, physically harassing, following or intimidating anyone is not allowed under any circumstances.",
        },
      },
      {
        sub: { bn: "২.৩", en: "2.3" },
        text: {
          bn: "মোবাইল ফোন, সামাজিক যোগাযোগমাধ্যম বা অন্য কোনো মাধ্যমে যৌন হয়রানি, ব্ল্যাকমেইল, হুমকি কিংবা হয়রানিমূলক বার্তা পাঠানো নিষিদ্ধ।",
          en: "Sending sexually harassing, blackmailing, threatening or harassing messages by mobile phone, social media or any other medium is prohibited.",
        },
      },
      {
        sub: { bn: "২.৪", en: "2.4" },
        text: {
          bn: "কোনো ব্যক্তির ব্যক্তিগত ছবি, ভিডিও বা গোপনীয় তথ্য অনুমতি বা আইনসম্মত ভিত্তি ব্যতীত সংগ্রহ, প্রকাশ কিংবা প্রচার করা যাবে না।",
          en: "No person's personal photos, videos or confidential information may be collected, published or shared without permission or a lawful basis.",
        },
      },
      {
        sub: { bn: "২.৫", en: "2.5" },
        text: {
          bn: "প্রতিষ্ঠানের অভ্যন্তরে, প্রতিষ্ঠান-সংশ্লিষ্ট কার্যক্রমে কিংবা প্রযোজ্য ক্ষেত্রে অনলাইন যোগাযোগে কোনো বহিরাগত ব্যক্তি, দর্শনার্থী বা অন্য কারও প্রতি হয়রানি ও অসদাচরণ করা যাবে না।",
          en: "No harassment or misconduct shall be committed against any outsider, visitor or any other person inside the institution, in institution-related activities, or in online communication where applicable.",
        },
      },
    ],
  },
  {
    no: { bn: "৩", en: "3" },
    title: { bn: "বহিরাগত ব্যক্তি প্রবেশসংক্রান্ত নিয়ম", en: "Rules Regarding Entry of Outsiders" },
    items: [
      {
        sub: { bn: "৩.১", en: "3.1" },
        text: {
          bn: "প্রতিষ্ঠানের পূর্ণসম্মতি ব্যতীত কোনো শিক্ষার্থী বহিরাগত ব্যক্তিকে শ্রেণিকক্ষ, অফিস, কম্পিউটার ল্যাব বা প্রতিষ্ঠানের অন্য কোনো নিয়ন্ত্রিত স্থানে প্রবেশ করাতে পারবে না।",
          en: "Without the institution's full consent, no student may allow an outsider to enter a classroom, office, computer lab or any other restricted place of the institution.",
        },
      },
      {
        sub: { bn: "৩.২", en: "3.2" },
        text: {
          bn: "বিশেষ প্রয়োজনে বহিরাগত ব্যক্তিকে প্রতিষ্ঠানে আনতে হলে সংশ্লিষ্ট কর্তৃপক্ষের পূর্বানুমতি গ্রহণ করতে হবে।",
          en: "If an outsider needs to be brought into the institution for a special reason, prior permission from the concerned authority must be obtained.",
        },
      },
      {
        sub: { bn: "৩.৩", en: "3.3" },
        text: {
          bn: "কোনো শিক্ষার্থীর আমন্ত্রণে আগত বহিরাগত ব্যক্তির অসদাচরণ বা বিশৃঙ্খলার ঘটনায় সংশ্লিষ্ট শিক্ষার্থীর ভূমিকা ও দায়বদ্ধতা যাচাই করা হবে। প্রমাণ ও প্রযোজ্য বিধি অনুযায়ী প্রয়োজনীয় ব্যবস্থা গ্রহণ করা হবে।",
          en: "In case of misconduct or disorder by an outsider invited by a student, the concerned student's role and responsibility will be examined, and necessary action will be taken based on evidence and applicable rules.",
        },
      },
    ],
  },
  {
    no: { bn: "৪", en: "4" },
    title: { bn: "অভিযোগ ও শাস্তিমূলক ব্যবস্থা", en: "Complaints and Disciplinary Action" },
    items: [
      {
        sub: { bn: "৪.১", en: "4.1" },
        text: {
          bn: "এই অঙ্গীকারনামা বা প্রতিষ্ঠানের প্রযোজ্য নিয়মাবলি লঙ্ঘনের অভিযোগ উত্থাপিত হলে কর্তৃপক্ষ যথাযথভাবে তা যাচাই করবে এবং সংশ্লিষ্ট ব্যক্তিকে বক্তব্য উপস্থাপনের সুযোগ দেবে।",
          en: "If a complaint is raised about a violation of this declaration or the institution's applicable rules, the authority will duly investigate it and give the concerned person an opportunity to present their statement.",
        },
      },
      {
        sub: { bn: "৪.২", en: "4.2" },
        text: {
          bn: "অভিযোগ প্রমাণিত হলে ঘটনার প্রকৃতি ও গুরুত্ব বিবেচনায় নিম্নলিখিত ব্যবস্থা গ্রহণ করা যেতে পারে —",
          en: "If the complaint is proven, the following action may be taken considering the nature and seriousness of the incident —",
        },
        bullets: [
          { bn: "মৌখিক বা লিখিত সতর্কবার্তা প্রদান;", en: "Verbal or written warning;" },
          { bn: "লিখিত ব্যাখ্যা তলব;", en: "Written explanation demanded;" },
          {
            bn: "নির্দিষ্ট সময়ের জন্য ক্লাস বা কার্যক্রমে অংশগ্রহণ সাময়িকভাবে স্থগিত করা;",
            en: "Temporary suspension from classes or activities for a specified period;",
          },
          {
            bn: "গুরুতর ক্ষেত্রে প্রযোজ্য বিধি অনুসরণ করে প্রতিষ্ঠান থেকে স্থায়ী বহিষ্কার।",
            en: "Permanent expulsion from the institution in serious cases, following the applicable rules.",
          },
        ],
      },
      {
        sub: { bn: "৪.৩", en: "4.3" },
        text: {
          bn: "গুরুতর বা সম্ভাব্য আইনভঙ্গকারী ঘটনার ক্ষেত্রে প্রয়োজন অনুযায়ী অভিভাবক এবং সংশ্লিষ্ট আইনশৃঙ্খলা রক্ষাকারী কর্তৃপক্ষকে অবহিত করা হতে পারে।",
          en: "In serious or potentially unlawful incidents, parents and the concerned law-enforcement authorities may be informed as necessary.",
        },
      },
      {
        sub: { bn: "৪.৪", en: "4.4" },
        text: {
          bn: "সকল শাস্তিমূলক ব্যবস্থা প্রযোজ্য আইন, প্রতিষ্ঠানের অনুমোদিত বিধিমালা এবং ন্যায্য প্রক্রিয়া অনুসরণ করে গ্রহণ করা হবে।",
          en: "All disciplinary action will be taken in accordance with applicable laws, the institution's approved regulations and fair process.",
        },
      },
    ],
  },
  {
    no: { bn: "৫", en: "5" },
    title: { bn: "শিক্ষার্থীর অঙ্গীকার ও সম্মতি", en: "Student's Declaration and Consent" },
    items: [
      {
        text: {
          bn: "আমি ঘোষণা করছি যে, আমি টিম আইটি সেন্টারের উপরোক্ত আচরণবিধি, শৃঙ্খলাসংক্রান্ত নিয়মাবলি ও অঙ্গীকারনামা পড়েছি, বুঝেছি এবং তা মেনে চলতে সম্মত হয়েছি।",
          en: "I declare that I have read and understood the above code of conduct, discipline-related rules and declaration of Team IT Center, and I agree to abide by them.",
        },
      },
      {
        text: {
          bn: "আমি প্রতিষ্ঠানের নিরাপদ, সুশৃঙ্খল ও সম্মানজনক পরিবেশ বজায় রাখতে সচেষ্ট থাকব এবং কোনো ধরনের হয়রানি, অসদাচরণ, হুমকি বা অননুমোদিত প্রবেশের সঙ্গে জড়িত হব না।",
          en: "I shall strive to maintain a safe, disciplined and respectful environment at the institution and shall not be involved in any kind of harassment, misconduct, threats or unauthorised entry.",
        },
      },
      {
        text: {
          bn: "আমি আরও সম্মত হচ্ছি যে, আমার বিরুদ্ধে কোনো অভিযোগ উত্থাপিত হলে তা যথাযথভাবে যাচাই করা হবে এবং অভিযোগ প্রমাণিত হলে প্রযোজ্য আইন ও প্রতিষ্ঠানের বিধিমালা অনুযায়ী গৃহীত সিদ্ধান্তের মুখোমুখি হব।",
          en: "I further agree that if any complaint is raised against me, it will be duly investigated, and if proven, I shall face the decision taken under applicable laws and the institution's regulations.",
        },
      },
    ],
  },
];

/** Split the stored joined address ("গ্রাম, পোস্ট অফিস, উপজেলা,
 *  জেলা") back into its 4 boxes. The web form joins the 4 boxes
 *  with ", " in that order. Empty parts are dropped first, so a
 *  stray double comma (e.g. "Bhanudeb,, Gopla Bazar, Nabiganj,
 *  Habiganj" — 5 comma-parts with one empty) still splits into
 *  the right 4 boxes instead of dumping the whole line into গ্রাম. */
function splitAddress(address: string): [string, string, string, string] {
  const parts = address
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return [
    parts[0] ?? "",
    parts[1] ?? "",
    parts[2] ?? "",
    parts[3] ?? "",
  ];
}

export default function OfflineAdmissionPrintSheet({ a }: { a: OfflineAdmissionPrintData }) {
  const { lang } = useLanguage();
  const T = SHEET_TEXT[lang];
  const dateText = formatSheetDate(a.application_date, lang);
  const education = a.education || "";
  const email = a.email || "";
  const addressParts = splitAddress(a.address);

  return (
    <div
      className="offline-print-sheet"
      style={{ fontFamily: '"Noto Sans Bengali", "SolaimanLipi", "Noto Serif Bengali", ui-sans-system, system-ui, sans-serif' }}
    >
      {/* ============ PAGE 1 — form + Mission/Vision start ============ */}
      <PrintPage>
        {/* Header — centered exactly like the paper form: form title,
            our logo, Team IT Center, address, mobile, email, motto,
            course. Passport photo box top-right. */}
        <div className="relative">
          <p className="text-center text-[19px] font-bold" style={{ color: BLUE }}>
            {T.formTitle}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/team-it-centre-logo.jpg" alt="Team IT Center" className="mx-auto mt-1 h-[40px] w-[40px] rounded-lg object-cover" />
          <p className="text-center font-serif text-[38px] font-bold leading-tight" style={{ color: TITLE_BLUE }}>
            Team IT Center
          </p>
          <p className="text-center text-[13.5px]" style={{ color: PURPLE }}>
            {T.headerAddress}
          </p>
          <p className="text-center text-[13.5px]" style={{ color: PURPLE }}>
            {T.mobileLine}
          </p>
          <p className="text-center text-[13.5px]" style={{ color: PURPLE }}>
            {T.emailLine}
          </p>
          <p className="text-center text-[15px] font-bold" style={{ color: PURPLE }}>
            {T.motto}
          </p>
          <p className="text-center text-[19px] font-bold" style={{ color: PURPLE }}>
            {T.course}
          </p>
          {/* Passport-size photo, top-right, paper-form size (~112 x 110). */}
          <div className="absolute right-0 top-0 flex h-[110px] w-[112px] items-center justify-center overflow-hidden border-2 bg-white p-1 text-center" style={{ borderColor: BLUE }}>
            {a.photo_data ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.photo_data} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-[13px] leading-snug" style={{ color: BLUE }}>
                {T.photoPlaceholder}
              </span>
            )}
          </div>
        </div>

        <p className="mt-1 text-[13.5px]">
          <span className="font-bold" style={{ color: PURPLE }}>
            {T.dateLabel}
          </span>
          <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
            {dateText}
          </span>
        </p>

        {/* Field table — one row per field, label in the sheet's
            language (the paper form's two-column bilingual table is
            replaced so the whole sheet stays in one language). */}
        <table className="mt-1 w-full border-collapse text-[14px]" style={{ border: `1px solid ${BLUE}` }}>
          <tbody>
            {(
              [
                { label: T.name, value: a.name },
                { label: T.father, value: a.father_name },
                { label: T.mother, value: a.mother_name },
                { label: T.dob, value: a.dob_words },
                { label: T.village, value: addressParts[0] },
                { label: T.postOffice, value: addressParts[1] },
                { label: T.upazila, value: addressParts[2] },
                { label: T.district, value: addressParts[3] },
                { label: T.education, value: education },
                { label: T.mobile, value: a.mobile },
                { label: T.email, value: email },
              ] as { label: string; value: string }[]
            ).map((row, i) => (
              <tr key={row.label} style={i % 2 === 1 ? { backgroundColor: ZEBRA } : undefined}>
                <td className="border px-2 py-[1px] align-top" style={{ borderColor: BLUE }}>
                  <span className="font-bold" style={{ color: PURPLE }}>
                    {row.label}
                  </span>{" "}
                  <span className="font-medium text-slate-900">{row.value}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-1 text-[11.5px] leading-[1.4]" style={{ color: PURPLE }}>
          {T.declaration}
        </p>
        <div className="mt-1">
          <SignatureLine signature={a.signature_data} label={T.studentSignature} />
        </div>

        <div className="mt-1">
          <SectionHeading>{T.goalsHeading}</SectionHeading>
          <SubHeading>{T.goalsSub}</SubHeading>
          <p className="mt-1 text-[14px] font-bold" style={{ color: BLUE }}>
            {T.missionHeading}
          </p>
          <ul className="mt-1 space-y-[2px]">
            {MISSION.map((m) => (
              <li key={m.bn} className="flex gap-2 text-[13px] leading-snug" style={{ color: PURPLE }}>
                <span aria-hidden="true" className="font-bold">
                  ✓
                </span>
                <span>{m[lang]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[14px] font-bold" style={{ color: BLUE }}>
            {T.visionHeading}
          </p>
          <ul className="mt-1 space-y-[2px]">
            {VISION.map((v) => (
              <li key={v.bn} className="flex gap-2 text-[13px] leading-snug" style={{ color: PURPLE }}>
                <span aria-hidden="true" className="font-bold">
                  ✓
                </span>
                <span>{v[lang]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[14px] font-bold" style={{ color: BLUE }}>
            {T.principlesHeading}
          </p>
        </div>
      </PrintPage>

      {/* ============ PAGE 2 — principles, contents, terms, office use ============ */}
      <PrintPage>
        <ul className="space-y-[5px]">
          {PRINCIPLES.map((p) => (
            <li key={p.bn} className="flex gap-2 text-[13.5px]" style={{ color: PURPLE }}>
              <span aria-hidden="true">◆</span>
              <span>{p[lang]}</span>
            </li>
          ))}
        </ul>

        <p className="mt-2 text-[15px] font-bold underline" style={{ color: BLUE }}>
          {T.contentsHeading}
        </p>
        <ol className="mt-1 space-y-[3px]">
          {CONTENTS.map((c, i) => (
            <li key={c.bn} className="flex gap-2 text-[13.5px] leading-snug" style={{ color: PURPLE }}>
              <span className="shrink-0 font-bold">{lang === "bn" ? `${BN_NUM[i]}।` : `${i + 1}.`}</span>
              <span>{c[lang]}</span>
            </li>
          ))}
        </ol>

        <p className="mt-2 text-[15px] font-bold underline" style={{ color: BLUE }}>
          {T.termsHeading}
        </p>
        <ul className="mt-1 space-y-[5px]">
          {STUDENT_TERMS.map((term) => (
            <li key={term.bn} className="flex gap-2 text-[13.5px] leading-relaxed" style={{ color: PURPLE }}>
              <span aria-hidden="true" className="shrink-0">
                ▪
              </span>
              <span>{term[lang]}</span>
            </li>
          ))}
        </ul>

        <div className="mt-2">
          <SignatureLine signature={a.signature_data} label={T.studentSignature} />
        </div>

        {/* Office half — ADMIN-ONLY output (owner rule 2026-12-08,
            re-confirmed 2026-12-09; saved values owner 2026-12-09
            ~15:42): this sheet is rendered solely from the admin
            panel's Print/PDF buttons, never on the public page.
            Shows the saved office values when the admin filled
            them in the panel, blank lines otherwise. The blue fee
            box and the fee term stay out — they live only in the
            admin panel's office section. */}
        <div className="mt-2 border-t-2 border-dashed pt-1" style={{ borderColor: BLUE }}>
          <p className="text-center text-[15px] font-bold" style={{ color: BLUE }}>
            {T.officeHeading}
          </p>
          <div className="mt-2 space-y-[6px] text-[13.5px]" style={{ color: PURPLE }}>
            <p>
              <span className="font-bold">{T.serialNo}</span>
              <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
                {a.office_serial_no || " "}
              </span>
            </p>
            <div className="flex gap-6">
              <p className="flex-1">
                <span className="font-bold">{T.receiverSignature}</span>
                <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
                  {a.office_receiver_signature || " "}
                </span>
              </p>
              <p>
                <span className="font-bold">{T.officeDate}</span>
                <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
                  {a.office_date ? formatSheetDate(a.office_date, lang) : " "}
                </span>
              </p>
            </div>
            {/* First payment (owner order 2026-12-10 ~18:31): what
                the student FIRST paid, so she can see it in her
                PDF after approval. This is the PAID amount — not
                the fee term, which stays out of the sheet. Blank
                when no payment was submitted. */}
            <p>
              <span className="font-bold">{T.firstPayment}</span>
              <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
                {firstPaymentText(a, T, lang) ?? " "}
              </span>
            </p>
          </div>
        </div>

        <p className="mt-auto pt-2 text-center text-[15px] font-bold underline" style={{ color: BLUE }}>
          {T.conductFooter}
        </p>
      </PrintPage>

      {/* ============ PAGE 3 — Code of Conduct §§1–5 + signature block ============ */}
      {/* Tightened (owner-reported overflow, 2026-12-10): 12px type,
          1.45 leading, smaller section gaps, so the four signature
          lines fit inside the Letter page in both languages. */}
      <PrintPage last>
        <p className="text-[12px] leading-[1.45]" style={{ color: PURPLE }}>
          {T.conductIntro}
        </p>

        {CONDUCT.map((section) => (
          <div key={section.no.bn} className="mt-1">
            <BlueHeading small>
              {section.no[lang]}. {section.title[lang]}
            </BlueHeading>
            {section.items.map((item, j) => (
              <div key={`${section.no.bn}-${j}`}>
                <p className="mt-[3px] text-[12px] leading-[1.45]" style={{ color: PURPLE }}>
                  {item.sub ? (
                    <>
                      <b>{item.sub[lang]}</b>{" "}
                    </>
                  ) : null}
                  {item.text[lang]}
                </p>
                {item.bullets ? (
                  <ul className="ml-5 mt-[3px] list-disc space-y-[2px] text-[12px] leading-[1.45]" style={{ color: PURPLE }}>
                    {item.bullets.map((b) => (
                      <li key={b.bn}>{b[lang]}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        ))}

        <div className="mt-auto space-y-[5px] pt-1">
          <DottedField label={T.studentName} value={a.name} />
          <DottedField label={T.batchNo} />
          <DottedField label={T.studentSignature} signature={a.signature_data} />
          <DottedField label={T.guardianSignature} signature={a.guardian_signature_data ?? undefined} />
        </div>
      </PrintPage>
    </div>
  );
}
