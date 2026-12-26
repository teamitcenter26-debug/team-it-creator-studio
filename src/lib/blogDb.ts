import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { BLOG_POSTS, type ArticleBlock, type BlogPost } from "@/lib/blog";

/**
 * Admin-written blog posts (owner, 2026-12-13: "অ্যাডমিন
 * প্যানেলে ব্লগ লেখার ব্যবস্থা বানাও"): posts the owner writes
 * in the Admin "Blog" tab live in public.blog_posts
 * (supabase-blog-posts.sql) and are merged with the 28
 * built-in posts at read time — the same pattern as the Free
 * Design Download catalog (src/lib/designsDb.ts).
 *
 * Built-in overrides: editing or hiding a built-in post in
 * Admin upserts a row with the SAME slug carrying the full
 * edited post. The merge treats it as an override (row fields
 * win, never a duplicate); deleting the row ("Reset to
 * original") restores the built-in exactly. Hidden overrides
 * keep hidden=false and set override_hidden=true, because the
 * public read policy only exposes hidden=false rows to the
 * anon key this server reads with — a hidden=true override
 * would be invisible here and the built-in would wrongly
 * stay public. Admin-written posts use the plain hidden flag.
 *
 * Every read is defensive: until the SQL has run — or if
 * Supabase is not configured — the blog runs on the built-in
 * posts exactly as before.
 */

export const BLOG_POSTS_TABLE = "blog_posts";

export type BlogRow = {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  seo_title: string | null;
  seo_description: string | null;
  tags: string[];
  body: ArticleBlock[] | null;
  date: string;
  updated: string | null;
  read_time: string | null;
  image_src: string | null;
  image_alt: string | null;
  hidden: boolean;
  override_hidden: boolean;
  created_at: string;
  updated_at: string;
};

const BUILT_IN_SLUGS = new Set(BLOG_POSTS.map((p) => p.slug));

export function isBuiltInBlogSlug(slug: string): boolean {
  return BUILT_IN_SLUGS.has(slug);
}

/** Effective hidden state: the hidden flag, or the override
 *  marker (built-in overrides stay hidden=false so the public
 *  read policy can see them). */
export function blogRowIsHidden(row: Pick<BlogRow, "hidden" | "override_hidden">): boolean {
  return Boolean(row.hidden) || Boolean(row.override_hidden);
}

function rowToPost(row: BlogRow): BlogPost {
  return {
    slug: row.slug,
    category: row.category,
    title: row.title,
    description: row.description ?? "",
    tags: Array.isArray(row.tags) ? row.tags : [],
    date: row.date,
    readTime: row.read_time ?? undefined,
    seoTitle: row.seo_title ?? undefined,
    seoDescription: row.seo_description ?? undefined,
    updated: row.updated ?? undefined,
    image: row.image_src ? { src: row.image_src, alt: row.image_alt ?? "" } : undefined,
    body: row.body && row.body.length > 0 ? row.body : undefined,
  };
}

/** A DB row as a public post (admin-written posts). */
export function blogRowToPost(row: BlogRow): BlogPost {
  return rowToPost(row);
}

/** Built-in post with its override row applied. The body
 *  falls back to the built-in's when the row carries none, so
 *  a title-only save can never wipe an article's text. */
function applyBlogOverride(builtIn: BlogPost, row: BlogRow): BlogPost {
  const post = rowToPost(row);
  return {
    ...post,
    body: post.body ?? builtIn.body,
    image: post.image ?? builtIn.image,
  };
}

/** The post as the Admin list shows it: the built-in with
 *  its override row applied (or the built-in itself). */
export function effectiveBlogPost(builtIn: BlogPost, row?: BlogRow): BlogPost {
  return row ? applyBlogOverride(builtIn, row) : builtIn;
}

/** True when an override row changes anything versus the
 *  built-in it overrides (drives the Admin "Edited" marker). */
export function blogOverrideDiffers(row: BlogRow, builtIn: BlogPost): boolean {
  if (blogRowIsHidden(row)) return true;
  const post = applyBlogOverride(builtIn, row);
  return (
    post.title !== builtIn.title ||
    post.category !== builtIn.category ||
    post.description !== builtIn.description ||
    (post.seoTitle ?? "") !== (builtIn.seoTitle ?? "") ||
    (post.seoDescription ?? "") !== (builtIn.seoDescription ?? "") ||
    post.date !== builtIn.date ||
    (post.readTime ?? "") !== (builtIn.readTime ?? "") ||
    JSON.stringify(post.tags) !== JSON.stringify(builtIn.tags) ||
    JSON.stringify(post.body ?? []) !== JSON.stringify(builtIn.body ?? [])
  );
}

/**
 * Merge DB rows into the public blog. Pure and exported for
 * verification: hidden posts (admin-written or overridden
 * built-ins) never appear; ordering is newest date first,
 * admin-written posts ahead of built-ins on the same date
 * (newest created first), built-ins keep their list order.
 * With no rows the result is exactly the built-in posts.
 */
export function mergeBlogPosts(rows: BlogRow[]): BlogPost[] {
  const overrides = new Map<string, BlogRow>();
  const admin: { post: BlogPost; createdAt: string }[] = [];
  for (const row of rows) {
    if (BUILT_IN_SLUGS.has(row.slug)) {
      overrides.set(row.slug, row);
    } else if (!blogRowIsHidden(row)) {
      admin.push({ post: rowToPost(row), createdAt: row.created_at });
    }
  }
  const merged: { post: BlogPost; admin: boolean; createdAt: string; index: number }[] = [];
  BLOG_POSTS.forEach((builtIn, index) => {
    const row = overrides.get(builtIn.slug);
    if (!row) {
      merged.push({ post: builtIn, admin: false, createdAt: "", index });
    } else if (!blogRowIsHidden(row)) {
      merged.push({ post: applyBlogOverride(builtIn, row), admin: false, createdAt: "", index });
    }
    // Hidden override: the built-in leaves the public blog.
  });
  admin.forEach((a, i) => merged.push({ post: a.post, admin: true, createdAt: a.createdAt, index: i }));
  merged.sort((a, b) => {
    const byDate = b.post.date.localeCompare(a.post.date);
    if (byDate !== 0) return byDate;
    if (a.admin !== b.admin) return a.admin ? -1 : 1;
    if (a.admin) return b.createdAt.localeCompare(a.createdAt);
    return a.index - b.index;
  });
  return merged.map((m) => m.post);
}

/** Related guides over a provided (merged) list — same
 *  scoring as getRelatedPosts in src/lib/blog.ts. */
export function relatedBlogPosts(all: BlogPost[], post: BlogPost, count = 3): BlogPost[] {
  const tagSet = new Set(post.tags.map((t) => t.toLowerCase()));
  return all
    .filter((p) => p.slug !== post.slug)
    .map((p) => ({
      post: p,
      score:
        p.tags.filter((t) => tagSet.has(t.toLowerCase())).length * 2 +
        (p.category === post.category ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score || b.post.date.localeCompare(a.post.date))
    .slice(0, count)
    .map((x) => x.post);
}

/** Server-side client (anon key; RLS allows public read of
 *  visible rows). Null when Supabase env vars are absent. */
function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  // Hard 8s timeout (2026-12-19): a hung Supabase REST call
  // must never block page rendering or a build — on timeout
  // the read fails over to the built-in posts, exactly like
  // any other read failure.
  return createClient(url, key, {
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
    },
  });
}

const BLOG_ROW_COLUMNS =
  "id, slug, title, category, description, seo_title, seo_description, tags, body, date, updated, read_time, image_src, image_alt, hidden, override_hidden, created_at, updated_at";

/** All blog rows the public read policy exposes (visible
 *  rows, newest first). [] on any failure (table missing
 *  until the SQL runs, network, no config). */
async function fetchBlogRows(): Promise<BlogRow[]> {
  const supabase = serverClient();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from(BLOG_POSTS_TABLE)
      .select(BLOG_ROW_COLUMNS)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data as BlogRow[];
  } catch {
    return [];
  }
}

/**
 * Cached blog rows (speed fix, owner order 2026-12-18): the
 * merge read Supabase on every render, keeping blog pages
 * dynamic. A 60-second cache keeps Admin-published posts
 * appearing within about a minute while pages serve fast.
 */
export const getBlogRows = unstable_cache(fetchBlogRows, ["blog-rows-v1"], {
  revalidate: 3600,
  tags: ["blog"],
});

/** Slugs of hidden rows (2026-12-21 fix): the Dec 17 policy
 *  hides hidden rows from the anon read entirely, so the
 *  merge cannot see override-hidden built-ins and they
 *  silently returned to the public blog. The
 *  hidden_blog_slugs() RPC returns only those slugs (no
 *  content leaks); until the SQL runs the call fails and
 *  this returns an empty set (today's behaviour). */
async function fetchHiddenSlugs(): Promise<string[]> {
  const supabase = serverClient();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase.rpc("hidden_blog_slugs");
    if (error || !data) return [];
    return (data as { slug: string }[]).map((r) => r.slug);
  } catch {
    return [];
  }
}

const getHiddenSlugs = unstable_cache(fetchHiddenSlugs, ["blog-hidden-slugs-v1"], {
  revalidate: 3600,
  tags: ["blog"],
});

/** Full public blog: built-ins with admin overrides applied,
 *  plus admin-written posts, newest first. */
export async function getAllBlogPosts(): Promise<BlogPost[]> {
  const [rows, hiddenSlugs] = await Promise.all([getBlogRows(), getHiddenSlugs()]);
  const hidden = new Set(hiddenSlugs);
  return mergeBlogPosts(rows).filter((p) => !hidden.has(p.slug));
}

export async function findBlogPost(slug: string): Promise<BlogPost | undefined> {
  const all = await getAllBlogPosts();
  return all.find((p) => p.slug === slug);
}
