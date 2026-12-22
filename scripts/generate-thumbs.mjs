// Heavy fix 2026-12-22: generate 450px card thumbnails from the
// 900px previews at build time, so 681 binary files never need to
// be uploaded to GitHub. Fail-safe: if sharp is unavailable, copy
// the preview instead — the site must never break over a thumbnail.
import { readdir, mkdir, copyFile, stat } from "node:fs/promises";
import path from "node:path";

const SRC = path.join(process.cwd(), "public/designs/previews");
const DST = path.join(process.cwd(), "public/designs/thumbs");

let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.warn("[thumbs] sharp unavailable, copying previews as-is");
}

await mkdir(DST, { recursive: true });
const files = (await readdir(SRC)).filter((f) => f.endsWith(".webp"));
let made = 0;
for (const f of files) {
  const src = path.join(SRC, f);
  const dst = path.join(DST, f);
  try {
    const [s, d] = await Promise.all([stat(src), stat(dst).catch(() => null)]);
    if (d && d.mtimeMs >= s.mtimeMs && d.size > 0) continue;
  } catch {}
  if (sharp) {
    await sharp(src).resize({ width: 450, withoutEnlargement: true }).webp({ quality: 80 }).toFile(dst);
  } else {
    await copyFile(src, dst);
  }
  made++;
}
console.log(`[thumbs] ${files.length} previews, ${made} thumbnails generated`);
