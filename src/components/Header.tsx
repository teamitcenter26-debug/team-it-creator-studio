"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, NAV_LINKS, SITE_NAME } from "@/lib/site";
import { NAV_LINK_COLOURS } from "@/lib/sectionColours";
import { NAV_KEY_BY_HREF } from "@/lib/i18n/common";
import { useLanguage } from "@/lib/language";
import LanguageToggle from "@/components/LanguageToggle";
import { getSupabase } from "@/lib/supabase/client";

/** Sticky site header with mobile menu. */
export default function Header() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  // Two-group navigation (owner, voice call 2026-12-08 ~18:38-18:40):
  // "Team IT Center" (Home, Offline Admission, Online Admission,
  // Paid Class, Certificate and ID Card) and "Team IT Creator
  // Studio" (Video Studio, Script Collection and all the other
  // tools). One group open at a time; clicking its heading opens
  // its dropdown (desktop) or accordion (mobile); clicking an item
  // goes to that page. The heading is a button, not a link, and
  // carries no tagline text — just the menu name.
  // Signed-out exception (owner, voice call 2026-12-08 ~19:00): the
  // Creator Studio heading must still show — its 8 tool links are
  // locked, so the heading itself is a link to /login and no tool
  // page opens without sign-in. Signed in, it is a dropdown as usual.
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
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
  // A group heading takes the colour of its active item, if any.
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
  const HIDDEN_WHEN_SIGNED_OUT = ["/video-studio", "/image-upscaler", "/vector-scripts", "/metadata-generator", "/metadata-remover", "/ip-risk-checker", "/prompt-engineering", "/event-calendar"];
  const VISIBLE_LINKS = loggedIn
    ? TOP_NAV_LINKS
    : TOP_NAV_LINKS.filter((l) => !HIDDEN_WHEN_SIGNED_OUT.includes(l.href));
  // Groups ALWAYS render — both headings are visible whether the
  // visitor is signed in or signed out (owner, voice call 2026-12-08
  // ~19:00: the "Team IT Creator Studio" heading was missing for
  // signed-out visitors because the old filter dropped any group with
  // no visible link). A group link is locked when the visitor is
  // signed out and the route is a tool route: locked links go to
  // /login and never open the tool page.
  type GroupLink = (typeof TOP_NAV_LINKS)[number] & { locked: boolean };
  const GROUPS = NAV_GROUPS.map((g) => ({
    ...g,
    links: g.hrefs
      .map((href) => TOP_NAV_LINKS.find((l) => l.href === href))
      .filter((l): l is (typeof TOP_NAV_LINKS)[number] => l !== undefined)
      .map((l): GroupLink => ({ ...l, locked: !loggedIn && HIDDEN_WHEN_SIGNED_OUT.includes(l.href) })),
  }));
  /** True when every link in the group is locked (signed-out tools group). */
  const isLockedGroup = (links: GroupLink[]) => links.length > 0 && links.every((l) => l.locked);
  // Top-level links: visible links in no group (Creator Blog, About).
  const GROUPED_HREFS = new Set(NAV_GROUPS.flatMap((g) => g.hrefs));
  const TOP_LEVEL_LINKS = VISIBLE_LINKS.filter((l) => !GROUPED_HREFS.has(l.href));
  // Top-level Home button (owner, voice call 2026-12-08 ~19:06):
  // a visible "Home" link before the "Team IT Center" group heading
  // (desktop AND mobile), so one click returns to the homepage from
  // anywhere on the site. The Home item inside the Team IT Center
  // dropdown stays as is. The "Team IT Creator Studio" heading is
  // NOT used for this — it keeps opening its tools dropdown.
  const HOME_LINK = VISIBLE_LINKS.find((l) => l.href === "/");
  // Close any open group when the route changes, when the visitor
  // clicks outside the header, or on Escape.
  useEffect(() => {
    setOpenGroup(null);
  }, [pathname]);
  useEffect(() => {
    if (!openGroup) return;
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpenGroup(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenGroup(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openGroup]);
  /** Group heading style — the active item's colour when the visitor
   *  is on a page inside this group, plain slate otherwise. */
  const groupButtonClassName = (links: typeof VISIBLE_LINKS) => {
    const active = links.find((l) => isActiveLink(l.href));
    const c = active ? NAV_LINK_COLOURS[active.href] : undefined;
    if (c && active) {
      return `relative flex items-center gap-1 rounded-md px-3 py-2 text-sm font-bold transition-colors ${c.text} ${c.tint}`;
    }
    return "relative flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-bg hover:text-navy";
  };
  const groupBar = (links: typeof VISIBLE_LINKS) => {
    const active = links.find((l) => isActiveLink(l.href));
    const c = active ? NAV_LINK_COLOURS[active.href] : undefined;
    if (!c || !active) return null;
    return <span aria-hidden="true" className={`absolute inset-x-3 bottom-0 h-[3px] rounded-full ${c.bar}`} />;
  };
  const chevron = (isOpen: boolean) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
  const renderNavLink = (l: (typeof VISIBLE_LINKS)[number], onNavigate?: () => void) =>
    l.external ? (
      <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} aria-current={linkAriaCurrent(l.href)} className={`block ${linkClassName(l.href)}`}>{t(l.key ?? NAV_KEY_BY_HREF[l.href] ?? l.label)}{linkBar(l.href)}</a>
    ) : (
      <Link key={l.href} href={l.href} onClick={onNavigate} aria-current={linkAriaCurrent(l.href)} className={`block ${linkClassName(l.href)}`}>{t(l.key ?? NAV_KEY_BY_HREF[l.href] ?? l.label)}{linkBar(l.href)}</Link>
    );
  /** A group item: a locked (signed-out tool) item goes to /login,
   *  never to the tool page; anything else renders normally. */
  const renderGroupLink = (l: GroupLink, onNavigate?: () => void) =>
    l.locked ? (
      <Link key={l.href} href="/login" onClick={onNavigate} className={`block ${linkClassName(l.href)}`}>{t(l.key ?? NAV_KEY_BY_HREF[l.href] ?? l.label)}</Link>
    ) : (
      renderNavLink(l, onNavigate)
    );
  return (
    <header ref={headerRef} className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label={`${SITE_NAME} — home`}>
          <Image src="/team-it-centre-logo.jpg" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
          <span className="leading-tight">
            <span className="block text-base font-bold text-navy">Team IT Creator Studio</span>
            <span className="block text-xs text-slate-500">{t("nav.productOf")}</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {HOME_LINK && renderNavLink(HOME_LINK)}
          {GROUPS.map((g) => {
            // Signed out, tools group: the heading is a link to /login
            // (owner, 2026-12-08 ~19:00) — the heading must be there,
            // and clicking it signs the visitor in; no tool opens.
            const lockedGroup = isLockedGroup(g.links);
            return (
              <div key={g.id} className="relative">
                {lockedGroup ? (
                  <Link href="/login" className={groupButtonClassName(g.links)}>
                    {t(g.labelKey)}
                    {chevron(false)}
                    {groupBar(g.links)}
                  </Link>
                ) : (
                  <button
                    type="button"
                    aria-expanded={openGroup === g.id}
                    aria-haspopup="true"
                    onClick={() => setOpenGroup(openGroup === g.id ? null : g.id)}
                    className={groupButtonClassName(g.links)}
                  >
                    {t(g.labelKey)}
                    {chevron(openGroup === g.id)}
                    {groupBar(g.links)}
                  </button>
                )}
                {openGroup === g.id && !lockedGroup && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-64 rounded-xl border border-slate-200 bg-white py-2 shadow-xl">
                    {g.links.map((l) => (
                      <div key={l.href} className="px-1">
                        {renderGroupLink(l, () => setOpenGroup(null))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {TOP_LEVEL_LINKS.map((l) => renderNavLink(l))}
          <LanguageToggle />
          {loggedIn ? (
            <Link href="/dashboard" className="ml-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("nav.dashboard")}</Link>
          ) : (
            <Link href="/login" className="ml-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("nav.login")}</Link>
          )}
        </nav>
        <div className="flex items-center gap-2 lg:hidden">
          <LanguageToggle />
          <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium" aria-expanded={open} aria-controls="mobile-menu" onClick={() => { if (open) setOpenGroup(null); setOpen(!open); }}>
            {open ? t("nav.closeMenu") : t("nav.menu")}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <ul className="space-y-1">
            {HOME_LINK && (
              <li>
                <Link href={HOME_LINK.href} onClick={() => setOpen(false)} aria-current={linkAriaCurrent(HOME_LINK.href)} className={`block ${linkClassName(HOME_LINK.href)}`}>{t(HOME_LINK.key ?? NAV_KEY_BY_HREF[HOME_LINK.href] ?? HOME_LINK.label)}{linkBar(HOME_LINK.href)}</Link>
              </li>
            )}
            {GROUPS.map((g) => {
              const lockedGroup = isLockedGroup(g.links);
              return (
                <li key={g.id}>
                  {lockedGroup ? (
                    <Link href="/login" onClick={() => setOpen(false)} className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-semibold text-navy hover:bg-bg">
                      {t(g.labelKey)}
                      {chevron(false)}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      aria-expanded={openGroup === g.id}
                      onClick={() => setOpenGroup(openGroup === g.id ? null : g.id)}
                      className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-semibold text-navy hover:bg-bg"
                    >
                      {t(g.labelKey)}
                      {chevron(openGroup === g.id)}
                    </button>
                  )}
                  {openGroup === g.id && !lockedGroup && (
                    <ul className="mb-1 ml-3 mt-1 space-y-1 border-l-2 border-slate-200 pl-3">
                      {g.links.map((l) => (
                        <li key={l.href}>{renderGroupLink(l, () => setOpen(false))}</li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
            {TOP_LEVEL_LINKS.map((l) => (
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
