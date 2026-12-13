"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/language";
import { getSupabase } from "@/lib/supabase/client";
import { BLOG_POSTS, type BlogPost } from "@/lib/blog";
import {
  BLOG_POSTS_TABLE,
  blogOverrideDiffers,
  blogRowIsHidden,
  blogRowToPost,
  effectiveBlogPost,
  isBuiltInBlogSlug,
  type BlogRow,
} from "@/lib/blogDb";
import {
  autoReadTime,
  autoSeoDescription,
  autoSeoTitle,
  parseBodyText,
  serializeBody,
  slugifyTitle,
} from "@/lib/blogBody";

/**
 * Admin Blog tab (owner, 2026-12-13: "অ্যাডমিন প্যানেলে ব্লগ
 * লেখার ব্যবস্থা বানাও"). The owner writes new posts, edits
 * existing ones (including the 28 built-ins, via override
 * rows — see src/lib/blogDb.ts), hides/shows them, and sets
 * the cover image (stored in the existing
 * blog_featured_images table). SEO title/description and
 * read time auto-fill from the post, with manual override.
 *
 * Until supabase-blog-posts.sql runs, the tab shows the
 * setup-needed message and the public blog runs on the
 * built-in posts — the same defensive pattern as the Free
 * Design Download tab.
 */

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ROW_COLUMNS =
  "id, slug, title, category, description, seo_title, seo_description, tags, body, date, updated, read_time, image_src, image_alt, hidden, override_hidden, created_at, updated_at";

function isMissingSetup(message: string): boolean {
  return /does not exist|not found|schema cache|relation|PGRST205/i.test(message);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

type FormState = {
  slug: string;
  title: string;
  category: string;
  description: string;
  tags: string;
  date: string;
  bodyText: string;
  seoTitle: string;
  seoDescription: string;
  readTime: string;
  imageAlt: string;
};

const EMPTY_FORM: FormState = {
  slug: "",
  title: "",
  category: "",
  description: "",
  tags: "",
  date: todayIso(),
  bodyText: "",
  seoTitle: "",
  seoDescription: "",
  readTime: "",
  imageAlt: "",
};

function formFromPost(post: BlogPost): FormState {
  return {
    slug: post.slug,
    title: post.title,
    category: post.category,
    description: post.description,
    tags: post.tags.join(", "),
    date: post.date,
    bodyText: serializeBody(post.body),
    seoTitle: post.seoTitle ?? "",
    seoDescription: post.seoDescription ?? "",
    readTime: post.readTime ?? "",
    imageAlt: post.image?.alt ?? "",
  };
}

/** Row payload carrying a whole post (used to seed a built-in
 *  override when the owner hides a built-in without editing). */
function postPayload(post: BlogPost, extra: Partial<BlogRow>): Record<string, unknown> {
  return {
    slug: post.slug,
    title: post.title,
    category: post.category,
    description: post.description,
    seo_title: post.seoTitle ?? null,
    seo_description: post.seoDescription ?? null,
    tags: post.tags,
    body: post.body ?? null,
    date: post.date,
    updated: post.updated ?? null,
    read_time: post.readTime ?? null,
    image_src: post.image?.src ?? null,
    image_alt: post.image?.alt ?? null,
    hidden: false,
    override_hidden: false,
    updated_at: new Date().toISOString(),
    ...extra,
  };
}

type Editing = { slug: string; builtIn: boolean; isNew: boolean } | null;

export default function BlogAdmin() {
  const { t } = useLanguage();
  const [rows, setRows] = useState<BlogRow[]>([]);
  const [images, setImages] = useState<Record<string, { image_data: string; alt_text: string }>>({});
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Editing>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase
      .from(BLOG_POSTS_TABLE)
      .select(ROW_COLUMNS)
      .order("created_at", { ascending: false });
    if (loadError) {
      if (isMissingSetup(loadError.message)) setSetupNeeded(true);
      else setError(loadError.message);
      setLoading(false);
      return;
    }
    setSetupNeeded(false);
    setRows((data ?? []) as BlogRow[]);
    const { data: imageRows } = await supabase.from("blog_featured_images").select("slug, image_data, alt_text");
    const map: Record<string, { image_data: string; alt_text: string }> = {};
    for (const r of imageRows ?? []) {
      map[r.slug as string] = { image_data: r.image_data as string, alt_text: (r.alt_text as string) ?? "" };
    }
    setImages(map);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rowBySlug = useMemo(() => new Map(rows.map((r) => [r.slug, r])), [rows]);
  const categories = useMemo(
    () => Array.from(new Set([...BLOG_POSTS.map((p) => p.category), ...rows.map((r) => r.category)])),
    [rows],
  );

  const listItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const match = (post: BlogPost) =>
      !q || post.title.toLowerCase().includes(q) || post.slug.includes(q) || post.category.toLowerCase().includes(q);
    const builtIns = BLOG_POSTS.map((builtIn) => {
      const row = rowBySlug.get(builtIn.slug);
      const post = effectiveBlogPost(builtIn, row);
      return {
        post,
        builtIn: true,
        row,
        hidden: row ? blogRowIsHidden(row) : false,
        edited: row ? blogOverrideDiffers(row, builtIn) : false,
      };
    }).filter((x) => match(x.post));
    const admin = rows
      .filter((r) => !isBuiltInBlogSlug(r.slug))
      .map((row) => ({
        post: blogRowToPost(row),
        builtIn: false,
        row,
        hidden: blogRowIsHidden(row),
        edited: false,
      }))
      .filter((x) => match(x.post));
    return [...admin, ...builtIns];
  }, [rows, rowBySlug, search]);

  const openNew = () => {
    setForm({ ...EMPTY_FORM, date: todayIso() });
    setSlugTouched(false);
    setImageFile(null);
    setRemoveImage(false);
    setEditing({ slug: "", builtIn: false, isNew: true });
    setError("");
    setSaved("");
  };

  const openEdit = (slug: string, builtIn: boolean) => {
    const row = rowBySlug.get(slug);
    const post = builtIn
      ? effectiveBlogPost(BLOG_POSTS.find((p) => p.slug === slug) as BlogPost, row)
      : blogRowToPost(row as BlogRow);
    const next = formFromPost(post);
    next.imageAlt = images[slug]?.alt_text ?? next.imageAlt;
    setForm(next);
    setSlugTouched(true);
    setImageFile(null);
    setRemoveImage(false);
    setEditing({ slug, builtIn, isNew: false });
    setError("");
    setSaved("");
  };

  const closeForm = () => {
    setEditing(null);
    setImageFile(null);
    setRemoveImage(false);
  };

  const saveImage = async (slug: string): Promise<string | null> => {
    const supabase = getSupabase();
    if (!supabase) return "Supabase is not available.";
    if (removeImage) {
      const { error: delError } = await supabase.from("blog_featured_images").delete().eq("slug", slug);
      return delError ? delError.message : null;
    }
    if (!imageFile) return null;
    if (!ACCEPTED_IMAGE_TYPES.includes(imageFile.type) || imageFile.size > MAX_IMAGE_BYTES) {
      return t("admin.blog.imageTooBig");
    }
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(imageFile);
    });
    if (!dataUrl) return t("admin.blog.imageTooBig");
    const { error: saveError } = await supabase.from("blog_featured_images").upsert(
      { slug, image_data: dataUrl, alt_text: form.imageAlt.trim(), updated_at: new Date().toISOString() },
      { onConflict: "slug" },
    );
    return saveError ? saveError.message : null;
  };

  const save = async () => {
    const supabase = getSupabase();
    if (!supabase || !editing) return;
    setError("");
    setSaved("");
    const title = form.title.trim();
    if (!title) {
      setError(t("admin.blog.needTitle"));
      return;
    }
    const slug = editing.isNew ? slugifyTitle(form.slug || title) : editing.slug;
    if (!slug) {
      setError(t("admin.blog.needSlug"));
      return;
    }
    if (editing.isNew && (isBuiltInBlogSlug(slug) || rowBySlug.has(slug))) {
      setError(t("admin.blog.slugTaken"));
      return;
    }
    const existingRow = rowBySlug.get(slug);
    const body = parseBodyText(form.bodyText);
    const payload: Record<string, unknown> = {
      slug,
      title,
      category: form.category.trim() || "CREATOR BLOG",
      description: form.description.trim(),
      seo_title: form.seoTitle.trim() || autoSeoTitle(title),
      seo_description: form.seoDescription.trim() || autoSeoDescription(form.description, form.bodyText),
      tags: form.tags.split(",").map((x) => x.trim()).filter(Boolean),
      body: body.length > 0 ? body : null,
      date: form.date || todayIso(),
      updated: todayIso(),
      read_time: form.readTime.trim() || autoReadTime(form.bodyText),
      image_src: existingRow?.image_src ?? null,
      image_alt: existingRow?.image_alt ?? null,
      hidden: editing.builtIn ? false : (existingRow?.hidden ?? false),
      override_hidden: editing.builtIn ? (existingRow?.override_hidden ?? false) : false,
      updated_at: new Date().toISOString(),
    };
    setBusy(true);
    const { error: saveError } = await supabase.from(BLOG_POSTS_TABLE).upsert(payload, { onConflict: "slug" });
    if (saveError) {
      setBusy(false);
      if (isMissingSetup(saveError.message)) setSetupNeeded(true);
      else setError(t("admin.blog.saveFailed", { error: saveError.message }));
      return;
    }
    const imageError = await saveImage(slug);
    setBusy(false);
    if (imageError) {
      setError(t("admin.blog.saveFailed", { error: imageError }));
      return;
    }
    setSaved(t("admin.blog.saved"));
    closeForm();
    await load();
  };

  const toggleHidden = async (slug: string, builtIn: boolean, currentlyHidden: boolean) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setError("");
    setSaved("");
    setBusy(true);
    let result: { error: { message: string } | null };
    if (builtIn && !currentlyHidden) {
      // Hide a built-in: seed an override row carrying the
      // effective post, with the hidden marker set.
      const row = rowBySlug.get(slug);
      const post = effectiveBlogPost(BLOG_POSTS.find((p) => p.slug === slug) as BlogPost, row);
      result = await supabase
        .from(BLOG_POSTS_TABLE)
        .upsert(postPayload(post, { override_hidden: true }), { onConflict: "slug" });
    } else if (builtIn) {
      result = await supabase
        .from(BLOG_POSTS_TABLE)
        .update({ override_hidden: false, updated_at: new Date().toISOString() })
        .eq("slug", slug);
    } else {
      result = await supabase
        .from(BLOG_POSTS_TABLE)
        .update({ hidden: !currentlyHidden, updated_at: new Date().toISOString() })
        .eq("slug", slug);
    }
    setBusy(false);
    if (result.error) {
      if (isMissingSetup(result.error.message)) setSetupNeeded(true);
      else setError(result.error.message);
      return;
    }
    await load();
  };

  const deletePost = async (slug: string) => {
    if (!window.confirm(t("admin.blog.deleteConfirm"))) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    const { error: delError } = await supabase.from(BLOG_POSTS_TABLE).delete().eq("slug", slug);
    if (!delError) {
      await supabase.from("blog_featured_images").delete().eq("slug", slug);
    }
    setBusy(false);
    if (delError) {
      setError(delError.message);
      return;
    }
    await load();
  };

  const resetPost = async (slug: string) => {
    if (!window.confirm(t("admin.blog.resetConfirm"))) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    const { error: delError } = await supabase.from(BLOG_POSTS_TABLE).delete().eq("slug", slug);
    setBusy(false);
    if (delError) {
      setError(delError.message);
      return;
    }
    await load();
  };

  const inputClass =
    "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-cyan focus:outline-none";
  const labelClass = "block text-sm font-semibold text-navy";
  const smallBtn =
    "rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-navy hover:border-cyan hover:text-cyan disabled:opacity-50";

  return (
    <div>
      <h2 className="text-xl font-bold text-navy">{t("admin.blog.title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{t("admin.blog.desc")}</p>

      {setupNeeded ? (
        <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {t("admin.blog.setupNeeded")}
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
      {saved ? (
        <p className="mt-4 rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{saved}</p>
      ) : null}

      {editing ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              {t("admin.blog.fieldTitle")}
              <input
                className={inputClass}
                value={form.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((f) => ({ ...f, title, slug: editing.isNew && !slugTouched ? slugifyTitle(title) : f.slug }));
                }}
              />
            </label>
            <label className={labelClass}>
              {t("admin.blog.fieldSlug")}
              <input
                className={inputClass}
                value={form.slug}
                disabled={!editing.isNew}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm((f) => ({ ...f, slug: e.target.value }));
                }}
              />
              {!editing.isNew ? <span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.blog.slugLocked")}</span> : null}
            </label>
            <label className={labelClass}>
              {t("admin.blog.fieldCategory")}
              <input
                className={inputClass}
                value={form.category}
                list="blog-categories"
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              />
              <datalist id="blog-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className={labelClass}>
              {t("admin.blog.fieldDate")}
              <input
                type="date"
                className={inputClass}
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              />
            </label>
          </div>

          <label className={`${labelClass} mt-4`}>
            {t("admin.blog.fieldDescription")}
            <textarea
              className={inputClass}
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </label>

          <label className={`${labelClass} mt-4`}>
            {t("admin.blog.fieldTags")}
            <input
              className={inputClass}
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
            />
          </label>

          <label className={`${labelClass} mt-4`}>
            {t("admin.blog.fieldBody")}
            <textarea
              className={`${inputClass} font-mono`}
              rows={18}
              value={form.bodyText}
              onChange={(e) => setForm((f) => ({ ...f, bodyText: e.target.value }))}
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.blog.bodyHelp")}</span>
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              {t("admin.blog.fieldSeoTitle")}
              <span className="flex gap-2">
                <input
                  className={inputClass}
                  value={form.seoTitle}
                  onChange={(e) => setForm((f) => ({ ...f, seoTitle: e.target.value }))}
                />
                <button
                  type="button"
                  className={`${smallBtn} mt-1 shrink-0`}
                  onClick={() => setForm((f) => ({ ...f, seoTitle: autoSeoTitle(f.title) }))}
                >
                  {t("admin.blog.autoFill")}
                </button>
              </span>
            </label>
            <label className={labelClass}>
              {t("admin.blog.fieldReadTime")}
              <span className="flex gap-2">
                <input
                  className={inputClass}
                  value={form.readTime}
                  onChange={(e) => setForm((f) => ({ ...f, readTime: e.target.value }))}
                />
                <button
                  type="button"
                  className={`${smallBtn} mt-1 shrink-0`}
                  onClick={() => setForm((f) => ({ ...f, readTime: autoReadTime(f.bodyText) }))}
                >
                  {t("admin.blog.autoFill")}
                </button>
              </span>
            </label>
          </div>

          <label className={`${labelClass} mt-4`}>
            {t("admin.blog.fieldSeoDesc")} ({form.seoDescription.length})
            <span className="flex gap-2">
              <textarea
                className={inputClass}
                rows={2}
                value={form.seoDescription}
                onChange={(e) => setForm((f) => ({ ...f, seoDescription: e.target.value }))}
              />
              <button
                type="button"
                className={`${smallBtn} mt-1 shrink-0 self-start`}
                onClick={() =>
                  setForm((f) => ({ ...f, seoDescription: autoSeoDescription(f.description, f.bodyText) }))
                }
              >
                {t("admin.blog.autoFill")}
              </button>
            </span>
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              {t("admin.blog.fieldImage")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={inputClass}
                onChange={(e) => {
                  setImageFile(e.target.files?.[0] ?? null);
                  setRemoveImage(false);
                }}
              />
              {editing.slug && images[editing.slug] && !removeImage ? (
                <span className="mt-2 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={images[editing.slug].image_data} alt="" className="h-14 w-24 rounded-md border border-slate-200 object-cover" />
                  <button type="button" className={smallBtn} onClick={() => setRemoveImage(true)}>
                    {t("admin.blog.removeImage")}
                  </button>
                </span>
              ) : null}
            </label>
            <label className={labelClass}>
              {t("admin.blog.fieldImageAlt")}
              <input
                className={inputClass}
                value={form.imageAlt}
                onChange={(e) => setForm((f) => ({ ...f, imageAlt: e.target.value }))}
              />
            </label>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              className="rounded-md bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-navy disabled:opacity-50"
            >
              {t("admin.blog.save")}
            </button>
            <button type="button" disabled={busy} onClick={closeForm} className={smallBtn}>
              {t("admin.blog.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || setupNeeded}
              onClick={openNew}
              className="rounded-md bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-navy disabled:opacity-50"
            >
              {t("admin.blog.newPost")}
            </button>
            <input
              className="w-64 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-cyan focus:outline-none"
              placeholder={t("admin.blog.search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="text-sm text-slate-500">{t("admin.blog.count", { count: listItems.length })}</span>
          </div>

          {loading ? (
            <p className="mt-6 text-sm text-slate-500">…</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {listItems.map(({ post, builtIn, row, hidden, edited }) => (
                <li key={post.slug} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{post.category}</p>
                      <p className="mt-1 font-bold leading-snug text-navy">{post.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        /blog/{post.slug} · {post.date}
                      </p>
                      <p className="mt-2 flex flex-wrap gap-1.5">
                        {builtIn ? (
                          <span className="rounded-full bg-bg px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            {t("admin.blog.builtIn")}
                          </span>
                        ) : null}
                        {edited ? (
                          <span className="rounded-full bg-cyan/10 px-2 py-0.5 text-[11px] font-semibold text-cyan">
                            {t("admin.blog.edited")}
                          </span>
                        ) : null}
                        {hidden ? (
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600">
                            {t("admin.blog.hidden")}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/blog/${post.slug}`} target="_blank" className={smallBtn}>
                        {t("admin.blog.viewPage")}
                      </Link>
                      <button type="button" disabled={busy} className={smallBtn} onClick={() => openEdit(post.slug, builtIn)}>
                        {t("admin.blog.edit")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className={smallBtn}
                        onClick={() => void toggleHidden(post.slug, builtIn, hidden)}
                      >
                        {hidden ? t("admin.blog.show") : t("admin.blog.hide")}
                      </button>
                      {builtIn && row ? (
                        <button type="button" disabled={busy} className={smallBtn} onClick={() => void resetPost(post.slug)}>
                          {t("admin.blog.reset")}
                        </button>
                      ) : null}
                      {!builtIn ? (
                        <button type="button" disabled={busy} className={smallBtn} onClick={() => void deletePost(post.slug)}>
                          {t("admin.blog.delete")}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
