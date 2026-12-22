/**
 * Card thumbnail for a design preview (heavy fix 2026-12-22):
 * built-in previews are 900px WebP shown at ~300px on cards, so
 * cards use the 450px derivative in /designs/thumbs (same image,
 * watermark included, generated from the preview). The detail
 * page keeps the full 900px preview; downloads/originals are
 * untouched. Admin-added designs (external preview URL) pass
 * through unchanged.
 */
export function designThumbSrc(preview: string): string {
  return preview.startsWith("/designs/previews/")
    ? preview.replace("/designs/previews/", "/designs/thumbs/")
    : preview;
}
