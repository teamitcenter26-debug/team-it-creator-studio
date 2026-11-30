"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import { getSupabase, type Profile } from "@/lib/supabase/client";

/**
 * Dashboard — only for signed-in contributors WITH an active plan.
 * No session → back to login. Session but no active plan → locked
 * screen with a link to buy a plan (no entry, per the owner's rule).
 */
export default function DashboardPage() {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "locked" | "open">("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session?.user) {
        router.push("/login");
        return;
      }
      setEmail(data.session.user.email || "");
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id, full_name, plan, plan_active")
        .eq("id", data.session.user.id)
        .single();
      setProfile((profileData as Profile | null) || null);
      setState(profileData?.plan_active ? "open" : "locked");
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
            <p className="mt-4 text-sm font-semibold text-navy">Your plan is not active yet — buy a plan to unlock the panel.</p>
            <button type="button" onClick={logout} className="mt-3 block text-sm font-semibold text-slate-600 hover:underline">Log out</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <SectionHeading align="left" eyebrow="Dashboard" title={`Welcome${profile?.full_name ? `, ${profile.full_name}` : ""}`} description={`Signed in as ${email}. Your plan is active${profile?.plan ? ` — ${profile.plan}` : ""}.`} />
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
