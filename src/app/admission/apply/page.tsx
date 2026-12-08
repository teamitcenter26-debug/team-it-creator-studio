import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import AdmissionApplyForm from "@/components/AdmissionApplyForm";
import { T } from "@/lib/language";
import { AdmissionApplyHeroLine } from "@/components/AdmissionDates";

export const metadata: Metadata = {
  title: "ভর্তির আবেদন — Microstock Contributor Training",
  description:
    "Team IT Center-এর Microstock Contributor Training-এ ভর্তির আবেদন করুন — ১৬–৩০ ডিসেম্বর ২০২৬। ভর্তি ফি এককালীন ৳৩,০০০ (bKash Personal)।",
  alternates: { canonical: "/admission/apply" },
  openGraph: {
    url: "/admission/apply",
    type: "website",
    siteName: "Team IT Creator Studio",
    title: "ভর্তির আবেদন | Microstock Contributor Training — Team IT Creator Studio",
    description:
      "Microstock Contributor Training-এ ভর্তির আবেদন করুন — ১৬–৩০ ডিসেম্বর ২০২৬। ভর্তি ফি এককালীন ৳৩,০০০ (bKash Personal)।",
    images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ভর্তির আবেদন | Microstock Contributor Training — Team IT Creator Studio",
    description:
      "Microstock Contributor Training-এ ভর্তির আবেদন করুন — ১৬–৩০ ডিসেম্বর ২০২৬। ভর্তি ফি এককালীন ৳৩,০০০ (bKash Personal)।",
    images: ["/team-it-centre-logo.jpg"],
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
              src="/team-it-centre-logo.jpg"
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
          <p className="mt-6 text-center text-sm text-slate-500">Team IT Creator Studio — A product of Team IT Center</p>
        </div>
      </section>
    </>
  );
}
