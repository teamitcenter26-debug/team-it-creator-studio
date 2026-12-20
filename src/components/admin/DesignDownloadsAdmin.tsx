"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/language";
import { getSupabase } from "@/lib/supabase/client";
import { uploadViaSignedUrl } from "@/lib/supabase/upload";
import { DESIGNS, DESIGN_CATEGORIES, type Design, type DesignCategory } from "@/lib/designs";
import {
  DESIGN_DOWNLOADS_BUCKET,
  DESIGN_ORIGINALS_BUCKET,
  DESIGN_DOWNLOADS_TABLE,
  OVERRIDE_HIDDEN_MARKER,
  effectiveKeywords,
  isBuiltInSlug,
  overrideDiffers,
  rowIsHidden,
  type DesignRow,
} from "@/lib/designsDb";
import { DESIGN_DOWNLOAD_COUNTS_VIEW } from "@/lib/designDownloadEvents";

/**
 * Admin tab for the Free Design Download section (owner, voice
 * calls 2026-12-12 ~16:52 and ~18:17: "Admin Panel থেকে
 * নিয়ন্ত্রণের ব্যবস্থা রাখবে পাশাপাশি" + "হ্যাঁ, ৩৪টাও
 * অ্যাডমিন থেকে নিয়ন্ত্রণযোগ্য করো"). The owner adds designs
 * (image upload with an auto-generated watermarked preview),
 * edits title / description / keywords / category, deletes
 * designs added here, and hides or shows each design —
 * including the built-in designs.
 * Editing or hiding a built-in upserts an override row with
 * the same slug (see src/lib/designsDb.ts for the merge and
 * the hidden-state marker); "Reset to original" deletes the
 * override row and restores the built-in exactly. The whole
 * section's show/hide switch lives in the Overview tab's
 * section list (registry-driven).
 *
 * Until supabase-design-downloads.sql runs, the tab shows the
 * plain setup-needed message and the public section runs on
 * the built-in catalog — the same defensive pattern as the
 * Notice Board tab.
 */

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function isMissingSetup(message: string): boolean {
  return /does not exist|not found|bucket|schema cache|relation/i.test(message);
}

/** Bucket-relative storage path from a public design URL, or
 *  null when the URL is not one of this bucket's objects. */
function storagePathFromPublicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/${DESIGN_DOWNLOADS_BUCKET}/`;
  const at = url.indexOf(marker);
  if (at < 0) return null;
  const raw = url.slice(at + marker.length).split(/[?#]/)[0];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Watermarked preview from the uploaded image, drawn in the
 *  browser (owner rule 2026-12-20 20:16-20:19 +06, Adobe
 *  Stock-style LIGHT watermark): sparse diagonal
 *  "teamitcenter.com" at low opacity so the design stays
 *  fully clear, a slim left-edge ID strip, NO bottom band.
 *  Max 900px wide, WebP (JPEG fallback). Geometry mirrors
 *  scripts/light_watermark.py so script-made and
 *  browser-made previews look identical. Also returns the
 *  original pixel dimensions for the design's size record. */
async function makePreview(file: File, slug: string): Promise<{ blob: Blob; widthPx: number; heightPx: number }> {
  const bitmap = await createImageBitmap(file);
  const widthPx = bitmap.width;
  const heightPx = bitmap.height;
  const scale = bitmap.width > 900 ? 900 / bitmap.width : 1;
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.drawImage(bitmap, 0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((-30 * Math.PI) / 180);
  const fs = Math.max(18, Math.round(w * 0.045));
  ctx.font = `700 ${fs}px Arial, sans-serif`;
  ctx.textAlign = "center";
  const text = "teamitcenter.com";
  const stepX = ctx.measureText(text).width * 2.0;
  const stepY = fs * 6.5;
  for (let y = -h; y < h; y += stepY) {
    for (let x = -w; x < w; x += stepX) {
      ctx.fillStyle = "rgba(0,0,0,0.10)";
      ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fillText(text, x, y);
    }
  }
  ctx.restore();

  // Slim left-edge ID strip (Adobe-style): semi-transparent
  // white band, tiny navy text reading bottom-to-top.
  const stripW = 18;
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.fillRect(0, 0, stripW, h);
  ctx.save();
  ctx.translate(stripW / 2, h - 6);
  ctx.rotate(-Math.PI / 2);
  ctx.font = "400 11px Arial, sans-serif";
  ctx.fillStyle = "#0a1a3a";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`teamitcenter.com | ${slug}`, 0, 0);
  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else canvas.toBlob((b2) => (b2 ? resolve(b2) : reject(new Error("Preview generation failed."))), "image/jpeg", 0.85);
      },
      "image/webp",
      0.82,
    );
  });
  return { blob, widthPx, heightPx };
}

type BuiltInView = {
  builtIn: Design;
  row?: DesignRow;
  title: string;
  description: string;
  keywords: string[];
  category: DesignCategory;
  hidden: boolean;
  edited: boolean;
};

function builtInView(builtIn: Design, row?: DesignRow): BuiltInView {
  if (!row) {
    return {
      builtIn,
      title: builtIn.title,
      description: builtIn.description,
      keywords: builtIn.keywords,
      category: builtIn.category,
      hidden: false,
      edited: false,
    };
  }
  return {
    builtIn,
    row,
    title: row.title,
    description: row.description ?? "",
    keywords: effectiveKeywords(row),
    category: (DESIGN_CATEGORIES.includes(row.category as DesignCategory)
      ? row.category
      : builtIn.category) as DesignCategory,
    hidden: rowIsHidden(row),
    edited: overrideDiffers(row, builtIn),
  };
}

function fieldsMatchOriginal(
  builtIn: Design,
  fields: { title: string; description: string; keywords: string[]; category: string },
): boolean {
  return (
    fields.title === builtIn.title &&
    fields.description === builtIn.description &&
    fields.category === builtIn.category &&
    fields.keywords.length === builtIn.keywords.length &&
    fields.keywords.every((k, i) => k === builtIn.keywords[i])
  );
}

export default function DesignDownloadsAdmin() {
  const { t } = useLanguage();
  const [rows, setRows] = useState<DesignRow[]>([]);
  // Per-design download counts (owner, 2026-12-12 ~19:51:
  // each design shows how many times it was downloaded).
  // Null until the counts view answers — the badge simply
  // stays hidden before download tracking is set up.
  const [downloadCounts, setDownloadCounts] = useState<Map<string, number> | null>(null);
  const [missing, setMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DesignCategory>("Christmas");
  const [description, setDescription] = useState("");
  const [keywords, setKeywords] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // Edit target: a DB row id, or "builtin:<slug>" for a built-in.
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<DesignCategory>("Christmas");
  const [editDescription, setEditDescription] = useState("");
  const [editKeywords, setEditKeywords] = useState("");
  const [confirmAction, setConfirmAction] = useState<
    { kind: "delete"; row: DesignRow } | { kind: "reset"; view: BuiltInView } | null
  >(null);

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      setMissing(true);
      return;
    }
    const { data, error: err } = await supabase
      .from(DESIGN_DOWNLOADS_TABLE)
      .select("id, slug, title, description, keywords, category, preview_url, download_url, hidden, created_at")
      .order("created_at", { ascending: false });
    setLoading(false);
    if (err) {
      if (isMissingSetup(err.message)) setMissing(true);
      else setError(t("admin.designs.error", { message: err.message }));
      return;
    }
    setMissing(false);
    setRows((data ?? []) as DesignRow[]);
    // Download counts per design (best-effort; a missing
    // counts view just leaves the badges hidden).
    try {
      const { data: counts, error: countsError } = await supabase
        .from(DESIGN_DOWNLOAD_COUNTS_VIEW)
        .select("slug, downloads");
      if (!countsError && counts) {
        setDownloadCounts(
          new Map(
            (counts as { slug: string; downloads: number | string }[]).map((c) => [
              c.slug,
              Number(c.downloads) || 0,
            ]),
          ),
        );
      }
    } catch {
      // Counts are informational only.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addDesign = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError(t("admin.designs.titleRequired"));
      return;
    }
    if (!file) {
      setError(t("admin.designs.imageRequired"));
      return;
    }
    setError("");
    setSaved("");
    setBusy(true);
    try {
      const slugBase = slugify(cleanTitle) || "design";
      const taken = new Set([...DESIGNS.map((d) => d.slug), ...rows.map((r) => r.slug)]);
      let slug = slugBase;
      let n = 2;
      while (taken.has(slug)) slug = `${slugBase}-${n++}`;

      const id = crypto.randomUUID();
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const downloadPath = `downloads/${id}.${ext}`;
      const preview = await makePreview(file, slug);
      const previewPath = `previews/${id}.${preview.blob.type === "image/webp" ? "webp" : "jpg"}`;

      const up1 = await uploadViaSignedUrl(supabase, DESIGN_ORIGINALS_BUCKET, downloadPath, file, { upsert: false });
      if (up1.error) throw up1.error;
      const up2 = await uploadViaSignedUrl(supabase, DESIGN_DOWNLOADS_BUCKET, previewPath, preview.blob, { contentType: preview.blob.type, upsert: false });
      if (up2.error) {
        await supabase.storage.from(DESIGN_ORIGINALS_BUCKET).remove([downloadPath]);
        throw up2.error;
      }

      // Originals are private: store only the storage path; the
      // download gate mints a signed URL server-side (M11).
      const downloadUrl = downloadPath;
      const previewUrl = supabase.storage.from(DESIGN_DOWNLOADS_BUCKET).getPublicUrl(previewPath).data.publicUrl;
      const kw = keywords.split(",").map((k) => k.trim()).filter(Boolean).slice(0, 49);

      const { error: insErr } = await supabase.from(DESIGN_DOWNLOADS_TABLE).insert({
        slug,
        title: cleanTitle,
        description: description.trim(),
        keywords: kw,
        category,
        preview_url: previewUrl,
        download_url: downloadUrl,
        hidden: false,
        // Original size (owner rule 2026-12-20); columns
        // arrive with DESIGN-DIMENSIONS-SQL.sql.
        width_px: preview.widthPx,
        height_px: preview.heightPx,
        file_size: file.size,
      });
      if (insErr && /width_px|height_px|file_size|column/i.test(insErr.message)) {
        // Dimension columns not created yet — retry without
        // them so uploads keep working before the SQL runs.
        const retry = await supabase.from(DESIGN_DOWNLOADS_TABLE).insert({
          slug,
          title: cleanTitle,
          description: description.trim(),
          keywords: kw,
          category,
          preview_url: previewUrl,
          download_url: downloadUrl,
          hidden: false,
        });
        if (retry.error) {
          await supabase.storage.from(DESIGN_ORIGINALS_BUCKET).remove([downloadPath]);
          await supabase.storage.from(DESIGN_DOWNLOADS_BUCKET).remove([previewPath]);
          throw retry.error;
        }
      } else if (insErr) {
        await supabase.storage.from(DESIGN_ORIGINALS_BUCKET).remove([downloadPath]);
        await supabase.storage.from(DESIGN_DOWNLOADS_BUCKET).remove([previewPath]);
        throw insErr;
      }
      setTitle("");
      setDescription("");
      setKeywords("");
      setFile(null);
      setSaved(t("admin.designs.added", { title: cleanTitle }));
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (isMissingSetup(message)) {
        setMissing(true);
        setError(t("admin.designs.setupNeeded"));
      } else {
        setError(t("admin.designs.error", { message }));
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleHidden = async (row: DesignRow) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setError("");
    setSaved("");
    const { error: err } = await supabase
      .from(DESIGN_DOWNLOADS_TABLE)
      .update({ hidden: !row.hidden })
      .eq("id", row.id);
    if (err) {
      setError(t("admin.designs.error", { message: err.message }));
      return;
    }
    setSaved(t("admin.designs.saved"));
    await load();
  };

  const requestDelete = (row: DesignRow) => {
    if (isBuiltInSlug(row.slug)) return;
    setError("");
    setSaved("");
    setConfirmAction({ kind: "delete", row });
  };

  /** Permanently delete an admin-added design. Built-in slugs
   *  are refused here: their DB row is only an override, and
   *  "Reset to original" is the delete path for that row. The
   *  DB row is deleted first (the source of truth); storage
   *  cleanup is best-effort afterwards and never runs when the
   *  row deletion fails. */
  const performDelete = async (row: DesignRow) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (isBuiltInSlug(row.slug)) return;
    setError("");
    setSaved("");
    setBusy(true);
    try {
      const { error: delErr } = await supabase
        .from(DESIGN_DOWNLOADS_TABLE)
        .delete()
        .eq("id", row.id);
      if (delErr) throw delErr;

      let storageWarning = "";
      const previewPathToRemove = storagePathFromPublicUrl(row.preview_url);
      if (previewPathToRemove) {
        const { error: storageErr } = await supabase.storage
          .from(DESIGN_DOWNLOADS_BUCKET)
          .remove([previewPathToRemove]);
        if (storageErr) storageWarning = storageErr.message;
      }
      const originalPath =
        storagePathFromPublicUrl(row.download_url) ??
        (row.download_url && !row.download_url.startsWith("http") ? row.download_url : null);
      if (originalPath) {
        const { error: storageErr } = await supabase.storage
          .from(DESIGN_ORIGINALS_BUCKET)
          .remove([originalPath]);
        if (storageErr) storageWarning = storageErr.message;
      }

      if (editKey === row.id) setEditKey(null);
      await load();
      setSaved(t("admin.designs.deleted", { title: row.title }));
      if (storageWarning) setError(t("admin.designs.error", { message: storageWarning }));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (isMissingSetup(message)) {
        setMissing(true);
        setError(t("admin.designs.setupNeeded"));
      } else {
        setError(t("admin.designs.error", { message }));
      }
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (row: DesignRow) => {
    setEditKey(row.id);
    setEditTitle(row.title);
    setEditCategory((DESIGN_CATEGORIES.includes(row.category as DesignCategory) ? row.category : "Christmas") as DesignCategory);
    setEditDescription(row.description ?? "");
    setEditKeywords(effectiveKeywords(row).join(", "));
    setError("");
    setSaved("");
  };

  const saveEdit = async (row: DesignRow) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setError(t("admin.designs.titleRequired"));
      return;
    }
    setBusy(true);
    const kw = editKeywords.split(",").map((k) => k.trim()).filter(Boolean).slice(0, 49);
    const { error: err } = await supabase
      .from(DESIGN_DOWNLOADS_TABLE)
      .update({ title: cleanTitle, description: editDescription.trim(), keywords: kw, category: editCategory })
      .eq("id", row.id);
    setBusy(false);
    if (err) {
      setError(t("admin.designs.error", { message: err.message }));
      return;
    }
    setEditKey(null);
    setSaved(t("admin.designs.saved"));
    await load();
  };

  /** Save a built-in's effective fields as its override row.
   *  When the result is visible and identical to the original,
   *  the override row is removed instead (clean original). */
  const saveBuiltIn = async (
    view: BuiltInView,
    fields: { title: string; description: string; keywords: string[]; category: DesignCategory; hidden: boolean },
  ): Promise<boolean> => {
    const supabase = getSupabase();
    if (!supabase) return false;
    setError("");
    setSaved("");
    setBusy(true);
    try {
      if (!fields.hidden && fieldsMatchOriginal(view.builtIn, fields)) {
        if (view.row) {
          const { error: delErr } = await supabase
            .from(DESIGN_DOWNLOADS_TABLE)
            .delete()
            .eq("slug", view.builtIn.slug);
          if (delErr) throw delErr;
        }
      } else {
        const { error: upErr } = await supabase.from(DESIGN_DOWNLOADS_TABLE).upsert(
          {
            slug: view.builtIn.slug,
            title: fields.title,
            description: fields.description,
            keywords: fields.hidden ? [...fields.keywords, OVERRIDE_HIDDEN_MARKER] : fields.keywords,
            category: fields.category,
            preview_url: view.builtIn.preview,
            download_url: view.builtIn.download,
            hidden: false,
          },
          { onConflict: "slug" },
        );
        if (upErr) throw upErr;
      }
      setSaved(t("admin.designs.saved"));
      await load();
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (isMissingSetup(message)) {
        setMissing(true);
        setError(t("admin.designs.setupNeeded"));
      } else {
        setError(t("admin.designs.error", { message }));
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggleBuiltInHidden = async (view: BuiltInView) => {
    await saveBuiltIn(view, {
      title: view.title,
      description: view.description,
      keywords: view.keywords,
      category: view.category,
      hidden: !view.hidden,
    });
  };

  const startEditBuiltIn = (view: BuiltInView) => {
    setEditKey(`builtin:${view.builtIn.slug}`);
    setEditTitle(view.title);
    setEditCategory(view.category);
    setEditDescription(view.description);
    setEditKeywords(view.keywords.join(", "));
    setError("");
    setSaved("");
  };

  const saveEditBuiltIn = async (view: BuiltInView) => {
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setError(t("admin.designs.titleRequired"));
      return;
    }
    const kw = editKeywords.split(",").map((k) => k.trim()).filter(Boolean).slice(0, 49);
    const ok = await saveBuiltIn(view, {
      title: cleanTitle,
      description: editDescription.trim(),
      keywords: kw,
      category: editCategory,
      hidden: view.hidden,
    });
    if (ok) setEditKey(null);
  };

  const requestReset = (view: BuiltInView) => {
    if (!view.row) return;
    setError("");
    setSaved("");
    setConfirmAction({ kind: "reset", view });
  };

  const performReset = async (view: BuiltInView) => {
    const supabase = getSupabase();
    if (!supabase || !view.row) return;
    setError("");
    setSaved("");
    setBusy(true);
    const { error: err } = await supabase
      .from(DESIGN_DOWNLOADS_TABLE)
      .delete()
      .eq("slug", view.builtIn.slug);
    setBusy(false);
    if (err) {
      setError(t("admin.designs.error", { message: err.message }));
      return;
    }
    setEditKey(null);
    setSaved(t("admin.designs.resetDone", { title: view.builtIn.title }));
    await load();
  };

  const handleConfirmAction = () => {
    const action = confirmAction;
    if (!action) return;
    setConfirmAction(null);
    if (action.kind === "delete") void performDelete(action.row);
    else void performReset(action.view);
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-cyan focus:outline-none";
  const labelCls = "block text-sm font-semibold text-navy";
  const btnCls =
    "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-bg disabled:cursor-not-allowed disabled:opacity-40";
  const deleteBtnCls =
    "rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40";

  const renderEditForm = (onSave: () => void) => (
    <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
      <div>
        <label className={labelCls}>{t("admin.designs.fieldTitle")}</label>
        <input className={`${inputCls} mt-1`} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
      </div>
      <div>
        <label className={labelCls}>{t("admin.designs.fieldCategory")}</label>
        <select className={`${inputCls} mt-1`} value={editCategory} onChange={(e) => setEditCategory(e.target.value as DesignCategory)}>
          {DESIGN_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelCls}>{t("admin.designs.fieldDescription")}</label>
        <textarea className={`${inputCls} mt-1`} rows={3} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className={labelCls}>{t("admin.designs.fieldKeywords")}</label>
        <textarea className={`${inputCls} mt-1`} rows={2} value={editKeywords} onChange={(e) => setEditKeywords(e.target.value)} />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <button
          type="button"
          disabled={busy}
          onClick={onSave}
          className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition enabled:hover:bg-navyDark disabled:opacity-40"
        >
          {t("admin.designs.save")}
        </button>
        <button
          type="button"
          onClick={() => setEditKey(null)}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg"
        >
          {t("admin.designs.cancel")}
        </button>
      </div>
    </div>
  );

  const adminRows = rows.filter((r) => !isBuiltInSlug(r.slug));
  const overrideBySlug = new Map(rows.filter((r) => isBuiltInSlug(r.slug)).map((r) => [r.slug, r]));

  // Download-count badge beside each design (owner,
  // 2026-12-12 ~19:51). Hidden until tracking answers.
  const downloadsBadge = (slug: string) =>
    downloadCounts === null ? null : (
      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-cyan/10 px-2 py-0.5 text-[11px] font-semibold text-navy">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12" />
          <path d="m6 11 6 6 6-6" />
          <path d="M4 21h16" />
        </svg>
        {t("admin.designs.downloadsCount", { count: downloadCounts.get(slug) ?? 0 })}
      </span>
    );

  return (
    <div>
      <h3 className="text-lg font-bold text-navy">{t("admin.designs.title")}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{t("admin.designs.desc")}</p>

      {missing ? (
        <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{t("admin.designs.setupNeeded")}</p>
      ) : null}
      {error ? <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{saved}</p> : null}

      {!missing ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-bg p-5">
          <h4 className="text-base font-bold text-navy">{t("admin.designs.addTitle")}</h4>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="design-title">{t("admin.designs.fieldTitle")}</label>
              <input id="design-title" className={`${inputCls} mt-1`} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="design-category">{t("admin.designs.fieldCategory")}</label>
              <select
                id="design-category"
                className={`${inputCls} mt-1`}
                value={category}
                onChange={(e) => setCategory(e.target.value as DesignCategory)}
              >
                {DESIGN_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="design-description">{t("admin.designs.fieldDescription")}</label>
              <textarea id="design-description" className={`${inputCls} mt-1`} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="design-keywords">{t("admin.designs.fieldKeywords")}</label>
              <textarea id="design-keywords" className={`${inputCls} mt-1`} rows={2} value={keywords} onChange={(e) => setKeywords(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="design-image">{t("admin.designs.fieldImage")}</label>
              <input
                id="design-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={`${inputCls} mt-1`}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <p className="mt-1 text-xs text-slate-500">{t("admin.designs.previewNote")}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={addDesign}
            className="mt-4 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white transition enabled:hover:bg-navyDark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? t("admin.designs.adding") : t("admin.designs.addButton")}
          </button>
        </div>
      ) : null}

      <h4 className="mt-8 text-base font-bold text-navy">{t("admin.designs.listTitle")}</h4>
      {loading ? <p className="mt-3 text-sm text-slate-500">{t("admin.designs.loading")}</p> : null}

      <ul className="mt-4 space-y-3">
        {adminRows.map((row) => (
          <li key={row.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={row.preview_url} alt={row.title} className="h-16 w-14 rounded-md bg-slate-100 object-contain" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-navy">{row.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {row.category} · {t("admin.designs.addedByAdmin")} · {row.hidden ? t("admin.designs.hidden") : t("admin.designs.visible")}
                  {downloadsBadge(row.slug)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/free-design-downloads/${row.slug}`}
                  target="_blank"
                  className={btnCls}
                >
                  {t("admin.designs.viewPage")}
                </Link>
                <button
                  type="button"
                  disabled={busy || missing}
                  onClick={() => toggleHidden(row)}
                  className={btnCls}
                >
                  {row.hidden ? t("admin.designs.show") : t("admin.designs.hide")}
                </button>
                <button
                  type="button"
                  disabled={missing}
                  onClick={() => (editKey === row.id ? setEditKey(null) : startEdit(row))}
                  className={btnCls}
                >
                  {t("admin.designs.edit")}
                </button>
                <button
                  type="button"
                  disabled={busy || missing}
                  onClick={() => requestDelete(row)}
                  className={deleteBtnCls}
                >
                  {t("admin.designs.delete")}
                </button>
              </div>
            </div>
            {editKey === row.id ? renderEditForm(() => void saveEdit(row)) : null}
          </li>
        ))}
        {DESIGNS.map((builtIn) => {
          const view = builtInView(builtIn, overrideBySlug.get(builtIn.slug));
          const key = `builtin:${builtIn.slug}`;
          return (
            <li key={builtIn.slug} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={builtIn.preview} alt={view.title} className="h-16 w-14 rounded-md bg-slate-100 object-contain" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-navy">{view.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {view.category} · {t("admin.designs.builtIn")}
                    {view.edited ? ` · ${t("admin.designs.edited")}` : ""} ·{" "}
                    {view.hidden ? t("admin.designs.hidden") : t("admin.designs.visible")}
                    {downloadsBadge(builtIn.slug)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/free-design-downloads/${builtIn.slug}`}
                    target="_blank"
                    className={btnCls}
                  >
                    {t("admin.designs.viewPage")}
                  </Link>
                  <button
                    type="button"
                    disabled={busy || missing}
                    onClick={() => void toggleBuiltInHidden(view)}
                    className={btnCls}
                  >
                    {view.hidden ? t("admin.designs.show") : t("admin.designs.hide")}
                  </button>
                  <button
                    type="button"
                    disabled={missing}
                    onClick={() => (editKey === key ? setEditKey(null) : startEditBuiltIn(view))}
                    className={btnCls}
                  >
                    {t("admin.designs.edit")}
                  </button>
                  {view.row ? (
                    <button
                      type="button"
                      disabled={busy || missing}
                      onClick={() => requestReset(view)}
                      className={btnCls}
                    >
                      {t("admin.designs.reset")}
                    </button>
                  ) : null}
                </div>
              </div>
              {editKey === key ? renderEditForm(() => void saveEditBuiltIn(view)) : null}
            </li>
          );
        })}
      </ul>

      {confirmAction ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="presentation"
          onClick={() => setConfirmAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="design-confirm-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 id="design-confirm-title" className="text-base font-bold text-navy">
              {confirmAction.kind === "delete"
                ? t("admin.designs.deleteModalTitle")
                : t("admin.designs.resetModalTitle")}
            </h4>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {confirmAction.kind === "delete"
                ? t("admin.designs.deleteConfirm", { title: confirmAction.row.title })
                : t("admin.designs.resetConfirm", { title: confirmAction.view.title })}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("admin.designs.cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmAction}
                className={
                  confirmAction.kind === "delete"
                    ? "rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition enabled:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                    : "rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition enabled:hover:bg-navyDark disabled:cursor-not-allowed disabled:opacity-40"
                }
              >
                {confirmAction.kind === "delete"
                  ? t("admin.designs.delete")
                  : t("admin.designs.resetButton")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
