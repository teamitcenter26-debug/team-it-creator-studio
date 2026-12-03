import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "Privacy Policy", description: "Privacy Policy for Team IT Creator Studio: what information this site collects (account, payment and contact-form details), how it is used, and your choices. Your own API keys stay in your browser.", alternates: { canonical: "/privacy-policy" }, openGraph: { url: "/privacy-policy", type: "website", siteName: "Team IT Creator Studio", title: "Privacy Policy | Team IT Creator Studio", description: "What this site collects, how it is used, and your choices — your own API keys stay in your browser.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Privacy Policy | Team IT Creator Studio", description: "What this site collects, how it is used, and your choices — your own API keys stay in your browser.", images: ["/team-it-centre-logo.jpg"] } };

export default function PrivacyPolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="Privacy Policy" description="Last updated: 2 December 2026. Team IT Creator Studio is a product of Team IT Center." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. What this website collects</h2><p className="mt-2">This website has accounts, sign-in and payment. We collect the account data you provide when you sign up and pay (for example, your email address, bKash number and transaction ID) and use it only to run your account and activate your plan. Messages you send with the contact and support forms (your name, email address and message) are delivered to the team so we can read and reply. Your own API keys stay in your browser and are never sent to our server.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. What we may collect later</h2><p className="mt-2">If new kinds of data are collected in future, this policy will be updated before that data is collected, and we will explain what is collected, why, and how long it is kept.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. Cookies and analytics</h2><p className="mt-2">See the <a className="font-semibold text-cyan-dark hover:underline" href="/cookie-policy">Cookie Policy</a>. We do not use advertising cookies.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. Children</h2><p className="mt-2">This site is not directed at children under 18, and we do not knowingly collect data from them.</p></section>
        <section><h2 className="text-xl font-bold text-navy">5. Contact</h2><p className="mt-2">Questions about this policy: use the <a className="font-semibold text-cyan-dark hover:underline" href="/contact">Contact page</a>.</p></section>
      </div>
    </section>
  );
}
