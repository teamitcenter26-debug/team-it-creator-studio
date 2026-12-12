import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Private / utility pages are "use client" pages, so they cannot
    // carry export const metadata (Next.js forbids metadata in client
    // components). They are kept out of search here instead: not in
    // the sitemap (see ALL_ROUTES in src/lib/site.ts) and disallowed
    // for crawlers. All of them are behind login or are one-shot
    // utility pages (auth callback, password reset) anyway.
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/dashboard", "/login", "/signup", "/pay", "/auth/", "/forgot-password", "/reset-password", "/api/", "/recorded-classes"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
