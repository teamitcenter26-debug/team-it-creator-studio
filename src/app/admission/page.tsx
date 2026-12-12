import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdmissionClosingLine, AdmissionFacts, AdmissionHeroPills } from "@/components/AdmissionDates";
import { T } from "@/lib/language";

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global Studio template does not append Studio
  // branding to this Centre page's search result.
  title: { absolute: "ভর্তি — Microstock Contributor Training | Team IT Center" },
  description:
    "Team IT Center-এর Microstock Contributor Training-এ ভর্তি চলছে — ১৬–৩০ ডিসেম্বর ২০২৬। জানুয়ারি ২০২৭ থেকে ১৬টি অনলাইন ক্লাস। ভর্তি ফি এককালীন ৳৩,০০০।",
  keywords: ["অনলাইন ভর্তি", "online admission", "Microstock Contributor Training", "মাইক্রোস্টক", "Adobe Stock", "Shutterstock", "Dreamstime", "Team IT Center", "টিম আইটি সেন্টার", "stock contributor course", "freelancing training", "ফ্রিল্যান্সিং প্রশিক্ষণ", "Habiganj", "হবিগঞ্জ", "Nabiganj", "নবীগঞ্জ",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): his article's tags that
  // match this course (contributor training + digital skills). Meta only.
  "Team IT Center Bangladesh", "Digital Skills Bangladesh", "Stock Contributor", "Freelancing Bangladesh", "Metadata Generator"],
  alternates: { canonical: "/admission" },
  openGraph: {
    url: "/admission",
    type: "website",
    siteName: "Team IT Center",
    title: "ভর্তি | Microstock Contributor Training — Team IT Center",
    description:
      "Team IT Center-এর Microstock Contributor Training-এ ভর্তি চলছে — ১৬–৩০ ডিসেম্বর ২০২৬। জানুয়ারি ২০২৭ থেকে ১৬টি অনলাইন ক্লাস, Adobe Stock, Shutterstock ও Dreamstime-এ কাজ শিখুন। ভর্তি ফি এককালীন ৳৩,০০০।",
    images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ভর্তি | Microstock Contributor Training — Team IT Center",
    description:
      "Team IT Center-এর Microstock Contributor Training-এ ভর্তি চলছে — ১৬–৩০ ডিসেম্বর ২০২৬। জানুয়ারি ২০২৭ থেকে ১৬টি অনলাইন ক্লাস। ভর্তি ফি এককালীন ৳৩,০০০।",
    images: ["/og-image-centre.jpg"],
  },
};

const PLATFORMS = ["Adobe Stock", "Shutterstock", "Dreamstime"];

const REQUIREMENTS = [
  { titleKey: "admission.req1Title", textKey: "admission.req1Text" },
  { titleKey: "admission.req2Title", textKey: "admission.req2Text" },
  { titleKey: "admission.req3Title", textKey: "admission.req3Text" },
];

function ApplyButton({ large = false }: { large?: boolean }) {
  return (
    <Link
      href="/admission/apply"
      className={`inline-block rounded-lg bg-cyan font-semibold text-white shadow-lg shadow-cyan/30 transition hover:bg-cyan-dark ${
        large ? "px-8 py-4 text-lg" : "px-6 py-3 text-base"
      }`}
    >
      <T k="admission.applyButton" />
    </Link>
  );
}

export default function AdmissionPage() {
  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-br from-navy via-navy to-indigo text-white">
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
            <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Microstock Contributor Training</h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-white/85">
              <T k="admission.heroDesc" />
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <AdmissionHeroPills />
          </div>
          <ApplyButton large />
        </div>
      </section>

      {/* Key facts — the two date facts follow the text the owner
          edits in the Admin panel (app_config); see AdmissionDates. */}
      <section className="bg-bg">
        <div className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
          <AdmissionFacts />
        </div>
      </section>

      {/* Platforms */}
      <section className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="admission.platformsEyebrow" /></p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="admission.platformsTitle" /></h2>
          <p className="mt-3 text-base text-slate-600">
            <T k="admission.platformsDesc" />
          </p>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-3">
          {PLATFORMS.map((p) => (
            <div
              key={p}
              className="rounded-2xl border-t-4 border-cyan bg-white p-8 text-center shadow-sm"
            >
              <p className="text-xl font-bold text-navy">{p}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Requirements */}
      <section className="bg-bg">
        <div className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="admission.aboutEyebrow" /></p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="admission.aboutTitle" /></h2>
          </div>
          <div className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-3">
            {REQUIREMENTS.map((r) => (
              <div key={r.titleKey} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan text-lg font-bold text-white">
                  ✓
                </span>
                <h3 className="mt-4 text-lg font-bold text-navy"><T k={r.titleKey} /></h3>
                <p className="mt-2 text-slate-600"><T k={r.textKey} /></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Payment */}
      <section className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
          <div className="bg-navy px-6 py-6 text-center text-white sm:px-10">
            <h2 className="text-2xl font-bold sm:text-3xl"><T k="admission.feeTitle" /></h2>
            <p className="mt-2 text-white/85"><T k="admission.feeDesc" /></p>
          </div>
          <div className="bg-white px-6 py-8 text-center sm:px-10">
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500"><T k="admission.bkashNumberLabel" /></p>
            <p className="mt-2 text-4xl font-bold tracking-wide text-navy">01778742446</p>
            <p className="mx-auto mt-4 max-w-xl text-slate-600">
              <T k="admission.feeNote" />
            </p>
            <div className="mt-6">
              <ApplyButton />
            </div>
          </div>
        </div>
      </section>

      {/* How to apply */}
      <section className="bg-bg">
        <div className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="admission.stepsEyebrow" /></p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="admission.stepsTitle" /></h2>
          </div>
          <ol className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
            <li className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-lg font-bold text-white">১</span>
              <div>
                <h3 className="text-lg font-bold text-navy"><T k="admission.step1Title" /></h3>
                <p className="mt-1 text-slate-600"><T k="admission.step1Text" /></p>
              </div>
            </li>
            <li className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-lg font-bold text-white">২</span>
              <div>
                <h3 className="text-lg font-bold text-navy"><T k="admission.step2Title" /></h3>
                <p className="mt-1 text-slate-600">
                  <T k="admission.step2Text" />
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="bg-navy text-white">
        <div className="mx-auto max-w-[1600px] px-4 py-14 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold"><T k="admission.closingTitle" /></h2>
          <p className="mx-auto mt-3 max-w-2xl text-white/85">
            <AdmissionClosingLine />
          </p>
          <div className="mt-6">
            <ApplyButton large />
          </div>
          <p className="mt-6 text-sm text-white/60">Team IT Creator Studio — A product of Team IT Center</p>
        </div>
      </section>
    </>
  );
}
