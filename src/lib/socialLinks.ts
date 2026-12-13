import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Social media links in the site footer (owner, voice call
 * 2026-12-10 ~13:02): the owner adds every social profile link
 * himself from the Admin panel ("সোশ্যাল মিডিয়া" tab); the footer
 * on the homepage (and every page) shows the ones he set, and a
 * visitor clicking one goes straight to that social profile (new
 * tab). A platform with no link saved is hidden — nothing is
 * invented here, and no link is hard-coded.
 *
 * Stored in public.app_config (one key per platform), same pattern
 * as the CSVGen Pro link. No new policy or grant is needed:
 *  * reads — the live "Anyone can view public app config" policy lets
 *    everyone (anon included) read every key except the three secret
 *    keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
 *  * writes — the live "Owner can update app config" policy lets the
 *    owner update any key, and the grants already exist.
 * Only the seed rows are needed (supabase-social-links.sql) — there
 * is no INSERT policy for signed-in users, by design, so the editor
 * only saves once those rows exist.
 */

export type SocialPlatformId =
  | "facebook"
  | "youtube"
  | "instagram"
  | "tiktok"
  | "whatsapp"
  | "telegram"
  | "linkedin"
  | "x";

export type SocialPlatform = {
  id: SocialPlatformId;
  /** app_config key. */
  key: string;
  label: string;
  placeholder: string;
};

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  { id: "facebook", key: "social_facebook", label: "Facebook", placeholder: "https://www.facebook.com/TeamITCenter" },
  { id: "youtube", key: "social_youtube", label: "YouTube", placeholder: "https://www.youtube.com/@teamitcenterofficial" },
  { id: "instagram", key: "social_instagram", label: "Instagram", placeholder: "https://www.instagram.com/teamitcenter" },
  { id: "tiktok", key: "social_tiktok", label: "TikTok", placeholder: "https://www.tiktok.com/@teamitcenter" },
  { id: "whatsapp", key: "social_whatsapp", label: "WhatsApp", placeholder: "https://wa.me/8801618422240" },
  { id: "telegram", key: "social_telegram", label: "Telegram", placeholder: "https://t.me/teamitcenter" },
  { id: "linkedin", key: "social_linkedin", label: "LinkedIn", placeholder: "https://www.linkedin.com/company/team-it-center" },
  { id: "x", key: "social_x", label: "X", placeholder: "https://x.com/teamitcenter" },
];

export type SocialLink = {
  id: SocialPlatformId;
  label: string;
  url: string;
};

export type SocialLinks = {
  /** Every platform with its saved value ("" when not set). */
  values: Record<SocialPlatformId, string>;
  /** Only the platforms the owner set — what the footer shows. */
  set: SocialLink[];
  /** True only when every seed row exists. */
  seeded: boolean;
};

/** Read all social links; "" for any row that is missing or empty. */
export async function getSocialLinks(supabase: SupabaseClient): Promise<SocialLinks> {
  const empty: Record<SocialPlatformId, string> = {
    facebook: "",
    youtube: "",
    instagram: "",
    tiktok: "",
    whatsapp: "",
    telegram: "",
    linkedin: "",
    x: "",
  };
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in(
        "key",
        SOCIAL_PLATFORMS.map((p) => p.key),
      );
    if (error || !data) return { values: empty, set: [], seeded: false };
    // Only https links are ever shown — a javascript:/data: value
    // in app_config must never become a clickable href.
    const httpsOnly = (v: string) => {
      try {
        return new URL(v).protocol === "https:" ? v : "";
      } catch {
        return "";
      }
    };
    const byKey = new Map(
      data.map((row) => [row.key as string, httpsOnly(String(row.value ?? "").trim())]),
    );
    const values = { ...empty };
    let present = 0;
    for (const p of SOCIAL_PLATFORMS) {
      const v = byKey.get(p.key) || "";
      values[p.id] = v;
      if (byKey.has(p.key)) present += 1;
    }
    return {
      values,
      set: SOCIAL_PLATFORMS.filter((p) => values[p.id]).map((p) => ({ id: p.id, label: p.label, url: values[p.id] })),
      seeded: present === SOCIAL_PLATFORMS.length,
    };
  } catch {
    return { values: empty, set: [], seeded: false };
  }
}

export type SetSocialLinksResult =
  | { ok: true; seedMissing: false }
  | { ok: false; seedMissing: boolean; message: string };

/** Save the social links (owner only, from the Admin panel).
 *  Only works once the rows exist (supabase-social-links.sql).
 *  An empty value clears that platform (the footer hides it). */
export async function setSocialLinks(
  supabase: SupabaseClient,
  values: Record<SocialPlatformId, string>,
): Promise<SetSocialLinksResult> {
  try {
    const results = await Promise.all(
      SOCIAL_PLATFORMS.map(async (p) => {
        const { data, error } = await supabase
          .from("app_config")
          .update({ value: values[p.id].trim(), updated_at: new Date().toISOString() })
          .eq("key", p.key)
          .select("key");
        if (error) return { ok: false as const, error: error.message };
        if (!data || data.length === 0) return { ok: false as const, error: "" };
        return { ok: true as const, error: "" };
      }),
    );
    const failed = results.find((r) => !r.ok);
    if (failed) {
      if (failed.error) return { ok: false, seedMissing: false, message: failed.error };
      return {
        ok: false,
        seedMissing: true,
        message:
          "The social links could not be saved — their app_config rows are not set up yet. Run supabase-social-links.sql in the Supabase dashboard (SQL Editor), then try again.",
      };
    }
    return { ok: true, seedMissing: false };
  } catch (e) {
    return {
      ok: false,
      seedMissing: false,
      message: e instanceof Error ? e.message : "Could not save the social links.",
    };
  }
}
