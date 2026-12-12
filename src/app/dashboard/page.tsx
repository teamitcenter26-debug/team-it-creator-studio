"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import ApiKeySettings from "@/components/ApiKeySettings";
import ReferralSection from "@/components/ReferralSection";
import DashboardPaidClasses from "@/components/DashboardPaidClasses";
import SetPasswordForm from "@/components/SetPasswordForm";
import { getSupabase, type Profile } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";
import { OWNER_EMAIL } from "@/lib/site";
import { formatPaidUntil, getEffectivePlan, getPlanTimeLeft, isPaidPlanName, isPlanExpired } from "@/lib/plan";
import { getPricingEnabled, usePricingEnabled } from "@/lib/pricingToggle";
import { StudioAdBanner, StudioAdNative, StudioAdRectangle } from "@/components/StudioAds";
import { StudioOnly } from "@/components/StudioGate";
import { NotificationPanel } from "@/components/Notifications";

/**
 * Dashboard — only for signed-in contributors WITH an active plan.
 * No session → back to login. Session but no active plan → locked
 * screen with a link to buy a plan (no entry, per the owner's rule).
 * Free Plan (Phase 2): plan 'Free' with plan_active = true opens the
 * dashboard exactly like a paid plan. The plan strip above the
 * workspace shows the plan — "Contributor Free Plan — ৳0" — and, for
 * Free users, today's metadata generations out of 50, read from
 * public.user_daily_usage when that table exists, plus today's
 * image upscales out of 50 (owner, 2026-12-06: 50 per day, resetting
 * at midnight Asia/Dhaka — supersedes the 2026-11-30 lifetime-10
 * rule), read from public.user_daily_upscale_usage. Video Studio is
 * paid-only (owner, 2026-12-06 — supersedes the 2026-11-30 Free
 * 10 videos/month rule), so Free users see "Video Studio — paid
 * plans only" instead of a video count. Paid users and the
 * owner see "Unlimited videos" instead of a count. If a table does
 * not exist yet (or the read fails), the slot honestly shows "—"
 * and the dashboard does not crash. Daily-limit enforcement itself
 * is Phase 5, in the Metadata and Prompts studios
 * (src/lib/dailyLimit.ts) and the desktop upscaler app — the strip
 * here stays a read-only display.
 */
export default function DashboardPage() {
  const { t } = useLanguage();
  // Pricing OFF (owner, 2026-12-12): dashboard opens for any
  // signed-in user; plan strip + referral hide; Studio ads show.
  // Paid Classes below are institute-side and stay exactly as-is.
  const pricingEnabled = usePricingEnabled();
  const router = useRouter();
  const [state, setState] = useState<"loading" | "locked" | "open">("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  /** True when profiles.referral_code does not exist yet (SQL not run) — the referral section shows a plain note instead of a code. */
  const [referralColumnMissing, setReferralColumnMissing] = useState(false);
  /** Today's metadata generations for Free users; null = unknown (no table / no read). */
  const [todayUsage, setTodayUsage] = useState<number | null>(null);
  /** Today's image upscales for Free users (50 per day); null = unknown (no table yet). */
  const [todayUpscales, setTodayUpscales] = useState<number | null>(null);
  /** Ticks every minute so the plan countdown below stays fresh without a reload. */
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session?.user) {
        router.push("/login");
        return;
      }
      setEmail(data.session.user.email || "");
      setUserId(data.session.user.id);
      // Read the profile with the referral columns (Phase 3). If that
      // read fails because supabase-referrals.sql has not been run yet
      // (no referral_code column), fall back to the base columns so the
      // dashboard still opens — the referral section then shows a plain
      // note instead of a code.
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, plan, plan_active, plan_expires_at, referral_code, referred_by, bkash_number, email, referral_suspended")
        .eq("id", data.session.user.id)
        .single();
      let resolvedProfile = (profileData as Profile | null) || null;
      if (profileError || !profileData) {
        const { data: baseProfile } = await supabase
          .from("profiles")
          .select("id, full_name, plan, plan_active")
          .eq("id", data.session.user.id)
          .single();
        if (baseProfile) {
          resolvedProfile = baseProfile as Profile;
          setReferralColumnMissing(true);
        }
      }
      const profileDataResolved = resolvedProfile;
      setProfile(profileDataResolved);
      // Effective plan (owner, 2026-11-30): a paid plan past its
      // plan_expires_at reads as 'Free' — free limits apply and the
      // usage reads below use the Free counters.
      const effectivePlan = getEffectivePlan(
        profileDataResolved ?? { plan: null, plan_expires_at: null },
      );
      if (!profileDataResolved?.plan_active && (await getPricingEnabled(supabase))) {
        setState("locked");
        return;
      }
      setState("open");
      // Free Plan usage (Phase 2 placeholder read only).
      // "Today" in the owner's timezone (Asia/Dhaka).
      if (effectivePlan === "Free") {
        const today = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Dhaka",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());
        const { data: usage, error } = await supabase
          .from("user_daily_usage")
          .select("generations")
          .eq("user_id", data.session.user.id)
          .eq("day", today)
          .maybeSingle();
        if (!error && usage) {
          setTodayUsage(usage.generations);
        } else if (!error && !usage) {
          setTodayUsage(0);
        } else {
          // Any error — most likely the table does not exist yet.
          // No usage recorded, so today reads 0.
          setTodayUsage(0);
        }
        // Free-plan DAILY upscales (owner, 2026-12-06): 50 per
        // Asia/Dhaka day, resetting at midnight. Read from
        // public.user_daily_upscale_usage; a missing table leaves it
        // unknown ("—") instead of breaking the dashboard.
        const { data: dailyUpscales, error: upscalesError } = await supabase
          .from("user_daily_upscale_usage")
          .select("uses")
          .eq("user_id", data.session.user.id)
          .eq("day", today)
          .maybeSingle();
        if (!upscalesError && dailyUpscales) {
          setTodayUpscales(dailyUpscales.uses);
        } else if (!upscalesError && !dailyUpscales) {
          setTodayUpscales(0);
        }
        // Error (most likely the table does not exist yet —
        // supabase-upscaler-daily-50.sql not run): stays null ("—").
      }
    });
  }, [router]);

  const logout = async () => {
    await getSupabase()?.auth.signOut();
    router.push("/login");
  };

  if (state === "loading") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">{t("dash.checkingAccount")}</p>
      </section>
    );
  }

  if (state === "locked") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow={t("dash.eyebrow")} title={t("dash.lockedTitle")} description={t("dash.lockedDesc")} />
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">{t("dash.signedInAsBefore")}<strong className="text-navy">{email}</strong>{t("dash.signedInAsAfter")}</p>
            <p className="mt-2 text-sm text-slate-600">{t("dash.buyPlanUnlock")}</p>
            <p className="mt-2 text-sm text-slate-600">{t("dash.bookFreePlan")} <Link className="font-semibold text-cyan-dark hover:underline" href="/pricing">{t("dash.seePlans")}</Link></p>
            <p className="mt-4 text-sm font-semibold text-navy">{t("dash.planNotActiveYet")}</p>
            <button type="button" onClick={logout} className="mt-3 block text-sm font-semibold text-slate-600 hover:underline">{t("dash.logout")}</button>
          </div>
        </div>
      </section>
    );
  }

  // Effective plan (owner, 2026-11-30): a paid plan past its
  // plan_expires_at reads as 'Free' — free limits apply.
  const effectivePlan = getEffectivePlan(profile ?? { plan: null, plan_expires_at: null });
  const isFree = effectivePlan === "Free";
  const expiredPaid = isPaidPlanName(profile?.plan) && isPlanExpired(profile?.plan_expires_at);
  /** Countdown for paid users: days/hours left until plan_expires_at. Null for Free / expired / no expiry. */
  const planTimeLeft = !isFree ? getPlanTimeLeft(profile?.plan_expires_at, nowMs) : null;
  const isOwner = email.toLowerCase() === OWNER_EMAIL.toLowerCase();
  const planLabel = isFree ? "Contributor Free Plan — ৳0" : profile?.plan || t("dash.activePlan");

  return (
    <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <SectionHeading align="left" eyebrow={t("dash.eyebrow")} title={profile?.full_name ? t("dash.welcomeName", { name: profile.full_name }) : t("dash.welcome")} description={pricingEnabled ? t("dash.welcomeDesc", { email, plan: planLabel }) : t("pricingOff.desc")} />
        {/* Notifications (owner, 2026-12-12): a sent-back student
            sees the correction message right on login. Institute
            side — shows whether the Studio is open or hidden, and
            only when the user actually has notifications. */}
        <NotificationPanel className="mt-6" />
        <StudioOnly><StudioAdBanner className="mt-6" /></StudioOnly>
        {pricingEnabled && (
        <StudioOnly>
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm font-semibold text-navy">{t("dash.planLabel", { plan: planLabel })}</p>
          {isFree && (
            <p className="text-sm text-slate-600">{t("dash.todayMetadata", { used: todayUsage === null ? "—" : todayUsage })}</p>
          )}
          {isFree && (
            <p className="text-sm text-slate-600">{t("dash.freeUpscalesToday", { used: todayUpscales === null ? "—" : todayUpscales })}</p>
          )}
          {isFree && !isOwner && (
            <p className="text-sm text-slate-600">{t("dash.videoPaidOnly")}</p>
          )}
          {(!isFree || isOwner) && (
            <p className="text-sm text-slate-600">{t("dash.unlimitedVideos")}</p>
          )}
          {!isFree && profile?.plan_expires_at && (
            <p className="text-sm text-slate-600">{t("dash.paidUntil", { date: formatPaidUntil(profile.plan_expires_at) })}</p>
          )}
          {planTimeLeft && (
            <p
              className={`text-sm font-semibold ${planTimeLeft.days <= 3 ? "text-red-600" : planTimeLeft.days <= 7 ? "text-amber-600" : "text-slate-600"}`}
            >
              {planTimeLeft.days > 0
                ? planTimeLeft.days === 1
                  ? t("dash.planDayLeft", { days: planTimeLeft.days })
                  : t("dash.planDaysLeft", { days: planTimeLeft.days })
                : planTimeLeft.hours === 1
                  ? t("dash.planHourLeft", { hours: planTimeLeft.hours })
                  : t("dash.planHoursLeft", { hours: planTimeLeft.hours })}
            </p>
          )}
          {planTimeLeft && planTimeLeft.days <= 7 && (
            <Link href="/pricing" className="text-sm font-semibold text-cyan-dark hover:underline">
              {t("dash.renewPlan")}
            </Link>
          )}
          {expiredPaid && (
            <p className="text-sm text-slate-600">{t("dash.planExpired", { plan: profile?.plan ?? "", date: formatPaidUntil(profile?.plan_expires_at) })}</p>
          )}
          {isFree && (
            <Link href="/pricing" className="text-sm font-semibold text-cyan-dark hover:underline">{t("dash.upgradePaid")}</Link>
          )}
        </div>
        </StudioOnly>
        )}
        {/* Image Upscaler download card removed (owner, 2026-12-07): the top nav already has an Image Upscaler button — the dashboard copy was a duplicate. The download itself still lives at /image-upscaler. */}
        {/* API Key Settings (CH-39, Gate 1 / P5) — after the plan
            strip, before the referral section. The contributor's own
            Gemini / Mistral / OpenAI keys, managed in one place. */}
        <StudioOnly><ApiKeySettings /></StudioOnly>
        {/* My Referral Link (Phase 3) — above the PanelWorkspace, never
            as workspace children. Serves every active-plan user (Free or
            paid, contributor or approved customer). */}
        {pricingEnabled && (
        <StudioOnly>
        <ReferralSection
          userId={userId}
          referralCode={profile?.referral_code ?? null}
          referralColumnMissing={referralColumnMissing}
          bkashNumber={profile?.bkash_number ?? null}
          referralSuspended={profile?.referral_suspended ?? null}
          isOwner={isOwner}
        />
        </StudioOnly>
        )}
        {/* Paid Classes (owner, 2026-12-06 ~13:38) — every class with
            its price and this student's lock status (Unlocked /
            Payment pending / Locked). Prices are set by the owner in
            the admin panel. */}
        <DashboardPaidClasses userId={userId} />
        {/* Set password (owner, 2026-12-06) — a Google-registered
            contributor has no password yet; this lets them set one
            while signed in, so they can log in with email +
            password later. */}
        <SetPasswordForm email={email} />
        <StudioOnly><StudioAdNative className="mt-8" /></StudioOnly>
        {/* 300x250 (2026-12-12): fills in Bangladesh where the 728x90 does not. */}
        <StudioOnly><StudioAdRectangle className="mt-8" /></StudioOnly>
      </div>
    </section>
  );
}
