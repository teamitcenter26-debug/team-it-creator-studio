import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "Terms and Conditions", description: "Terms and Conditions for using the Team IT Creator Studio website and its products.", alternates: { canonical: "/terms" }, openGraph: { url: "/terms", type: "website", siteName: "Team IT Creator Studio", title: "Terms and Conditions | Team IT Creator Studio", description: "The rules for using this site." } };

export default function TermsPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="Terms and Conditions" description="Last updated: 2 December 2026. Team IT Creator Studio is a product of Team IT Center." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. The service</h2><p className="mt-2">Team IT Creator Studio provides creator tools: AI Motion Video Studio, Windows AI Image Upscaler (desktop app), Stock Metadata Generator, the Script Collection, All Stock Tracker, Remove Background, Event Calendar and Prompt Engineering. Accounts, payment and working AI tools are live on this website.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. Acceptable use</h2><p className="mt-2">Use the site lawfully. Do not submit, upload or create content that infringes anyone&apos;s intellectual property, or that is unlawful, deceptive or harmful. Do not try to access another person&apos;s account or data, bypass plan limits or quotas, or probe, attack or disrupt the site.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. Your content and your rights</h2><p className="mt-2">You keep the rights to your own work. You are responsible for having the right to use, sell or submit anything you create with these tools — including checking trademarks, logos, people, brands and protected characters. See the <a className="font-semibold text-cyan-dark hover:underline" href="/ai-disclaimer">AI Disclaimer</a> and the <a className="font-semibold text-cyan-dark hover:underline" href="/copyright-ip">Copyright &amp; IP Policy</a>.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. Pricing</h2><p className="mt-2">Prices shown on this site may change at any time. See <a className="font-semibold text-cyan-dark hover:underline" href="/pricing">Pricing</a> and the <a className="font-semibold text-cyan-dark hover:underline" href="/refund-policy">Refund Policy</a>.</p></section>
        <section><h2 className="text-xl font-bold text-navy">5. Availability and changes</h2><p className="mt-2">We may change, pause or remove parts of the site as the product develops. We aim to keep the site available, but we do not guarantee uninterrupted access.</p></section>
        <section><h2 className="text-xl font-bold text-navy">6. Liability</h2><p className="mt-2">The site and its previews are provided &quot;as is&quot;. To the extent permitted by law, we are not liable for losses from using demo previews, generated suggestions, or decisions made by stock marketplaces about your files.</p></section>
      </div>
    </section>
  );
}
