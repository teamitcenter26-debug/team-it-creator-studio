/**
 * "Download Embedded File" — writes the generated title, description and
 * keywords INTO the image file itself, in the browser:
 * - JPEG: real EXIF via piexifjs (ImageDescription, XPKeywords, UserComment).
 * - PNG: standard tEXt chunks (Title / Description / Keywords).
 * - WebP and anything else: embedding is not possible in the browser, so
 *   the original file downloads unchanged WITH a metadata sidecar .txt —
 *   never a fake "embedded" file.
 */

export type FileMeta = {
  title: string;
  description: string;
  keywords: string[];
};

export type EmbedOutcome = {
  downloads: { blob: Blob; filename: string }[];
  /** Plain note for the user when a file could not be embedded (e.g. WebP). */
  note: string | null;
};

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

function latin1Bytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out[i] = code <= 255 ? code : 63; // "?" for characters Latin-1 cannot hold
  }
  return out;
}

function utf16leBytes(text: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out.push(code & 0xff, (code >> 8) & 0xff);
  }
  return out;
}

/* ---- CRC32 (for PNG chunks) ---- */

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/* ---- PNG tEXt embedding ---- */

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function embedPngText(dataUrl: string, entries: { key: string; value: string }[]): string {
  const bytes = dataUrlToBytes(dataUrl);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== sig[i]) throw new Error("That file is not a PNG image.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  type Chunk = { type: string; raw: Uint8Array; keyword: string | null };
  const chunks: Chunk[] = [];
  let off = 8;
  while (off + 8 <= bytes.length) {
    const len = view.getUint32(off);
    const type = String.fromCharCode(...bytes.subarray(off + 4, off + 8));
    const raw = bytes.slice(off, off + 12 + len);
    let keyword: string | null = null;
    if (type === "tEXt" || type === "iTXt") {
      const data = bytes.subarray(off + 8, off + 8 + len);
      const nul = data.indexOf(0);
      const kwBytes = nul === -1 ? data : data.subarray(0, nul);
      keyword = Array.from(kwBytes, (b) => String.fromCharCode(b)).join("").toLowerCase();
    }
    chunks.push({ type, raw, keyword });
    off += 12 + len;
    if (type === "IEND") break;
  }
  const keys = new Set(entries.map((e) => e.key.toLowerCase()));
  const kept = chunks.filter((c) => !(c.keyword !== null && keys.has(c.keyword)));
  const parts: Uint8Array[] = [bytes.slice(0, 8)];
  for (const c of kept) {
    if (c.type === "IEND") {
      for (const e of entries) {
        const kw = latin1Bytes(e.key);
        const val = latin1Bytes(e.value);
        const data = new Uint8Array(kw.length + 1 + val.length);
        data.set(kw, 0);
        data[kw.length] = 0;
        data.set(val, kw.length + 1);
        parts.push(pngChunk("tEXt", data));
      }
    }
    parts.push(c.raw);
  }
  const total = parts.reduce((n, a) => n + a.length, 0);
  const merged = new Uint8Array(total);
  let pos = 0;
  for (const a of parts) {
    merged.set(a, pos);
    pos += a.length;
  }
  return bytesToDataUrl(merged, "image/png");
}

/* ---- JPEG EXIF embedding (piexifjs, loaded only when needed) ---- */

type PiexifLike = {
  load: (dataUrl: string) => Record<string, Record<number, unknown>>;
  dump: (exifObj: Record<string, Record<number, unknown>>) => string;
  insert: (exifBytes: string, dataUrl: string) => string;
  ImageIFD: { ImageDescription: number; XPKeywords: number };
  ExifIFD: { UserComment: number };
};

async function embedJpegExif(dataUrl: string, meta: FileMeta): Promise<string> {
  const mod = (await import("piexifjs")) as unknown as { default?: PiexifLike };
  const piexif: PiexifLike = mod.default ?? (mod as unknown as PiexifLike);
  let exifObj: Record<string, Record<number, unknown>>;
  try {
    exifObj = piexif.load(dataUrl);
  } catch {
    throw new Error("Could not read the EXIF data of this JPEG file.");
  }
  const zeroth = exifObj["0th"] ?? {};
  zeroth[piexif.ImageIFD.ImageDescription] = meta.title;
  zeroth[piexif.ImageIFD.XPKeywords] = utf16leBytes(meta.keywords.join("; "));
  exifObj["0th"] = zeroth;
  // UserComment lives in the Exif IFD, not the 0th IFD — putting it in
  // 0th makes piexifjs crash while packing the EXIF block. piexifjs
  // types UserComment as Ascii, so it takes a plain string (with the
  // standard 8-byte "ASCII" character-code header), not a byte array —
  // an array would be stored as comma-joined digits.
  const exif = exifObj["Exif"] ?? {};
  exif[piexif.ExifIFD.UserComment] = `ASCII\0\0\0${meta.description}`;
  exifObj["Exif"] = exif;
  try {
    return piexif.insert(piexif.dump(exifObj), dataUrl);
  } catch {
    throw new Error("Could not write EXIF data into this JPEG file.");
  }
}

function sidecarText(name: string, meta: FileMeta): string {
  return [
    `File: ${name}`,
    ``,
    `Title:`,
    meta.title,
    ``,
    `Description:`,
    meta.description,
    ``,
    `Keywords (${meta.keywords.length}):`,
    meta.keywords.join(", "),
    ``,
  ].join("\n");
}

function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, "") || "image";
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Embeds metadata into one image file and returns the file(s) to download.
 * JPEG → EXIF embedded. PNG → tEXt chunks embedded. Anything else (e.g.
 * WebP) → the original file unchanged + a metadata sidecar .txt, with a
 * plain note explaining why.
 */
export async function embedMetadataFile(args: {
  name: string;
  mime: string;
  dataUrl: string;
  meta: FileMeta;
}): Promise<EmbedOutcome> {
  const { name, mime, dataUrl, meta } = args;
  if (mime === "image/jpeg") {
    const embedded = await embedJpegExif(dataUrl, meta);
    return { downloads: [{ blob: await dataUrlToBlob(embedded), filename: name }], note: null };
  }
  if (mime === "image/png") {
    const embedded = embedPngText(dataUrl, [
      { key: "Title", value: meta.title },
      { key: "Description", value: meta.description },
      { key: "Keywords", value: meta.keywords.join(", ") },
    ]);
    return { downloads: [{ blob: await dataUrlToBlob(embedded), filename: name }], note: null };
  }
  return {
    downloads: [
      { blob: await dataUrlToBlob(dataUrl), filename: name },
      { blob: new Blob([sidecarText(name, meta)], { type: "text/plain" }), filename: `${baseName(name)}-metadata.txt` },
    ],
    note: `${name}: WebP files cannot carry embedded metadata in the browser, so the original file downloads unchanged with a metadata sidecar .txt next to it.`,
  };
}
