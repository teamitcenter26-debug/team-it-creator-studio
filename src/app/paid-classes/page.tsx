import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PaidClassList from "@/components/PaidClassList";

export const metadata: Metadata = {
  title: "Paid Classes | Team IT Creator Studio",
  description:
    "Video classes from Team IT Center — pay with bKash and watch online from home once your payment is approved. Every class stays locked until approval.",
  alternates: { canonical: "/paid-classes" },
  openGraph: {
    url: "/paid-classes",
    type: "website",
    siteName: "Team IT Creator Studio",
    title: "Paid Classes | Team IT Creator Studio",
    description:
      "Video classes from Team IT Center — pay with bKash and watch online from home once your payment is approved.",
    images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Paid Classes | Team IT Creator Studio",
    description:
      "Video classes from Team IT Center — pay with bKash and watch online from home once your payment is approved.",
    images: ["/team-it-centre-logo.jpg"],
  },
};

export default function PaidClassesPage() {
  return (
    <section className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Paid Classes"
        title="Video classes from Team IT Center"
        description="Choose a class, pay with bKash, and watch online from home once the owner approves your payment. Every class stays locked until then."
      />
      <div className="mt-10">
        <PaidClassList showEmptyState />
      </div>
    </section>
  );
}
