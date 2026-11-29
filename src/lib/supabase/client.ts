import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
  if (!client) client = createClient(url, key);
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
};

/** One Illustrator script uploaded by the owner (public.scripts table). */
export type Script = {
  id: string;
  title: string;
  description: string | null;
  code: string;
  created_at: string;
};

/** One manual bKash payment submission (public.payments table). */
export type Payment = {
  id: string;
  user_id: string;
  email: string | null;
  plan: string;
  amount_bdt: number;
  sender_bkash_number: string;
  trx_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};
