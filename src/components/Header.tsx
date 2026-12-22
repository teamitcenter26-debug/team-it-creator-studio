"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, NAV_LINKS } from "@/lib/site";
import { NAV_LINK_COLOURS } from "@/lib/sectionColours";
import { NAV_KEY_BY_HREF } from "@/lib/i18n/common";
import { useLanguage } from "@/lib/language";
import LanguageToggle from "@/components/LanguageToggle";
import { NotificationBell } from "@/components/Notifications";
import { loadSupabase } from "@/lib/supabase/lazy";
import { CSVGEN_LINK_DEFAULT, CSVGEN_NAME_DEFAULT, getCsvgenLink } from "@/lib/csvgenLink";
import { PAYONEER_LINK_DEFAULT, PAYONEER_NAME_DEFAULT, getPayoneerLink } from "@/lib/payoneerLink";
import { STOCK_MARKET_LINKS_DEFAULT, getStockMarketLinks, type StockMarketLink } from "@/lib/stockMarketLinks";
import { usePricingEnabled } from "@/lib/pricingToggle";
import { studioSectionSlugForHref, useStudioAccess, useStudioSectionsAccess } from "@/lib/studioToggle";

/** Sticky site header with mobile menu. */
export default function Header() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  // Two-group navigation (owner, voice call 2026-12-08 ~18:38-18:40):
  // "Team IT Center" (Home, Offline Admission, Online Admission,
  // Paid Class, Certificate and ID Card) and "Team IT Creator
  // Studio" (Video Studio, Script Collection and all the other
  // tools). One group open at a time; clicking an item goes to that
  // page. The headings carry no tagline text — just the menu name.
  // Homepage restructure (owner, voice call 2026-12-08 ~19:29): the
  // "Team IT Creator Studio" heading is a LINK to /creator-studio —
  // its text navigates there for everyone, signed in or out — and
  // the 8-tool dropdown opens from the chevron beside it (and on
  // hover, desktop) or the accordion chevron (mobile). The
  // "Team IT Center" heading stays a click-to-open button. The
  // tools themselves stay login+plan gated: signed-out tool items
  // in the dropdown go to /login, never to the tool page.
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  // Owner (2026-12-02, voice call): the Video Studio, Image Upscaler,
  // Script Collection and Metadata Generator top-bar links are visible
  // ONLY to logged-in customers/contributors — a signed-out visitor
  // never sees them. Signed-out visitors see only Home, Creator
  // Blog and About (top-level, beside each other — Creator Blog
  // moved out of the Studio dropdown, owner voice call 2026-12-11
  // ~16:11), plus the Login button and logo.
  // Default false (signed-out) until a session is confirmed, so the
  // links are never flashed to a visitor while the session is loading.
  // Supabase not configured (getSupabase() null) also means signed-out.
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void loadSupabase().then((supabase) => {
      if (!supabase) return;
      supabase.auth.getSession().then(({ data }) => {
        setLoggedIn(Boolean(data.session?.user));
      });
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        setLoggedIn(Boolean(session?.user));
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    });
    return () => unsubscribe?.();
  }, []);
  // Header items beside the Team IT Creator Studio group (owner,
  // voice call 2026-12-09 evening, FINAL): the "All Stock Market"
  // dropdown and the "CSVGen Pro" direct link, before About. Both
  // read from app_config (admin-editable) and fall back to the
  // current name/links until the rows exist — same pattern as
  // CsvgenBox / StockMarketBox. Text names only — no logos.
  const [marketLinks, setMarketLinks] = useState<StockMarketLink[]>(STOCK_MARKET_LINKS_DEFAULT);
  const [csvgenName, setCsvgenName] = useState(CSVGEN_NAME_DEFAULT);
  const [csvgenLink, setCsvgenLink] = useState(CSVGEN_LINK_DEFAULT);
  // Payoneer Sign Up header button (owner, voice call 2026-12-09
  // ~18:54): same pattern as CSVGen Pro above — admin-editable
  // name + link in app_config, fallback to the current values.
  const [payoneerName, setPayoneerName] = useState(PAYONEER_NAME_DEFAULT);
  const [payoneerLink, setPayoneerLink] = useState(PAYONEER_LINK_DEFAULT);
  // Display name (owner, voice call 2026-12-09 ~18:54): the name
  // is exactly "Payoneer Sign Up" — Sign Up, not Sign In, because
  // a new contributor opening an account signs up. When the owner
  // has not renamed the link, show nav.payoneerSignUp; a custom
  // admin name is shown exactly as typed.
  const payoneerDisplayName =
    payoneerName === PAYONEER_NAME_DEFAULT ? t("nav.payoneerSignUp") : payoneerName;
  // Display name (owner, voice call 2026-12-09 ~18:01 — decisive
  // correction, supersedes the ~15:55 "CSB Gen Pro" reading): the name
  // is exactly "CSVGen Pro", copied verbatim, in both modes. When the
  // owner has not renamed the link, show nav.csbGenPro ("CSVGen Pro");
  // a custom admin name is shown exactly as typed.
  const csvgenDisplayName =
    csvgenName === CSVGEN_NAME_DEFAULT ? t("nav.csbGenPro") : csvgenName;
  useEffect(() => {
    let alive = true;
    void loadSupabase().then((supabase) => {
      if (!supabase || !alive) return;
      void getStockMarketLinks(supabase).then((v) => {
      if (alive) setMarketLinks(v.links);
    });
    void getCsvgenLink(supabase).then((v) => {
      if (alive) {
        setCsvgenName(v.name);
        setCsvgenLink(v.link);
      }
    });
      void getPayoneerLink(supabase).then((v) => {
        if (alive) {
          setPayoneerName(v.name);
          setPayoneerLink(v.link);
        }
      });
    });
    return () => {
      alive = false;
    };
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
  // Pricing OFF (owner access model, 2026-12-20): tool pages are
  // public and tools are free with an email sign-in, so their nav
  // links show for everyone — signed-out visitors land on the
  // tool page and see the free sign-in prompt (ToolGate).
  // Pricing ON restores the signed-in-only nav exactly.
  const pricingEnabled = usePricingEnabled();
  const toolsOpenToAll = pricingEnabled === false;
  // Creator Studio show/hide switch (owner, voice call 2026-12-12
  // ~12:41): while the Studio is hidden from the Admin panel, the
  // whole Studio side of the header disappears for customers —
  // the Team IT Creator Studio group (heading + tool links), All
  // Stock Market, Payoneer Sign Up and CSVGen Pro. Institute
  // links (Home, Team IT Center group, Creator Blog, About) stay.
  // The signed-in owner still sees everything (useStudioAccess).
  // Rendered only once access is confirmed true, so Studio links
  // never flash while hidden (same pattern as PricingOnly).
  const studioVisible = useStudioAccess() === true;
  // Per-section switches (owner, voice call 2026-12-12 ~13:04):
  // each tool / header-link section can be hidden on its own from
  // the Admin panel, on top of the master switch above. Links
  // render only once access is confirmed, so a hidden section
  // never flashes. The owner sees every section.
  const sectionAccess = useStudioSectionsAccess();
  const sectionVisible = (slug: string) => sectionAccess?.[slug] === true;
  const VISIBLE_LINKS = loggedIn || toolsOpenToAll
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
  const GROUPS = NAV_GROUPS.filter((g) => studioVisible || g.id !== "creator-studio").map((g) => ({
    ...g,
    links: g.hrefs
      .map((href) => TOP_NAV_LINKS.find((l) => l.href === href))
      .filter((l): l is (typeof TOP_NAV_LINKS)[number] => l !== undefined)
      // Per-section switches: a hidden tool's link disappears from
      // the dropdown (the Studio Home item has no section switch).
      .filter((l) => {
        const slug = studioSectionSlugForHref(l.href);
        return !slug || sectionVisible(slug);
      })
      .map((l): GroupLink => ({ ...l, locked: !loggedIn && !toolsOpenToAll && HIDDEN_WHEN_SIGNED_OUT.includes(l.href) })),
  }));
  // Top-level links: visible links in no group (Creator Blog and
  // About, in NAV_LINKS order — Creator Blog immediately before
  // About; owner voice call 2026-12-11 ~16:11 moved Creator Blog
  // out of the Team IT Creator Studio dropdown to here, beside
  // About, removed from the dropdown completely).
  const GROUPED_HREFS = new Set(NAV_GROUPS.flatMap((g) => g.hrefs));
  // Top-level links with a section switch (Free Design Download,
  // owner 2026-12-12 ~16:53) disappear while their section is
  // hidden in the Admin panel, exactly like the dropdown tools.
  const TOP_LEVEL_LINKS = VISIBLE_LINKS.filter((l) => !GROUPED_HREFS.has(l.href)).filter((l) => {
    const slug = studioSectionSlugForHref(l.href);
    return !slug || sectionVisible(slug);
  });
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
  /** The colour a group heading shows when the visitor is on a page
   *  inside the group — the active item's colour, or the group's own
   *  page colour when the heading's own page is open (e.g.
   *  /creator-studio for the Creator Studio group). */
  const groupColour = (g: (typeof GROUPS)[number]) => {
    const active = g.links.find((l) => isActiveLink(l.href));
    if (active) return NAV_LINK_COLOURS[active.href];
    if (g.href && isActiveLink(g.href)) return NAV_LINK_COLOURS[g.href];
    return undefined;
  };
  /** Group heading style — the active colour when the visitor is on
   *  a page inside this group, plain slate otherwise. */
  const groupButtonClassName = (g: (typeof GROUPS)[number]) => {
    const c = groupColour(g);
    if (c) {
      return `relative flex items-center gap-1 rounded-md px-3 py-2 text-sm font-bold transition-colors ${c.text} ${c.tint}`;
    }
    return "relative flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-bg hover:text-navy";
  };
  const groupBar = (g: (typeof GROUPS)[number]) => {
    const c = groupColour(g);
    if (!c) return null;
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
  // Credential pages (owner, 2026-12-18): the login/admin entry
  // shows only the login part — no site menu (Creator Studio,
  // Stock Market, Payoneer, CSVGen, Blog, Free Design) across
  // the top. Just the brand and the language toggle.
  const isAuthPage = ["/login", "/signup", "/forgot-password", "/reset-password"].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  // Owner, 2026-12-20: inside the Free Design Download panel the
  // logo keeps the visitor in Free Design Download instead of
  // taking them out to the homepage.
  const inFreeDesign = pathname === "/free-design-downloads" || pathname.startsWith("/free-design-downloads/");
  const inBlog = pathname === "/blog" || pathname.startsWith("/blog/");
  const logoHref = inFreeDesign ? "/free-design-downloads" : inBlog ? "/blog" : "/";
  const logoLabel = inFreeDesign
    ? "Team IT Center — Free Design Download"
    : inBlog
      ? "Team IT Center — Creator Blog"
      : "Team IT Center — home";
  if (isAuthPage) {
    return (
      <header ref={headerRef} className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Owner, 2026-12-18: on the login/admin entry the
              brand must not take the person back outside —
              it stays inside, so the logo is not a link here. */}
          <div className="flex items-center gap-2" aria-label="Team IT Center">
            <Image src="/team-it-centre-logo.webp" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
            <span className="leading-tight">
              <span className="block text-base font-bold text-navy">Team IT Center</span>
            </span>
          </div>
          <LanguageToggle />
        </div>
      </header>
    );
  }
  return (
    <header ref={headerRef} className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href={logoHref} className="flex items-center gap-2" aria-label={logoLabel}>
          <Image src="/team-it-centre-logo.webp" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
          <span className="leading-tight">
            <span className="block text-base font-bold text-navy">Team IT Center</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {HOME_LINK && renderNavLink(HOME_LINK)}
          {GROUPS.map((g) => {
            // Homepage restructure (owner, 2026-12-08 ~19:29): a group
            // with an href (Team IT Creator Studio → /creator-studio)
            // renders its heading as a LINK — the heading text
            // navigates to that page for everyone, signed in or out —
            // with a chevron button beside it (and hover) opening the
            // dropdown. A group without an href (Team IT Center) keeps
            // the old click-to-open button. The dropdown itself is
            // unchanged; signed-out tool items still go to /login.
            const isOpen = openGroup === g.id;
            return (
              <div
                key={g.id}
                className="relative"
                onMouseEnter={() => { if (g.href) setOpenGroup(g.id); }}
                onMouseLeave={() => { if (g.href) setOpenGroup(null); }}
              >
                {g.href ? (
                  <div className={groupButtonClassName(g)}>
                    <Link href={g.href} onClick={() => setOpenGroup(null)} className="flex items-center gap-1">
                      {t(g.labelKey)}
                    </Link>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                      aria-label={t("nav.openGroupMenu", { name: t(g.labelKey) })}
                      onClick={() => setOpenGroup(isOpen ? null : g.id)}
                      className="flex items-center"
                    >
                      {chevron(isOpen)}
                    </button>
                    {groupBar(g)}
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="true"
                    onClick={() => setOpenGroup(isOpen ? null : g.id)}
                    className={groupButtonClassName(g)}
                  >
                    {t(g.labelKey)}
                    {chevron(isOpen)}
                    {groupBar(g)}
                  </button>
                )}
                {isOpen && (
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
          {/* All Stock Market dropdown (owner, voice call
              2026-12-09 evening, FINAL): sits immediately beside
              the Team IT Creator Studio group, before About. Same
              click-to-open dropdown pattern as the Team IT Center
              group (no href on the heading); each market opens in
              a new tab. The open/close handling (outside click,
              Escape, route change) is the shared openGroup logic
              above, so this dropdown behaves like the groups. */}
          {studioVisible && sectionVisible("all-stock-market") && (
          <div className="relative">
            <button
              type="button"
              aria-expanded={openGroup === "all-stock-market"}
              aria-haspopup="true"
              aria-label={t("nav.openGroupMenu", { name: t("nav.allStockMarket") })}
              onClick={() => setOpenGroup(openGroup === "all-stock-market" ? null : "all-stock-market")}
              className="relative flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-bg hover:text-navy"
            >
              {t("nav.allStockMarket")}
              {chevron(openGroup === "all-stock-market")}
            </button>
            {openGroup === "all-stock-market" && (
              <div className="absolute left-0 top-full z-50 mt-1 w-64 rounded-xl border border-slate-200 bg-white py-2 shadow-xl">
                {marketLinks.length === 0 ? (
                  <p className="px-4 py-2 text-sm text-slate-500">{t("about.stockMarketEmpty")}</p>
                ) : (
                  marketLinks.map((item) => (
                    <div key={item.link} className="px-1">
                      {/* Via our /stock-market/go interstitial (owner,
                          2026-12-12): ads sit on our page, then a
                          clear Continue button goes to the market. */}
                      <a
                        href={`/stock-market/go?to=${encodeURIComponent(item.name)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setOpenGroup(null)}
                        className={`block ${linkClassName(item.link)}`}
                      >
                        {item.name} ↗
                      </a>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
          )}
          {/* Payoneer Sign Up direct link (owner, voice call
              2026-12-09 ~18:54): between All Stock Market and
              CSVGen Pro, before About. Opens the owner's Payoneer
              referral link in a new tab, where new contributors
              open an account. The name + link are admin-editable
              (app_config) and default to "Payoneer Sign Up" /
              his share.payoneer.com referral link. */}
          {studioVisible && sectionVisible("payoneer-sign-up") && (
          <a
            href={payoneerLink}
            target="_blank"
            rel="noopener noreferrer"
            className={`block ${linkClassName(payoneerLink)}`}
          >
            {payoneerDisplayName}
          </a>
          )}
          {/* CSVGen Pro direct link (owner, voice call 2026-12-09
              evening, FINAL): same spot, beside All Stock Market,
              before About. Opens the owner's separate panel in a
              new tab. The name + link are admin-editable (app_config)
              and default to "CSVGen Pro" / csvgen.pro/?ref=DC4BG. */}
          {studioVisible && sectionVisible("csvgen-pro") && (
          <a
            href={csvgenLink}
            target="_blank"
            rel="noopener noreferrer"
            className={`block ${linkClassName(csvgenLink)}`}
          >
            {csvgenDisplayName}
          </a>
          )}
          {TOP_LEVEL_LINKS.map((l) => renderNavLink(l))}
          <LanguageToggle />
          {/* Notification bell (owner, 2026-12-12): signed-in users
              see Send Back / account messages here with a badge. */}
          <NotificationBell />
          {loggedIn ? (
            <Link href="/dashboard" className="ml-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("nav.dashboard")}</Link>
          ) : (
            <Link href="/login" className="ml-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("nav.login")}</Link>
          )}
        </nav>
        <div className="flex items-center gap-2 lg:hidden">
          <NotificationBell />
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
              // Same split as desktop: a group with an href navigates
              // from its heading text; the chevron beside it opens the
              // accordion. A group without an href keeps the old
              // full-width toggle button.
              const isOpen = openGroup === g.id;
              return (
                <li key={g.id}>
                  {g.href ? (
                    <div className="flex items-center justify-between rounded-md px-3 py-2 hover:bg-bg">
                      <Link href={g.href} onClick={() => setOpen(false)} className="flex-1 text-sm font-semibold text-navy">
                        {t(g.labelKey)}
                      </Link>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={t("nav.openGroupMenu", { name: t(g.labelKey) })}
                        onClick={() => setOpenGroup(isOpen ? null : g.id)}
                        className="flex items-center text-navy"
                      >
                        {chevron(isOpen)}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenGroup(isOpen ? null : g.id)}
                      className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-semibold text-navy hover:bg-bg"
                    >
                      {t(g.labelKey)}
                      {chevron(isOpen)}
                    </button>
                  )}
                  {isOpen && (
                    <ul className="mb-1 ml-3 mt-1 space-y-1 border-l-2 border-slate-200 pl-3">
                      {g.links.map((l) => (
                        <li key={l.href}>{renderGroupLink(l, () => setOpen(false))}</li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
            {/* All Stock Market accordion + CSVGen Pro link —
                same spot as desktop: beside the Team IT Creator
                Studio group, before About (owner, voice call
                2026-12-09 evening, FINAL). */}
            {studioVisible && sectionVisible("all-stock-market") && (
            <li>
              <button
                type="button"
                aria-expanded={openGroup === "all-stock-market"}
                aria-label={t("nav.openGroupMenu", { name: t("nav.allStockMarket") })}
                onClick={() => setOpenGroup(openGroup === "all-stock-market" ? null : "all-stock-market")}
                className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-semibold text-navy hover:bg-bg"
              >
                {t("nav.allStockMarket")}
                {chevron(openGroup === "all-stock-market")}
              </button>
              {openGroup === "all-stock-market" && (
                <ul className="mb-1 ml-3 mt-1 space-y-1 border-l-2 border-slate-200 pl-3">
                  {marketLinks.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-slate-500">{t("about.stockMarketEmpty")}</li>
                  ) : (
                    marketLinks.map((item) => (
                      <li key={item.link}>
                        {/* Via our /stock-market/go interstitial
                            (owner, 2026-12-12), same as desktop. */}
                        <a
                          href={`/stock-market/go?to=${encodeURIComponent(item.name)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setOpen(false)}
                          className={`block ${linkClassName(item.link)}`}
                        >
                          {item.name} ↗
                        </a>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </li>
            )}
            {/* Payoneer Sign Up — same spot as desktop: between All
                Stock Market and CSVGen Pro (owner, voice call
                2026-12-09 ~18:54). */}
            {studioVisible && sectionVisible("payoneer-sign-up") && (
            <li>
              <a
                href={payoneerLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={`block ${linkClassName(payoneerLink)}`}
              >
                {payoneerDisplayName}
              </a>
            </li>
            )}
            {studioVisible && sectionVisible("csvgen-pro") && (
            <li>
              <a
                href={csvgenLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={`block ${linkClassName(csvgenLink)}`}
              >
                {csvgenDisplayName}
              </a>
            </li>
            )}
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
