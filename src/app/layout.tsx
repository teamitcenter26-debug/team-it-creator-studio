import type { Metadata } from "next";
import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import ReferralCapture from "@/components/ReferralCapture";
import SessionCookieSync from "@/components/SessionCookieSync";
import { LanguageProvider } from "@/lib/language";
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
  keywords: ["CSV", "CSVGen Pro", "CSVGen", "Team IT Creator Studio", "stock metadata generator", "image upscaler", "AI motion video studio", "vector scripts"],
  icons: { icon: "/team-it-centre-logo.jpg", apple: "/team-it-centre-logo.jpg" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: SITE_URL,
    title: `${SITE_NAME} — Creator tools for stock contributors`,
    description: SITE_DESCRIPTION,
    images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: SITE_NAME }],
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION, images: ["/team-it-centre-logo.jpg"] },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-bg text-slate">
        <ReferralCapture />
        <SessionCookieSync />
        <LanguageProvider>
          <SiteChrome>{children}</SiteChrome>
        </LanguageProvider>
      </body>
    </html>
  );
}
