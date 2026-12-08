"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { NAV_LINKS, SITE_NAME } from "@/lib/site";
import { NAV_LINK_COLOURS } from "@/lib/sectionColours";
import { NAV_KEY_BY_HREF } from "@/lib/i18n/common";
import { useLanguage } from "@/lib/language";
import LanguageToggle from "@/components/LanguageToggle";
import { getSupabase } from "@/lib/supabase/client";

/** Sticky site header with mobile menu. */
export default function Header() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  // Owner (2026-12-02, voice call): the Video Studio, Image Upscaler,
  // Script Collection and Metadata Generator top-bar links are visible
  // ONLY to logged-in customers/contributors — a signed-out visitor
  // never sees them. Signed-out visitors see only Home, About,
  // Creator Blog, plus the Login button and logo.
  // Default false (signed-out) until a session is confirmed, so the
  // links are never flashed to a visitor while the session is loading.
  // Supabase not configured (getSupabase() null) also means signed-out.
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setLoggedIn(Boolean(data.session?.user));
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(Boolean(session?.user));
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  // Per-page colour system (owner, voice call 2026-12-06 — colours
  // delegated to my analysis): the link for the page the visitor is
  // ON shows in its own colour — coloured bold text, a light tinted
  // background and a small coloured bar underneath. Sub-pages count
  // too (e.g. /admission/apply still lights up Admission). Inactive
  // links keep the plain slate style. Same on desktop and mobile.
  const pathname = usePathname() ?? "";
  const isActiveLink = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const linkClassName = (href: string) => {
    const c = NAV_LINK_COLOURS[href];
    if (c && isActiveLink(href)) {
      return `relative rounded-md px-3 py-2 text-sm font-bold transition-colors ${c.text} ${c.tint}`;
    }
    return "relative rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-bg hover:text-navy";
  };
  /** Marks the active link for screen readers (aria-current="page"). */
  const linkAriaCurrent = (href: string) => (isActiveLink(href) ? ("page" as const) : undefined);
  const linkBar = (href: string) => {
    const c = NAV_LINK_COLOURS[href];
    if (!c || !isActiveLink(href)) return null;
    return <span aria-hidden="true" className={`absolute inset-x-3 bottom-0 h-[3px] rounded-full ${c.bar}`} />;
  };
  // Owner's nav cleanup (2026-11-29): Features and FAQ are NOT in the top
  // bar — the pages and their footer links stay, only the top-bar entries
  // (desktop and mobile) are gone.
  const TOP_NAV_LINKS = NAV_LINKS.filter((l) => l.href !== "/features" && l.href !== "/faq");
  const HIDDEN_WHEN_SIGNED_OUT = ["/video-studio", "/image-upscaler", "/vector-scripts", "/metadata-generator", "/metadata-remover", "/ip-risk-checker"];
  const VISIBLE_LINKS = loggedIn
    ? TOP_NAV_LINKS
    : TOP_NAV_LINKS.filter((l) => !HIDDEN_WHEN_SIGNED_OUT.includes(l.href));
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label={`${SITE_NAME} — home`}>
          <Image src="/team-it-centre-logo.jpg" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
          <span className="leading-tight">
            <span className="block text-base font-bold text-navy">Team IT Creator Studio</span>
            <span className="block text-xs text-slate-500">{t("nav.productOf")}</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {VISIBLE_LINKS.map((l) =>
            l.external ? (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" aria-current={linkAriaCurrent(l.href)} className={linkClassName(l.href)}>{t(l.key ?? NAV_KEY_BY_HREF[l.href] ?? l.label)}{linkBar(l.href)}</a>
            ) : (
              <Link key={l.href} href={l.href} aria-current={linkAriaCurrent(l.href)} className={linkClassName(l.href)}>{t(l.key ?? NAV_KEY_BY_HREF[l.href] ?? l.label)}{linkBar(l.href)}</Link>
            ),
          )}
          <LanguageToggle />
          {loggedIn ? (
            <Link href="/dashboard" className="ml-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("nav.dashboard")}</Link>
          ) : (
            <Link href="/login" className="ml-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("nav.login")}</Link>
          )}
        </nav>
        <div className="flex items-center gap-2 lg:hidden">
          <LanguageToggle />
          <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            {open ? t("nav.closeMenu") : t("nav.menu")}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <ul className="space-y-1">
            {VISIBLE_LINKS.map((l) => (
              <li key={l.href}>
                {l.external ? (
                  <a href={l.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} aria-current={linkAriaCurrent(l.href)} className={`block ${linkClassName(l.href)}`}>{t(l.key ?? NAV_KEY_BY_HREF[l.href] ?? l.label)}{linkBar(l.href)}</a>
                ) : (
                  <Link href={l.href} onClick={() => setOpen(false)} aria-current={linkAriaCurrent(l.href)} className={`block ${linkClassName(l.href)}`}>{t(l.key ?? NAV_KEY_BY_HREF[l.href] ?? l.label)}{linkBar(l.href)}</Link>
                )}
              </li>
            ))}
            <li>
              {loggedIn ? (
                <Link href="/dashboard" onClick={() => setOpen(false)} className="block rounded-md bg-navy px-3 py-2 text-sm font-semibold text-white">{t("nav.dashboard")}</Link>
              ) : (
                <Link href="/login" onClick={() => setOpen(false)} className="block rounded-md bg-navy px-3 py-2 text-sm font-semibold text-white">{t("nav.login")}</Link>
              )}
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
