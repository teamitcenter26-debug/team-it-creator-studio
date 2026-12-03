import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "Copyright & Intellectual Property Policy", description: "Copyright & Intellectual Property Policy for Team IT Creator Studio: respect creators' rights, keep the rights to your own work, and how to report infringement.", alternates: { canonical: "/copyright-ip" }, openGraph: { url: "/copyright-ip", type: "website", siteName: "Team IT Creator Studio", title: "Copyright & IP Policy | Team IT Creator Studio", description: "Respect creators' rights, keep the rights to your own work, and how to report infringement.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Copyright & IP Policy | Team IT Creator Studio", description: "Respect creators' rights, keep the rights to your own work, and how to report infringement.", images: ["/team-it-centre-logo.jpg"] } };

export default function CopyrightIpPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="Copyright &amp; Intellectual Property Policy" description="Last updated: 2 December 2026." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. Respect creators&apos; rights</h2><p className="mt-2">Team IT Creator Studio respects copyright, trademarks and other intellectual property rights. Do not use the Studio to copy, reproduce or sell work you do not have the right to use — including trademarked logos, brand marks, protected characters, and work owned by others.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. Your own work</h2><p className="mt-2">You keep the rights to work you create. By using the Studio you confirm you have the rights needed for anything you create, submit or sell with it.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. Our content</h2><p className="mt-2">The text, design and branding of this website belong to Team IT Creator Studio / Team IT Center unless stated otherwise. Do not copy or reuse them without permission. The scripts in the Script Collection — Vector scripts and Photoshop scripts — are provided for your own use in Adobe Illustrator or Photoshop, as each script&apos;s category says; do not resell the scripts themselves as your own product.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. Reporting infringement</h2><p className="mt-2">If you believe content on this site infringes your rights, contact us via the <a className="font-semibold text-cyan-dark hover:underline" href="/contact">Contact page</a> with: (a) what the content is and where it appears, (b) proof of your rights, and (c) your contact details. We will review genuine reports promptly.</p></section>
        <section><h2 className="text-xl font-bold text-navy">5. IP Risk Checker</h2><p className="mt-2">The IP Risk Checker is a warning aid only. See the <a className="font-semibold text-cyan-dark hover:underline" href="/ai-disclaimer">AI Disclaimer</a> — it never implies IP clearance or stock acceptance.</p></section>
      </div>
    </section>
  );
}
