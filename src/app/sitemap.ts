import type { MetadataRoute } from "next";
import { ALL_ROUTES, SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ALL_ROUTES.map((route) => ({
    url: route ? `${SITE_URL}/${route}` : SITE_URL,
    lastModified: new Date("2026-11-29"),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.8,
  }));
}
