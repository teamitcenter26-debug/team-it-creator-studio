"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import LanguageToggle from "@/components/LanguageToggle";
import { NotificationBell } from "@/components/Notifications";
import { NAV_KEY_BY_HREF } from "@/lib/i18n/common";
import { useLanguage } from "@/lib/language";
import { loadSupabase } from "@/lib/supabase/lazy";
import { studioSectionSlugForHref, useStudioAccess, useStudioSectionsAccess } from "@/lib/studioToggle";

const PANEL_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/video-studio", label: "Video Studio" },
  { href: "/metadata-generator", label: "Metadata Generator" },
  { href: "/event-calendar", label: "Event Calendar" },
  { href: "/prompt-engineering", label: "Prompt Engineering" },
  { href: "/vector-scripts", label: "Script Collection" },
  { href: "/image-upscaler", label: "Image Upscaler" },
  { href: "/metadata-remover", label: "Metadata Remover" },
  // IP Risk Checker (owner, voice call 2026-12-06): its own tool page
  // beside the Metadata Remover — moved out of /metadata-generator.
  { href: "/ip-risk-checker", label: "IP Risk Checker" },
];

/**
 * Site chrome — public header + footer on every page EXCEPT admin
 * and the contributor panel.
 * The owner (2026-11-29) wants the admin panel to show ONLY the
 * admin dashboard: no public navigation, no footer, and no link
 * that takes him outside the admin area. On admin routes the only
 * chrome is a minimal bar with just the brand — and the brand
 * links to /admin, never to the public homepage.
 * The owner (2026-11-30) wants the same for the contributor panel:
 * once a contributor is inside /dashboard or one of the seven tools,
 * nothing must ever take them outside the panel. So those routes
 * get a minimal panel bar instead of the public header/footer:
 * brand links to /dashboard (never the public homepage), navigation
 * only to the dashboard and the seven tools, and Sign out goes to
 * /login. The locked screen (no session / no active plan) renders
 * inside this panel chrome too.
 */
export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const isPanel =
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/video-studio" ||
    pathname === "/metadata-generator" ||
    pathname === "/event-calendar" ||
    pathname === "/prompt-engineering" ||
    pathname === "/metadata-remover" ||
    pathname === "/ip-risk-checker" ||
    pathname === "/vector-scripts" ||
    pathname === "/image-upscaler";

  // Owner (2026-12-02, voice call): the Sign out button shows ONLY when
  // a session exists — a signed-out visitor on a tool page (locked screen)
  // must never see it. Same session pattern as Header.tsx; default false
  // (signed-out) until a session is confirmed. Supabase not configured
  // (getSupabase() null) also means signed-out.
  const [signedIn, setSignedIn] = useState(false);
  // Creator Studio hidden (owner, 2026-12-12): the contributor
  // panel bar keeps only Dashboard (paid classes live there);
  // tool links disappear for everyone except the signed-in owner.
  const studioVisible = useStudioAccess() === true;
  // Per-section switches (owner, 2026-12-12 ~13:04): a hidden
  // tool's panel-bar link disappears too; Dashboard always stays.
  const sectionAccess = useStudioSectionsAccess();
  const panelLinks = studioVisible
    ? PANEL_LINKS.filter((l) => {
        const slug = studioSectionSlugForHref(l.href);
        return !slug || sectionAccess?.[slug] === true;
      })
    : PANEL_LINKS.filter((l) => l.href === "/dashboard");
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void loadSupabase().then((supabase) => {
      if (!supabase) return;
      supabase.auth.getSession().then(({ data }) => {
        setSignedIn(Boolean(data.session?.user));
      });
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        setSignedIn(Boolean(session?.user));
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    });
    return () => unsubscribe?.();
  }, []);

  // Owner (2026-11-29): a Sign out option inside the admin panel.
  // Signs out via Supabase, then goes to /login (never the public homepage).
  // Same for the contributor panel (2026-11-30).
  const signOut = async () => {
    const supabase = await loadSupabase();
    if (supabase) await supabase.auth.signOut();
    router.push("/login");
  };

  if (isAdmin) {
    // Owner (2026-12-08): on the /admin page itself the panel
    // carries its own left-sidebar chrome — logo, language toggle,
    // profile circle / Sign out all live in the sidebar — so no top
    // header is rendered here. The /admin/* sub-pages keep the
    // minimal header below (brand + Sign out).
    if (pathname === "/admin") {
      return (
        <main className="flex-1">{children}</main>
      );
    }
    return (
      <>
        <header className="border-b border-slate-200 bg-white print:hidden">
          {/* Owner (2026-12-07, voice call): the admin header is
            left-aligned — the "Team IT Creator Studio / Admin" brand
            sits on the left side, and the Sign out button sits
            directly under it (not on the right side). */}
          <div className="flex flex-col items-start gap-2 px-4 py-3 sm:px-6 lg:px-8">
            {/* Owner (2026-12-06): clicking the logo in the admin header
              returns to the admin home — Overview open, top of page — no
              matter which tab is open. The Link to /admin is a no-op when
              already on /admin, so the click also dispatches this event
              and the admin page resets itself. Brand links to /admin only,
              never to the public homepage. */}
            <Link
              href="/admin"
              onClick={() => window.dispatchEvent(new CustomEvent("admin:go-home"))}
              className="flex items-center gap-2"
              aria-label="Team IT Center — admin dashboard"
            >
              <Image src="/team-it-centre-logo.webp" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
              <span className="leading-tight">
                <span className="block text-base font-bold text-navy">Team IT Center</span>
                <span className="block text-xs text-slate-500">{t("nav.admin")}</span>
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <LanguageToggle />
              {signedIn && (
                <button type="button" onClick={signOut} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-navy hover:bg-bg">
                  {t("nav.signOut")}
                </button>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </>
    );
  }

  if (isPanel) {
    return (
      <>
        <header className="border-b border-slate-200 bg-white print:hidden">
          <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <Link href="/dashboard" className="flex shrink-0 items-center gap-2" aria-label="Team IT Center — contributor dashboard">
              <Image src="/team-it-centre-logo.webp" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
              <span className="leading-tight">
                <span className="block text-base font-bold text-navy">Team IT Center</span>
                <span className="block text-xs text-slate-500">{t("nav.contributorPanel")}</span>
              </span>
            </Link>
            <nav aria-label="Contributor panel" className="hidden items-center gap-1 lg:flex">
              {panelLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={pathname === l.href ? "page" : undefined}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${pathname === l.href ? "bg-bg text-navy" : "text-slate-700 hover:bg-bg hover:text-navy"}`}
                >
                  {t(NAV_KEY_BY_HREF[l.href] ?? l.label)}
                </Link>
              ))}
            </nav>
            <div className="flex shrink-0 items-center gap-2">
              {/* Notification bell (owner, 2026-12-12): account
                  messages (e.g. Send Back) inside the panel too. */}
              <NotificationBell />
              <LanguageToggle />
              {signedIn && (
                <button type="button" onClick={signOut} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-navy hover:bg-bg">
                  {t("nav.signOut")}
                </button>
              )}
            </div>
          </div>
          <nav aria-label="Contributor panel" className="border-t border-slate-200 bg-white px-4 py-2 lg:hidden">
            <div className="flex flex-wrap gap-1">
              {panelLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={pathname === l.href ? "page" : undefined}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${pathname === l.href ? "bg-bg text-navy" : "text-slate-700 hover:bg-bg"}`}
                >
                  {t(NAV_KEY_BY_HREF[l.href] ?? l.label)}
                </Link>
              ))}
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      {/* Footer brand rule (owner, voice call 2026-12-08 ~20:10):
        on the homepage (/) the footer shows only "Team IT Center";
        on /creator-studio and every other page it stays as before. */}
      <Footer centreOnly={pathname === "/"} />
    </>
  );
}
