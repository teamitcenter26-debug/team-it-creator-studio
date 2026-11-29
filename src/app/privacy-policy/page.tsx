import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "Privacy Policy", description: "Privacy Policy for Team IT Creator Studio: what information this public website collects, how it is used, and your choices.", openGraph: { title: "Privacy Policy | Team IT Creator Studio", description: "How we handle information on this site." } };

export default function PrivacyPolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="Privacy Policy" description="Last updated: 29 November 2026. Team IT Creator Studio is a product of Team IT Center." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. What this website collects</h2><p className="mt-2">This is a public information website (Phase 1). It has no accounts, no sign-in and no payment. We do not collect account data because there are no accounts. The contact and support forms on this site are demonstrations in Phase 1 and send nothing.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. What we may collect later</h2><p className="mt-2">When accounts, payment or AI features are added in a later phase, this policy will be updated before that data is collected, and we will explain what is collected, why, and how long it is kept.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. Cookies and analytics</h2><p className="mt-2">See the <a className="font-semibold text-cyan-dark hover:underline" href="/cookie-policy">Cookie Policy</a>. We do not use advertising cookies in Phase 1.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. Children</h2><p className="mt-2">This site is not directed at children under 18, and we do not knowingly collect data from them.</p></section>
        <section><h2 className="text-xl font-bold text-navy">5. Contact</h2><p className="mt-2">Questions about this policy: use the <a className="font-semibold text-cyan-dark hover:underline" href="/contact">Contact page</a>.</p></section>
      </div>
    </section>
  );
}
