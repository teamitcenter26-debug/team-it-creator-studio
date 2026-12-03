import type { Metadata } from "next";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import ContactForm from "@/components/ContactForm";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Support", description: "Support for Team IT Creator Studio: help topics for Video Studio, Image Upscaler, Metadata Generator, Script Collection, All Stock Tracker, Remove Background, pricing and accounts.", alternates: { canonical: "/support" }, openGraph: { url: "/support", type: "website", siteName: "Team IT Creator Studio", title: "Support | Team IT Creator Studio", description: "Help topics for Video Studio, Image Upscaler, Metadata Generator, Script Collection, All Stock Tracker and Remove Background — plus a contact form.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Support | Team IT Creator Studio", description: "Help topics for Video Studio, Image Upscaler, Metadata Generator, Script Collection, All Stock Tracker and Remove Background — plus a contact form.", images: ["/team-it-centre-logo.jpg"] } };

const TOPICS = [
  { t: "Video Studio", d: "How motion video previews work.", href: "/video-studio" },
  { t: "Image Upscaler", d: "The Windows desktop app (version 1.0.8) and system notes.", href: "/image-upscaler" },
  { t: "Metadata Generator", d: "Four marketplaces, and what the IP Risk Checker can and cannot do.", href: "/metadata-generator" },
  { t: "Script Collection", d: "Viewing and copying Vector and Photoshop scripts, and running them safely.", href: "/vector-scripts" },
  { t: "All Stock Tracker", d: "Adobe Stock and Shutterstock trackers in one place.", href: "/all-stock-tracker" },
  { t: "Remove Background", d: "Remove the background from any image and download the result at 4x. Paid plans only.", href: "/remove-background" },
  { t: "Pricing and plans", d: "BDT pricing and what each plan includes.", href: "/pricing" },
  { t: "Accounts and payment", d: "Accounts and payment are live — sign up, choose a plan and pay with bKash.", href: "/faq" },
];

export default function SupportPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Support" title="How can we help?" description="Browse help topics, check the FAQ, or send a message. There is no live chat yet — the form below sends your message to the team." />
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
