"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

/**
 * Site-wide third-party scripts. Google Analytics loads
 * everywhere. The AdSense connection script loads ONLY on
 * the two advertising panels — Creator Blog (/blog) and
 * Free Design Download (/free-design-downloads) — per the
 * owner's placement rule (2026-12-18): advertisements run
 * only there, never where students use the Studio or type
 * passwords. The script alone shows no ads — it only
 * connects the site to the AdSense account
 * (pub-6012412669365437).
 */
const AD_PANEL_PATHS = ["/blog", "/free-design-downloads"];

export default function SiteScripts({ gaId }: { gaId: string }) {
  const pathname = usePathname() ?? "";
  const isAdPanel = AD_PANEL_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  return (
    <>
      {isAdPanel ? (
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6012412669365437"
          crossOrigin="anonymous"
          strategy="beforeInteractive"
        />
      ) : null}
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}');`}
      </Script>
    </>
  );
}
