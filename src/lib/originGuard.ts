import type { NextRequest } from "next/server";

/** CSRF defence-in-depth (security perimeter 2026-12-22): mutating
 * requests must be same-origin. Browsers always send Origin on
 * POST/PUT/PATCH/DELETE; absence means non-browser client — allow
 * only when Sec-Fetch-Site also absent (server-to-server/tests),
 * reject explicit cross-site. */
export function isCrossSiteMutation(req: NextRequest): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return false;
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== req.headers.get("host");
  } catch {
    return true;
  }
}
