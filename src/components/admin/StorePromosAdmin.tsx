"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";
import { getSupabase } from "@/lib/supabase/client";
import { uploadViaSignedUrl } from "@/lib/supabase/upload";
import {
  PROMO_IMAGE_HEIGHT,
  PROMO_IMAGE_WIDTH,
  STORE_PROMOS_BUCKET,
  STORE_PROMOS_TABLE,
  type StorePromoRow,
} from "@/lib/storePromosDb";
import { StorePromoCardView } from "@/components/StorePromoCard";
import type { StoreProduct } from "@/lib/storeProducts";

/**
 * Admin tab for the Wild Way Prints store promo card (owner,
 * voice call 2026-12-20 19:35 +06: "প্যানেল থেকে যাতে আমি
 * ডিজাইনগুলো চেঞ্জ করতে পারি... যে আমি যে সাইজ দেই না কেন
 * ওই তার নির্দিষ্ট সাইজ অনুযায়ী যাতে সেটআপ হয়ে যায়" —
 * change the designs from the panel; whatever size image
 * he gives auto-fits to the card's size).
 *
 * Auto-size (owner emphasis 19:38 +06: "যাতে আমাদের
 * ওয়েবসাইট এর নকশার সাথে মিলে কোন সমস্যা না হয়"): every
 * uploaded image is fitted in the browser to the card's
 * exact image size, 1152×1440 (4:5), CONTAIN on a white
 * background — the design is never cropped and never
 * distorted, whatever size the owner picks. The fitted
 * result previews inside the real approved card template
 * at true proportions before saving, so what he sees here
 * is exactly what the site shows. Very small images get a
 * plain warning but are still allowed. Because every saved
 * image is exactly 1152×1440, the card layout on the site
 * never shifts.
 *
 * Rows live in public.store_promos (STORE-PROMOS-SQL.sql);
 * images in the public promo-images bucket. Until the SQL
 * runs, the tab shows the setup-needed message and the
 * public card keeps running on the built-in catalog.
 */

function isMissingSetup(message: string): boolean {
  return /does not exist|not found|bucket|schema cache|relation/i.test(message);
}

/** Bucket-relative storage path from a public promo URL, or
 *  null when the URL is not one of this bucket's objects
 *  (seeded /blog/ paths return null — never deleted). */
function storagePathFromPublicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/${STORE_PROMOS_BUCKET}/`;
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

type FittedImage = {
  blob: Blob;
  previewUrl: string;
  sourceWidth: number;
  sourceHeight: number;
  lowRes: boolean;
};

/** Fit any picked image to the card's exact 1152×1440
 *  (4:5) frame: CONTAIN on white — whole design visible,
 *  aspect never distorted. Low-res = source under half the
 *  target in either dimension (warned, still allowed). */
async function fitPromoImage(file: File): Promise<FittedImage> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = PROMO_IMAGE_WIDTH;
  canvas.height = PROMO_IMAGE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PROMO_IMAGE_WIDTH, PROMO_IMAGE_HEIGHT);
  const scale = Math.min(PROMO_IMAGE_WIDTH / bitmap.width, PROMO_IMAGE_HEIGHT / bitmap.height);
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  ctx.drawImage(bitmap, Math.round((PROMO_IMAGE_WIDTH - w) / 2), Math.round((PROMO_IMAGE_HEIGHT - h) / 2), w, h);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Image fitting failed."))),
      "image/jpeg",
      0.9,
    );
  });
  return {
    blob,
    previewUrl: URL.createObjectURL(blob),
    sourceWidth: bitmap.width,
    sourceHeight: bitmap.height,
    lowRes: bitmap.width < PROMO_IMAGE_WIDTH / 2 || bitmap.height < PROMO_IMAGE_HEIGHT / 2,
  };
}

type Draft = {
  id: string | null; // null = new promo
  name: string;
  price: string;
  url: string;
  imageUrl: string; // existing image (edit without replacing)
  fitted: FittedImage | null;
  sortOrder: number;
};

const emptyDraft = (sortOrder: number): Draft => ({
  id: null,
  name: "",
  price: "",
  url: "",
  imageUrl: "",
  fitted: null,
  sortOrder,
});

export default function StorePromosAdmin() {
  const { t } = useLanguage();
  const [rows, setRows] = useState<StorePromoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StorePromoRow | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      setSetupNeeded(true);
      return;
    }
    setLoading(true);
    const { data, error: err } = await supabase
      .from(STORE_PROMOS_TABLE)
      .select("id, name, price, url, image_url, active, sort_order, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    setLoading(false);
    if (err) {
      if (isMissingSetup(err.message)) setSetupNeeded(true);
      else setError(err.message);
      return;
    }
    setSetupNeeded(false);
    setRows((data ?? []) as StorePromoRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (draft?.fitted) URL.revokeObjectURL(draft.fitted.previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flash = (msg: string) => {
    setSaved(msg);
    window.setTimeout(() => setSaved(""), 4000);
  };

  const pickImage = async (file: File | undefined) => {
    if (!file || !draft) return;
    setError("");
    try {
      const fitted = await fitPromoImage(file);
      if (draft.fitted) URL.revokeObjectURL(draft.fitted.previewUrl);
      setDraft({ ...draft, fitted });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("admin.storePromos.imageError"));
    }
  };

  const save = async () => {
    if (!draft || busy) return;
    const supabase = getSupabase();
    if (!supabase) {
      setSetupNeeded(true);
      return;
    }
    const name = draft.name.trim();
    const price = draft.price.trim();
    const url = draft.url.trim();
    if (!name || !price || !/^https:\/\//i.test(url)) {
      setError(t("admin.storePromos.fillAll"));
      return;
    }
    if (!draft.fitted && !draft.imageUrl) {
      setError(t("admin.storePromos.imageRequired"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      let imageUrl = draft.imageUrl;
      let replacedPath: string | null = null;
      if (draft.fitted) {
        const path = `promo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const up = await uploadViaSignedUrl(supabase, STORE_PROMOS_BUCKET, path, draft.fitted.blob, {
          contentType: "image/jpeg",
          upsert: false,
        });
        if (up.error) throw new Error(up.error.message);
        imageUrl = supabase.storage.from(STORE_PROMOS_BUCKET).getPublicUrl(path).data.publicUrl;
        replacedPath = storagePathFromPublicUrl(draft.imageUrl);
      }
      if (draft.id) {
        const { error: err } = await supabase
          .from(STORE_PROMOS_TABLE)
          .update({ name, price, url, image_url: imageUrl, sort_order: draft.sortOrder })
          .eq("id", draft.id);
        if (err) throw new Error(err.message);
      } else {
        const { error: err } = await supabase.from(STORE_PROMOS_TABLE).insert({
          name,
          price,
          url,
          image_url: imageUrl,
          active: true,
          sort_order: draft.sortOrder,
        });
        if (err) throw new Error(err.message);
      }
      // Best-effort cleanup of the replaced bucket image.
      if (replacedPath) await supabase.storage.from(STORE_PROMOS_BUCKET).remove([replacedPath]);
      if (draft.fitted) URL.revokeObjectURL(draft.fitted.previewUrl);
      setDraft(null);
      flash(t("admin.storePromos.saved"));
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("admin.storePromos.saveError");
      if (isMissingSetup(msg)) setSetupNeeded(true);
      else setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (row: StorePromoRow) => {
    if (busy) return;
    const supabase = getSupabase();
    if (!supabase) {
      setSetupNeeded(true);
      return;
    }
    setBusy(true);
    setError("");
    const { error: err } = await supabase
      .from(STORE_PROMOS_TABLE)
      .update({ active: !row.active })
      .eq("id", row.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, active: !r.active } : r)));
  };

  const move = async (row: StorePromoRow, dir: -1 | 1) => {
    if (busy) return;
    const supabase = getSupabase();
    if (!supabase) {
      setSetupNeeded(true);
      return;
    }
    const idx = rows.findIndex((r) => r.id === row.id);
    const other = rows[idx + dir];
    if (!other) return;
    setBusy(true);
    setError("");
    const a = await supabase.from(STORE_PROMOS_TABLE).update({ sort_order: other.sort_order }).eq("id", row.id);
    const b = a.error
      ? a
      : await supabase.from(STORE_PROMOS_TABLE).update({ sort_order: row.sort_order }).eq("id", other.id);
    setBusy(false);
    if (b.error) {
      setError(b.error.message);
      return;
    }
    await load();
  };

  const performDelete = async (row: StorePromoRow) => {
    const supabase = getSupabase();
    if (!supabase) {
      setSetupNeeded(true);
      return;
    }
    setBusy(true);
    setError("");
    const { error: err } = await supabase.from(STORE_PROMOS_TABLE).delete().eq("id", row.id);
    if (err) {
      setBusy(false);
      setError(err.message);
      return;
    }
    const path = storagePathFromPublicUrl(row.image_url);
    if (path) await supabase.storage.from(STORE_PROMOS_BUCKET).remove([path]);
    setBusy(false);
    setConfirmDelete(null);
    flash(t("admin.storePromos.deleted", { name: row.name }));
    await load();
  };

  const startEdit = (row: StorePromoRow) => {
    if (draft?.fitted) URL.revokeObjectURL(draft.fitted.previewUrl);
    setError("");
    setDraft({
      id: row.id,
      name: row.name,
      price: row.price,
      url: row.url,
      imageUrl: row.image_url,
      fitted: null,
      sortOrder: row.sort_order,
    });
  };

  const previewProduct: StoreProduct | null = draft
    ? {
        name: draft.name.trim() || t("admin.storePromos.previewName"),
        price: draft.price.trim() || "$0.00",
        image: draft.fitted?.previewUrl ?? draft.imageUrl,
        imageAlt: draft.name.trim() || "Store promo preview",
        imageWidth: PROMO_IMAGE_WIDTH,
        imageHeight: PROMO_IMAGE_HEIGHT,
        url: /^https:\/\//i.test(draft.url.trim()) ? draft.url.trim() : "https://wildwayprints.com/",
      }
    : null;

  const inputCls =
    "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none";
  const labelCls = "block text-sm font-semibold text-slate-700";

  if (setupNeeded) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
        <p className="font-bold">{t("admin.storePromos.setupTitle")}</p>
        <p className="mt-2">{t("admin.storePromos.setupBody")}</p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-slate-600">{t("admin.storePromos.intro")}</p>
      {error && <p className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      {saved && <p className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-700">{saved}</p>}

      {!draft && (
        <button
          type="button"
          onClick={() => setDraft(emptyDraft(rows.length))}
          className="mt-4 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-cyan-700"
        >
          {t("admin.storePromos.addNew")}
        </button>
      )}

      {draft && previewProduct && (
        <div className="mt-5 grid gap-6 rounded-xl border border-slate-200 bg-slate-50 p-5 lg:grid-cols-[1fr_340px]">
          <div>
            <p className="text-base font-bold text-slate-900">
              {draft.id ? t("admin.storePromos.editTitle") : t("admin.storePromos.addTitle")}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={labelCls}>
                {t("admin.storePromos.name")}
                <input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </label>
              <label className={labelCls}>
                {t("admin.storePromos.price")}
                <input className={inputCls} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="$29.99" />
              </label>
            </div>
            <label className={`${labelCls} mt-4`}>
              {t("admin.storePromos.url")}
              <input className={inputCls} value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://wildwayprints.com/campaign/…" />
            </label>
            <div className="mt-4">
              <span className={labelCls}>{t("admin.storePromos.image")}</span>
              <p className="mt-1 text-xs text-slate-500">{t("admin.storePromos.imageHelp")}</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="mt-2 block text-sm"
                onChange={(e) => void pickImage(e.target.files?.[0])}
              />
              {draft.fitted && (
                <p className="mt-2 text-xs font-medium text-green-700">
                  {t("admin.storePromos.fitted", {
                    w: String(draft.fitted.sourceWidth),
                    h: String(draft.fitted.sourceHeight),
                  })}
                </p>
              )}
              {draft.fitted?.lowRes && (
                <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  {t("admin.storePromos.lowRes")}
                </p>
              )}
              {!draft.fitted && draft.imageUrl && (
                <p className="mt-2 text-xs text-slate-500">{t("admin.storePromos.keepImage")}</p>
              )}
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void save()}
                disabled={busy}
                className="rounded-lg bg-cyan-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-cyan-700 disabled:opacity-50"
              >
                {busy ? t("admin.storePromos.saving") : t("admin.storePromos.save")}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (draft.fitted) URL.revokeObjectURL(draft.fitted.previewUrl);
                  setDraft(null);
                }}
                disabled={busy}
                className="rounded-lg border border-slate-300 px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                {t("admin.storePromos.cancel")}
              </button>
            </div>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{t("admin.storePromos.previewTitle")}</p>
            <p className="mt-1 text-xs text-slate-500">{t("admin.storePromos.previewHelp")}</p>
            <div className="mt-3">
              <StorePromoCardView product={previewProduct} widthClass="max-w-[320px]" />
            </div>
          </div>
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <p className="text-sm text-slate-600">{t("admin.storePromos.loading")}</p>
        ) : rows.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            {t("admin.storePromos.none")}
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {rows.map((row, i) => (
              <li key={row.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={row.image_url}
                  alt={row.name}
                  className="h-16 w-[52px] shrink-0 rounded-md border border-slate-200 bg-white object-contain"
                />
                <div className="min-w-[180px] flex-1">
                  <p className="text-sm font-bold text-slate-900">{row.name}</p>
                  <p className="text-xs text-slate-500">
                    {row.price} ·{" "}
                    <a href={row.url} target="_blank" rel="noreferrer" className="text-cyan-700 underline">
                      {t("admin.storePromos.openProduct")}
                    </a>
                  </p>
                  <p className={`text-xs font-semibold ${row.active ? "text-green-700" : "text-slate-400"}`}>
                    {row.active ? t("admin.storePromos.active") : t("admin.storePromos.inactive")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" disabled={busy || i === 0} onClick={() => void move(row, -1)} className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40" aria-label={t("admin.storePromos.moveUp")}>↑</button>
                  <button type="button" disabled={busy || i === rows.length - 1} onClick={() => void move(row, 1)} className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40" aria-label={t("admin.storePromos.moveDown")}>↓</button>
                  <button type="button" disabled={busy} onClick={() => void toggleActive(row)} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40">
                    {row.active ? t("admin.storePromos.hide") : t("admin.storePromos.show")}
                  </button>
                  <button type="button" disabled={busy} onClick={() => startEdit(row)} className="rounded-md border border-cyan-600 px-3 py-1.5 text-xs font-bold text-cyan-700 hover:bg-cyan-50 disabled:opacity-40">
                    {t("admin.storePromos.edit")}
                  </button>
                  <button type="button" disabled={busy} onClick={() => setConfirmDelete(row)} className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-40">
                    {t("admin.storePromos.delete")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <p className="text-base font-bold text-slate-900">{t("admin.storePromos.deleteTitle")}</p>
            <p className="mt-2 text-sm text-slate-600">
              {t("admin.storePromos.deleteBody", { name: confirmDelete.name })}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setConfirmDelete(null)} disabled={busy} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50">
                {t("admin.storePromos.cancel")}
              </button>
              <button type="button" onClick={() => void performDelete(confirmDelete)} disabled={busy} className="rounded-lg bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">
                {t("admin.storePromos.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
