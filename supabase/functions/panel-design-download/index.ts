// panel-design-download — mints a short-lived signed URL for an
// admin-added (panel) design original stored in the PRIVATE
// "design-originals" bucket (audit 2026-12-17, M11).
//
// The Next.js download gate has already verified the visitor's
// single-use HMAC token before calling this function; this
// function only accepts calls carrying the shared internal
// secret header (x-panel-design-secret), which lives in the
// Edge Function secrets and in Vercel env — never in the browser.
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGINALS_BUCKET = "design-originals";
const SIGNED_URL_TTL_SECONDS = 120;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ ok: false }, 405);

  const expected = Deno.env.get("PANEL_DESIGN_SECRET") ?? "";
  const provided = req.headers.get("x-panel-design-secret") ?? "";
  if (!expected || provided !== expected) return json({ ok: false }, 403);

  let slug = "";
  try {
    const body = await req.json();
    slug = typeof body?.slug === "string" ? body.slug : "";
  } catch {
    return json({ ok: false }, 400);
  }
  if (!slug || slug.length > 200) return json({ ok: false }, 400);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const { data: row, error } = await supabase
    .from("design_downloads")
    .select("download_url, hidden")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !row || row.hidden) return json({ ok: false }, 404);

  // download_url stores the storage path inside design-originals
  // for panel designs uploaded after 2026-12-17. Older rows hold
  // a public URL in the design-downloads bucket — extract the
  // path and sign from the private bucket only when the object
  // was migrated; otherwise report not found so the gate fails
  // closed rather than leaking the public URL.
  const raw = String(row.download_url ?? "");
  const marker = `/object/public/${ORIGINALS_BUCKET}/`;
  const path = raw.includes(marker)
    ? raw.slice(raw.indexOf(marker) + marker.length)
    : raw.startsWith("http")
      ? ""
      : raw.replace(/^\/+/, "");
  if (!path) return json({ ok: false }, 404);

  const { data: signed, error: signError } = await supabase.storage
    .from(ORIGINALS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS, {
      download: `${slug}.jpg`,
    });
  if (signError || !signed?.signedUrl) return json({ ok: false }, 404);

  return json({ ok: true, url: signed.signedUrl });
});
