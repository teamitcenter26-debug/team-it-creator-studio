"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FOOTER_LINKS, NAV_LINKS, SITE_NAME, SITE_PARENT } from "@/lib/site";
import { NAV_KEY_BY_HREF } from "@/lib/i18n/common";
import { T } from "@/lib/language";
import FooterSocialLinks from "@/components/FooterSocialLinks";
import { PricingOnly } from "@/components/PricingGate";
import { studioSectionSlugForHref, useStudioAccess, useStudioSectionsAccess } from "@/lib/studioToggle";

/**
 * Site footer — all policy/support links required by the brief.
 *
 * Footer brand rule (owner, voice call 2026-12-08 ~20:10): on the
 * homepage (/) the footer shows ONLY "Team IT Center" — no
 * "Team IT Creator Studio" and no "A product of Team IT Center"
 * line anywhere in it (the Studio-specific tagline is hidden there
 * too). On /creator-studio (the Studio panel) and every other page
 * the footer stays exactly as before.
 *
 * Social links (owner, voice call 2026-12-10 ~13:02): under the
 * brand, the social profiles the owner set in the Admin panel
 * ("সোশ্যাল মিডিয়া" tab). A visitor clicking one goes straight to
 * that profile (new tab). Platforms with no link saved are hidden.
 * The row is a client component (FooterSocialLinks) because this
 * footer is rendered inside the client-side SiteChrome — an async
 * server fetch cannot live here.
 */
export default function Footer({ centreOnly = false }: { centreOnly?: boolean }) {
  // Creator Studio hidden (owner, 2026-12-12): the footer becomes
  // centre-only everywhere — Team IT Center brand, no Studio
  // tagline, no Products (tool) column, no pricing link. While
  // the toggle read is in flight the brand keeps today's name
  // (open is the default) but the Products column waits for
  // confirmed access, so tool links never flash while hidden.
  const studioAccess = useStudioAccess();
  const studioVisible = studioAccess === true;
  // Per-section switches (owner, 2026-12-12 ~13:04): a hidden
  // tool's Products link disappears too (/features has no section
  // switch and stays while the Studio is open).
  const sectionAccess = useStudioSectionsAccess();
  const centre = centreOnly || studioAccess === false;
  const brandName = centre ? SITE_PARENT : SITE_NAME;
  // Credential pages (owner, 2026-12-18): the login/admin
  // entry keeps only the login part — a slim footer bar
  // instead of the full site footer.
  const pathname = usePathname() ?? "";
  const isAuthPage = ["/login", "/signup", "/forgot-password", "/reset-password"].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  // Owner's other sites (owner, 2026-12-19): links to Wild Way
  // Prints, The Coloring Book Edit and FindFreelancer appear
  // ONLY on the two US-server panels — Free Design Download
  // and Creator Blog — never on the homepage, Studio,
  // admission, or credential pages.
  const showOtherSites =
    pathname === "/free-design-downloads" ||
    pathname.startsWith("/free-design-downloads/") ||
    pathname === "/blog" ||
    pathname.startsWith("/blog/");
  if (isAuthPage) {
    return (
      <footer className="bg-navy text-white print:hidden">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-2 px-4 py-5 text-sm text-white/80 sm:flex-row sm:px-6 lg:px-8">
          <p>© 2026 {SITE_PARENT}. <T k="footer.rights" /></p>
          <p className="flex gap-4">
            <Link className="text-white/90 hover:underline" href="/privacy-policy"><T k="nav.privacy" /></Link>
            <Link className="text-white/90 hover:underline" href="/terms"><T k="nav.terms" /></Link>
          </p>
        </div>
      </footer>
    );
  }
  return (
    <footer className="bg-navy text-white print:hidden">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <Image src="/team-it-centre-logo.webp" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
            <p className="text-lg font-bold">{brandName}</p>
          </div>
          {!centre && studioVisible && (
            <>
              <p className="mt-2 text-sm text-white/80"><T k="footer.tagline" /></p>
              <p className="mt-3 text-sm text-white/70"><T k="nav.productOf" />.</p>
            </>
          )}
          <FooterSocialLinks />
        </div>
        {studioVisible && (
        <nav aria-label="Products">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/70"><T k="footer.products" /></p>
          <ul className="mt-3 space-y-2 text-sm">
            {NAV_LINKS.filter((l) => ["/video-studio", "/image-upscaler", "/metadata-generator", "/vector-scripts", "/free-design-downloads", "/features"].includes(l.href)).filter((l) => { const slug = studioSectionSlugForHref(l.href); return !slug || sectionAccess?.[slug] === true; }).map((l) => (
              <li key={l.href}><Link className="text-white/90 hover:underline" href={l.href}><T k={NAV_KEY_BY_HREF[l.href] ?? l.label} /></Link></li>
            ))}
          </ul>
        </nav>
        )}
        <nav aria-label="Company">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/70"><T k="footer.company" /></p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="text-white/90 hover:underline" href="/about"><T k="nav.about" /></Link></li>
            <li><Link className="text-white/90 hover:underline" href="/contact"><T k="nav.contact" /></Link></li>
            <li><Link className="text-white/90 hover:underline" href="/support"><T k="nav.support" /></Link></li>
            <li><Link className="text-white/90 hover:underline" href="/faq"><T k="nav.faq" /></Link></li>
            {studioVisible && (
            <PricingOnly>
              <li><Link className="text-white/90 hover:underline" href="/pricing"><T k="nav.pricing" /></Link></li>
            </PricingOnly>
            )}
          </ul>
        </nav>
        <nav aria-label="Legal">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/70"><T k="footer.legal" /></p>
          <ul className="mt-3 space-y-2 text-sm">
            {FOOTER_LINKS.filter((l) => ["/privacy-policy", "/terms", "/refund-policy", "/cookie-policy", "/ai-disclaimer", "/copyright-ip", "/certificate"].includes(l.href)).map((l) => (
              <li key={l.href}><Link className="text-white/90 hover:underline" href={l.href}><T k={NAV_KEY_BY_HREF[l.href] ?? l.label} /></Link></li>
            ))}
          </ul>
        </nav>
      </div>
      {showOtherSites && (
        <div className="border-t border-white/15">
          <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-2 px-4 py-5 text-sm sm:flex-row sm:px-6 lg:px-8">
            <p className="font-semibold uppercase tracking-wide text-white/70"><T k="footer.otherSites" /></p>
            <p className="flex flex-wrap justify-center gap-x-5 gap-y-1">
              <a className="text-white/90 hover:underline" href="https://wildwayprints.com" target="_blank" rel="noopener">Wild Way Prints</a>
              <a className="text-white/90 hover:underline" href="https://the-coloring-book-edit.vercel.app" target="_blank" rel="noopener">The Coloring Book Edit</a>
              <a className="text-white/90 hover:underline" href="https://findfreelancer.vercel.app" target="_blank" rel="noopener">FindFreelancer</a>
            </p>
          </div>
        </div>
      )}
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-2 px-4 py-5 text-sm text-white/80 sm:flex-row sm:px-6 lg:px-8">
          <p>© 2026 {brandName}. <T k="footer.rights" /></p>
          {!centre && studioVisible && (
            <p><T k="nav.productOf" />.</p>
          )}
        </div>
      </div>
    </footer>
  );
}
