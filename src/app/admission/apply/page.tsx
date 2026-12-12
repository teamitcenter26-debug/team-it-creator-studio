import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import AdmissionApplyForm from "@/components/AdmissionApplyForm";
import OnlineAdmissionStatusCheck from "@/components/OnlineAdmissionStatusCheck";
import { T } from "@/lib/language";
import { AdmissionApplyHeroLine } from "@/components/AdmissionDates";

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global Studio template does not append Studio
  // branding to this Centre page's search result.
  title: { absolute: "ভর্তির আবেদন — Microstock Contributor Training | Team IT Center" },
  description:
    "Team IT Center-এর Microstock Contributor Training-এ ভর্তির আবেদন করুন — ১৬–৩০ ডিসেম্বর ২০২৬। ভর্তি ফি এককালীন ৳৩,০০০ (bKash Personal)।",
  keywords: ["ভর্তির আবেদন", "admission apply", "Microstock Contributor Training", "মাইক্রোস্টক", "Adobe Stock", "Shutterstock", "Dreamstime", "Team IT Center", "টিম আইটি সেন্টার", "অনলাইন ভর্তি", "online admission",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): his article's tags that
  // match this course (contributor training + digital skills). Meta only.
  "Team IT Center Bangladesh", "Digital Skills Bangladesh", "Stock Contributor", "Freelancing Bangladesh", "Metadata Generator"],
  alternates: { canonical: "/admission/apply" },
  openGraph: {
    url: "/admission/apply",
    type: "website",
    siteName: "Team IT Center",
    title: "ভর্তির আবেদন | Microstock Contributor Training — Team IT Center",
    description:
      "Microstock Contributor Training-এ ভর্তির আবেদন করুন — ১৬–৩০ ডিসেম্বর ২০২৬। ভর্তি ফি এককালীন ৳৩,০০০ (bKash Personal)।",
    images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ভর্তির আবেদন | Microstock Contributor Training — Team IT Center",
    description:
      "Microstock Contributor Training-এ ভর্তির আবেদন করুন — ১৬–৩০ ডিসেম্বর ২০২৬। ভর্তি ফি এককালীন ৳৩,০০০ (bKash Personal)।",
    images: ["/og-image-centre.jpg"],
  },
};

export default function AdmissionApplyPage() {
  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-br from-navy via-navy to-indigo text-white">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center gap-6 px-4 py-14 text-center sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-white p-2 shadow-xl">
            <Image
              src="/team-it-centre-logo.webp"
              alt="Team IT Center"
              width={80}
              height={80}
              className="h-16 w-16 rounded-xl sm:h-20 sm:w-20"
              priority
            />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-cyan">Team IT Center</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl"><T k="admission.applyPageTitle" /></h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-white/85">
              <AdmissionApplyHeroLine />
            </p>
          </div>
          <Link href="/admission" className="rounded-full border border-white/40 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            <T k="admission.backToAdmission" />
          </Link>
        </div>
      </section>

      {/* Form */}
      <section className="bg-bg">
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
          <AdmissionApplyForm />
          {/* Status check + Send Back edit (owner, 2026-12-11):
              mobile + email, no login needed. */}
          <OnlineAdmissionStatusCheck />
          <p className="mt-6 text-center text-sm text-slate-500">Team IT Creator Studio — A product of Team IT Center</p>
        </div>
      </section>
    </>
  );
}
