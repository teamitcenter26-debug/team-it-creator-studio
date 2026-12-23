import { createHmac, timingSafeEqual } from "crypto";
import { readFile } from "fs/promises";
import path from "path";
import { NextResponse, type NextRequest } from "next/server";
import { getDesign } from "@/lib/designs";
import { findDesign } from "@/lib/designsDb";
import { isCrossSiteMutation } from "@/lib/originGuard";
import { recordDesignDownload, sanitizeCountryCode } from "@/lib/designDownloadEvents";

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

const TOKEN_TTL_MS = 2 * 60 * 1000;

// Security fix (2026-12-16 audit, finding C1): the signing
// secret must come from the environment. Fail closed when it
// is missing — never sign with a known fallback value.
function secret(): string | null {
  const value = process.env.DESIGN_DOWNLOAD_SECRET;
  return value && value.length >= 32 ? value : null;
}

// Each token carries a single-use nonce (best-effort per
// instance) and a 2-minute TTL, so a leaked URL dies fast
// and cannot be replayed. IP binding was tried and removed:
// the address seen by the server can change between the
// token request and the download, which broke real
// downloads (verified live 2026-12-17).
const usedNonces = new Map<string, number>();

function clientIp(request: NextRequest): string {
  // Prefer x-real-ip: on Vercel it is set by the platform, while the
  // first x-forwarded-for entry is client-supplied and spoofable
  // (audit 2026-12-17, M12). Fall back to the LAST forwarded entry.
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return "unknown";
}

function sign(slug: string, format: string, expires: number, nonce: string): string | null {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key).update(`${slug}.${format}.${expires}.${nonce}`).digest("hex");
}

async function claimNonceDb(nonce: string, expires: number): Promise<boolean | null> {
  // Shared single-use store (audit 2026-12-17, M12): the
  // in-memory set below is per server instance, so a replay
  // landing on another instance slipped through (verified
  // live 2026-12-17). The download_nonces table's primary
  // key makes the claim atomic across instances: first
  // insert wins, a duplicate is a replay. Returns null when
  // the store is unreachable (caller falls back to memory).
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  try {
    const res = await fetch(`${url}/rest/v1/download_nonces`, {
      method: "POST",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ nonce, expires_at: new Date(expires).toISOString() }),
    });
    if (res.status === 201) return true;
    if (res.status === 409) return false;
    return null;
  } catch {
    return null;
  }
}

async function tokenValid(
  slug: string,
  format: string,
  expiresRaw: string | null,
  token: string | null,
  nonce: string | null,
): Promise<boolean> {
  if (!expiresRaw || !token || !nonce) return false;
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  const expected = sign(slug, format, expires, nonce);
  if (!expected) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  if (!(a.length === b.length && timingSafeEqual(a, b))) return false;
  if (usedNonces.has(nonce)) return false;
  const claimed = await claimNonceDb(nonce, expires);
  if (claimed === false) return false;
  usedNonces.set(nonce, expires);
  if (usedNonces.size > 5000) {
    const now = Date.now();
    for (const [key, exp] of usedNonces) if (exp < now) usedNonces.delete(key);
  }
  return true;
}

// Per-IP token-issuance throttle (audit finding H1): a
// script harvesting the library hits this quickly, while a
// human downloading designs one by one never does.
const issueLog = new Map<string, number[]>();
const ISSUE_LIMIT = 30;
const ISSUE_WINDOW_MS = 10 * 60 * 1000;

function issueAllowed(ip: string): boolean {
  const now = Date.now();
  const recent = (issueLog.get(ip) ?? []).filter((t) => now - t < ISSUE_WINDOW_MS);
  if (recent.length >= ISSUE_LIMIT) {
    issueLog.set(ip, recent);
    return false;
  }
  recent.push(now);
  issueLog.set(ip, recent);
  return true;
}

export async function POST(request: NextRequest) {
  if (isCrossSiteMutation(request)) return NextResponse.json({ error: "Cross-site request blocked." }, { status: 403 });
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
  const ip = clientIp(request);
  if (!issueAllowed(ip)) {
    return NextResponse.json(
      { error: "Too many downloads requested. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }
  const expires = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomUUID();
  const token = sign(slug, format, expires, nonce);
  if (!token) {
    return NextResponse.json({ error: "Downloads are temporarily unavailable." }, { status: 500 });
  }
  return NextResponse.json({
    url: `/api/design-download?slug=${encodeURIComponent(slug)}&format=${format}&expires=${expires}&nonce=${nonce}&token=${token}`,
  });
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  const format = request.nextUrl.searchParams.get("format") === "png" ? "png" : "jpg";
  const expires = request.nextUrl.searchParams.get("expires");
  const token = request.nextUrl.searchParams.get("token");
  const nonce = request.nextUrl.searchParams.get("nonce");
  if (!slug || !(await tokenValid(slug, format, expires, token, nonce))) {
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
  // The visitor's country (owner, 2026-12-17) comes from
  // Vercel's x-vercel-ip-country header — set by the
  // platform from the request IP, sanitized to a 2-letter
  // code (or null); the IP itself is never stored.
  const country = sanitizeCountryCode(request.headers.get("x-vercel-ip-country"));
  await recordDesignDownload(slug, country);

  // Admin-added design: the original lives in the PRIVATE
  // design-originals bucket (audit 2026-12-17, M11). The token
  // above is already verified; mint a short-lived signed URL
  // through the panel-design-download Edge Function, which
  // only answers calls carrying the shared internal secret.
  if (design.fromAdmin) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const panelSecret = process.env.PANEL_DESIGN_SECRET;
    if (!supabaseUrl || !anonKey || !panelSecret) {
      return NextResponse.json({ error: "Downloads are temporarily unavailable." }, { status: 500 });
    }
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/panel-design-download`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          "x-panel-design-secret": panelSecret,
        },
        body: JSON.stringify({ slug }),
      });
      const data = (await res.json()) as { ok?: boolean; url?: string };
      if (!res.ok || !data.ok || !data.url) {
        return NextResponse.json({ error: "The design file could not be read." }, { status: 404 });
      }
      return NextResponse.redirect(data.url);
    } catch {
      return NextResponse.json({ error: "The design file could not be read." }, { status: 502 });
    }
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
