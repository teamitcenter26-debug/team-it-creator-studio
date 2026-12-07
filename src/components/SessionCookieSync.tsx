"use client";

import { useEffect } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { clearSessionCookie, writeSessionCookie } from "@/lib/sessionCookie";

/**
 * SessionCookieSync — keeps the `ti_session` cookie in step with the
 * Supabase session (M1, 2026-12-07). Mounted once in the root layout,
 * so it runs on every page: it writes the current access token on
 * mount, rewrites it on SIGNED_IN / TOKEN_REFRESHED, and clears it
 * on SIGNED_OUT. Edge middleware (middleware.ts) reads that cookie
 * to validate the session and the profile plan server-side before a
 * paid-only tool page is served — the client-side ToolGate stays as
 * well (defence in depth).
 *
 * The login page and the OAuth callback also write the cookie
 * directly on sign-in, so a redirect straight to a paid tool (via
 * ?next=) never races the listener.
 */
export default function SessionCookieSync() {
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token;
      if (token) writeSessionCookie(token);
      else clearSessionCookie();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) clearSessionCookie();
      else writeSessionCookie(session.access_token);
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);
  return null;
}
