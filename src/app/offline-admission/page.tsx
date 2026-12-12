import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import OfflineAdmissionApplyForm from "@/components/OfflineAdmissionApplyForm";
import OfflineAdmissionStatusCheck from "@/components/OfflineAdmissionStatusCheck";
import OfflineStudentLoginSetup from "@/components/OfflineStudentLoginSetup";
import { T } from "@/lib/language";

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global Studio template does not append Studio
  // branding to this Centre page's search result.
  title: { absolute: "অফলাইন ভর্তি — Computer Basics with Graphics Design + AI Course | Team IT Center" },
  description:
    "Team IT Center-এ সরাসরি ভর্তি — Computer Basics with Graphics Design + AI Course। আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ। কোর্স ৬ মাস, সপ্তাহে ৩ দিন।",
  keywords: ["অফলাইন ভর্তি", "offline admission", "Team IT Center", "টিম আইটি সেন্টার", "Computer Basics with Graphics Design", "AI course", "গ্রাফিক ডিজাইন কোর্স", "computer basics course Habiganj", "কম্পিউটার বেসিক কোর্স", "Photoshop", "Illustrator", "T-shirt design", "Nabiganj", "নবীগঞ্জ", "Habiganj", "হবিগঞ্জ", "Aushkandi Bazar", "আউশকান্দি বাজার",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): his article's tags that
  // match this course (design + AI + stock-market training). Meta only.
  "Team IT Center Bangladesh", "Graphic Design Training", "AI Tools", "Digital Skills Bangladesh", "Stock Contributor", "Freelancing Bangladesh"],
  alternates: { canonical: "/offline-admission" },
  openGraph: {
    url: "/offline-admission",
    type: "website",
    siteName: "Team IT Center",
    title: "অফলাইন ভর্তি | Computer Basics with Graphics Design + AI Course — Team IT Center",
    description:
      "Team IT Center-এ সরাসরি ভর্তি — Computer Basics with Graphics Design + AI Course। কোর্স ৬ মাস, সপ্তাহে ৩ দিন।",
    images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "অফলাইন ভর্তি | Computer Basics with Graphics Design + AI Course — Team IT Center",
    description:
      "Team IT Center-এ সরাসরি ভর্তি — Computer Basics with Graphics Design + AI Course। কোর্স ৬ মাস, সপ্তাহে ৩ দিন।",
    images: ["/og-image-centre.jpg"],
  },
};

// Content keys straight from the paper admission form (3-page.pdf,
// owner, 2026-12-08) — the money part of the terms is deliberately
// NOT here: no fee amounts, no payment text, anywhere on this page.
const MISSION_KEYS = [
  "offlineAdmission.mission1",
  "offlineAdmission.mission2",
  "offlineAdmission.mission3",
  "offlineAdmission.mission4",
  "offlineAdmission.mission5",
];
const VISION_KEYS = [
  "offlineAdmission.vision1",
  "offlineAdmission.vision2",
  "offlineAdmission.vision3",
  "offlineAdmission.vision4",
  "offlineAdmission.vision5",
];
const PRINCIPLE_KEYS = [
  "offlineAdmission.principle1",
  "offlineAdmission.principle2",
  "offlineAdmission.principle3",
  "offlineAdmission.principle4",
  "offlineAdmission.principle5",
];
const CONTENTS_KEYS = [
  "offlineAdmission.contents1",
  "offlineAdmission.contents2",
  "offlineAdmission.contents3",
  "offlineAdmission.contents4",
  "offlineAdmission.contents5",
  "offlineAdmission.contents6",
];
const TERMS_KEYS = ["offlineAdmission.terms1", "offlineAdmission.terms2"];

/** Code of conduct sections (paper form page 3) — section 4 has a
 *  nested list of measures after its second point. */
const CONDUCT: {
  titleKey: string;
  points: string[];
  measures?: string[];
  measuresAfter?: number;
}[] = [
  { titleKey: "offlineAdmission.conductS1Title", points: ["offlineAdmission.conductS1P1", "offlineAdmission.conductS1P2"] },
  {
    titleKey: "offlineAdmission.conductS2Title",
    points: [
      "offlineAdmission.conductS2P1",
      "offlineAdmission.conductS2P2",
      "offlineAdmission.conductS2P3",
      "offlineAdmission.conductS2P4",
      "offlineAdmission.conductS2P5",
    ],
  },
  {
    titleKey: "offlineAdmission.conductS3Title",
    points: ["offlineAdmission.conductS3P1", "offlineAdmission.conductS3P2", "offlineAdmission.conductS3P3"],
  },
  {
    titleKey: "offlineAdmission.conductS4Title",
    points: ["offlineAdmission.conductS4P1", "offlineAdmission.conductS4P2", "offlineAdmission.conductS4P3", "offlineAdmission.conductS4P4"],
    measures: [
      "offlineAdmission.conductS4M1",
      "offlineAdmission.conductS4M2",
      "offlineAdmission.conductS4M3",
      "offlineAdmission.conductS4M4",
    ],
    measuresAfter: 1,
  },
  {
    titleKey: "offlineAdmission.conductS5Title",
    points: ["offlineAdmission.conductS5P1", "offlineAdmission.conductS5P2", "offlineAdmission.conductS5P3"],
  },
];

export default function OfflineAdmissionPage() {
  return (
    <>
      {/* Hero — hidden when printing (only the form prints). */}
      <section className="bg-gradient-to-br from-navy via-navy to-indigo text-white print:hidden">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center gap-8 px-4 py-16 text-center sm:px-6 lg:px-8 lg:py-20">
          <div className="rounded-2xl bg-white p-2 shadow-xl">
            <Image
              src="/team-it-centre-logo.webp"
              alt="Team IT Center"
              width={96}
              height={96}
              className="h-20 w-20 rounded-xl sm:h-24 sm:w-24"
              priority
            />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-cyan">Team IT Center</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">
              <T k="offlineAdmission.courseTitle" />
            </h1>
            <p className="mt-4 text-xl font-semibold text-cyan">
              <T k="offlineAdmission.motto" />
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-white/85">
              <T k="offlineAdmission.heroDesc" />
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-base text-white/75">
              <T k="offlineAdmission.addressLabel" />: <T k="offlineAdmission.address" />
              {" · "}
              <T k="offlineAdmission.phoneLabel" />: 01618-422240
              {" · "}
              <T k="offlineAdmission.emailLabel" />: teamitcenter26@gmail.com
            </p>
          </div>
          <Link
            href="#offline-admission-form"
            className="inline-block rounded-lg bg-cyan px-8 py-4 text-lg font-semibold text-white shadow-lg shadow-cyan/30 transition hover:bg-cyan-dark"
          >
            <T k="offlineAdmission.formSubmit" />
          </Link>
        </div>
      </section>

      {/* Mission & Vision + Principles — hidden when printing. */}
      <section className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8 print:hidden">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="offlineAdmission.missionEyebrow" /></p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="offlineAdmission.missionTitle" /></h2>
        </div>
        <div className="mx-auto mt-10 grid max-w-5xl gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-navy"><T k="offlineAdmission.missionHeading" /></h3>
            <ul className="mt-4 space-y-3 text-slate-700">
              {MISSION_KEYS.map((k) => (
                <li key={k} className="flex gap-3">
                  <span aria-hidden="true" className="font-bold text-cyan-dark">✓</span>
                  <span><T k={k} /></span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-navy"><T k="offlineAdmission.visionHeading" /></h3>
            <ul className="mt-4 space-y-3 text-slate-700">
              {VISION_KEYS.map((k) => (
                <li key={k} className="flex gap-3">
                  <span aria-hidden="true" className="font-bold text-cyan-dark">✓</span>
                  <span><T k={k} /></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-4 max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h3 className="text-xl font-bold text-navy"><T k="offlineAdmission.principlesHeading" /></h3>
          <div className="mt-4 flex flex-wrap gap-2">
            {PRINCIPLE_KEYS.map((k) => (
              <span key={k} className="rounded-full bg-bg px-4 py-2 text-sm font-semibold text-navy">
                <T k={k} />
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Course contents — HIDDEN from the website (owner, voice call
          2026-12-10 ~16:19): the list stays only in the 3-page print
          sheet (OfflineAdmissionPrintSheet CONTENTS, page 2), so it
          still appears on the admin print / PDF download. */}
      <section className="hidden bg-bg print:hidden">
        <div className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="offlineAdmission.contentsEyebrow" /></p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="offlineAdmission.contentsTitle" /></h2>
          </div>
          <ol className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
            {CONTENTS_KEYS.map((k, i) => (
              <li key={k} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-lg font-bold text-white">{i + 1}</span>
                <p className="text-base font-semibold text-navy"><T k={k} /></p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Terms — money part dropped (owner, 2026-12-08). Hidden when printing. */}
      <section className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8 print:hidden">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="offlineAdmission.termsTitle" /></h2>
        </div>
        <ul className="mx-auto mt-8 max-w-3xl space-y-3">
          {TERMS_KEYS.map((k) => (
            <li key={k} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-base text-slate-700 shadow-sm">
              <span aria-hidden="true" className="font-bold text-cyan-dark">•</span>
              <span><T k={k} /></span>
            </li>
          ))}
        </ul>
      </section>

      {/* Code of conduct (paper form page 3). Hidden when printing. */}
      <section className="bg-bg print:hidden">
        <div className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="offlineAdmission.conductTitle" /></h2>
            <p className="mt-3 text-base text-slate-600"><T k="offlineAdmission.conductIntro" /></p>
          </div>
          <div className="mx-auto mt-10 max-w-4xl space-y-4">
            {CONDUCT.map((s) => (
              <div key={s.titleKey} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <h3 className="text-lg font-bold text-navy"><T k={s.titleKey} /></h3>
                <ol className="mt-3 list-none space-y-2 text-slate-700">
                  {s.points.map((p, i) => (
                    <li key={p}>
                      <p><T k={p} /></p>
                      {s.measures && s.measuresAfter === i && (
                        <ul className="ml-5 mt-2 list-disc space-y-1 text-slate-700">
                          {s.measures.map((m) => (
                            <li key={m}><T k={m} /></li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Application form — the ONLY section that prints. */}
      <section id="offline-admission-form" className="mx-auto max-w-[1600px] scroll-mt-20 px-4 py-14 print:py-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="offlineAdmission.formEyebrow" /></p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="offlineAdmission.formTitle" /></h2>
          <p className="mt-3 text-base text-slate-600"><T k="offlineAdmission.formDesc" /></p>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <OfflineAdmissionApplyForm />
        </div>
      </section>

      {/* Admission status + form download (owner, voice call
          2026-12-09 ~19:10): after the admin approves an
          application, the student checks here with the mobile
          number + date of birth in words from their application
          and downloads their filled 3-page form as a PDF. Hidden
          when printing. */}
      <section className="mx-auto max-w-[1600px] px-4 pb-14 sm:px-6 lg:px-8 print:hidden">
        <OfflineAdmissionStatusCheck />
        {/* Student login setup (owner, voice call 2026-12-10 ~12:59):
            same facility as online students — an approved offline
            student sets a password with the email + mobile number
            from their application, then logs in to watch the
            recorded classes on YouTube from home. */}
        <OfflineStudentLoginSetup />
      </section>

      {/* Closing CTA — hidden when printing. */}
      <section className="bg-navy text-white print:hidden">
        <div className="mx-auto max-w-[1600px] px-4 py-14 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold"><T k="offlineAdmission.closingTitle" /></h2>
          <p className="mx-auto mt-3 max-w-2xl text-white/85">
            <T k="offlineAdmission.closingDesc" />
          </p>
          <p className="mt-6 text-sm text-white/60">Team IT Creator Studio — A product of Team IT Center</p>
        </div>
      </section>
    </>
  );
}
