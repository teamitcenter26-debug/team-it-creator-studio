import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Direct-to-Supabase storage upload via a signed upload URL.
 *
 * Why not supabase.storage.from(bucket).upload(...)?
 * The browser client points at the same-origin /api/sb BFF proxy so the
 * real session can stay in HttpOnly cookies. Routing file bodies through
 * that proxy hits Vercel's ~4.5 MB serverless request-body limit, which
 * would break large uploads (paid-class videos, PDFs).
 *
 * Flow: createSignedUploadUrl goes through the proxy (small JSON call,
 * real token injected server-side, RLS still decides). The returned token
 * is scoped to exactly one object path and short-lived, so the file body
 * can then be PUT straight to Supabase Storage with no session token
 * involved. No credentials reach browser JS.
 */

export interface SignedUploadOptions {
  contentType?: string;
  upsert?: boolean;
  cacheControl?: string;
}

export interface SignedUploadResult {
  data: { path: string; fullPath: string } | null;
  error: SignedUploadError | null;
}

export class SignedUploadError extends Error {
  status: number;
  statusCode: string;
  constructor(message: string, status = 0, statusCode = "") {
    super(message);
    this.name = "SignedUploadError";
    this.status = status;
    this.statusCode = statusCode || String(status);
  }
}

function realSupabaseBase(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
}

function encodePath(path: string): string {
  return path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export async function uploadViaSignedUrl(
  supabase: SupabaseClient,
  bucket: string,
  path: string,
  file: File | Blob,
  options: SignedUploadOptions = {},
): Promise<SignedUploadResult> {
  const upsert = options.upsert ?? false;

  // Step 1: mint the single-object upload token through the proxy.
  const signed = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(path, { upsert });
  if (signed.error || !signed.data) {
    const err = signed.error;
    return {
      data: null,
      error: new SignedUploadError(
        err?.message ?? "Could not create a signed upload URL.",
        (err as { status?: number } | null)?.status ?? 0,
      ),
    };
  }

  // Step 2: PUT the file body directly to Supabase Storage. The token
  // in the query string is the only credential; it authorises this one
  // object path only.
  const base = realSupabaseBase();
  if (!base) {
    return {
      data: null,
      error: new SignedUploadError("Supabase URL is not configured."),
    };
  }
  const url =
    `${base}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}` +
    `/${encodePath(path)}?token=${encodeURIComponent(signed.data.token)}`;

  const headers: Record<string, string> = {
    "Content-Type":
      options.contentType || file.type || "application/octet-stream",
  };
  if (upsert) headers["x-upsert"] = "true";
  if (options.cacheControl) {
    headers["cache-control"] = `max-age=${options.cacheControl}`;
  }

  let response: Response;
  try {
    response = await fetch(url, { method: "PUT", headers, body: file });
  } catch (cause) {
    return {
      data: null,
      error: new SignedUploadError(
        cause instanceof Error ? cause.message : "Upload request failed.",
      ),
    };
  }

  if (!response.ok) {
    let message = `Upload failed (${response.status}).`;
    try {
      const body = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (body.message) message = body.message;
      else if (body.error) message = body.error;
    } catch {
      // Non-JSON error body; keep the status-based message.
    }
    return {
      data: null,
      error: new SignedUploadError(message, response.status),
    };
  }

  return { data: { path, fullPath: `${bucket}/${path}` }, error: null };
}
