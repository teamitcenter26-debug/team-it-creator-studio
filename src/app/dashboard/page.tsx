"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import ReferralSection from "@/components/ReferralSection";
import { getSupabase, type Profile } from "@/lib/supabase/client";

/**
 * Dashboard — only for signed-in contributors WITH an active plan.
 * No session → back to login. Session but no active plan → locked
 * screen with a link to buy a plan (no entry, per the owner's rule).
 * Free Plan (Phase 2): plan 'Free' with plan_active = true opens the
 * dashboard exactly like a paid plan. The plan strip above the
 * workspace shows the plan — "Contributor Free Plan — ৳0" — and, for
 * Free users, today's metadata generations and image upscales out of
 * 10 each, read from public.user_daily_usage when that table exists.
 * If the table does not exist yet (or the read fails), the slot
 * honestly shows "—" and the dashboard does not crash. Daily-limit
 * enforcement itself is Phase 5, in the Metadata and Prompts studios
 * (src/lib/dailyLimit.ts) and the desktop upscaler app — the strip
 * here stays a read-only display.
 */
export default function DashboardPage() {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "locked" | "open">("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  /** True when profiles.referral_code does not exist yet (SQL not run) — the referral section shows a plain note instead of a code. */
  const [referralColumnMissing, setReferralColumnMissing] = useState(false);
  /** Today's metadata generations for Free users; null = unknown (no table / no read). */
  const [todayUsage, setTodayUsage] = useState<number | null>(null);
  /** Today's image upscales for Free users; null = unknown (no table / no upscales column yet). */
  const [todayUpscales, setTodayUpscales] = useState<number | null>(null);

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
        .select("id, full_name, plan, plan_active, referral_code, referred_by, bkash_number, email, referral_suspended")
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
      if (!profileDataResolved?.plan_active) {
        setState("locked");
        return;
      }
      setState("open");
      // Free Plan daily usage (Phase 2 placeholder read only).
      // "Today" in the owner's timezone (Asia/Dhaka).
      if (profileDataResolved?.plan === "Free") {
        const today = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Dhaka",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());
        const { data: usage, error } = await supabase
          .from("user_daily_usage")
          .select("generations, upscales")
          .eq("user_id", data.session.user.id)
          .eq("day", today)
          .maybeSingle();
        if (!error && usage) {
          setTodayUsage(usage.generations);
          setTodayUpscales(typeof usage.upscales === "number" ? usage.upscales : 0);
        } else if (!error && !usage) {
          setTodayUsage(0);
          setTodayUpscales(0);
        } else {
          // Any error — most likely the upscales column does not exist
          // yet (supabase-upscale-limit.sql not run). Fall back to the
          // generations-only read; upscales stays unknown ("—").
          const { data: legacy } = await supabase
            .from("user_daily_usage")
            .select("generations")
            .eq("user_id", data.session.user.id)
            .eq("day", today)
            .maybeSingle();
          if (legacy) setTodayUsage(legacy.generations);
          else setTodayUsage(0);
        }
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
        <p className="text-sm text-slate-600">Checking your account…</p>
      </section>
    );
  }

  if (state === "locked") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow="Dashboard" title="Your plan is not active" description="You are signed in, but you do not have an active plan — so you cannot enter yet." />
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-600">Signed in as <strong className="text-navy">{email}</strong>.</p>
            <p className="mt-2 text-sm text-slate-600">Buy a plan to unlock your dashboard and the contributor tools.</p>
            <p className="mt-2 text-sm text-slate-600">Or book the Contributor Free Plan (৳0) — no payment needed: <Link className="font-semibold text-cyan-dark hover:underline" href="/pricing">see plans →</Link></p>
            <p className="mt-4 text-sm font-semibold text-navy">Your plan is not active yet — buy a plan to unlock the panel.</p>
            <button type="button" onClick={logout} className="mt-3 block text-sm font-semibold text-slate-600 hover:underline">Log out</button>
          </div>
        </div>
      </section>
    );
  }

  const isFree = profile?.plan === "Free";
  const planLabel = isFree ? "Contributor Free Plan — ৳0" : profile?.plan || "Active plan";

  return (
    <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <SectionHeading align="left" eyebrow="Dashboard" title={`Welcome${profile?.full_name ? `, ${profile.full_name}` : ""}`} description={`Signed in as ${email}. Your plan is active — ${planLabel}.`} />
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm font-semibold text-navy">Plan: {planLabel}</p>
          {isFree && (
            <p className="text-sm text-slate-600">Today: {todayUsage === null ? "—" : todayUsage} / 10 metadata generations</p>
          )}
          {isFree && (
            <p className="text-sm text-slate-600">Today: {todayUpscales === null ? "—" : todayUpscales} / 10 image upscales</p>
          )}
          {isFree && (
            <Link href="/pricing" className="text-sm font-semibold text-cyan-dark hover:underline">Upgrade to a paid plan →</Link>
          )}
        </div>
        {/* My Referral Link (Phase 3) — above the PanelWorkspace, never
            as workspace children. Serves every active-plan user (Free or
            paid, contributor or approved customer). */}
        <ReferralSection
          userId={userId}
          referralCode={profile?.referral_code ?? null}
          referralColumnMissing={referralColumnMissing}
          bkashNumber={profile?.bkash_number ?? null}
          referralSuspended={profile?.referral_suspended ?? null}
        />
        <div className="mt-8">
          <PanelWorkspace
            id="dashboard"
            columns="sm:grid-cols-2 xl:grid-cols-4"
            titles={["Video Studio", "Image Upscaler", "Metadata Generator", "Vector Scripts"]}
          >
            {[
              { t: "Video Studio", d: "Make motion videos from your images.", href: "/video-studio" },
              { t: "Image Upscaler", d: "Enlarge your images in the browser.", href: "/image-upscaler" },
              { t: "Metadata Generator", d: "Titles, descriptions and keywords.", href: "/metadata-generator" },
              { t: "Vector Scripts", d: "Download Illustrator scripts.", href: "/vector-scripts" },
            ].map((c) => (
              <Link key={c.href} href={c.href} className="block p-6 hover:bg-bg">
                <p className="font-semibold text-navy">{c.t}</p>
                <p className="mt-1 text-sm text-slate-600">{c.d}</p>
              </Link>
            ))}
          </PanelWorkspace>
        </div>
        <button type="button" onClick={logout} className="mt-8 text-sm font-semibold text-slate-600 hover:underline">Log out</button>
      </div>
    </section>
  );
}
