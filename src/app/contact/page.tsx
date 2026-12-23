import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ContactForm from "@/components/ContactForm";
import CtaSection from "@/components/CtaSection";
import { T } from "@/lib/language";
import { CONTACT_EMAIL, CONTACT_PHONES, DIRECTOR_NAME } from "@/lib/site";

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global Studio template does not append Studio
  // branding to this Centre page's search result.
  title: { absolute: "Contact Team IT Center — Habiganj, Bangladesh" },
  description: "Contact Team IT Center — Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj, Bangladesh. Phone +8801618422240, +8801778742446. Email teamitcenter26@gmail.com.",
  keywords: ["contact Team IT Center", "Team IT Center phone", "টিম আইটি সেন্টার যোগাযোগ", "Habiganj", "হবিগঞ্জ", "Nabiganj", "নবীগঞ্জ", "Aushkandi Bazar", "teamitcenter.com",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): brand + focus keyword only —
  // a contact page carries no course/tool tags. Meta only.
  "Team IT Center", "Team IT Center Bangladesh"],
  alternates: { canonical: "/contact" },
  openGraph: { url: "/contact", type: "website", siteName: "Team IT Center", title: "Contact Team IT Center — Habiganj, Bangladesh", description: "Contact Team IT Center — Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj, Bangladesh. Phone +8801618422240, +8801778742446. Email teamitcenter26@gmail.com.", images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }] },
  twitter: { card: "summary_large_image", title: "Contact Team IT Center — Habiganj, Bangladesh", description: "Contact Team IT Center — Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj, Bangladesh. Phone +8801618422240, +8801778742446. Email teamitcenter26@gmail.com.", images: ["/og-image-centre.jpg"] } };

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
            <ul className="mt-4 space-y-2 text-sm text-slate-600"><li><strong><T k="contact.phoneLabel" /></strong> {CONTACT_PHONES.map((p, i) => (<span key={p}>{i > 0 ? ", " : ""}<a className="font-semibold text-cyan-dark hover:underline" href={`tel:${p}`}>{p}</a></span>))}</li><li><strong><T k="contact.emailLabel" /></strong> <a className="font-semibold text-cyan-dark hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li><li><strong><T k="contact.addressLabel" /></strong> <T k="contact.addressValue" /></li><li><strong><T k="contact.coursesLabel" /></strong> <T k="contact.coursesValue" /></li><li><strong><T k="contact.websiteLabel" /></strong> <a className="font-semibold text-cyan-dark hover:underline" href="https://teamitcenter.com">teamitcenter.com</a></li><li><strong><T k="contact.supportLabel" /></strong> <T k="contact.supportBefore" /><a className="font-semibold text-cyan-dark hover:underline" href="/support"><T k="contact.supportLink" /></a></li></ul>
            <p className="mt-6 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600"><T k="contact.replyNote" /></p>
          </div>
          <ContactForm />
        </div>
      </section>
      <CtaSection />
    </>
  );
}
