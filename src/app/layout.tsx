import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import ReferralCapture from "@/components/ReferralCapture";
import VisitRecorder from "@/components/VisitRecorder";
import PageViewRecorder from "@/components/PageViewRecorder";
import ImageProtector from "@/components/ImageProtector";
import { LanguageProvider } from "@/lib/language";
import PricingSeed from "@/components/PricingSeed";
import { getPricingEnabledServer } from "@/lib/pricingServer";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Video, Image, Metadata & Vector Tools for Creators`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  // SEO keywords (owner, 2026-11-30 and 2026-12-02): "CSV", "CSVGen Pro"
  // and "CSVGen" — hidden in meta only, never as visible page copy
  // ('CSVGen Pro' is another product's name). The studio's own CSV
  // export is the honest link: the Metadata Generator downloads
  // results as CSV.
  // Hidden-keyword SEO (owner, voice call 2026-12-10 ~20:47 — "গুপন SEO"):
  // his article's focus keyword "Team IT Center Bangladesh" + "Team IT
  // Center" added here so every page without its own keywords still
  // carries the brand phrase in meta only. No visible copy changed.
  keywords: ["CSV", "CSVGen Pro", "CSVGen", "Team IT Creator Studio", "stock metadata generator", "image upscaler", "AI motion video studio", "vector scripts", "Team IT Center Bangladesh", "Team IT Center"],
  // Favicon (owner, 2026-12-10 — the icon was not showing in Chrome/Edge):
  // the 4096px logo JPG was declared as the page icon and browsers would
  // not use it as the tab icon. Properly sized icons now: favicon.ico
  // (16/32/48/64, already live) + 32px/192px PNGs, Apple touch icon
  // 180px. The JPG logo itself is unchanged and still the header/footer
  // logo.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: SITE_URL,
    title: `${SITE_NAME} — Creator tools for stock contributors`,
    description: SITE_DESCRIPTION,
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION, images: ["/og-image.jpg"] },
  robots: { index: true, follow: true },
  // Pinterest domain verification: p:domain_verify for the
  // pinterest.com/teamitcenter2026 business account (claim moved
  // from the old teamitcenter account on 2026-12-13). Value comes
  // from NEXT_PUBLIC_PINTEREST_VERIFY when set, falling back to
  // the account's claim value below (same pattern as the GA ID)
  // so the tag ships with the deploy and the claim verifies.
  other: {
    "p:domain_verify": process.env.NEXT_PUBLIC_PINTEREST_VERIFY || "e7903dce0c86a57d232dd1ccb5e73f91",
    // Google AdSense site-ownership meta tag (account created
    // 2026-12-13, pub-6012412669365437) — server-rendered in
    // <head> so Google's verification crawler finds it.
    "google-adsense-account": "ca-pub-6012412669365437",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Pricing toggle seed (speed fix, owner order 2026-12-18):
  // read server-side (cached 60s) so ads/gates render with the
  // right state on first paint instead of after a client read.
  const pricingEnabled = await getPricingEnabledServer();
  // Google Analytics 4 (owner order, voice call 2026-12-12 ~16:24 —
  // blog SEO + visitor tracking): GA4 property "Team IT Center", web
  // stream "Team IT Center Web" (https://teamitcenter.com), created
  // 2026-12-12. Measurement ID comes from
  // NEXT_PUBLIC_GA_MEASUREMENT_ID when set, falling back to the live
  // ID below so the tag works without env setup.
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-XK2XXQC81X";
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-bg text-slate">
        <PricingSeed value={pricingEnabled} />
        {gaId ? (
          <>
            {/* Google AdSense site connection (account created 2026-12-13,
                pub-6012412669365437). The script alone shows no ads;
                ad units/Auto ads are enabled separately, and only
                outside the institute pages. */}
            <Script
              async
              src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6012412669365437"
              crossOrigin="anonymous"
              strategy="beforeInteractive"
            />
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}');`}
            </Script>
          </>
        ) : null}
        <ReferralCapture />
        <VisitRecorder />
        <PageViewRecorder />
        <ImageProtector />
        <LanguageProvider>
          <SiteChrome>{children}</SiteChrome>
        </LanguageProvider>
      </body>
    </html>
  );
}
