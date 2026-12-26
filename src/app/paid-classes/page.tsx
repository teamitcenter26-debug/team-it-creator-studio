import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PaidClassList from "@/components/PaidClassList";
import { T } from "@/lib/language";
import { getSupabase, type PaidClass } from "@/lib/supabase/client";

// Speed fix (2026-12-12): regenerate at most once a minute and
// server-fetch the classes, so cards render with the page.
export const revalidate = 3600; // Vercel limit fix 2026-12-26

async function getPaidClasses(): Promise<PaidClass[] | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("paid_classes")
      .select("id, title, description, price_bdt, video_count, created_at")
      .order("created_at", { ascending: false });
    if (error || !data) return null;
    return data as PaidClass[];
  } catch {
    return null;
  }
}

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global Studio template does not append Studio
  // branding to this Centre page's search result.
  title: { absolute: "Paid Classes — Adobe Stock, Shutterstock & Dreamstime Video Courses | Team IT Center" },
  description:
    "Video classes from Team IT Center — Adobe Stock Advance, Shutterstock Advance and Dreamstime Advance. Pay with bKash and watch online from home.",
  keywords: ["paid classes", "পেইড ক্লাস", "Adobe Stock Advance", "Shutterstock Advance", "Dreamstime Advance", "video classes", "ভিডিও ক্লাস", "Team IT Center", "টিম আইটি সেন্টার", "online course", "অনলাইন কোর্স", "microstock course",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): his article's tags that
  // match these stock-market video classes. Meta only.
  "Team IT Center Bangladesh", "Digital Skills Bangladesh", "Stock Contributor", "Freelancing Bangladesh"],
  alternates: { canonical: "/paid-classes" },
  openGraph: {
    url: "/paid-classes",
    type: "website",
    siteName: "Team IT Center",
    title: "Paid Classes — Adobe Stock, Shutterstock & Dreamstime Video Courses | Team IT Center",
    description:
      "Video classes from Team IT Center — Adobe Stock Advance, Shutterstock Advance and Dreamstime Advance. Pay with bKash and watch online from home once your payment is approved.",
    images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Paid Classes — Adobe Stock, Shutterstock & Dreamstime Video Courses | Team IT Center",
    description:
      "Video classes from Team IT Center — Adobe Stock Advance, Shutterstock Advance and Dreamstime Advance. Pay with bKash and watch online from home once your payment is approved.",
    images: ["/og-image-centre.jpg"],
  },
};

export default async function PaidClassesPage() {
  const paidClasses = await getPaidClasses();
  return (
    <section className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow={<T k="classes.pageEyebrow" />}
        title={<T k="classes.pageTitle" />}
        description={<T k="classes.pageDesc" />}
      />
      <div className="mt-10">
        <PaidClassList showEmptyState initialClasses={paidClasses} />
      </div>
    </section>
  );
}
