import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { BLOG_POSTS } from "@/lib/blog";
import { getAllBlogPosts } from "@/lib/blogDb";
import { blogTopicsWithCounts } from "@/lib/blogTopics";
import { SITE_URL } from "@/lib/site";
import { ALL_ROUTES } from "@/lib/siteRoutes";
import { DESIGNS } from "@/lib/designs";
import { getAllDesigns } from "@/lib/designsDb";
import {
  STUDIO_SECTIONS,
  studioSectionConfigKey,
} from "@/lib/studioSections";

// Sitemap (SEO batch 2026-12-12): real lastmod dates per page
// (blog posts use their own publish/update dates), tiered
// priorities so admissions, paid classes and the blog outrank
// legal pages, and the public paid-class detail pages included
// from the database. The DB read is defensive: if it fails, the
// static routes still ship. Rendered per request so a class the
// owner adds in admin appears in the sitemap without a redeploy.
export const revalidate = 900; // CPU audit 2026-12-23: was force-dynamic, bots hit sitemap often
// The Supabase reads below must never come from Next's fetch
// Data Cache: without this, a blog post published today stayed
// out of the sitemap until the next deploy (found 2026-12-17,
// when the day's 3 posts were live on /blog but missing here).
// Same opt-out the blog post page already uses.
export const fetchCache = "force-no-store";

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
  // Paginated listing pages (ISR plan 2026-12-22): crawlable
  // paths now, but below the posts/designs themselves.
  if (/^blog\/page\/\d+$/.test(route)) return 0.6;
  if (/^free-design-downloads\/page\/\d+$/.test(route)) return 0.6;
  if (route.startsWith("blog/")) return 0.9;
  if (route === "free-design-downloads") return 0.9;
  if (route.startsWith("free-design-downloads/category/")) return 0.9;
  if (route.startsWith("free-design-downloads/best-free-")) return 0.9;
  if (route.startsWith("free-design-downloads/")) return 0.8;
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
    const supabase = createClient(url, key, {
      // Hard 8s timeout (2026-12-19): a hung Supabase REST
      // call must never block rendering or a build; the
      // try/catch fallback below already handles failures.
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
      },
    });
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

/** Studio section routes the owner has hidden in Admin
 *  (app_config switches, same semantics as studioToggle.ts:
 *  only an explicit false/0/off/no hides; a missing row or a
 *  failed read keeps the route, exactly as today). A hidden
 *  section leaves the sitemap so Google is not invited to
 *  index a page visitors cannot reach; reopening the switch
 *  puts it back with no code change. */
async function hiddenStudioRoutes(): Promise<Set<string>> {
  const hidden = new Set<string>();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return hidden;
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
    const keys = [
      "creator_studio_enabled",
      ...STUDIO_SECTIONS.map((s) => studioSectionConfigKey(s.slug)),
    ];
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", keys);
    if (error || !data) return hidden;
    const values = new Map(
      data.map((row) => [row.key as string, row.value as unknown]),
    );
    const isOff = (v: unknown) =>
      ["false", "0", "off", "no"].includes(
        String(v ?? "").trim().toLowerCase(),
      );
    const masterOff = isOff(values.get("creator_studio_enabled"));
    for (const section of STUDIO_SECTIONS) {
      if (!section.href) continue;
      if (masterOff || isOff(values.get(studioSectionConfigKey(section.slug)))) {
        hidden.add(section.href.replace(/^\//, ""));
      }
    }
    return hidden;
  } catch {
    return hidden;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Blog routes follow the merged blog (owner, 2026-12-13):
  // Admin-written posts join the sitemap, hidden posts leave
  // it, and lastmod uses each post's own dates.
  const blogPosts = await getAllBlogPosts();
  const blogDates = new Map(blogPosts.map((p) => [`blog/${p.slug}`, p.updated ?? p.date]));
  const visibleBlogSlugs = new Set(blogPosts.map((p) => p.slug));
  const builtInBlogSlugs = new Set(BLOG_POSTS.map((p) => p.slug));
  const paidClasses = await paidClassRoutes();
  const paidDates = new Map(paidClasses.map((p) => [p.route, p.lastModified]));
  // Design detail routes follow the live catalog: a design the
  // owner hides in Admin (admin-added or built-in override)
  // leaves the sitemap, and visible admin-added designs join
  // it. List / license / category / collection routes in
  // ALL_ROUTES are untouched.
  const visibleDesigns = await getAllDesigns();
  const visibleSlugs = new Set(visibleDesigns.map((d) => d.slug));
  const builtInSlugs = new Set(DESIGNS.map((d) => d.slug));
  const hiddenStudio = await hiddenStudioRoutes();
  const staticRoutes = ALL_ROUTES.filter((route) => {
    if (hiddenStudio.has(route)) return false;
    if (
      hiddenStudio.has("free-design-downloads") &&
      route.startsWith("free-design-downloads/")
    ) {
      return false;
    }
    const match = route.match(/^free-design-downloads\/(.+)$/);
    if (match) {
      return builtInSlugs.has(match[1]) ? visibleSlugs.has(match[1]) : true;
    }
    const blogMatch = route.match(/^blog\/(.+)$/);
    if (blogMatch) {
      return builtInBlogSlugs.has(blogMatch[1]) ? visibleBlogSlugs.has(blogMatch[1]) : true;
    }
    return true;
  });
  const adminDesignRoutes = hiddenStudio.has("free-design-downloads")
    ? []
    : visibleDesigns
        .filter((d) => d.fromAdmin)
        .map((d) => `free-design-downloads/${d.slug}`);
  const adminBlogRoutes = blogPosts
    .filter((p) => !builtInBlogSlugs.has(p.slug))
    .map((p) => `blog/${p.slug}`);
  // Paginated listing routes (ISR plan 2026-12-22): page 2…N
  // for both listings, counted from the same live catalogs
  // the listing pages use (9 posts / 12 designs per page).
  const blogPageRoutes = Array.from(
    { length: Math.max(0, Math.ceil(blogPosts.length / 9) - 1) },
    (_, i) => `blog/page/${i + 2}`,
  );
  const designPageRoutes = hiddenStudio.has("free-design-downloads")
    ? []
    : Array.from(
        { length: Math.max(0, Math.ceil(visibleDesigns.length / 12) - 1) },
        (_, i) => `free-design-downloads/page/${i + 2}`,
      );
  const blogTopicRoutes = blogTopicsWithCounts(blogPosts).filter((t) => t.count > 0).map((t) => `blog/topic/${t.topic.slug}`);
  const routes = [...staticRoutes, ...blogTopicRoutes, ...blogPageRoutes, ...designPageRoutes, ...adminDesignRoutes, ...adminBlogRoutes, ...paidClasses.map((p) => p.route)];
  return routes.map((route) => ({
    url: route ? `${SITE_URL}/${route}` : SITE_URL,
    lastModified: new Date(blogDates.get(route) ?? paidDates.get(route) ?? "2026-12-12"),
    changeFrequency: route === "" || route === "blog" || /^blog\/page\/\d+$/.test(route) ? "weekly" : "monthly",
    priority: priorityFor(route),
  }));
}
