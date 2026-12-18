"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

/**
 * Site-wide third-party scripts (moved out of the root layout
 * 2026-12-18, owner order: no ad script on the login page).
 * Google Analytics loads everywhere; the AdSense connection
 * script loads on every page EXCEPT the credential pages
 * (login, signup, password reset), so no ad-network code
 * runs where visitors type passwords. The AdSense script
 * alone shows no ads — it only connects the site to the
 * AdSense account (pub-6012412669365437, created 2026-12-13);
 * ad units/Auto ads stay off institute pages entirely.
 */
const AUTH_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password"];

export default function SiteScripts({ gaId }: { gaId: string }) {
  const pathname = usePathname() ?? "";
  const isAuthPage = AUTH_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  return (
    <>
      {!isAuthPage ? (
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
