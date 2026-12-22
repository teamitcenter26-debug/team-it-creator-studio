import { loadSupabase } from "@/lib/supabase/lazy";
import { todayDhaka } from "@/lib/dateDhaka";

/**
 * Referral capture helpers (Phase 3 — referral capture only).
 *
 * - A visitor landing with ?ref=CODE gets the code stored for 30 days
 *   (first code wins — a later different code never overwrites it).
 * - The code is kept in localStorage AND a cookie, so both the signup
 *   page (client) and any later visit can read it.
 * - Click recording never blocks the page and never throws: if the
 *   referral tables / RPC do not exist yet (supabase-referrals.sql not
 *   run), the insert simply fails silently and the visit continues.
 * - No raw IP is ever stored. The browser cannot see the visitor's IP
 *   anyway; the value stored as ip_hash is a SHA-256 hash of a random
 *   per-browser anonymous id + the user agent, made client-side.
 * - Commission crediting is NOT here — it is the DB trigger from
 *   Phase 1 (supabase-referrals.sql). Dashboard earnings display is
 *   Phase 4; withdrawal is Phase 5.
 */

export const REFERRAL_BASE_URL = "https://team-it-creator-studio.vercel.app";
export const REFERRAL_STORAGE_KEY = "ti_referral_code";
export const REFERRAL_COOKIE_NAME = "ti_referral_code";
/** Referral attribution window (matches the 30-day expiry in supabase-referrals.sql). */
export const REFERRAL_TTL_DAYS = 30;

export function normalizeReferralCode(raw: string | null | undefined): string {
  return (raw || "").trim().toUpperCase();
}

export function buildReferralLink(code: string): string {
  return `${REFERRAL_BASE_URL}/?ref=${encodeURIComponent(normalizeReferralCode(code))}`;
}

function readCookie(name: string): string | null {
  try {
    const match = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`));
    if (!match) return null;
    return decodeURIComponent(match.slice(name.length + 1)) || null;
  } catch {
    return null;
  }
}

/** The stored referral code, if any (localStorage first, cookie as fallback). */
export function getStoredReferralCode(): string | null {
  try {
    const fromStorage = normalizeReferralCode(window.localStorage.getItem(REFERRAL_STORAGE_KEY));
    if (fromStorage) return fromStorage;
  } catch {
    // Storage unavailable — fall through to the cookie.
  }
  return normalizeReferralCode(readCookie(REFERRAL_COOKIE_NAME)) || null;
}

/**
 * Store a referral code for 30 days. First code wins: if a code is
 * already stored, the existing one is kept and returned unchanged.
 */
export function storeReferralCode(rawCode: string): string | null {
  const code = normalizeReferralCode(rawCode);
  if (!code) return getStoredReferralCode();
  const existing = getStoredReferralCode();
  if (existing) return existing;
  try {
    window.localStorage.setItem(REFERRAL_STORAGE_KEY, code);
  } catch {
    // Storage unavailable — the cookie below is the fallback.
  }
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(code)}; Max-Age=${REFERRAL_TTL_DAYS * 24 * 60 * 60}; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Cookie unavailable — localStorage above is the fallback.
  }
  return code;
}

export function clearStoredReferralCode(): void {
  try {
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // Ignore.
  }
  try {
    document.cookie = `${REFERRAL_COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=Lax`;
  } catch {
    // Ignore.
  }
}

/** SHA-256 hex digest of a string, made client-side. Falls back to a small non-crypto hash. */
async function hashClientIdentifier(value: string): Promise<string> {
  try {
    const subtle = window.crypto?.subtle;
    if (subtle) {
      const digest = await subtle.digest("SHA-256", new TextEncoder().encode(value));
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Fall through to the fallback hash.
  }
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return `fallback-${hash.toString(16)}`;
}

/** A random anonymous per-browser id (NOT a login, NOT an IP) used only as hash input. */
function getAnonymousVisitorId(): string {
  const key = "ti_visitor_id";
  try {
    let id = window.localStorage.getItem(key);
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `session-${Math.random().toString(36).slice(2)}`;
  }
}

/**
 * Record one referral_clicks row. Fire-and-forget: never throws, never
 * blocks the page. At most one recorded click per code per day per
 * browser, so a refresh does not inflate the count. If the table does
 * not exist yet (SQL not run), the insert fails silently.
 */
export async function recordReferralClick(rawCode: string): Promise<void> {
  const code = normalizeReferralCode(rawCode);
  if (!code) return;
  try {
    const day = todayDhaka();
    const flagKey = `ti_ref_click:${code}:${day}`;
    try {
      if (window.localStorage.getItem(flagKey)) return;
    } catch {
      // Storage unavailable — record anyway (single attempt).
    }
    const supabase = await loadSupabase();
    if (!supabase) return;
    // Resolve the referrer from the code when possible; null when the
    // profiles.referral_code column does not exist yet.
    let referrerId: string | null = null;
    try {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .eq("referral_code", code)
        .maybeSingle();
      if (data?.id) referrerId = data.id as string;
    } catch {
      referrerId = null;
    }
    const ipHash = await hashClientIdentifier(`${getAnonymousVisitorId()}|${navigator.userAgent}`);
    const { error } = await supabase.from("referral_clicks").insert({
      referral_code: code,
      referrer_id: referrerId,
      ip_hash: ipHash,
      user_agent: navigator.userAgent.slice(0, 255),
    });
    if (!error) {
      try {
        window.localStorage.setItem(flagKey, "1");
      } catch {
        // Ignore.
      }
    }
    // Any error (e.g. table not created yet) → silent, no retry.
  } catch {
    // Click recording must never break the page.
  }
}

/**
 * Capture ?ref=CODE from the current URL. Stores it (first wins) and
 * records the click in the background. Returns the effective stored
 * code, or null when no code is present anywhere.
 */
export function captureReferralFromUrl(): string | null {
  try {
    const code = normalizeReferralCode(new URLSearchParams(window.location.search).get("ref"));
    if (!code) return getStoredReferralCode();
    const stored = storeReferralCode(code);
    if (stored === code) {
      // Only the first (stored) code records a click.
      void recordReferralClick(code);
    }
    return stored;
  } catch {
    return null;
  }
}
