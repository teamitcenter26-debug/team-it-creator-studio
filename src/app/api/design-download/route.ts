import { createHmac, timingSafeEqual } from "crypto";
import { readFile } from "fs/promises";
import path from "path";
import { NextResponse, type NextRequest } from "next/server";
import { getDesign } from "@/lib/designs";
import { findDesign } from "@/lib/designsDb";
import { recordDesignDownload } from "@/lib/designDownloadEvents";

/**
 * Free Design Download file gate (owner, voice call 2026-12-12
 * ~16:45): the clean design file is only served after the
 * visitor has gone through the ad steps and accepted the
 * owner's license on the design page. POST {slug,
 * licenseAccepted:true} issues a short-lived HMAC token; GET
 * with that token streams the file. Built-in designs stream
 * from private/designs/downloads (NOT under public/, so the
 * clean file has no guessable direct URL — this gated route
 * is the only way to it; next.config.js traces the private
 * files into this route's deployment bundle). Admin-added
 * designs redirect to their storage URL. No token / no
 * license → no file. Each successful download is recorded
 * for the Admin dashboard (owner, 2026-12-12 ~19:49);
 * recording is best-effort and never blocks the file.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOKEN_TTL_MS = 10 * 60 * 1000;

function secret(): string {
  return process.env.DESIGN_DOWNLOAD_SECRET || "team-it-design-download-dev-secret";
}

function sign(slug: string, format: string, expires: number): string {
  return createHmac("sha256", secret()).update(`${slug}.${format}.${expires}`).digest("hex");
}

function tokenValid(slug: string, format: string, expiresRaw: string | null, token: string | null): boolean {
  if (!expiresRaw || !token) return false;
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  const expected = sign(slug, format, expires);
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  let body: { slug?: unknown; licenseAccepted?: unknown; format?: unknown } | null = null;
  try {
    body = (await request.json()) as { slug?: unknown; licenseAccepted?: unknown; format?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const slug = typeof body?.slug === "string" ? body.slug : "";
  if (!slug || body?.licenseAccepted !== true) {
    return NextResponse.json({ error: "License acceptance is required." }, { status: 400 });
  }
  const design = await findDesign(slug);
  if (!design || design.hidden) {
    return NextResponse.json({ error: "Design not found." }, { status: 404 });
  }
  // Transparent-background PNG + JPG mode (owner, 2026-12-13):
  // "png" only for designs that carry a transparent version;
  // everything else serves the JPG exactly as before.
  const format = body?.format === "png" && design.transparentPng ? "png" : "jpg";
  const expires = Date.now() + TOKEN_TTL_MS;
  const token = sign(slug, format, expires);
  return NextResponse.json({
    url: `/api/design-download?slug=${encodeURIComponent(slug)}&format=${format}&expires=${expires}&token=${token}`,
  });
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  const format = request.nextUrl.searchParams.get("format") === "png" ? "png" : "jpg";
  const expires = request.nextUrl.searchParams.get("expires");
  const token = request.nextUrl.searchParams.get("token");
  if (!slug || !tokenValid(slug, format, expires, token)) {
    return NextResponse.json({ error: "This download link has expired. Please start the download again from the design page." }, { status: 403 });
  }
  const design = await findDesign(slug);
  if (!design || design.hidden) {
    return NextResponse.json({ error: "Design not found." }, { status: 404 });
  }

  // Download tracking (owner, 2026-12-12 ~19:49): a valid
  // token + confirmed design means this download counts.
  // recordDesignDownload never throws, so logging can never
  // block the file; refused requests above never reach here.
  await recordDesignDownload(slug);

  // Admin-added design: the file lives in Supabase Storage.
  if (design.fromAdmin) {
    return NextResponse.redirect(design.download);
  }

  // Built-in design: stream the shipped file from the private
  // folder (never a public URL). The slug comes from our own
  // catalog lookup, never raw user input.
  const builtIn = getDesign(slug);
  if (!builtIn) return NextResponse.json({ error: "Design not found." }, { status: 404 });
  try {
    const isPng = format === "png" && builtIn.transparentPng;
    const filePath = isPng
      ? path.join(process.cwd(), "private", "designs", "downloads-png", `${builtIn.slug}.png`)
      : path.join(process.cwd(), "private", "designs", "downloads", `${builtIn.slug}.jpg`);
    const bytes = await readFile(filePath);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": isPng ? "image/png" : "image/jpeg",
        "Content-Disposition": `attachment; filename="${builtIn.slug}.${isPng ? "png" : "jpg"}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "The design file could not be read." }, { status: 500 });
  }
}
