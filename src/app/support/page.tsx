import type { Metadata } from "next";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import ContactForm from "@/components/ContactForm";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Support", description: "Support for Team IT Creator Studio: help topics for Video Studio, Image Upscaler, Metadata Generator, Vector Scripts, pricing and accounts.", openGraph: { title: "Support | Team IT Creator Studio", description: "Help topics and contact form." } };

const TOPICS = [
  { t: "Video Studio", d: "How motion video previews work, and what arrives in a later phase.", href: "/video-studio" },
  { t: "Image Upscaler", d: "The Windows desktop app, system notes, and why there is no download yet.", href: "/image-upscaler" },
  { t: "Metadata Generator", d: "Four marketplaces, and what the IP Risk Checker can and cannot do.", href: "/metadata-generator" },
  { t: "Vector Scripts", d: "Viewing and copying Illustrator scripts, and running them safely.", href: "/vector-scripts" },
  { t: "Pricing and plans", d: "Proposed BDT pricing and what each plan includes.", href: "/pricing" },
  { t: "Accounts and payment", d: "Accounts and payment are not part of Phase 1. They open in a later phase.", href: "/faq" },
];

export default function SupportPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Support" title="How can we help?" description="Browse help topics, check the FAQ, or send a message. Phase 1 has no live chat — the form below is a demonstration." />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((t) => (<article key={t.t} className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold text-navy">{t.t}</h2><p className="mt-2 text-sm text-slate-600">{t.d}</p><Link href={t.href} className="mt-3 inline-block text-sm font-semibold text-cyan-dark hover:underline">Learn more →</Link></article>))}
        </div>
        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          <div><h2 className="text-2xl font-bold text-navy">Still need help?</h2><p className="mt-3 text-slate-600">Check the <Link href="/faq" className="font-semibold text-cyan-dark hover:underline">FAQ</Link> first — it answers the most common questions. If that does not help, use the form.</p></div>
          <ContactForm />
        </div>
      </section>
      <CtaSection />
    </>
  );
}
