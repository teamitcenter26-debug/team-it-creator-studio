import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "About Us", description: "About Team IT Creator Studio — a creator toolkit from Team IT Center, built for stock contributors and designers.", alternates: { canonical: "/about" }, openGraph: { url: "/about", type: "website", siteName: "Team IT Creator Studio", title: "About Us | Team IT Creator Studio", description: "Team IT Creator Studio is a creator toolkit from Team IT Center, built for stock contributors and designers.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "About Us | Team IT Creator Studio", description: "Team IT Creator Studio is a creator toolkit from Team IT Center, built for stock contributors and designers.", images: ["/team-it-centre-logo.jpg"] } };

export default function AboutPage() {
  return (
    <>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="About Us" title="Built by teachers, for creators" description="Team IT Creator Studio is a product of Team IT Center — a freelancing training center in Bangladesh." />
        <div className="mt-8 space-y-4 text-slate-600 leading-relaxed">
          <p>We saw our students spend hours on repetitive work: writing titles and keywords for stock sites, upscaling images one by one, and repeating the same steps in Adobe Illustrator. The Studio exists to make that work faster — without pretending a tool can replace a creator&apos;s judgement.</p>
          <p>That is why every product in the Studio is honest about what it does. Previews are labelled as demonstrations, the IP Risk Checker is a warning aid — never a guarantee — and pricing is shown clearly, with payment now open.</p>
          <h2 className="pt-4 text-2xl font-bold text-navy">What we believe</h2>
          <ul className="list-disc space-y-2 pl-6"><li>Creators stay in control of their work and their rights.</li><li>Tools should be simple, fast and light — even on an 8 GB computer.</li><li>Clear warnings beat false promises, especially around intellectual property.</li></ul>
          <h2 className="pt-4 text-2xl font-bold text-navy">The eight products</h2>
          <p>Video Studio, Image Upscaler (desktop app), Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, the Script Collection, All Stock Tracker, Remove Background, the Event Calendar, and Prompt Engineering.</p>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
