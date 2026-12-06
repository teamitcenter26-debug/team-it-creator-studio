import type { Metadata } from "next";
import Image from "next/image";
import { ADMISSION_FORM_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "ভর্তি — Microstock Contributor Training",
  description:
    "Team IT Center-এর Microstock Contributor Training-এ ভর্তি চলছে — ১৬–৩০ ডিসেম্বর ২০২৬। জানুয়ারি ২০২৭ থেকে ১৬টি অনলাইন ক্লাস। Adobe Stock, Shutterstock ও Dreamstime-এ কাজ শিখুন। ভর্তি ফি এককালীন ৳৩,০০০।",
  alternates: { canonical: "/admission" },
  openGraph: {
    url: "/admission",
    type: "website",
    siteName: "Team IT Creator Studio",
    title: "ভর্তি | Microstock Contributor Training — Team IT Creator Studio",
    description:
      "Team IT Center-এর Microstock Contributor Training-এ ভর্তি চলছে — ১৬–৩০ ডিসেম্বর ২০২৬। জানুয়ারি ২০২৭ থেকে ১৬টি অনলাইন ক্লাস, Adobe Stock, Shutterstock ও Dreamstime-এ কাজ শিখুন। ভর্তি ফি এককালীন ৳৩,০০০।",
    images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ভর্তি | Microstock Contributor Training — Team IT Creator Studio",
    description:
      "Team IT Center-এর Microstock Contributor Training-এ ভর্তি চলছে — ১৬–৩০ ডিসেম্বর ২০২৬। জানুয়ারি ২০২৭ থেকে ১৬টি অনলাইন ক্লাস। ভর্তি ফি এককালীন ৳৩,০০০।",
    images: ["/team-it-centre-logo.jpg"],
  },
};

const FACTS = [
  { label: "ভর্তি চলবে", value: "১৬–৩০ ডিসেম্বর ২০২৬" },
  { label: "ক্লাস শুরু", value: "জানুয়ারি ২০২৭" },
  { label: "মোট ক্লাস", value: "১৬টি ক্লাস" },
  { label: "ভর্তি ফি", value: "৳৩,০০০ এককালীন" },
];

const PLATFORMS = ["Adobe Stock", "Shutterstock", "Dreamstime"];

const REQUIREMENTS = [
  { title: "অনলাইন ক্লাস", text: "ঘরে বসে অনলাইনে ক্লাস করতে পারবেন।" },
  { title: "কম্পিউটার বা ল্যাপটপ আবশ্যক", text: "ক্লাস করতে একটি কম্পিউটার বা ল্যাপটপ থাকতে হবে।" },
  { title: "সব টুল ফ্রি", text: "ক্লাসের জন্য প্রয়োজনীয় সব টুল ফ্রি দেওয়া হবে।" },
];

function ApplyButton({ large = false }: { large?: boolean }) {
  return (
    <a
      href={ADMISSION_FORM_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-block rounded-lg bg-cyan font-semibold text-white shadow-lg shadow-cyan/30 transition hover:bg-cyan-dark ${
        large ? "px-8 py-4 text-lg" : "px-6 py-3 text-base"
      }`}
    >
      এখনই আবেদন করুন ↗
    </a>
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
              src="/team-it-centre-logo.jpg"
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
              অনলাইনে শিখুন, আর বিশ্বের বড় স্টক মার্কেটপ্লেসগুলোতে নিজের ডিজাইন বিক্রি করে আয় শুরু করুন।
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="rounded-full border border-white/40 px-4 py-2 text-sm font-semibold">
              ভর্তি: ১৬–৩০ ডিসেম্বর ২০২৬
            </span>
            <span className="rounded-full border border-white/40 px-4 py-2 text-sm font-semibold">
              ক্লাস শুরু: জানুয়ারি ২০২৭
            </span>
          </div>
          <ApplyButton large />
        </div>
      </section>

      {/* Key facts */}
      <section className="bg-bg">
        <div className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FACTS.map((f) => (
              <div key={f.label} className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
                <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark">{f.label}</p>
                <p className="mt-2 text-2xl font-bold text-navy">{f.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platforms */}
      <section className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark">যেখানে কাজ শিখবেন</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">তিনটি বড় মার্কেটপ্লেসে কাজ</h2>
          <p className="mt-3 text-base text-slate-600">
            এই ট্রেনিংয়ে আপনি নিচের মার্কেটপ্লেসগুলোতে কন্ট্রিবিউটর হিসেবে কাজ করা শিখবেন।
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
            <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark">ক্লাস সম্পর্কে</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">যা যা জানা দরকার</h2>
          </div>
          <div className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-3">
            {REQUIREMENTS.map((r) => (
              <div key={r.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan text-lg font-bold text-white">
                  ✓
                </span>
                <h3 className="mt-4 text-lg font-bold text-navy">{r.title}</h3>
                <p className="mt-2 text-slate-600">{r.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Payment */}
      <section className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
          <div className="bg-navy px-6 py-6 text-center text-white sm:px-10">
            <h2 className="text-2xl font-bold sm:text-3xl">ভর্তি ফি ও পেমেন্ট</h2>
            <p className="mt-2 text-white/85">ভর্তি ফি এককালীন ৳৩,০০০ — bKash Personal-এ পাঠাতে হবে।</p>
          </div>
          <div className="bg-white px-6 py-8 text-center sm:px-10">
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">bKash Personal নম্বর</p>
            <p className="mt-2 text-4xl font-bold tracking-wide text-navy">01778742446</p>
            <p className="mx-auto mt-4 max-w-xl text-slate-600">
              টাকা পাঠানোর পর ফর্মে আপনার Sender Number ও TrxID দিন। পেমেন্টের স্ক্রিনশট দেওয়ার প্রয়োজন নেই।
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
            <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark">ভর্তির ধাপ</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">যেভাবে ভর্তি হবেন</h2>
          </div>
          <ol className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
            <li className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-lg font-bold text-white">১</span>
              <div>
                <h3 className="text-lg font-bold text-navy">আবেদন ফর্মটি পূরণ করুন</h3>
                <p className="mt-1 text-slate-600">“এখনই আবেদন করুন” বোতামে ক্লিক করে অনলাইন ভর্তি ফর্মটি পূরণ করুন।</p>
              </div>
            </li>
            <li className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-lg font-bold text-white">২</span>
              <div>
                <h3 className="text-lg font-bold text-navy">bKash-এ ফি পাঠান</h3>
                <p className="mt-1 text-slate-600">
                  bKash Personal 01778742446 নম্বরে ৳৩,০০০ পাঠান এবং ফর্মে আপনার Sender Number ও TrxID দিন।
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="bg-navy text-white">
        <div className="mx-auto max-w-[1600px] px-4 py-14 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold">ভর্তি চলছে — আজই আবেদন করুন</h2>
          <p className="mx-auto mt-3 max-w-2xl text-white/85">
            ভর্তি চলবে ৩০ ডিসেম্বর ২০২৬ পর্যন্ত। ক্লাস শুরু জানুয়ারি ২০২৭ থেকে।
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
