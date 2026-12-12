import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { BLOG_POSTS } from "@/lib/blog";
import { ALL_ROUTES, SITE_URL } from "@/lib/site";

// Sitemap (SEO batch 2026-12-12): real lastmod dates per page
// (blog posts use their own publish/update dates), tiered
// priorities so admissions, paid classes and the blog outrank
// legal pages, and the public paid-class detail pages included
// from the database. The DB read is defensive: if it fails, the
// static routes still ship. Rendered per request so a class the
// owner adds in admin appears in the sitemap without a redeploy.
export const dynamic = "force-dynamic";

const HIGH_PRIORITY = new Set([
  "admission",
  "admission/apply",
  "offline-admission",
  "paid-classes",
  "blog",
  "creator-studio",
]);

const LOW_PRIORITY = new Set([
  "privacy-policy",
  "terms",
  "refund-policy",
  "cookie-policy",
  "ai-disclaimer",
  "copyright-ip",
]);

function priorityFor(route: string): number {
  if (route === "") return 1;
  if (route.startsWith("blog/")) return 0.9;
  if (route.startsWith("paid-classes/")) return 0.8;
  if (HIGH_PRIORITY.has(route)) return 0.9;
  if (LOW_PRIORITY.has(route)) return 0.3;
  return 0.7;
}

async function paidClassRoutes(): Promise<{ route: string; lastModified: string }[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const supabase = createClient(url, key);
    const { data, error } = await supabase
      .from("paid_classes")
      .select("id, created_at")
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((row) => ({
      route: `paid-classes/${row.id}`,
      lastModified: (row.created_at as string | null)?.slice(0, 10) ?? "2026-12-12",
    }));
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const blogDates = new Map(BLOG_POSTS.map((p) => [`blog/${p.slug}`, p.updated ?? p.date]));
  const paidClasses = await paidClassRoutes();
  const paidDates = new Map(paidClasses.map((p) => [p.route, p.lastModified]));
  const routes = [...ALL_ROUTES, ...paidClasses.map((p) => p.route)];
  return routes.map((route) => ({
    url: route ? `${SITE_URL}/${route}` : SITE_URL,
    lastModified: new Date(blogDates.get(route) ?? paidDates.get(route) ?? "2026-12-12"),
    changeFrequency: route === "" || route === "blog" ? "weekly" : "monthly",
    priority: priorityFor(route),
  }));
}
