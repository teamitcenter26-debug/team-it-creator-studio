import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CertificateLookup from "@/components/CertificateLookup";
import { T } from "@/lib/language";

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global Studio template does not append Studio
  // branding to this Centre page's search result.
  title: { absolute: "Certificate, ID Card & Registration Card — Download | Team IT Center" },
  description:
    "Download your Team IT Center certificate, ID card and student registration card — enter your registration number and mobile number; the ID card and registration card download together in one click.",
  keywords: ["certificate download", "সার্টিফিকেট", "ID card download", "আইডি কার্ড", "registration card download", "স্টুডেন্ট রেজিস্ট্রেশন কার্ড", "Team IT Center", "টিম আইটি সেন্টার", "student certificate", "registration number", "রেজিস্ট্রেশন নম্বর"],
  alternates: { canonical: "/certificate" },
  openGraph: {
    url: "/certificate",
    type: "website",
    siteName: "Team IT Center",
    title: "Certificate, ID Card & Registration Card — Download | Team IT Center",
    description:
      "Download your Team IT Center certificate, ID card and student registration card — enter your registration number and mobile number; the ID card and registration card download together in one click.",
    images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Certificate, ID Card & Registration Card — Download | Team IT Center",
    description:
      "Download your Team IT Center certificate, ID card and student registration card — enter your registration number and mobile number; the ID card and registration card download together in one click.",
    images: ["/og-image-centre.jpg"],
  },
};

export default function CertificatePage() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <SectionHeading
          eyebrow={<T k="cert.eyebrow" />}
          title={<T k="cert.title" />}
          description={<T k="cert.desc" />}
        />
      </div>
      <div className="mt-10">
        <CertificateLookup />
      </div>
      <p className="mx-auto mt-8 max-w-md text-center text-sm text-slate-500">
        <T k="cert.note" />
      </p>
    </section>
  );
}
