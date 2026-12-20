import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client for Team IT Creator Studio accounts.
 *
 * HttpOnly BFF (audit 2026-12-17, M9 completion): in the
 * browser the client points at the same-origin proxy
 * ({origin}/api/sb). The REAL session tokens live only in
 * HttpOnly cookies managed server-side; this client holds a
 * redacted session (synthetic-claims JWT + inert refresh
 * token) supplied by /api/auth/session through the custom
 * storage adapter below. The proxy ignores whatever
 * Authorization header this client sends and injects the real
 * token server-side, so nothing usable by an attacker ever
 * reaches JavaScript.
 *
 * Server-side (server components / route handlers) there is no
 * browser session to mirror — exactly as before, the client is
 * an anonymous read client against the real project URL.
 *
 * Returns null until the project keys are set in Vercel env
 * vars (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY),
 * so the site keeps working while setup is in progress.
 */

function storageKeyFor(url: string): string {
  let ref = "supabase";
  try {
    ref = new URL(url).hostname.split(".")[0] || ref;
  } catch { /* keep default */ }
  return `sb-${ref}-auth-token`;
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) return decodeURIComponent(trimmed.slice(prefix.length));
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=3600; SameSite=Lax${secure}`;
}

function expireCookie(name: string): void {
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Storage adapter for supabase-js auth.
 * - Session key: served from /api/auth/session (redacted
 *   session; the server refreshes the real token when needed)
 *   and cached in memory until expiry. setItem only updates
 *   the cache — the proxy already persisted the real session
 *   in HttpOnly cookies when it issued the redacted one.
 *   removeItem clears the cache and asks the server to clear
 *   the cookies (covers local-scope sign-outs).
 * - PKCE code-verifier key: a plain cookie, so the server
 *   /auth/callback handler can read it for the code exchange
 *   (the verifier alone grants nothing without the code).
 * - Anything else: in-memory only.
 */
function createProxyStorage(storageKey: string) {
  const memory = new Map<string, string>();
  let sessionCache: string | null | undefined; // undefined = not loaded yet

  const cacheIsFresh = (): boolean => {
    if (!sessionCache) return false;
    try {
      const parsed = JSON.parse(sessionCache) as { expires_at?: number };
      return typeof parsed.expires_at === "number" && parsed.expires_at * 1000 > Date.now() + 5000;
    } catch {
      return false;
    }
  };

  const fetchSession = async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/auth/session", {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { session?: unknown };
      return body.session ? JSON.stringify(body.session) : null;
    } catch {
      return null;
    }
  };

  return {
    async getItem(key: string): Promise<string | null> {
      if (key === storageKey) {
        if (cacheIsFresh()) return sessionCache ?? null;
        sessionCache = await fetchSession();
        return sessionCache;
      }
      if (key.endsWith("-code-verifier")) return readCookie(key);
      return memory.get(key) ?? null;
    },
    async setItem(key: string, value: string): Promise<void> {
      if (key === storageKey) {
        sessionCache = value;
        return;
      }
      if (key.endsWith("-code-verifier")) {
        writeCookie(key, value);
        return;
      }
      memory.set(key, value);
    },
    async removeItem(key: string): Promise<void> {
      if (key === storageKey) {
        sessionCache = null;
        void fetch("/api/auth/session", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
        return;
      }
      if (key.endsWith("-code-verifier")) {
        expireCookie(key);
        return;
      }
      memory.delete(key);
    },
  };
}

/**
 * Point storage URL builders at the real Supabase origin.
 * getPublicUrl/createSignedUrl results are stored in the
 * database (panel-design preview_url) and used as download
 * links; canonical direct URLs keep stored data independent
 * of the proxy path and keep large downloads off the Vercel
 * function. The signing/public calls themselves still go
 * through the proxy with the real token injected server-side.
 */
function canonicaliseStorageUrls(client: SupabaseClient, proxyBase: string, realBase: string): void {
  const rewrite = (url: string): string => (url.startsWith(proxyBase) ? realBase + url.slice(proxyBase.length) : url);
  const storage = client.storage;
  const originalFrom = storage.from.bind(storage);
  storage.from = ((bucket: string) => {
    const api = originalFrom(bucket);
    const originalGetPublicUrl = api.getPublicUrl.bind(api);
    api.getPublicUrl = ((path: string, options?: Parameters<typeof originalGetPublicUrl>[1]) => {
      const result = originalGetPublicUrl(path, options);
      return { data: { publicUrl: rewrite(result.data.publicUrl) } };
    }) as typeof api.getPublicUrl;
    const originalCreateSignedUrl = api.createSignedUrl.bind(api);
    api.createSignedUrl = (async (path: string, expiresIn: number, options?: Parameters<typeof originalCreateSignedUrl>[2]) => {
      const result = await originalCreateSignedUrl(path, expiresIn, options);
      if (result.data) result.data.signedUrl = rewrite(result.data.signedUrl);
      return result;
    }) as typeof api.createSignedUrl;
    const originalCreateSignedUrls = api.createSignedUrls.bind(api);
    api.createSignedUrls = (async (paths: string[], expiresIn: number, options?: Parameters<typeof originalCreateSignedUrls>[2]) => {
      const result = await originalCreateSignedUrls(paths, expiresIn, options);
      if (result.data) {
        for (const entry of result.data) {
          if (entry.signedUrl) entry.signedUrl = rewrite(entry.signedUrl);
        }
      }
      return result;
    }) as typeof api.createSignedUrls;
    return api;
  }) as typeof storage.from;
}

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (client) return client;
  if (typeof window === "undefined") {
    // Server render: anonymous reads only (no session exists
    // server-side in this client, same as before the BFF).
    // Hard 8s timeout (2026-12-19): a hung Supabase REST call
    // must never block page rendering or a build; callers
    // already treat read failures as "no data". The browser
    // proxy client below is untouched.
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
      },
    });
    return client;
  }
  const proxyBase = `${window.location.origin}/api/sb`;
  client = createClient(proxyBase, key, {
    auth: {
      storage: createProxyStorage(storageKeyFor(url)),
      storageKey: storageKeyFor(url),
      // persistSession stays true so supabase-js uses the
      // custom storage adapter above; what it persists is the
      // redacted session only. The server owns refresh, and
      // /auth/callback owns URL code exchange.
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });
  canonicaliseStorageUrls(client, proxyBase, url);
  return client;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export type Profile = {
  id: string;
  full_name: string | null;
  plan: string | null;
  plan_active: boolean;
  /** Paid-plan expiry (profiles.plan_expires_at, supabase-plan-expiry.sql). Null = no expiry set (not expired). */
  plan_expires_at: string | null;
  /** Referral code (profiles.referral_code, Phase 3 / supabase-referrals.sql). Null until the DB update is run. */
  referral_code: string | null;
  /** True when the owner suspended this user's referral benefits (profiles.referral_suspended, Phase 6). Null until the DB update is run. */
  referral_suspended: boolean | null;
  /** Id of the user who referred this user (profiles.referred_by). */
  referred_by: string | null;
  /** Contributor's bKash number for commission payouts (profiles.bkash_number). */
  bkash_number: string | null;
  /** Account email, mirrored on the profile row (profiles.email). */
  email: string | null;
};

/** One script uploaded by the owner (public.scripts table). */
export type Script = {
  id: string;
  title: string;
  description: string | null;
  code: string;
  /** 'vector' | 'photoshop' — supabase-scripts-category.sql. Null until that file is run; null means Vector. */
  category: string | null;
  /** True when the owner marked this script free (supabase-scripts-free.sql). Null until that file is run; null means paid. */
  is_free: boolean | null;
  created_at: string;
};

/** One text prompt the owner adds for contributors (public.master_prompts table).
 *  No longer read anywhere (owner, 2026-12-07 ~20:36 — Master Prompt is
 *  now a PDF box like All Niche); the table stays in the database. */
export type MasterPrompt = {
  id: string;
  title: string;
  prompt_text: string;
  created_at: string;
};

/** One Master Prompt PDF the owner uploads for students (public.master_prompt_pdfs table).
 *  Same shape as NichePdf — Master Prompt works exactly like All Niche,
 *  only the box keeps its name "Master Prompt" (owner, 2026-12-07). */
export type MasterPromptPdf = {
  id: string;
  title: string;
  file_path: string;
  file_size: number | null;
  created_at: string;
};

/** One niche PDF the owner uploads for students (public.niche_pdfs table). */
export type NichePdf = {
  id: string;
  title: string;
  file_path: string;
  file_size: number | null;
  created_at: string;
};

/** One manual bKash payment submission (public.payments table). */
export type Payment = {
  id: string;
  user_id: string;
  email: string | null;
  plan: string;
  amount_bdt: number;
  /** Student discount code used on this payment, if any (supabase-discount-codes.sql). */
  discount_code: string | null;
  sender_bkash_number: string;
  trx_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

/** One referral link: who referred whom (public.referral_attributions table). */
export type ReferralAttribution = {
  id: string;
  referrer_id: string;
  referee_id: string;
  referral_code: string | null;
  clicked_at: string | null;
  created_at: string;
  expires_at: string | null;
  status: "active" | "used" | "expired" | "revoked";
};

/** One 20% commission on a referee's first approved payment (public.referral_commissions table). */
export type ReferralCommission = {
  id: string;
  referrer_id: string;
  referee_id: string;
  payment_id: string;
  amount_bdt: number;
  rate_percent: number;
  status: "pending" | "payable" | "available" | "paid" | "reversed";
  created_at: string;
};

/** One running-balance entry for a referrer (public.commission_ledger table). */
export type CommissionLedger = {
  id: string;
  user_id: string;
  commission_id: string | null;
  type: "credit" | "debit" | "reversal";
  amount_bdt: number;
  balance_after_bdt: number;
  note: string | null;
  created_at: string;
};

/** One manual bKash commission payout request (public.withdrawal_requests table). */
export type WithdrawalRequest = {
  id: string;
  user_id: string;
  amount_bdt: number;
  bkash_number: string;
  status: "pending" | "approved" | "rejected" | "paid";
  admin_trx_id: string | null;
  requested_at: string;
  decided_at: string | null;
  paid_at: string | null;
  admin_note: string | null;
};

/** Free-plan daily metadata-generation counter (public.user_daily_usage table). */
export type DailyUsage = {
  user_id: string;
  day: string;
  generations: number;
};

/** One referral-link click (public.referral_clicks table). Only a hash of the visitor IP is stored, never the raw IP. */
export type ReferralClick = {
  id: string;
  referral_code: string;
  referrer_id: string | null;
  ip_hash: string | null;
  user_agent: string | null;
  clicked_at: string;
};

/** One public config row (public.app_config table). */
export type AppConfig = {
  key: string;
  value: string;
  updated_at: string;
};

/** One audit-trail row, readable only by the owner (public.audit_logs table). */
export type AuditLog = {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

/** One paid class (public.paid_classes) — created by the owner in
 *  the admin panel. Publicly listed on the homepage and /paid-classes. */
export type PaidClass = {
  id: string;
  title: string;
  description: string | null;
  price_bdt: number;
  /** Denormalised video count (kept in sync by a DB trigger in
   *  supabase-paid-classes.sql) so locked visitors can see how many
   *  videos a class has without reading the videos table. */
  video_count: number;
  created_at: string;
};

/** One video inside a paid class (public.paid_class_videos).
 *  kind 'upload' = file in the private paid-class-videos Storage
 *  bucket (storage_path); kind 'youtube' = Unlisted YouTube link
 *  (youtube_video_id). The storage path / video id is only readable
 *  by the owner and by students with an approved grant (RLS). */
export type PaidClassVideo = {
  id: string;
  class_id: string;
  kind: "upload" | "youtube";
  title: string;
  storage_path: string | null;
  youtube_video_id: string | null;
  description: string | null;
  sort_order: number;
  created_at: string;
};

/** One manual bKash payment for a paid class (public.class_payments).
 *  Same manual flow as plan payments: the student sends the class
 *  price via bKash Send Money and submits their own bKash number +
 *  TrxID; the owner approves in the admin panel. */
export type ClassPayment = {
  id: string;
  user_id: string;
  class_id: string;
  email: string | null;
  amount_bdt: number;
  sender_bkash_number: string;
  trx_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
};

/** One per-student unlock of a paid class (public.class_access).
 *  Created by the owner when a class payment is approved. */
export type ClassAccess = {
  id: string;
  user_id: string;
  class_id: string;
  payment_id: string | null;
  granted_at: string;
};

/** One uploaded certificate (public.certificates). The file lives in
 *  the private certificates Storage bucket; students find it only by
 *  exact registration number (lookup_certificate RPC). */
export type CertificateRecord = {
  id: string;
  registration_number: string;
  mobile_number: string | null;
  file_path: string;
  file_name: string;
  created_at: string;
};

/** One homepage notice (public.notices, owner 2026-12-11): the
 *  owner gives a title and uploads a PDF from the Admin panel;
 *  the homepage notice board shows it to everyone and clicking
 *  opens the PDF (public notice-pdfs bucket) in a new tab. */
export type NoticeRecord = {
  id: string;
  title: string;
  file_path: string;
  file_name: string | null;
  file_size: number | null;
  created_at: string;
};

/** One offline student photo for the homepage slider
 *  (public.student_photos). The photo is stored as a base64 data
 *  URL in image_data; name and batch (the session, e.g.
 *  "January–June") are both required — the owner types them in the
 *  admin panel. */
export type StudentPhotoRecord = {
  id: string;
  image_data: string;
  /** Storage path in the student-photos bucket (speed fix,
   *  2026-12-12). Null/absent = not migrated yet; readers fall
   *  back to image_data. */
  image_path?: string | null;
  name: string;
  batch: string;
  created_at: string;
  /** Whether the name shows under the photo on the homepage
   *  slider (owner, voice call 2026-12-11 ~15:40). Optional:
   *  absent until supabase-student-photo-show-hide.sql runs —
   *  absent counts as showing. */
  show_name?: boolean;
  /** Whether the photo itself shows in the homepage slider
   *  (owner, voice call 2026-12-11 ~15:41): false keeps the
   *  record in admin but the student is absent from the
   *  homepage — hide without deleting. Absent counts as showing. */
  show_photo?: boolean;
};

/** One wide group photo for the homepage banner slideshow
 *  (public.student_banner_photos, owner voice call 2026-12-09
 *  ~19:38). The photo is stored as a base64 data URL in
 *  image_data; the owner uploads several from the admin panel
 *  and they show one after another above "আমাদের অফলাইন
 *  ছাত্রসমূহ". First uploaded shows first (created_at). */
export type StudentBannerPhotoRecord = {
  id: string;
  image_data: string;
  /** Storage path in the student-photos bucket (speed fix,
   *  2026-12-12). Null/absent = not migrated yet. */
  image_path?: string | null;
  created_at: string;
};

/** One uploaded ID card PDF (public.id_cards). The file lives in
 *  the private id-cards Storage bucket; students find it only by
 *  exact registration number (lookup_id_card RPC), same number as
 *  their certificate. PDF only, never JPG. */
export type IdCardRecord = {
  id: string;
  registration_number: string;
  mobile_number: string | null;
  file_path: string;
  file_name: string | null;
  file_size: number | null;
  created_at: string;
};

/** One uploaded student registration card PDF
 *  (public.registration_cards, owner voice call 2026-12-10 ~18:53:
 *  "শুধু ওই বক্সটাই অ্যাড করবে... আইডি কার্ডের পাশে শুধু অ্যাড
 *  করবে"). The file lives in the private registration-cards
 *  Storage bucket; on /certificate the student types the SAME
 *  registration number + mobile number once and the ID card and
 *  the registration card download together in one click
 *  (lookup_registration_card RPC). PDF only, never JPG. */
export type RegistrationCardRecord = {
  id: string;
  registration_number: string;
  mobile_number: string | null;
  file_path: string;
  file_name: string | null;
  file_size: number | null;
  created_at: string;
};
