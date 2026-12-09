import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import CtaSection from "@/components/CtaSection";
import CsvgenBox from "@/components/CsvgenBox";
import StockMarketBox from "@/components/StockMarketBox";
import { T } from "@/lib/language";

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global Studio template does not append Studio
  // branding to this Centre page's search result.
  title: { absolute: "About Team IT Center — Freelancing Training Center in Bangladesh" },
  description: "About Team IT Center — a freelancing training center in Bangladesh, and the home of Team IT Creator Studio. Built by teachers, for creators.",
  keywords: ["Team IT Center", "টিম আইটি সেন্টার", "about Team IT Center", "freelancing training center Bangladesh", "ফ্রিল্যান্সিং ট্রেনিং সেন্টার", "Team IT Creator Studio", "Habiganj", "হবিগঞ্জ", "Nabiganj", "নবীগঞ্জ"],
  alternates: { canonical: "/about" },
  openGraph: { url: "/about", type: "website", siteName: "Team IT Center", title: "About Team IT Center — Freelancing Training Center in Bangladesh", description: "Team IT Center is a freelancing training center in Bangladesh, and the home of Team IT Creator Studio — built by teachers, for creators.", images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }] },
  twitter: { card: "summary_large_image", title: "About Team IT Center — Freelancing Training Center in Bangladesh", description: "Team IT Center is a freelancing training center in Bangladesh, and the home of Team IT Creator Studio — built by teachers, for creators.", images: ["/og-image-centre.jpg"] } };

export default function AboutPage() {
  return (
    <>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow={<T k="about.eyebrow" />} title={<T k="about.title" />} description={<T k="about.desc" />} />
        {/* Team IT Center — parent institution (owner, voice call 2026-12-08 ~20:35) */}
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-4">
            <Image src="/team-it-centre-logo.jpg" alt="Team IT Center" width={64} height={64} className="h-16 w-16 shrink-0 rounded-full object-cover" />
            <div>
              <h2 className="text-2xl font-bold text-navy"><T k="about.centreTitle" /></h2>
              <p className="mt-1 text-slate-600"><T k="about.centreIntro" /></p>
              <p className="mt-1 font-semibold text-cyan-dark"><T k="about.centreMotto" /></p>
            </div>
          </div>
          <dl className="mt-6 space-y-2 text-slate-600">
            <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-navy"><T k="about.centreAddressLabel" /></dt><dd><T k="about.centreAddress" /></dd></div>
            <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-navy"><T k="about.centrePhoneLabel" /></dt><dd><a href="tel:+8801618422240" className="hover:underline">01618-422240</a>{", "}<a href="tel:+8801778742446" className="hover:underline">+8801778742446</a></dd></div>
            <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-navy"><T k="about.centreEmailLabel" /></dt><dd><a href="mailto:teamitcenter26@gmail.com" className="hover:underline">teamitcenter26@gmail.com</a></dd></div>
            <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-navy"><T k="about.centreWebsiteLabel" /></dt><dd><a href="https://teamitcenter.com" target="_blank" rel="noreferrer" className="hover:underline">teamitcenter.com</a></dd></div>
          </dl>
          <h3 className="mt-6 text-lg font-bold text-navy"><T k="about.centreCoursesTitle" /></h3>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-slate-600">
            <li><T k="about.centreCourse1" /></li>
            <li><T k="about.centreCourse2" /></li>
            <li><T k="about.centreCourse3" /></li>
            <li><T k="about.centreCourse4" /></li>
            <li><T k="about.centreCourse5" /></li>
            <li><T k="about.centreCourse6" /></li>
          </ul>
          <h3 className="mt-6 text-lg font-bold text-navy"><T k="about.centreMissionTitle" /></h3>
          <p className="mt-2 text-slate-600"><T k="about.centreMission" /></p>
          <h3 className="mt-6 text-lg font-bold text-navy"><T k="about.centreAdmissionsTitle" /></h3>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href="/admission" className="inline-block rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark"><T k="about.centreOnlineAdmission" /></Link>
            <Link href="/offline-admission" className="inline-block rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark"><T k="about.centreOfflineAdmission" /></Link>
          </div>
        </div>
        {/* CSB Gen Pro + All Stock Market (owner, voice call
            2026-12-09 ~16:19): the two external-link boxes sit
            side by side in this one middle place on the About
            page — between the Team IT Center card above and the
            Studio text below — and nowhere else on the public
            site. Each box keeps its own top margin, so the row
            starts at the same place the single box did. */}
        <div className="grid gap-6 md:grid-cols-2">
          <CsvgenBox />
          <StockMarketBox />
        </div>
        <div className="mt-8 space-y-4 text-slate-600 leading-relaxed">
          <p><T k="about.p1" /></p>
          <p><T k="about.p2" /></p>
          <h2 className="pt-4 text-2xl font-bold text-navy"><T k="about.believeTitle" /></h2>
          <ul className="list-disc space-y-2 pl-6"><li><T k="about.believe1" /></li><li><T k="about.believe2" /></li><li><T k="about.believe3" /></li></ul>
          <h2 className="pt-4 text-2xl font-bold text-navy"><T k="about.productsTitle" /></h2>
          <p><T k="about.productsList" /></p>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
