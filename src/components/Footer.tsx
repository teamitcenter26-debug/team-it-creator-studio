import Image from "next/image";
import Link from "next/link";
import { FOOTER_LINKS, NAV_LINKS, SITE_NAME, SITE_PARENT } from "@/lib/site";

/** Site footer — all policy/support links required by the brief. */
export default function Footer() {
  return (
    <footer className="bg-navy text-white">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <Image src="/team-it-centre-logo.jpg" alt="Team IT Center" width={36} height={36} className="h-9 w-9" />
            <p className="text-lg font-bold">{SITE_NAME}</p>
          </div>
          <p className="mt-2 text-sm text-white/80">Creator tools for stock contributors and designers — video, image, metadata and Vector and Photoshop scripts, in one studio.</p>
          <p className="mt-3 text-sm text-white/70">A product of {SITE_PARENT}.</p>
        </div>
        <nav aria-label="Products">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/70">Products</p>
          <ul className="mt-3 space-y-2 text-sm">
            {NAV_LINKS.filter((l) => ["/video-studio", "/image-upscaler", "/metadata-generator", "/vector-scripts", "/features"].includes(l.href)).map((l) => (
              <li key={l.href}><Link className="text-white/90 hover:underline" href={l.href}>{l.label}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Company">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/70">Company</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="text-white/90 hover:underline" href="/about">About</Link></li>
            <li><Link className="text-white/90 hover:underline" href="/contact">Contact</Link></li>
            <li><Link className="text-white/90 hover:underline" href="/support">Support</Link></li>
            <li><Link className="text-white/90 hover:underline" href="/faq">FAQ</Link></li>
            <li><Link className="text-white/90 hover:underline" href="/pricing">Pricing</Link></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/70">Legal</p>
          <ul className="mt-3 space-y-2 text-sm">
            {FOOTER_LINKS.filter((l) => ["/privacy-policy", "/terms", "/refund-policy", "/cookie-policy", "/ai-disclaimer", "/copyright-ip", "/certificate"].includes(l.href)).map((l) => (
              <li key={l.href}><Link className="text-white/90 hover:underline" href={l.href}>{l.label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-2 px-4 py-5 text-sm text-white/80 sm:flex-row sm:px-6 lg:px-8">
          <p>© 2026 {SITE_NAME}. All rights reserved.</p>
          <p>A product of {SITE_PARENT}.</p>
        </div>
      </div>
    </footer>
  );
}
