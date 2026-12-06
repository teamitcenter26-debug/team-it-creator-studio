import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CertificateLookup from "@/components/CertificateLookup";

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
          eyebrow="Certificate"
          title="Download your certificate"
          description="Enter the registration number the owner gave you, and your certificate file will download."
        />
      </div>
      <div className="mt-10">
        <CertificateLookup />
      </div>
      <p className="mx-auto mt-8 max-w-md text-center text-sm text-slate-500">
        Your registration number is on the certificate notice from Team IT Center. If the number does not work, contact the centre.
      </p>
    </section>
  );
}
