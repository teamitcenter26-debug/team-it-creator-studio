import type { Metadata } from "next";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import ContactForm from "@/components/ContactForm";
import CtaSection from "@/components/CtaSection";
import type { ReactNode } from "react";
import { T } from "@/lib/language";
import { PricingOnly } from "@/components/PricingGate";
import { StudioOnly } from "@/components/StudioGate";
import { studioSectionSlugForHref } from "@/lib/studioSections";

export const metadata: Metadata = { title: "Support", description: "Support for Team IT Creator Studio: help topics for Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, pricing and accounts.", alternates: { canonical: "/support" }, openGraph: { url: "/support", type: "website", siteName: "Team IT Creator Studio", title: "Support | Team IT Creator Studio", description: "Help topics for Video Studio, Image Upscaler, Metadata Generator, Script Collection and Metadata Remover — plus a contact form.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Support | Team IT Creator Studio", description: "Help topics for Video Studio, Image Upscaler, Metadata Generator, Script Collection and Metadata Remover — plus a contact form.", images: ["/og-image.jpg"] } };

const TOPICS: { title: ReactNode; dk: string; href: string }[] = [
  { title: "Video Studio", dk: "support.topicVideoDesc", href: "/video-studio" },
  { title: "Image Upscaler", dk: "support.topicUpscaleDesc", href: "/image-upscaler" },
  { title: "Metadata Generator", dk: "support.topicMetaDesc", href: "/metadata-generator" },
  { title: "Script Collection", dk: "support.topicScriptsDesc", href: "/vector-scripts" },
  { title: "Metadata Remover", dk: "support.topicRemoverDesc", href: "/metadata-remover" },
  { title: <T k="support.topicPricingTitle" />, dk: "support.topicPricingDesc", href: "/pricing" },
  { title: <T k="support.topicAccountsTitle" />, dk: "support.topicAccountsDesc", href: "/faq" },
];

export default function SupportPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow={<T k="support.eyebrow" />} title={<T k="support.title" />} description={<T k="support.desc" />} />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((t) => {
            const card = (<article key={t.href} className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold text-navy">{t.title}</h2><p className="mt-2 text-sm text-slate-600"><T k={t.dk} /></p><Link href={t.href} className="mt-3 inline-block text-sm font-semibold text-cyan-dark hover:underline"><T k="support.learnMore" /></Link></article>);
            // Pricing topic hides while the pricing system is OFF;
            // every Studio topic hides while the Studio itself is
            // hidden (owner, 2026-12-12). Accounts/FAQ stays.
            if (t.href === "/faq") return card;
            // Per-section switches (owner, 2026-12-12 ~13:04): a
            // hidden tool's support card disappears with its page.
            const sectionSlug = studioSectionSlugForHref(t.href);
            return t.href === "/pricing"
              ? <StudioOnly key={t.href}><PricingOnly>{card}</PricingOnly></StudioOnly>
              : <StudioOnly key={t.href} section={sectionSlug}>{card}</StudioOnly>;
          })}
        </div>
        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          <div><h2 className="text-2xl font-bold text-navy"><T k="support.stillTitle" /></h2><p className="mt-3 text-slate-600"><T k="support.stillBefore" /><Link href="/faq" className="font-semibold text-cyan-dark hover:underline"><T k="support.faqLink" /></Link><T k="support.stillAfter" /></p></div>
          <ContactForm />
        </div>
      </section>
      <StudioOnly><CtaSection /></StudioOnly>
    </>
  );
}
