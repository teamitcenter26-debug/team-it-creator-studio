"use client";

import Link from "next/link";
import { useState } from "react";
import { NAV_LINKS, SITE_NAME } from "@/lib/site";

/** Sticky site header with mobile menu. */
export default function Header() {
  const [open, setOpen] = useState(false);
  // Owner's nav cleanup (2026-11-29): Features and FAQ are NOT in the top
  // bar — the pages and their footer links stay, only the top-bar entries
  // (desktop and mobile) are gone.
  const TOP_NAV_LINKS = NAV_LINKS.filter((l) => l.href !== "/features" && l.href !== "/faq");
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label={`${SITE_NAME} — home`}>
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-lg font-bold text-white">T</span>
          <span className="leading-tight">
            <span className="block text-base font-bold text-navy">Team IT Creator Studio</span>
            <span className="block text-xs text-slate-500">A product of Team IT Center</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {TOP_NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-bg hover:text-navy">{l.label}</Link>
          ))}
          <Link href="/login" className="ml-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Login</Link>
        </nav>
        <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium lg:hidden" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
          {open ? "Close menu" : "Menu"}
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <ul className="space-y-1">
            {TOP_NAV_LINKS.map((l) => (
              <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-bg">{l.label}</Link></li>
            ))}
            <li><Link href="/login" onClick={() => setOpen(false)} className="block rounded-md bg-navy px-3 py-2 text-sm font-semibold text-white">Login</Link></li>
          </ul>
        </nav>
      )}
    </header>
  );
}
