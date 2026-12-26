import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/lib/language";
import { SITE_URL } from "@/lib/site";
import { getStudioSectionOpenServer } from "@/lib/studioToggleServer";
import { StudioGate } from "@/components/StudioGate";
import SectionHeading from "@/components/SectionHeading";
import { AdsterraBanner728 } from "@/components/AdsterraAds";

/**
 * Free Design Download license (owner, voice call 2026-12-12
 * ~16:45): the owner's own license for the design library —
 * free personal and commercial use after downloading from this
 * site; no resale/redistribution of the file itself, no
 * authorship claims, no trademark registration. Team IT Center
 * keeps the copyright.
 */

export const metadata: Metadata = {
  title: "Free Design Download License — Team IT Center",
  description:
    "The Team IT Center Free Design Download license: free personal and commercial use of our poster and greeting designs, with clear limits — no resale or redistribution of the files, no trademark registration.",
  alternates: { canonical: "/free-design-downloads/license" },
  openGraph: {
    title: "Free Design Download License | Team IT Center",
    description:
      "Free personal and commercial use of Team IT Center designs under our own license — what you may and may not do.",
    url: `${SITE_URL}/free-design-downloads/license`,
    type: "website",
    siteName: "Team IT Creator Studio",
  },
};

/** Hourly refresh so the server-read section switch below
 *  stays current, like the category/detail pages. */
export const revalidate = 86400; // Vercel limit fix 2026-12-26

export default async function DesignLicensePage() {
  // Server-read section switch (AdSense low-value fix,
  // 2026-12-23): the license text renders into the server HTML
  // while the section is open.
  const sectionOpen = await getStudioSectionOpenServer("free-design-download");
  return (
    <StudioGate section="free-design-download" initialAccess={sectionOpen}>
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <SectionHeading
          align="left"
          eyebrow={<T k="designs.eyebrow" />}
          title={<T k="designs.licenseTitle" />}
          description={<T k="designs.licenseIntro" />}
        />

        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-navy">
            <T k="designs.licenseAllowTitle" />
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
            <li><T k="designs.licenseAllow1" /></li>
            <li><T k="designs.licenseAllow2" /></li>
            <li><T k="designs.licenseAllow3" /></li>
          </ul>

          <h2 className="mt-8 text-lg font-bold text-navy">
            <T k="designs.licenseDenyTitle" />
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
            <li><T k="designs.licenseDeny1" /></li>
            <li><T k="designs.licenseDeny2" /></li>
            <li><T k="designs.licenseDeny3" /></li>
          </ul>

          <h2 className="mt-8 text-lg font-bold text-navy">
            <T k="designs.licenseOwnTitle" />
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            <T k="designs.licenseOwnText" />
          </p>
        </div>
        <AdsterraBanner728 className="mt-10" />

        <p className="mt-8">
          <Link href="/free-design-downloads" className="text-sm font-medium text-cyan hover:underline">
            ← <T k="designs.backToList" />
          </Link>
        </p>
      </section>
    </StudioGate>
  );
}
