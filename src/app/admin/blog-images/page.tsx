"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { BLOG_POSTS } from "@/lib/blog";

/**
 * Blog featured (cover) images — owner only.
 * Only teamitcenter26@gmail.com may open this page; anyone else sees
 * a plain "not allowed" page. The owner picks a cover image per blog
 * post (JPG/PNG/WebP, max 2 MB — same limit as the student photos);
 * the image is stored as a base64 data URL in
 * public.blog_featured_images, so the article page shows it with a
 * plain SELECT — no Storage bucket involved. The owner uploads the
 * image later himself; a post with no row shows no image.
 * Needs supabase-blog-featured-images.sql run live first, otherwise
 * the list shows the "table missing" note below.
 */

const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Default alt text the owner supplied for the new post (SEO details 2026-12-10). */
const DEFAULT_ALT: Record<string, string> = {
  "team-it-center-bangladesh-graphic-design-ai-tools":
    "Team IT Center Bangladesh digital skills training and Team IT Creator Studio AI creative tools",
};

type SavedImage = { image_data: string; alt_text: string };
type Draft = { file: File | null; fileName: string; alt: string };

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

export default function BlogImagesAdminPage() {
  const [state, setState] = useState<"loading" | "denied" | "ready">("loading");
  const [images, setImages] = useState<Record<string, SavedImage>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [tableMissing, setTableMissing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: loadError } = await supabase
      .from("blog_featured_images")
      .select("slug, image_data, alt_text");
    if (loadError) {
      if (isMissingTableError(loadError.message)) setTableMissing(true);
      else setError(loadError.message);
      return;
    }
    setTableMissing(false);
    const map: Record<string, SavedImage> = {};
    for (const row of data ?? []) {
      map[row.slug] = { image_data: row.image_data, alt_text: row.alt_text ?? "" };
    }
    setImages(map);
  };

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState("denied");
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      const email = data.session?.user?.email || "";
      if (!data.session?.user || email.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
        setState("denied");
        return;
      }
      setState("ready");
      await load();
    });
  }, []);

  const draftFor = (slug: string): Draft =>
    drafts[slug] ?? { file: null, fileName: "", alt: images[slug]?.alt_text ?? DEFAULT_ALT[slug] ?? "" };

  const setDraft = (slug: string, patch: Partial<Draft>) =>
    setDrafts((prev) => ({ ...prev, [slug]: { ...draftFor(slug), ...patch } }));

  const saveImage = (slug: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const draft = draftFor(slug);
    if (!draft.file) {
      setError("প্রথমে একটি ছবি বেছে নিন।");
      return;
    }
    if (!ACCEPTED_TYPES.includes(draft.file.type)) {
      setError("শুধু JPG, PNG বা WebP ছবি চলবে।");
      return;
    }
    if (draft.file.size > MAX_BYTES) {
      setError("ছবি 2 MB-এর বেশি হলে চলবে না।");
      return;
    }
    setError("");
    setSaved("");
    setBusy(slug);
    const file = draft.file;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) {
        setBusy(null);
        setError("ছবিটি পড়া যায়নি — অন্য ছবি দিয়ে আবার চেষ্টা করুন।");
        return;
      }
      const { error: saveError } = await supabase.from("blog_featured_images").upsert(
        {
          slug,
          image_data: dataUrl,
          alt_text: draft.alt.trim(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "slug" },
      );
      setBusy(null);
      if (saveError) {
        if (isMissingTableError(saveError.message)) setTableMissing(true);
        else setError(saveError.message);
        return;
      }
      setDraft(slug, { file: null, fileName: "" });
      setSaved("ছবি সংরক্ষিত হয়েছে — ব্লগের লেখায় এখন এই ছবিটা দেখাবে।");
      await load();
    };
    reader.onerror = () => {
      setBusy(null);
      setError("ছবিটি পড়া যায়নি — অন্য ছবি দিয়ে আবার চেষ্টা করুন।");
    };
    reader.readAsDataURL(file);
  };

  const removeImage = async (slug: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setError("");
    setSaved("");
    setBusy(slug);
    const { error: deleteError } = await supabase.from("blog_featured_images").delete().eq("slug", slug);
    setBusy(null);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setSaved("ছবি সরিয়ে দেওয়া হয়েছে — লেখায় আর ছবি দেখাবে না।");
    await load();
  };

  if (state === "loading") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">যাচাই করা হচ্ছে…</p>
      </section>
    );
  }

  if (state === "denied") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <h1 className="text-2xl font-bold text-navy">অনুমতি নেই</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            এই পাতাটি শুধু মালিকের জন্য। <Link className="font-semibold text-cyan hover:underline" href="/login">লগইন করুন</Link>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <Link href="/admin" className="text-sm font-semibold text-cyan hover:underline">
        ← অ্যাডমিন প্যানেলে ফিরুন
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-navy">ব্লগের কভার ছবি (Featured Image)</h1>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
        প্রতিটি ব্লগ লেখার উপরে যে বড় ছবিটা দেখায়, সেটা এখান থেকে নিয়ন্ত্রণ করবেন। ছবি বেছে নিয়ে সংরক্ষণ
        করলেই লেখায় ছবিটা দেখাবে; ছবি না থাকলে লেখা ছবি ছাড়াই দেখাবে। ছবি: JPG, PNG বা WebP, সর্বোচ্চ 2 MB।
      </p>

      {tableMissing && (
        <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-800">টেবিল এখনো তৈরি হয়নি</p>
          <p className="mt-1 text-sm leading-relaxed text-amber-700">
            blog_featured_images টেবিলটি ডাটাবেজে পাওয়া যায়নি — supabase-blog-featured-images.sql ফাইলটি
            চালানো হলে এই পাতাটি কাজ করবে।
          </p>
        </div>
      )}
      {error && (
        <div className="mt-6 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}
      {saved && (
        <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
          <p className="text-sm text-emerald-700">{saved}</p>
        </div>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {BLOG_POSTS.map((post) => {
          const current = images[post.slug];
          const draft = draftFor(post.slug);
          return (
            <article key={post.slug} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{post.category}</p>
              <h2 className="mt-2 text-base font-bold leading-snug text-navy">{post.title}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {post.date} · /blog/{post.slug}
              </p>

              {current ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current.image_data} alt={current.alt_text} className="mt-4 w-full rounded-lg border border-slate-200" />
              ) : (
                <div className="mt-4 flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-bg text-xs text-slate-500">
                  এখনো কোনো ছবি দেওয়া হয়নি
                </div>
              )}

              <label className="mt-4 block text-xs font-semibold text-slate-700">
                Alt Text (SEO)
                <input
                  type="text"
                  value={draft.alt}
                  onChange={(e) => setDraft(post.slug, { alt: e.target.value })}
                  placeholder="ছবির বর্ণনা (গুগলের জন্য)"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800"
                />
              </label>

              <label className="mt-3 block text-xs font-semibold text-slate-700">
                ছবি বেছে নিন
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setDraft(post.slug, { file, fileName: file ? file.name : "" });
                  }}
                  className="mt-1 w-full text-sm text-slate-700"
                />
              </label>
              {draft.fileName && <p className="mt-1 text-xs text-slate-500">{draft.fileName}</p>}

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => saveImage(post.slug)}
                  disabled={busy === post.slug || !draft.file}
                  className="rounded-md bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === post.slug ? "সংরক্ষণ হচ্ছে…" : "ছবি সংরক্ষণ করুন"}
                </button>
                {current && (
                  <button
                    type="button"
                    onClick={() => removeImage(post.slug)}
                    disabled={busy === post.slug}
                    className="rounded-md border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    ছবি সরান
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
