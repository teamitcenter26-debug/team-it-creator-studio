// Shared site data — Team IT Creator Studio (Phase 1)
// No secrets, no API keys, no auth/payment data here.

import { BLOG_POSTS } from "./blog";
import { DESIGNS, DESIGN_CATEGORIES } from "./designs";
import { COLLECTIONS, categorySlug } from "./designSeo";

export const SITE_NAME = "Team IT Creator Studio";
export const SITE_PARENT = "Team IT Center";
export const SITE_URL = "https://teamitcenter.com";
// Payment — manual bKash (Phase 3 step 2). Our personal bKash number,
// given by the owner. Contributors send the plan amount here via Send Money.
export const BKASH_PERSONAL_NUMBER = "01778742446";
// Owner account — the only account that may open the admin payment review.
export const OWNER_EMAIL = "teamitcenter26@gmail.com";
// Recovery email for the owner's account — second step on Forgot Password.
// Given by the owner (2026-11-29). When the OWNER account resets its
// password, the user must also enter this email; it must match exactly.
// This is a second knowledge step the owner asked for, not cryptographic
// two-factor authentication. Other accounts reset with the email link only.
export const RECOVERY_EMAIL = "amirunbegum93@gmail.com";
// Contact details — taken ONLY from the owner's Team IT Center visiting card.
export const CONTACT_EMAIL = "teamitcenter26@gmail.com";
export const CONTACT_PHONES = ["+8801778742446"];
export const DIRECTOR_NAME = "MD. ABDULLAH AL-AMIR";
export const SITE_DESCRIPTION =
  "Team IT Creator Studio — Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, Event Calendar and Prompt Engineering for creators.";

export const NAV_LINKS: { label: string; href: string; external?: boolean; key?: string }[] = [
  { label: "Home", href: "/" },
  // Studio Home (owner, voice call 2026-12-08 ~20:51-20:52, corrected
  // ~20:52): the FIRST item of the Team IT Creator Studio dropdown,
  // directly ABOVE Video Studio. It is labelled "Home" (key
  // "nav.home" → Home / হোম, same as the Centre group's Home) but
  // links ONLY to the Studio's own home page "/creator-studio" —
  // NOT to the Centre homepage "/". The top-level header Home link
  // above stays href "/". This entry exists so the header's
  // data-driven group rendering (TOP_NAV_LINKS.find by href) can
  // resolve "/creator-studio" as a dropdown item; the footer only
  // picks its five listed hrefs, so this entry never appears there.
  { label: "Home", href: "/creator-studio", key: "nav.home" },
  // Offline Admission (owner, voice call 2026-12-08 ~18:08): the
  // in-person Team IT Centre course — sits between Home and Online
  // Admission, visible to signed-out visitors too.
  { label: "Offline Admission", href: "/offline-admission" },
  { label: "Admission", href: "/admission" },
  // Paid Classes list (owner, voice call 2026-12-06 ~13:39, then SWAP
  // 2026-12-06 ~14:37): the header entry sits BESIDE the Admission
  // link and is visible to signed-out visitors too — it opens
  // /paid-classes. About moved to where Paid Class was (beside
  // Creator Blog).
  { label: "Paid Class", href: "/paid-classes" },
  // Certificate and ID Card (owner, voice call 2026-12-08 ~14:03):
  // sits beside Paid Class in the header, visible to signed-out
  // visitors too — students download without an account. The
  // header label comes from "key" (nav.certificateIdCard), NOT from
  // NAV_KEY_BY_HREF["/certificate"] ("nav.certificate"), so the
  // footer "Certificate" link keeps its own short label.
  { label: "Certificate and ID Card", href: "/certificate", key: "nav.certificateIdCard" },
  { label: "Features", href: "/features" },
  { label: "Video Studio", href: "/video-studio" },
  { label: "Image Upscaler", href: "/image-upscaler" },
  { label: "Metadata Generator", href: "/metadata-generator" },
  // Metadata Remover + IP Risk Checker (owner, voice call 2026-12-06):
  // the checker moved out of /metadata-generator to its own page
  // beside the Metadata Remover — both sit here together in the
  // signed-in header nav, hidden from signed-out visitors.
  { label: "Metadata Remover", href: "/metadata-remover" },
  { label: "IP Risk Checker", href: "/ip-risk-checker" },
  // Prompt Engineering + Event Calendar (owner, voice call
  // 2026-12-08 ~18:38-18:40): both are tools, so they sit under the
  // "Team IT Creator Studio" header group with the other tools —
  // they were previously linked only from the contributor panel.
  { label: "Prompt Engineering", href: "/prompt-engineering" },
  { label: "Event Calendar", href: "/event-calendar" },
  { label: "Script Collection", href: "/vector-scripts" },
  { label: "FAQ", href: "/faq" },
  { label: "Creator Blog", href: "/blog" },
  // Free Design Download (owner, voice call 2026-12-12 ~16:53):
  // sits in the main menu right beside Creator Blog (top-level,
  // visible to everyone) — the Pinterest design library.
  { label: "Free Design Download", href: "/free-design-downloads" },
  { label: "About", href: "/about" },
];

/**
 * Two-group header navigation (owner, voice call 2026-12-08
 * ~18:38-18:40): the header groups the links under two clickable
 * headings. "Team IT Center" holds the centre's own pages — Home,
 * Offline Admission, Online Admission, Paid Class, Certificate and
 * ID Card. "Team IT Creator Studio" holds Home (first, owner voice
 * call 2026-12-08 ~20:51-20:52) and the tools — Video Studio,
 * Script Collection, Image Upscaler, Metadata Generator, Metadata
 * Remover, IP Risk Checker, Prompt Engineering, Event Calendar.
 * Creator Blog sat last in that dropdown (owner, voice call
 * 2026-12-08 ~20:29) until the owner moved it out to the top-level
 * header beside About (voice call 2026-12-11 ~16:11: "একবারে ওই
 * জায়গা থেকে তুলে" — lifted out of the dropdown entirely, not in
 * both places).
 * Homepage restructure (owner, voice call 2026-12-08 ~19:29): the
 * "Team IT Creator Studio" heading is a LINK to /creator-studio —
 * the old Studio homepage, public for students and visitors alike.
 * Its heading text navigates there; the 8-tool dropdown still opens
 * from the chevron (and on hover, desktop). The "Team IT Center"
 * heading stays a click-to-open dropdown button with no href. The
 * logo (owner, voice call 2026-12-08 ~19:08) reads only
 * "Team IT Center" — one line, no tagline under it. Links NOT in
 * any group (Creator Blog, About) stay as plain top-level items,
 * in NAV_LINKS order — Creator Blog immediately before About.
 */
export type NavGroup = {
  id: string;
  /** i18n key for the group heading label. */
  labelKey: string;
  /** Public page the group heading links to (the heading text
   *  navigates there; the dropdown still opens from the chevron /
   *  hover). Groups without an href keep a click-to-open button. */
  href?: string;
  /** Link hrefs in this group, in display order. */
  hrefs: string[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "team-it-center",
    labelKey: "nav.groupTeamItCenter",
    hrefs: ["/", "/offline-admission", "/admission", "/paid-classes", "/certificate"],
  },
  {
    id: "creator-studio",
    labelKey: "nav.groupCreatorStudio",
    href: "/creator-studio",
    // Home (owner, voice call 2026-12-08 ~20:51-20:52, destination
    // corrected ~20:52): the Studio dropdown had NO Home button,
    // while the Team IT Center dropdown has one — so Home is the
    // FIRST item here too, directly ABOVE Video Studio. Clicking it
    // goes ONLY to the Team IT Creator Studio home page
    // "/creator-studio" — NOT to the Centre homepage "/". It reuses
    // the "nav.home" key (Home / হোম), so label and colour match
    // the Centre group's Home, and it is public (not a tool route,
    // so never locked to /login for signed-out visitors).
    // Creator Blog (owner, voice call 2026-12-08 ~20:29 — he first
    // floated Team IT Center, then decided Studio because the blog
    // is Studio-related): sat in this dropdown below Event Calendar
    // (last item) until the owner moved it OUT to the top-level
    // header beside About (voice call 2026-12-11 ~16:11: "একবারে
    // ওই জায়গা থেকে তুলে" — removed from here completely, not in
    // both places). It is now a plain top-level link (see
    // TOP_LEVEL_LINKS in Header.tsx), visible to everyone.
    hrefs: ["/creator-studio", "/video-studio", "/vector-scripts", "/image-upscaler", "/metadata-generator", "/metadata-remover", "/ip-risk-checker", "/prompt-engineering", "/event-calendar"],
  },
];

export const FOOTER_LINKS = [
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "Support", href: "/support" },
  { label: "FAQ", href: "/faq" },
  { label: "Certificate", href: "/certificate" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Refund Policy", href: "/refund-policy" },
  { label: "Cookie Policy", href: "/cookie-policy" },
  { label: "AI Disclaimer", href: "/ai-disclaimer" },
  { label: "Copyright & IP Policy", href: "/copyright-ip" },
];

export type PricingPlan = {
  name: string;
  /** Card title (may differ from the stored plan name, e.g. "1 Month Plan"). */
  displayName?: string;
  /** Badge pill shown on the card, e.g. "STARTER" / "MOST POPULAR" / "BEST VALUE". */
  badge?: string;
  months: string;
  priceBdt: number;
  perMonth: string;
  blurb: string;
  /** Feature checklist shown on the card (screenshot, owner 2026-12-06). */
  features?: string[];
  featured?: boolean;
  /** Free plan only: no payment, no /pay link. */
  isFree?: boolean;
  dailyMetadataLimit?: number;
  exportFormat?: string;
  planType?: string;
};

/**
 * Free Plan — ৳0 (owner, voice call 2026-12-06, FINAL spec ~12:38 —
 * decisive, superseding the ~12:01 spec where they differ).
 * Badge STARTER. Free can ONLY do FIVE things: 50 metadata/day,
 * 50 image upscales/day, 50 Image to Prompt/day, 50 Prompt
 * Engineering/day, Event Calendar access. Everything else is LOCKED
 * (paid only): Video Studio (locked for Free, owner 2026-12-06 —
 * supersedes the old Free 10 videos/month rule), IP Risk Checker,
 * Script Collection, Metadata
 * Remover, and the AI/EPS files allowance (the screenshot's "5 AI/EPS
 * files per month" is NOT in the final Free list). Prompt Engine is
 * 50/day — NOT Unlimited (the old card copy was wrong) and NOT
 * 10/day. Granted automatically at sign-up (Phase 2).
 */
export const FREE_PLAN: PricingPlan = {
  name: "Contributor Free Plan",
  displayName: "Free Plan",
  badge: "STARTER",
  months: "Free forever",
  priceBdt: 0,
  perMonth: "৳0 / forever",
  blurb: "Good for starting with daily limits.",
  features: [
    "50 metadata per day",
    "50 image upscale per day",
    "50 image-to-prompt per day",
    "50 prompt generations per day",
    "Event Calendar access",
  ],
  isFree: true,
  dailyMetadataLimit: 50,
  exportFormat: "CSV",
  planType: "Free",
};

/**
 * Paid plans — THREE plans only (owner, voice call 2026-12-06,
 * screenshot cards; prices owner-corrected 2026-12-06 ~11:55,
 * superseding the screenshot's 90/490: 1 Month ৳199, 6 Months ৳999).
 * The old 3 Months (999) and 12 Months (2,999) plans are no longer
 * sold. Existing records under those names stay valid — activate_plan
 * still maps them, and PAID_PLAN_MONTHS keeps them for that reason.
 * Payment flow unchanged: Buy this plan → bKash Send Money →
 * /pay → admin approval.
 */
export const PRICING_PLANS: PricingPlan[] = [
  {
    name: "1 Month",
    displayName: "1 Month Plan",
    badge: "MOST POPULAR",
    months: "1 month",
    priceBdt: 199,
    perMonth: "BDT 199 / month",
    blurb: "Unlimited access for active contributors.",
    features: [
      "Unlimited metadata",
      "Unlimited AI/EPS files",
      "Unlimited image upscale",
      "Unlimited Prompt Engine",
      "Event Calendar access",
      "More SEO-friendly output",
      "Faster workflow",
    ],
    featured: true,
  },
  {
    name: "6 Months",
    displayName: "6 Months Plan",
    badge: "BEST VALUE",
    months: "6 months",
    priceBdt: 999,
    perMonth: "BDT 167 / month",
    blurb: "Same paid service with better long-term value.",
    features: [
      "Unlimited metadata",
      "Unlimited AI/EPS files",
      "Unlimited image upscale",
      "Unlimited Prompt Engine",
      "Event Calendar access",
      "More SEO-friendly output",
      "Faster workflow",
    ],
  },
];

export const FAQS = [
  { q: "What is Team IT Creator Studio?", a: "It is a creator toolkit from Team IT Center: a Video Studio, a Windows desktop Image Upscaler, a Metadata Generator, a Script Collection, Metadata Remover, Event Calendar and Prompt Engineering — built for stock contributors and designers." },
  { q: "Is there a free plan?", a: "Yes. The Contributor Free Plan is free forever (৳0): 50 successful metadata generations per day, 50 free image upscales per day, 50 image prompts per day, 50 prompt generations per day and Event Calendar access, CSV export. Registration and login are required. Sign up and the Free Plan is active on your account right away — no payment needed. For unlimited use, upgrade to a paid plan." },
  { q: "Is the Image Upscaler a web tool?", a: "No. The Image Upscaler is a separate downloadable Windows desktop application. It is not a vector tool and it is not a web tool. Version 1.0.9 is available to download from the Image Upscaler page — an active plan is required." },
  { q: "Does the IP Risk Checker guarantee my file will be accepted on Adobe Stock?", a: "No. The IP Risk Checker is a warning aid only. It never implies IP clearance or stock acceptance. Every stock site makes its own decision, and you are responsible for the rights to your work." },
  { q: "Can I download the scripts?", a: "Yes. Each script in the Script Collection has a Download ZIP button — download the ZIP, unzip it, and use the .jsx file on your computer: in Illustrator with File > Scripts > Other Script, or in Photoshop with File > Scripts > Browse." },
  { q: "Which stock sites does the Metadata Generator support?", a: "Adobe Stock, Shutterstock, Freepik and Dreamstime. Each site has its own rules; generated titles, descriptions and keywords are suggestions you should review before submitting." },
  { q: "How do I get support?", a: "Visit the Support page for help topics and the contact form, or use the Contact page to reach the Team IT Center team." },
];

// Public routes only — login, signup and dashboard are private
// ("use client" pages behind login) and must never appear in the
// sitemap; robots.txt disallows them too. This list feeds sitemap.ts only.
export const ALL_ROUTES = [
  "", "creator-studio", "about", "admission", "offline-admission", "admission/apply", "features", "video-studio", "image-upscaler",
  "metadata-generator", "metadata-remover", "ip-risk-checker", "event-calendar", "prompt-engineering", "vector-scripts", "pricing", "faq", "contact",
  "support", "privacy-policy", "terms", "refund-policy", "cookie-policy",
  "ai-disclaimer", "copyright-ip", "paid-classes", "certificate",
  "blog", ...BLOG_POSTS.map((p) => `blog/${p.slug}`),
  "free-design-downloads", "free-design-downloads/license",
  ...DESIGN_CATEGORIES.map((c) => `free-design-downloads/category/${categorySlug(c)}`),
  ...COLLECTIONS.map((c) => `free-design-downloads/${c.slug}`),
  ...DESIGNS.map((d) => `free-design-downloads/${d.slug}`),
];
