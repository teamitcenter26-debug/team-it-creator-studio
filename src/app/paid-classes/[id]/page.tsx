import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import PaidClassWatch from "@/components/PaidClassWatch";

type Props = { params: { id: string } };

const GENERIC_TITLE = "Paid Class | Team IT Creator Studio";
const GENERIC_DESCRIPTION =
  "Video class from Team IT Center — pay with bKash and watch online from home once your payment is approved.";

/**
 * Paid class watch page — /paid-classes/[id].
 * Full SEO (owner, 2026-12-06 ~13:40, same pattern as /admission):
 * the title and description come from the class itself when it
 * exists; otherwise the generic class text is used — nothing is
 * invented. The page itself is the client PaidClassWatch component
 * (sign-in check, bKash payment form, video players).
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const canonical = `/paid-classes/${params.id}`;
  let title = GENERIC_TITLE;
  let description = GENERIC_DESCRIPTION;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const supabase = createClient(url, key);
      const { data } = await supabase
        .from("paid_classes")
        .select("title, description, price_bdt")
        .eq("id", params.id)
        .maybeSingle();
      if (data) {
        title = `${data.title} — Paid Class | Team IT Creator Studio`;
        description = data.description
          ? `${data.description} Price ৳${Number(data.price_bdt || 0).toLocaleString("en-US")}. Pay with bKash and watch online from home once your payment is approved.`
          : `${data.title} — video class from Team IT Center. Price ৳${Number(data.price_bdt || 0).toLocaleString("en-US")}. Pay with bKash and watch online from home once your payment is approved.`;
      }
    } catch {
      // Fall back to the generic text — the page still renders.
    }
  }
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      url: canonical,
      type: "website",
      siteName: "Team IT Creator Studio",
      title,
      description,
      images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Center" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/team-it-centre-logo.jpg"],
    },
  };
}

export default function PaidClassWatchPage() {
  return <PaidClassWatch />;
}
