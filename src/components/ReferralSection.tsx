"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { buildReferralLink } from "@/lib/referral";

/**
 * My Referral Link — dashboard section (Phase 3).
 * Rendered on /dashboard ABOVE the PanelWorkspace, never as workspace
 * children. Serves every logged-in user with an active plan (Free or
 * paid, contributor or approved customer) — the dashboard is shared.
 * - Shows the user's own referral code + full link, with a Copy button
 *   (clipboard, with copied feedback) and a Share button that also
 *   copies the link. Stay-inside rule: NO outbound social-share links
 *   leaving the panel.
 * - Counts come from the DB only: Total Referral Clicks
 *   (referral_clicks for this referrer) and Total Registered Referrals
 *   (referral_attributions where they are the referrer). If the tables
 *   do not exist yet, the counts honestly show "—" and the section
 *   says "No referrals yet" — numbers are never faked.
 * - The code itself comes from profiles.referral_code. If that column
 *   does not exist yet (supabase-referrals.sql not run), a plain note
 *   says referral codes activate after the database update — no code
 *   is fabricated.
 * Commission / earnings display is Phase 4; withdrawal is Phase 5.
 */
export default function ReferralSection({
  userId,
  referralCode,
  referralColumnMissing,
}: {
  userId: string;
  referralCode: string | null;
  referralColumnMissing: boolean;
}) {
  const [clicks, setClicks] = useState<number | null>(null);
  const [referrals, setReferrals] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (!referralCode || !userId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      // Count clicks by referrer_id (the RLS policy lets a referrer see
      // only their own clicks, so counting by code would under-count).
      const { count: clickCount, error: clickError } = await supabase
        .from("referral_clicks")
        .select("id", { count: "exact", head: true })
        .eq("referrer_id", userId);
      const { count: referralCount, error: referralError } = await supabase
        .from("referral_attributions")
        .select("id", { count: "exact", head: true })
        .eq("referrer_id", userId);
      if (cancelled) return;
      // Any error (e.g. table not created yet) → unknown, shown as "—".
      if (!clickError && typeof clickCount === "number") setClicks(clickCount);
      if (!referralError && typeof referralCount === "number") setReferrals(referralCount);
    })();
    return () => {
      cancelled = true;
    };
  }, [referralCode, userId]);

  const copyText = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Clipboard API unavailable (e.g. non-secure context) — fallback.
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        return true;
      } catch {
        return false;
      }
    }
  };

  const link = referralCode ? buildReferralLink(referralCode) : "";

  const onCopy = async () => {
    if (!link) return;
    if (await copyText(link)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  // Share stays inside the panel: it copies the link for the user to
  // paste anywhere — no outbound social-share link leaves the panel.
  const onShare = async () => {
    if (!link) return;
    if (await copyText(link)) {
      setShared(true);
      window.setTimeout(() => setShared(false), 2000);
    }
  };

  return (
    <section aria-labelledby="referral-title" className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 id="referral-title" className="text-base font-bold text-navy">My Referral Link</h2>
      <p className="mt-1 text-sm text-slate-600">
        Share your link — when someone signs up through it, they are counted as your referral.
      </p>
      {referralColumnMissing || !referralCode ? (
        <p className="mt-4 rounded-md bg-bg px-3 py-2 text-sm text-slate-600">
          Referral codes activate after the database update — your referral link will appear here then.
        </p>
      ) : (
        <>
          <p className="mt-4 text-sm text-slate-600">
            Your referral code: <strong className="text-navy">{referralCode}</strong>
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={link}
              aria-label="Your referral link"
              onFocus={(e) => e.target.select()}
              className="w-full flex-1 rounded-lg border border-slate-300 bg-bg px-3 py-2 text-sm text-slate-700"
            />
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={onCopy}
                className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark"
              >
                {copied ? "Copied ✓" : "Copy"}
              </button>
              <button
                type="button"
                onClick={onShare}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
              >
                {shared ? "Link copied — paste it anywhere ✓" : "Share"}
              </button>
            </div>
          </div>
        </>
      )}
      <div className="mt-4 flex flex-wrap gap-6">
        <p className="text-sm text-slate-600">
          Total Referral Clicks: <strong className="text-navy">{clicks === null ? "—" : clicks}</strong>
        </p>
        <p className="text-sm text-slate-600">
          Total Registered Referrals: <strong className="text-navy">{referrals === null ? "—" : referrals}</strong>
        </p>
      </div>
      {referralCode && clicks === 0 && referrals === 0 && (
        <p className="mt-2 text-sm text-slate-600">No referrals yet.</p>
      )}
      {referralCode && (clicks === null || referrals === null) && (
        <p className="mt-2 text-sm text-slate-600">Referral counts will appear here once the database update is live.</p>
      )}
    </section>
  );
}
