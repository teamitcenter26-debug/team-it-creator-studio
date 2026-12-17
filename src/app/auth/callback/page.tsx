"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { claimFreePlan } from "@/lib/plan";
import { writeSessionCookie } from "@/lib/sessionCookie";

/** Only same-site paths may be used as a return destination. */
function safeNext(raw: string | null): string {
  if (!raw) return "";
  // Backslashes too: "/\evil.com" normalises to "//evil.com" in
  // some URL parsers (open-redirect edge, audit 2026-12-11).
  // Control characters (tab/newline/CR) can smuggle a protocol-relative
  // URL past the prefix check under WHATWG parsing ("/<TAB>/evil.com"
  // resolves off-site) — reject them outright (audit 2026-12-17, L1).
  if (/[\u0000-\u001f\u007f]/.test(raw)) return "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "";
  // Final gate: the value must resolve to this origin.
  try {
    if (new URL(raw, window.location.origin).origin !== window.location.origin) return "";
  } catch { return ""; }
  if (raw === "/login" || raw === "/signup" || raw.startsWith("/login?") || raw.startsWith("/signup?")) return "";
  return raw;
}

/**
 * OAuth return page (Google sign-in, owner 2026-11-30).
 * The browser Supabase client (detectSessionInUrl) exchanges the
 * ?code= in the URL for a session using the verifier stored when the
 * Google button was clicked. Then: owner → /admin; a contributor
 * with no active plan is granted the Contributor Free Plan
 * (plan 'Free', plan_active = true — the same grant email sign-up
 * gives, so Google sign-in works exactly like email sign-up); then
 * → ?next= or /dashboard.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setError("Login setup is still in progress — please try again very soon.");
      return;
    }
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    let done = false;
    const finish = async (userId: string, email?: string | null) => {
      if (done) return;
      done = true;
      if (email && email.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
        router.push(next || "/admin");
        return;
      }
      // Grant the Free Plan if this account has no active plan yet.
      // Through claim_free_plan() (SECURITY DEFINER, own row only —
      // direct profile writes are closed to the authenticated role,
      // finding F4, owner 2026-11-30).
      const { data: profile } = await supabase
        .from("profiles")
        .select("plan_active")
        .eq("id", userId)
        .single();
      if (!profile?.plan_active) {
        await claimFreePlan(supabase);
      }
      router.push(next || "/dashboard");
    };
    const timer = setTimeout(() => {
      if (!done) setError("Google sign-in took too long — please go back and try again.");
    }, 20000);
    supabase.auth.getSession().then(({ data }) => {
      // Mirror the session into the ti_session cookie right away
      // (M1, 2026-12-07): the Edge middleware reads it to gate the
      // paid-only tools, and a redirect straight to one of them (via
      // ?next=) must not race the SessionCookieSync listener.
      if (data.session?.access_token) writeSessionCookie(data.session.access_token);
      if (data.session?.user) finish(data.session.user.id, data.session.user.email);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      // Mirror the session into the ti_session cookie right away
      // (M1 race fix, 2026-12-08): the getSession() branch above can
      // resolve before the code exchange finishes, so the session
      // usually arrives here instead — and finish() navigates away
      // immediately. Without this write, the first click on a paid
      // tool after a fresh Google sign-in can beat the cookie and
      // the middleware sends the user back to /login.
      if (session?.access_token) writeSessionCookie(session.access_token);
      if (session?.user) finish(session.user.id, session.user.email);
    });
    return () => {
      clearTimeout(timer);
      listener.subscription.unsubscribe();
    };
  }, [router]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        {error ? (
          <>
            <p className="text-sm font-semibold text-navy">Could not finish Google sign-in</p>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark"
            >
              Back to login →
            </Link>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-navy">Signing you in with Google…</p>
            <p className="mt-2 text-sm text-slate-600">Please wait — your Contributor Free Plan is being activated.</p>
          </>
        )}
      </div>
    </section>
  );
}
