import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CertificateLookup from "@/components/CertificateLookup";
import { T } from "@/lib/language";

export const metadata: Metadata = {
  title: "Certificate | Team IT Creator Studio",
  description:
    "Download your Team IT Center certificate — enter your registration number and download your certificate file.",
  alternates: { canonical: "/certificate" },
  openGraph: {
    url: "/certificate",
    type: "website",
    siteName: "Team IT Creator Studio",
    title: "Certificate | Team IT Creator Studio",
    description:
      "Download your Team IT Center certificate — enter your registration number and download your certificate file.",
    images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Certificate | Team IT Creator Studio",
    description:
      "Download your Team IT Center certificate — enter your registration number and download your certificate file.",
    images: ["/team-it-centre-logo.jpg"],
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
