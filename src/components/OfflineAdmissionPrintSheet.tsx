"use client";

import type { ReactNode } from "react";

/**
 * Offline admission print/PDF sheet — EXACTLY the owner's paper form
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
 *  page keeps its no-money rule too.
 *
 * Address: the page-1 table shows the 4 boxes separately (গ্রাম,
 * পোস্ট অফিস, উপজেলা, জেলা), split from the stored joined
 * address — the web form joins the 4 boxes with ", " in that
 * order.
 *
 * All text below is hardcoded Bengali, copied from the paper form —
 * deliberately NOT i18n: this sheet is a Bengali paper document and
 * must never change with the site's language toggle. The public
 * /offline-admission page keeps its no-money rule; the fee text
 * appears ONLY in this download, exactly as the paper form has it.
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
};

const PURPLE = "#7030a0";
const BLUE = "#2e75b6";
const TITLE_BLUE = "#2f5597";
const FRAME_BLUE = "#1f4e79";
const ZEBRA = "#d9e2f3";

function bnDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d
    .toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" })
    .replace(/,/g, "");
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

function BlueHeading({ children }: { children: ReactNode }) {
  return (
    <p className="text-[14px] font-bold" style={{ color: BLUE }}>
      {children}
    </p>
  );
}

/** "শিক্ষার্থীর স্বাক্ষর :" + signature image sitting on its line (right-aligned). */
function SignatureLine({ signature }: { signature: string }) {
  return (
    <div className="flex items-end justify-end gap-2">
      <span className="text-[13px] font-bold" style={{ color: PURPLE }}>
        শিক্ষার্থীর স্বাক্ষর :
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
      <span className="shrink-0 text-[13px]" style={{ color: PURPLE }}>
        {label}
      </span>
      <span className="relative min-w-0 flex-1">
        {signature ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={signature} alt="" className="absolute bottom-[2px] left-1 h-[24px] w-auto max-w-[220px] object-contain" />
        ) : null}
        <span className="block border-b border-dotted pl-1 text-[13px] font-medium text-slate-900" style={{ borderColor: PURPLE }}>
          {value || " "}
        </span>
      </span>
    </div>
  );
}

const MISSION = [
  "আধুনিক প্রযুক্তি ও কৃত্রিম বুদ্ধিমত্তা (AI) ভিত্তিক দক্ষ জনশক্তি তৈরি করা।",
  "গ্রাফিক ডিজাইন ও ডিজিটাল স্কিলের মাধ্যমে তরুণদের আত্মকর্মসংস্থানের উপযোগী করে তোলা।",
  "মানসম্মত প্রশিক্ষণ ও বাস্তবভিত্তিক শিক্ষা প্রদান।",
  "সততা, বিশ্বস্ততা ও পেশাদারিত্ব বজায় রেখে সেবা প্রদান।",
  "প্রযুক্তিকে সহজ ও সবার জন্য গ্রহণযোগ্য করে তোলা।",
];

const VISION = [
  "দক্ষ ডিজাইনার ও ফ্রিল্যান্সার তৈরি করা যারা দেশ-বিদেশে কাজ করতে সক্ষম।",
  "ডিজিটাল শিক্ষার মাধ্যমে বেকারত্ব কমানো।",
  "শিক্ষার্থীদের বাস্তব প্রজেক্ট ও মার্কেটপ্লেস ভিত্তিক প্রশিক্ষণ দেওয়া।",
  "প্রযুক্তিনির্ভর ভবিষ্যৎ গড়ার জন্য স্থানীয় পর্যায়ে একটি নির্ভরযোগ্য আইটি প্ল্যাটফর্ম তৈরি করা।",
  "নৈতিকতা ও দায়িত্ববোধ সম্পন্ন পেশাজীবী তৈরি করা।",
];

const PRINCIPLES = [
  "দক্ষতা (Skill)",
  "সততা (Integrity)",
  "বিশ্বস্ততা (Trust)",
  "মানসম্পন্ন সেবা (Quality Service)",
  "সময়নিষ্ঠতা (Professionalism)",
];

const CONTENTS = [
  "কম্পিউটার বেসিক (MS Word, MS Excel)",
  "বেসিক গ্রাফিক ডিজাইন (Adobe Photoshop, Adobe Illustrator, T-Shirt)",
  "স্টক মার্কেট একাউন্ট (Adobestock, Shutterstock, Dreamstime)",
  "AI Tools (ChatGpt, Leonardo, Ideogram, Google Flow, Master Prompt Engineering)",
  "ডিজিটাল মার্কেটিং (Bihance, Dribbble, Facebook, Instagram, Pinterest)",
  "Fiverr.com/ Freelancer.com মার্কেট প্লেইস পরিচিতি ও কাজের গাইড লাইন।",
];

/** Fee term — ADMIN-ONLY (owner rule 2026-12-08, re-confirmed by
 *  voice call 2026-12-09 after seeing the sample): students never
 *  see it. It lives only in the admin panel's "অফিস কর্তৃক পূরণীয়"
 *  section. Exported so the admin card shows the exact same text
 *  the paper form has. */
export const FEE_TERM =
  "এককালীন ২০,০০০/- টাকা অথবা ১০,০০০/- টাকা দিয়ে ভর্তি নিশ্চিত করতে হবে এবং কোর্স চলাকালীন ১৫ দিনের মধ্যে অবশিষ্ট ১০,০০০/- টাকা পরিশোধ করে নিজের আইডি বুঝে নিতে হবে।";

/** Terms shown on the student's sheet (fee term excluded). */
const STUDENT_TERMS = [
  "কোর্স সময়সীমা ৬ মাস, সপ্তাহে ৩ দিন।",
  "কোর্সের রুটিন অনুযায়ী নিয়মিত উপস্থিত থাকতে হবে।",
];

const BN_NUM = ["১", "২", "৩", "৪", "৫", "৬"];

/** Split the stored joined address ("গ্রাম, পোস্ট অফিস, উপজেলা,
 *  জেলা") back into its 4 boxes. The web form joins the 4 boxes
 *  with ", " in that order. If a stored address does not split
 *  into exactly 4 parts, the whole value goes in the গ্রাম row and
 *  the other three stay blank. */
function splitAddress(address: string): [string, string, string, string] {
  const parts = address.split(",").map((s) => s.trim());
  if (parts.length === 4) return parts as [string, string, string, string];
  return [address, "", "", ""];
}

export default function OfflineAdmissionPrintSheet({ a }: { a: OfflineAdmissionPrintData }) {
  const dateText = bnDate(a.application_date);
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
            📄 ভর্তি আবেদন ফরম 📄
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/team-it-centre-logo.jpg" alt="Team IT Center" className="mx-auto mt-1 h-[44px] w-[44px] rounded-lg object-cover" />
          <p className="text-center font-serif text-[38px] font-bold leading-tight" style={{ color: TITLE_BLUE }}>
            Team IT Center
          </p>
          <p className="text-center text-[13.5px]" style={{ color: PURPLE }}>
            সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ
          </p>
          <p className="text-center text-[13.5px]" style={{ color: PURPLE }}>
            মোবাইল: 01618-422240
          </p>
          <p className="text-center text-[13.5px]" style={{ color: PURPLE }}>
            ইমেইল: teamitcenter26@gmail.com
          </p>
          <p className="text-center text-[15px] font-bold" style={{ color: PURPLE }}>
            দক্ষতা ও বিশ্বস্ততায় আমরা প্রতিজ্ঞাবদ্ধ
          </p>
          <p className="text-center text-[19px] font-bold" style={{ color: PURPLE }}>
            Computer Basics with Graphics Design + AI Course
          </p>
          {/* Passport-size photo, top-right, paper-form size (~112 x 110). */}
          <div className="absolute right-0 top-0 flex h-[110px] w-[112px] items-center justify-center overflow-hidden border-2 bg-white p-1 text-center" style={{ borderColor: BLUE }}>
            {a.photo_data ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.photo_data} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-[13px] leading-snug" style={{ color: BLUE }}>
                Passport Size Photo
              </span>
            )}
          </div>
        </div>

        <p className="mt-1 text-[13.5px]">
          <span className="font-bold" style={{ color: PURPLE }}>
            তারিখঃ
          </span>
          <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
            {dateText}
          </span>
        </p>

        {/* Bilingual field table — Bengali label left, English label right. */}
        <table className="mt-1 w-full border-collapse text-[14px]" style={{ border: `1px solid ${BLUE}` }}>
          <tbody>
            {(
              [
                { bn: "নামঃ", en: "Name:", value: a.name },
                { bn: "পিতার নামঃ", en: "Father:", value: a.father_name },
                { bn: "মাতার নামঃ", en: "Mother:", value: a.mother_name },
                { bn: "জন্ম তারিখঃ", en: "In Word:", value: a.dob_words },
                { bn: "গ্রামঃ", en: "Village:", value: addressParts[0] },
                { bn: "পোস্ট অফিসঃ", en: "Post Office:", value: addressParts[1] },
                { bn: "উপজেলাঃ", en: "Upazila:", value: addressParts[2] },
                { bn: "জেলাঃ", en: "District:", value: addressParts[3] },
                { bn: "শিক্ষাগত যোগ্যতাঃ", en: "", value: education },
                { bn: "মোবাইলঃ", en: "email:", value: a.mobile, value2: email },
              ] as {
                bn: string;
                en: string;
                value: string;
                value2?: string;
              }[]
            ).map((row, i) => (
              <tr key={row.bn} style={i % 2 === 1 ? { backgroundColor: ZEBRA } : undefined}>
                <td className="w-1/2 border px-2 py-[3px] align-top" style={{ borderColor: BLUE }}>
                  <span className="font-bold" style={{ color: PURPLE }}>
                    {row.bn}
                  </span>{" "}
                  <span className="font-medium text-slate-900">{row.value}</span>
                </td>
                {row.en ? (
                  <td className="w-1/2 border px-2 py-[3px] align-top" style={{ borderColor: BLUE }}>
                    <span className="font-bold" style={{ color: BLUE }}>
                      {row.en}
                    </span>{" "}
                    <span className="font-medium text-slate-900">{row.value2 ?? row.value}</span>
                  </td>
                ) : (
                  <td className="w-1/2 border px-2 py-[3px] align-top" style={{ borderColor: BLUE }}>
                     
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: PURPLE }}>
          আমি এই মর্মে অঙ্গীকার করছি যে, উপরোক্ত সকল তথ্য সঠিক এবং TEAM IT Center- এর সকল নিয়মাবলী ও
          শর্তাবলী মেনে চলতে বাধ্য থাকব।
        </p>
        <div className="mt-1">
          <SignatureLine signature={a.signature_data} />
        </div>

        <div className="mt-1">
          <SectionHeading>TEAM IT Center এর লক্ষ্য ও উদ্দেশ্য</SectionHeading>
          <SubHeading>আমাদের লক্ষ্য ও উদ্দেশ্য (Our Mission &amp; Vision)</SubHeading>
          <p className="mt-1 text-[14px] font-bold" style={{ color: BLUE }}>
            🎯 আমাদের লক্ষ্য (Our Mission)
          </p>
          <ul className="mt-1 space-y-[2px]">
            {MISSION.map((m) => (
              <li key={m} className="flex gap-2 text-[13px] leading-snug" style={{ color: PURPLE }}>
                <span aria-hidden="true" className="font-bold">
                  ✓
                </span>
                <span>{m}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[14px] font-bold" style={{ color: BLUE }}>
            🌍 আমাদের উদ্দেশ্য (Our Vision)
          </p>
          <ul className="mt-1 space-y-[2px]">
            {VISION.map((v) => (
              <li key={v} className="flex gap-2 text-[13px] leading-snug" style={{ color: PURPLE }}>
                <span aria-hidden="true" className="font-bold">
                  ✓
                </span>
                <span>{v}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[14px] font-bold" style={{ color: BLUE }}>
            💡 আমাদের মূলনীতি (Our Principal)
          </p>
        </div>
      </PrintPage>

      {/* ============ PAGE 2 — principles, contents, terms, office use ============ */}
      <PrintPage>
        <ul className="space-y-[5px]">
          {PRINCIPLES.map((p) => (
            <li key={p} className="flex gap-2 text-[13.5px]" style={{ color: PURPLE }}>
              <span aria-hidden="true">◆</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>

        <p className="mt-3 text-[15px] font-bold underline" style={{ color: BLUE }}>
          আমাদের কোর্সে যা যা থাকছে
        </p>
        <ol className="mt-1 space-y-[4px]">
          {CONTENTS.map((c, i) => (
            <li key={c} className="flex gap-2 text-[13.5px] leading-snug" style={{ color: PURPLE }}>
              <span className="shrink-0 font-bold">{BN_NUM[i]}।</span>
              <span>{c}</span>
            </li>
          ))}
        </ol>

        <p className="mt-3 text-[15px] font-bold underline" style={{ color: BLUE }}>
          আমাদের শর্তাবলী
        </p>
        <ul className="mt-1 space-y-[5px]">
          {STUDENT_TERMS.map((term) => (
            <li key={term} className="flex gap-2 text-[13.5px] leading-relaxed" style={{ color: PURPLE }}>
              <span aria-hidden="true" className="shrink-0">
                ▪
              </span>
              <span>{term}</span>
            </li>
          ))}
        </ul>

        <div className="mt-3">
          <SignatureLine signature={a.signature_data} />
        </div>

        {/* Office half — ADMIN-ONLY output (owner rule 2026-12-08,
            re-confirmed 2026-12-09; saved values owner 2026-12-09
            ~15:42): this sheet is rendered solely from the admin
            panel's Print/PDF buttons, never on the public page.
            Shows the saved office values when the admin filled
            them in the panel, blank lines otherwise. The blue fee
            box and the fee term stay out — they live only in the
            admin panel's office section. */}
        <div className="mt-4 border-t-2 border-dashed pt-2" style={{ borderColor: BLUE }}>
          <p className="text-center text-[15px] font-bold" style={{ color: BLUE }}>
            ✂ অফিস কর্তৃক পূরণীয়
          </p>
          <div className="mt-2 space-y-2 text-[13.5px]" style={{ color: PURPLE }}>
            <p>
              <span className="font-bold">ভর্তি ক্রমিক নং : </span>
              <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
                {a.office_serial_no || " "}
              </span>
            </p>
            <div className="flex gap-6">
              <p className="flex-1">
                <span className="font-bold">গ্রহণকারীর স্বাক্ষর : </span>
                <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
                  {a.office_receiver_signature || " "}
                </span>
              </p>
              <p>
                <span className="font-bold">তারিখ : </span>
                <span className="border-b border-dotted px-2 font-medium text-slate-900" style={{ borderColor: PURPLE }}>
                  {a.office_date ? bnDate(a.office_date) : " "}
                </span>
              </p>
            </div>
          </div>
        </div>

        <p className="mt-auto pt-4 text-center text-[15px] font-bold underline" style={{ color: BLUE }}>
          শিক্ষার্থী আচরণবিধি, শৃঙ্খলা ও অঙ্গীকারনামা
        </p>
      </PrintPage>

      {/* ============ PAGE 3 — Code of Conduct §§1–5 + signature block ============ */}
      <PrintPage last>
        <p className="text-[12.5px] leading-relaxed" style={{ color: PURPLE }}>
          টিম আইটি সেন্টারে একটি নিরাপদ, সুশৃঙ্খল, সম্মানজনক ও হয়রানিমুক্ত শিক্ষার পরিবেশ বজায় রাখার
          লক্ষ্যে প্রত্যেক শিক্ষার্থীকে নিম্নলিখিত নিয়মাবলি মেনে চলতে হবে।
        </p>

        <div className="mt-2">
          <BlueHeading>১. আচরণ ও শৃঙ্খলা</BlueHeading>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>১.১</b> প্রত্যেক শিক্ষার্থীকে শিক্ষক, কর্মকর্তা, কর্মচারী, সহপাঠী, দর্শনার্থী এবং সংশ্লিষ্ট
            সকল ব্যক্তির প্রতি সম্মানজনক ও শালীন আচরণ করতে হবে।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>১.২</b> প্রতিষ্ঠানের পরিবেশ, সুনাম, নিরাপত্তা ও শৃঙ্খলা ক্ষুণ্ণ করে এমন কোনো কর্মকাণ্ডে
            জড়িত হওয়া যাবে না।
          </p>
        </div>

        <div className="mt-2">
          <BlueHeading>২. যৌন হয়রানি ও অসদাচরণ প্রতিরোধ</BlueHeading>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>২.১</b> কোনো শিক্ষার্থী বা ব্যক্তির প্রতি যৌন হয়রানি, অশালীন মন্তব্য, অনাকাঙ্ক্ষিত যৌন
            প্রস্তাব, অশোভন ইঙ্গিত কিংবা অপমানজনক আচরণ করা সম্পূর্ণ নিষিদ্ধ।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>২.২</b> কোনো অবস্থায় কারও শরীরে স্পর্শ করা, শারীরিকভাবে হয়রানি করা, অনুসরণ করা বা
            ভয়ভীতি প্রদর্শন করা যাবে না।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>২.৩</b> মোবাইল ফোন, সামাজিক যোগাযোগমাধ্যম বা অন্য কোনো মাধ্যমে যৌন হয়রানি, ব্ল্যাকমেইল,
            হুমকি কিংবা হয়রানিমূলক বার্তা পাঠানো নিষিদ্ধ।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>২.৪</b> কোনো ব্যক্তির ব্যক্তিগত ছবি, ভিডিও বা গোপনীয় তথ্য অনুমতি বা আইনসম্মত ভিত্তি
            ব্যতীত সংগ্রহ, প্রকাশ কিংবা প্রচার করা যাবে না।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>২.৫</b> প্রতিষ্ঠানের অভ্যন্তরে, প্রতিষ্ঠান-সংশ্লিষ্ট কার্যক্রমে কিংবা প্রযোজ্য ক্ষেত্রে
            অনলাইন যোগাযোগে কোনো বহিরাগত ব্যক্তি, দর্শনার্থী বা অন্য কারও প্রতি হয়রানি ও অসদাচরণ করা
            যাবে না।
          </p>
        </div>

        <div className="mt-2">
          <BlueHeading>৩. বহিরাগত ব্যক্তি প্রবেশসংক্রান্ত নিয়ম</BlueHeading>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>৩.১</b> প্রতিষ্ঠানের পূর্ণসম্মতি ব্যতীত কোনো শিক্ষার্থী বহিরাগত ব্যক্তিকে শ্রেণিকক্ষ, অফিস,
            কম্পিউটার ল্যাব বা প্রতিষ্ঠানের অন্য কোনো নিয়ন্ত্রিত স্থানে প্রবেশ করাতে পারবে না।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>৩.২</b> বিশেষ প্রয়োজনে বহিরাগত ব্যক্তিকে প্রতিষ্ঠানে আনতে হলে সংশ্লিষ্ট কর্তৃপক্ষের
            পূর্বানুমতি গ্রহণ করতে হবে।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>৩.৩</b> কোনো শিক্ষার্থীর আমন্ত্রণে আগত বহিরাগত ব্যক্তির অসদাচরণ বা বিশৃঙ্খলার ঘটনায়
            সংশ্লিষ্ট শিক্ষার্থীর ভূমিকা ও দায়বদ্ধতা যাচাই করা হবে। প্রমাণ ও প্রযোজ্য বিধি অনুযায়ী
            প্রয়োজনীয় ব্যবস্থা গ্রহণ করা হবে।
          </p>
        </div>

        <div className="mt-2">
          <BlueHeading>৪. অভিযোগ ও শাস্তিমূলক ব্যবস্থা</BlueHeading>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>৪.১</b> এই অঙ্গীকারনামা বা প্রতিষ্ঠানের প্রযোজ্য নিয়মাবলি লঙ্ঘনের অভিযোগ উত্থাপিত হলে
            কর্তৃপক্ষ যথাযথভাবে তা যাচাই করবে এবং সংশ্লিষ্ট ব্যক্তিকে বক্তব্য উপস্থাপনের সুযোগ দেবে।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>৪.২</b> অভিযোগ প্রমাণিত হলে ঘটনার প্রকৃতি ও গুরুত্ব বিবেচনায় নিম্নলিখিত ব্যবস্থা গ্রহণ
            করা যেতে পারে —
          </p>
          <ul className="ml-5 mt-1 list-disc space-y-[2px] text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <li>মৌখিক বা লিখিত সতর্কবার্তা প্রদান;</li>
            <li>লিখিত ব্যাখ্যা তলব;</li>
            <li>নির্দিষ্ট সময়ের জন্য ক্লাস বা কার্যক্রমে অংশগ্রহণ সাময়িকভাবে স্থগিত করা;</li>
            <li>গুরুতর ক্ষেত্রে প্রযোজ্য বিধি অনুসরণ করে প্রতিষ্ঠান থেকে স্থায়ী বহিষ্কার।</li>
          </ul>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>৪.৩</b> গুরুতর বা সম্ভাব্য আইনভঙ্গকারী ঘটনার ক্ষেত্রে প্রয়োজন অনুযায়ী অভিভাবক এবং
            সংশ্লিষ্ট আইনশৃঙ্খলা রক্ষাকারী কর্তৃপক্ষকে অবহিত করা হতে পারে।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            <b>৪.৪</b> সকল শাস্তিমূলক ব্যবস্থা প্রযোজ্য আইন, প্রতিষ্ঠানের অনুমোদিত বিধিমালা এবং ন্যায্য
            প্রক্রিয়া অনুসরণ করে গ্রহণ করা হবে।
          </p>
        </div>

        <div className="mt-2">
          <BlueHeading>৫. শিক্ষার্থীর অঙ্গীকার ও সম্মতি</BlueHeading>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            আমি ঘোষণা করছি যে, আমি টিম আইটি সেন্টারের উপরোক্ত আচরণবিধি, শৃঙ্খলাসংক্রান্ত নিয়মাবলি ও
            অঙ্গীকারনামা পড়েছি, বুঝেছি এবং তা মেনে চলতে সম্মত হয়েছি।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            আমি প্রতিষ্ঠানের নিরাপদ, সুশৃঙ্খল ও সম্মানজনক পরিবেশ বজায় রাখতে সচেষ্ট থাকব এবং কোনো
            ধরনের হয়রানি, অসদাচরণ, হুমকি বা অননুমোদিত প্রবেশের সঙ্গে জড়িত হব না।
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5]" style={{ color: PURPLE }}>
            আমি আরও সম্মত হচ্ছি যে, আমার বিরুদ্ধে কোনো অভিযোগ উত্থাপিত হলে তা যথাযথভাবে যাচাই করা হবে
            এবং অভিযোগ প্রমাণিত হলে প্রযোজ্য আইন ও প্রতিষ্ঠানের বিধিমালা অনুযায়ী গৃহীত সিদ্ধান্তের
            মুখোমুখি হব।
          </p>
        </div>

        <div className="mt-auto space-y-[8px] pt-3">
          <DottedField label="শিক্ষার্থীর নাম :" value={a.name} />
          <DottedField label="ব্যাচ নং :" />
          <DottedField label="শিক্ষার্থীর স্বাক্ষর :" signature={a.signature_data} />
          <DottedField label="অভিভাবকের স্বাক্ষর :" signature={a.guardian_signature_data ?? undefined} />
        </div>
      </PrintPage>
    </div>
  );
}
