import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import { createClient } from "@supabase/supabase-js";
import PaidClassWatch from "@/components/PaidClassWatch";

type Props = { params: Promise<{ id: string }> };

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
export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const canonical = `/paid-classes/${params.id}`;
  let title = GENERIC_TITLE;
  let description = GENERIC_DESCRIPTION;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const supabase = createClient(url, key, {
      // Hard 8s timeout (2026-12-19): a hung Supabase REST
      // call must never block rendering or a build; the
      // try/catch fallback below already handles failures.
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
      },
    });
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
      images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og-image-centre.jpg"],
    },
  };
}

export default async function PaidClassWatchPage(props: Props) {
  const params = await props.params;
  // Course structured data (SEO batch 2026-12-12): the class's own
  // title, description and price from the database — nothing is
  // invented; when the class cannot be read, no schema is emitted.
  let courseJsonLd: Record<string, unknown> | null = null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const supabase = createClient(url, key, {
      // Hard 8s timeout (2026-12-19): a hung Supabase REST
      // call must never block rendering or a build; the
      // try/catch fallback below already handles failures.
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
      },
    });
      const { data } = await supabase
        .from("paid_classes")
        .select("title, description, price_bdt")
        .eq("id", params.id)
        .maybeSingle();
      if (data) {
        courseJsonLd = {
          "@context": "https://schema.org",
          "@type": "Course",
          name: data.title,
          description:
            data.description ??
            `${data.title} — video class from Team IT Center, watch online from home.`,
          url: `https://teamitcenter.com/paid-classes/${params.id}`,
          provider: { "@type": "Organization", name: "Team IT Center", url: "https://teamitcenter.com" },
          offers: {
            "@type": "Offer",
            price: Number(data.price_bdt || 0),
            priceCurrency: "BDT",
            category: "Paid",
          },
          hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
        };
      }
    } catch {
      // No schema — the page itself still renders.
    }
  }
  return (
    <>
      {courseJsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(courseJsonLd) }} />
      ) : null}
      <PaidClassWatch />
    </>
  );
}
