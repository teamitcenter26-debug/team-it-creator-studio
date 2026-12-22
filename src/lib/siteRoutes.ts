// Sitemap-only route list (split from site.ts 2026-12-22 heavy fix:
// importing the catalogs here keeps them out of every page's JS).
import { BLOG_POSTS } from "./blog";
import { DESIGNS, DESIGN_CATEGORIES } from "./designs";
import { COLLECTIONS, categorySlug } from "./designSeo";

// Public routes only — login, signup and dashboard are private
// ("use client" pages behind login) and must never appear in the
// sitemap; robots.txt disallows them too. This list feeds sitemap.ts only.
export const ALL_ROUTES = [
  "", "creator-studio", "about", "admission", "offline-admission", "admission/apply", "features", "video-studio", "image-upscaler",
  "metadata-generator", "metadata-remover", "ip-risk-checker", "event-calendar", "prompt-engineering", "vector-scripts", "pricing", "faq", "contact",
  "support", "privacy-policy", "terms", "refund-policy", "cookie-policy",
  "ai-disclaimer", "copyright-ip", "paid-classes", "certificate",
  "blog", ...BLOG_POSTS.map((p) => `blog/${p.slug}`),
  "free-design-downloads", "free-design-downloads/license",
  ...DESIGN_CATEGORIES.map((c) => `free-design-downloads/category/${categorySlug(c)}`),
  ...COLLECTIONS.map((c) => `free-design-downloads/${c.slug}`),
  ...DESIGNS.map((d) => `free-design-downloads/${d.slug}`),
];
