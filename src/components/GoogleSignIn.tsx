"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { useLanguage } from "@/lib/language";
import { getPricingEnabled } from "@/lib/pricingToggle";

/** Google OAuth client ID for One Tap (a public identifier, not a secret). */
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: {
            client_id: string;
            callback: (r: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          prompt: () => void;
          cancel: () => void;
        };
      };
    };
  }
}

/**
 * "Continue with Google" + Google One Tap (owner, 2026-11-30).
 * Button: Supabase OAuth redirect → /auth/callback (grants the
 * Contributor Free Plan if the account has no active plan, then
 * dashboard). One Tap (login page only): if the contributor is
 * already signed in to Google in this browser, their Google account
 * shows automatically — one click signs them in via
 * signInWithIdToken, no password typed.
 * Both need the Google provider enabled in Supabase (Google Cloud
 * OAuth client ID + secret in the Supabase dashboard). Without it the
 * button shows Supabase's error. One Tap renders only when
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID is set.
 */
export default function GoogleSignIn({
  next = "",
  showOneTap = false,
}: {
  next?: string;
  showOneTap?: boolean;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const oneTapLoaded = useRef(false);

  // Same post-sign-in routing as the password login: owner → /admin,
  // no active plan → signed out again (unless heading to /pay),
  // otherwise → dashboard.
  const afterSignIn = async (user: { id: string; email?: string | null }) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (user.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
      router.push(next || "/admin");
      return;
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan_active")
      .eq("id", user.id)
      .single();
    // Pricing OFF (owner, 2026-12-12): no plan needed — never
    // route a signed-in user to Pricing.
    if (!profile?.plan_active && (await getPricingEnabled(supabase))) {
      if (next.startsWith("/pay")) {
        router.push(next);
        return;
      }
      // No active plan yet: stay signed in and send them to Pricing,
      // where the Free Plan (৳0) is one click away — or a paid plan.
      router.push("/pricing?noplan=1");
      return;
    }
    router.push(next || "/dashboard");
  };

  const startOAuth = async () => {
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("auth.googleSetupError"));
      return;
    }
    setBusy(true);
    const redirectTo = `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`;
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (oauthError) {
      setError(oauthError.message);
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!showOneTap || !GOOGLE_CLIENT_ID || oneTapLoaded.current) return;
    oneTapLoaded.current = true;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      window.google?.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          setError("");
          const supabase = getSupabase();
          if (!supabase) return;
          setBusy(true);
          const { data, error: tokenError } = await supabase.auth.signInWithIdToken({
            provider: "google",
            token: response.credential,
          });
          if (tokenError || !data.user) {
            setError(tokenError?.message || t("auth.googleFailed"));
            setBusy(false);
            return;
          }
          await afterSignIn(data.user);
        },
      });
      window.google?.accounts.id.prompt();
    };
    document.head.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showOneTap]);

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium text-slate-500">{t("auth.or")}</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <button
        type="button"
        onClick={startOAuth}
        disabled={busy}
        className="mt-4 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
          />
        </svg>
        {busy ? t("auth.connectingGoogle") : t("auth.continueGoogle")}
      </button>
      {showOneTap && GOOGLE_CLIENT_ID && (
        <p className="mt-2 text-center text-xs text-slate-500">
          {t("auth.oneTapHelp")}
        </p>
      )}
      {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
