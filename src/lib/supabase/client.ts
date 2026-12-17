import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase browser client for Team IT Creator Studio accounts.
 * Uses only the public anon key (safe to expose in the browser;
 * row-level security on the profiles table protects user data).
 * Returns null until the project keys are set in Vercel env vars
 * (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY),
 * so the site keeps working while setup is in progress.
 */
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  // @supabase/ssr browser client (audit 2026-12-17, M9): the
  // session lives in SameSite=Lax cookies instead of
  // localStorage, and the middleware can refresh/validate it.
  // The ti_session mirror cookie keeps working for the Edge
  // pricing gate exactly as before.
  if (!client) client = createBrowserClient(url, key) as unknown as SupabaseClient;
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
