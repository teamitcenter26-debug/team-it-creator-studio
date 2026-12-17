// certificate-download — signed download links for certificates,
// ID cards and student registration cards (security fix,
// 2026-12-11 audit, finding H1).
//
// WHY: the three private buckets used to carry an "anyone can
// read" storage SELECT policy so a signed-out student could
// createSignedUrl after the lookup RPC matched registration +
// mobile. But SELECT on a bucket also allows LISTING it — anyone
// with the public anon key could enumerate and download every
// certificate/ID card, bypassing the registration+mobile gate.
// supabase-security-fixes-2026-12-11.sql section 12 drops those
// policies; this function is the replacement path.
//
// HOW: POST { kind: "certificate" | "id_card" |
// "registration_card", reg, mobile }. The function checks the
// exact registration number (upper/trim, same rule as the lookup
// RPCs) AND the mobile number (spaces/dashes ignored, same rule)
// with the service role, and only then returns a 5-minute signed
// URL with download disposition. No match -> { found: false }
// (same answer for wrong reg and wrong mobile — no oracle).
// The saved mobile number is never returned.
//
// No login required (students download signed out, owner rule).
// Simple in-memory rate limit per IP blunts guessing; the real
// gate is knowing BOTH numbers.
//
// Deploy: Supabase dashboard -> Edge Functions -> deploy this
// folder as "certificate-download" with Verify JWT OFF (the
// function is intentionally public; it validates the two numbers
// itself). SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

const ALLOWED_ORIGINS = new Set([
  "https://teamitcenter.com",
  "https://www.teamitcenter.com",
  "https://team-it-creator-studio.vercel.app",
  "http://localhost:3000",
]);

const KINDS: Record<string, { table: string; bucket: string; fallbackName: string }> = {
  certificate: { table: "certificates", bucket: "certificates", fallbackName: "certificate.pdf" },
  id_card: { table: "id_cards", bucket: "id-cards", fallbackName: "id-card.pdf" },
  registration_card: {
    table: "registration_cards",
    bucket: "registration-cards",
    fallbackName: "registration-card.pdf",
  },
};

// Throttling (audit 2026-12-17, M4): DB-backed counters keyed by
// IP + registration number (cert_guard / cert_record RPCs), so
// the limit holds across instances: 10 failures per IP+reg per
// hour locks that pair for an hour; 60 failures per IP per hour
// locks the IP. The in-memory map stays as a cheap first line.
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 30;
}

function clientIp(req: Request): string {
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return "unknown";
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.has(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(origin: string | null, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

const normMobile = (v: string) => {
  let d = v.replace(/\D/g, "");
  if (d.startsWith("880")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  return d;
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return json(origin, { ok: false, error: "method_not_allowed" }, 405);
  }
  const ip = clientIp(req);
  if (rateLimited(ip)) {
    return json(origin, { ok: false, error: "rate_limited" }, 429);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json(origin, { ok: false, error: "bad_request" }, 400);
  }
  const kind = KINDS[String(body.kind ?? "")];
  const reg = String(body.reg ?? "").trim().toUpperCase();
  const mobile = normMobile(String(body.mobile ?? ""));
  if (!kind || !reg || !mobile || reg.length > 64 || mobile.length > 32) {
    return json(origin, { ok: false, error: "bad_request" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) {
    return json(origin, { ok: false, error: "not_configured" }, 503);
  }
  const service = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // DB-backed lockout check (fails open only if the guard RPC
  // itself is unavailable — the in-memory limit above and the
  // two-number gate still apply; the failure is logged).
  const { data: guardOk, error: guardError } = await service.rpc("cert_guard", {
    p_ip: ip,
    p_reg: reg,
  });
  if (guardError) {
    console.error("certificate-download guard failed", guardError.message);
  } else if (guardOk === false) {
    return json(origin, { ok: false, error: "rate_limited" }, 429);
  }

  const { data: rows, error } = await service
    .from(kind.table)
    .select("file_path, file_name, mobile_number")
    .eq("registration_number", reg)
    .limit(5);
  if (error) {
    console.error("certificate-download lookup failed", error.message);
    return json(origin, { ok: false, error: "lookup_failed" }, 503);
  }
  const row = (rows ?? []).find(
    (r) => normMobile(String(r.mobile_number ?? "")) === mobile,
  ) as { file_path?: string; file_name?: string | null } | undefined;
  if (!row?.file_path) {
    await service.rpc("cert_record", { p_ip: ip, p_reg: reg, p_success: false });
    return json(origin, { ok: true, found: false });
  }
  await service.rpc("cert_record", { p_ip: ip, p_reg: reg, p_success: true });

  const fileName = row.file_name || kind.fallbackName;
  const { data: signed, error: signError } = await service.storage
    .from(kind.bucket)
    .createSignedUrl(row.file_path, 300, { download: fileName });
  if (signError || !signed?.signedUrl) {
    console.error("certificate-download sign failed", signError?.message);
    return json(origin, { ok: false, error: "sign_failed" }, 503);
  }
  return json(origin, {
    ok: true,
    found: true,
    fileName,
    downloadUrl: signed.signedUrl,
  });
});
