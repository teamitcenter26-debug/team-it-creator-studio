import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import { T } from "@/lib/language";

export const metadata: Metadata = { title: "Cookie Policy", description: "Cookie Policy for Team IT Creator Studio: the site uses only strictly necessary cookies and local storage to work — no advertising cookies, and no cookie data is sold.", alternates: { canonical: "/cookie-policy" }, openGraph: { url: "/cookie-policy", type: "website", siteName: "Team IT Creator Studio", title: "Cookie Policy | Team IT Creator Studio", description: "Only strictly necessary cookies and local storage — no advertising cookies, and no cookie data is sold.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Cookie Policy | Team IT Creator Studio", description: "Only strictly necessary cookies and local storage — no advertising cookies, and no cookie data is sold.", images: ["/team-it-centre-logo.jpg"] } };

export default function CookiePolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow={<T k="legal.eyebrow" />} title={<T k="legal.cookie.title" />} description={<T k="legal.cookie.desc" />} />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.cookie.s1" /></h2><p className="mt-2"><T k="legal.cookie.s1p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.cookie.s2" /></h2><p className="mt-2"><T k="legal.cookie.s2p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.cookie.s3" /></h2><p className="mt-2"><T k="legal.cookie.s3p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.cookie.s4" /></h2><p className="mt-2"><T k="legal.cookie.s4a" /><a className="font-semibold text-cyan-dark hover:underline" href="/privacy-policy"><T k="legal.cookie.s4link" /></a><T k="legal.cookie.s4b" /></p></section>
      </div>
    </section>
  );
}
