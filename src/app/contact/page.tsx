import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ContactForm from "@/components/ContactForm";
import CtaSection from "@/components/CtaSection";
import { CONTACT_PHONES, DIRECTOR_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Contact Us", description: "Contact Team IT Creator Studio — a product of Team IT Center. Reach the team for questions about the Studio, pricing and support.", alternates: { canonical: "/contact" }, openGraph: { url: "/contact", type: "website", siteName: "Team IT Creator Studio", title: "Contact Us | Team IT Creator Studio", description: "Reach the Team IT Creator Studio team with questions about the Studio, pricing and support.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Contact Us | Team IT Creator Studio", description: "Reach the Team IT Creator Studio team with questions about the Studio, pricing and support.", images: ["/team-it-centre-logo.jpg"] } };

export default function ContactPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Contact" title="Contact us" description="Questions about the Studio, a product, or the plans? Send a message — or visit the Support page for help topics." />
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold text-navy">Team IT Center</h2>
            <p className="mt-3 text-slate-600">Team IT Creator Studio is a product of Team IT Center, a freelancing training center in Bangladesh.</p>
            <p className="mt-3 text-sm text-slate-600"><strong>{DIRECTOR_NAME}</strong><br />Director</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-600"><li><strong>Phone:</strong> {CONTACT_PHONES.map((p, i) => (<span key={p}>{i > 0 ? ", " : ""}<a className="font-semibold text-cyan-dark hover:underline" href={`tel:${p}`}>{p}</a></span>))}</li><li><strong>Address:</strong> Habiganj, Bangladesh</li><li><strong>Website:</strong> teamitcenter.org</li><li><strong>Support:</strong> see the <a className="font-semibold text-cyan-dark hover:underline" href="/support">Support page</a></li></ul>
            <p className="mt-6 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600">We aim to reply to genuine enquiries as soon as we can. There is no live support chat yet — send a message with the form and we will get back to you.</p>
          </div>
          <ContactForm />
        </div>
      </section>
      <CtaSection />
    </>
  );
}
