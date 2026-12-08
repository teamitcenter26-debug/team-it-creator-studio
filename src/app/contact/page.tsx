import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ContactForm from "@/components/ContactForm";
import CtaSection from "@/components/CtaSection";
import { T } from "@/lib/language";
import { CONTACT_PHONES, DIRECTOR_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Contact Us", description: "Contact Team IT Creator Studio — a product of Team IT Center. Reach the team for questions about the Studio, pricing and support.", alternates: { canonical: "/contact" }, openGraph: { url: "/contact", type: "website", siteName: "Team IT Creator Studio", title: "Contact Us | Team IT Creator Studio", description: "Reach the Team IT Creator Studio team with questions about the Studio, pricing and support.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Contact Us | Team IT Creator Studio", description: "Reach the Team IT Creator Studio team with questions about the Studio, pricing and support.", images: ["/team-it-centre-logo.jpg"] } };

export default function ContactPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow={<T k="contact.eyebrow" />} title={<T k="contact.title" />} description={<T k="contact.desc" />} />
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold text-navy">Team IT Center</h2>
            <p className="mt-3 text-slate-600"><T k="contact.orgDesc" /></p>
            <p className="mt-3 text-sm text-slate-600"><strong>{DIRECTOR_NAME}</strong><br /><T k="contact.directorLabel" /></p>
            <ul className="mt-4 space-y-2 text-sm text-slate-600"><li><strong><T k="contact.phoneLabel" /></strong> {CONTACT_PHONES.map((p, i) => (<span key={p}>{i > 0 ? ", " : ""}<a className="font-semibold text-cyan-dark hover:underline" href={`tel:${p}`}>{p}</a></span>))}</li><li><strong><T k="contact.addressLabel" /></strong> <T k="contact.addressValue" /></li><li><strong><T k="contact.websiteLabel" /></strong> teamitcenter.org</li><li><strong><T k="contact.supportLabel" /></strong> <T k="contact.supportBefore" /><a className="font-semibold text-cyan-dark hover:underline" href="/support"><T k="contact.supportLink" /></a></li></ul>
            <p className="mt-6 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600"><T k="contact.replyNote" /></p>
          </div>
          <ContactForm />
        </div>
      </section>
      <CtaSection />
    </>
  );
}
