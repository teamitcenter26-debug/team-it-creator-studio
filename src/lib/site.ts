// Shared site data — Team IT Creator Studio (Phase 1)
// No secrets, no API keys, no auth/payment data here.

import { BLOG_POSTS } from "./blog";

export const SITE_NAME = "Team IT Creator Studio";
export const SITE_PARENT = "Team IT Center";
export const SITE_URL = "https://creator.teamitcenter.org";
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
  "Team IT Creator Studio — AI Motion Video Studio, Windows AI Image Upscaler, Stock Metadata Generator, Script Collection, All Stock Tracker, Remove Background, Event Calendar and Prompt Engineering for creators.";

export const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Features", href: "/features" },
  { label: "Video Studio", href: "/video-studio" },
  { label: "Image Upscaler", href: "/image-upscaler" },
  { label: "Metadata Generator", href: "/metadata-generator" },
  { label: "Script Collection", href: "/vector-scripts" },
  { label: "FAQ", href: "/faq" },
  { label: "Creator Blog", href: "/blog" },
];

export const FOOTER_LINKS = [
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "Support", href: "/support" },
  { label: "FAQ", href: "/faq" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Refund Policy", href: "/refund-policy" },
  { label: "Cookie Policy", href: "/cookie-policy" },
  { label: "AI Disclaimer", href: "/ai-disclaimer" },
  { label: "Copyright & IP Policy", href: "/copyright-ip" },
];

export type PricingPlan = {
  name: string;
  months: string;
  priceBdt: number;
  perMonth: string;
  blurb: string;
  featured?: boolean;
  /** Free plan only: no payment, no /pay link. */
  isFree?: boolean;
  dailyMetadataLimit?: number;
  exportFormat?: string;
  planType?: string;
};

/** Contributor Free Plan — ৳0, granted automatically at sign-up (Phase 2). */
export const FREE_PLAN: PricingPlan = {
  name: "Contributor Free Plan",
  months: "Free forever",
  priceBdt: 0,
  perMonth: "৳0 / forever",
  blurb: "Start free — 10 metadata generations a day and 10 free image upscales, one-time, CSV export.",
  isFree: true,
  dailyMetadataLimit: 10,
  exportFormat: "CSV",
  planType: "Free",
};

// Pricing plans — payment is open.
export const PRICING_PLANS: PricingPlan[] = [
  { name: "1 Month", months: "1 month", priceBdt: 399, perMonth: "BDT 399 / month", blurb: "Try the full studio for a month." },
  { name: "3 Months", months: "3 months", priceBdt: 999, perMonth: "BDT 333 / month", blurb: "A full quarter of creating." },
  { name: "6 Months", months: "6 months", priceBdt: 1799, perMonth: "BDT 300 / month", blurb: "Half a year, better value." },
  { name: "12 Months", months: "12 months", priceBdt: 2999, perMonth: "BDT 250 / month", blurb: "Best value — a full year.", featured: true },
];

export const FAQS = [
  { q: "What is Team IT Creator Studio?", a: "It is a creator toolkit from Team IT Center: an AI Motion Video Studio, a Windows desktop AI Image Upscaler, a Stock Metadata Generator, a Script Collection, All Stock Tracker, Remove Background, Event Calendar and Prompt Engineering — built for stock contributors and designers." },
  { q: "Is there a free plan?", a: "Yes. The Contributor Free Plan is free forever (৳0): 10 successful metadata generations per day, Image to Prompt 10 per day, 10 free image upscales (one-time), 10 videos per month, Event Calendar 10 uses per day and Prompt Engineering 10 prompt generations per day, CSV export. Registration and login are required. Sign up and the Free Plan is active on your account right away — no payment needed. For unlimited use, upgrade to a paid plan." },
  { q: "Is the Image Upscaler a web tool?", a: "No. The Image Upscaler is a separate downloadable Windows desktop application. It is not a vector tool and it is not a web tool. Version 1.0.5 is available to download from the Image Upscaler page — an active plan is required." },
  { q: "Does the IP Risk Checker guarantee my file will be accepted on Adobe Stock?", a: "No. The IP Risk Checker is a warning aid only. It never implies IP clearance or stock acceptance. Every stock site makes its own decision, and you are responsible for the rights to your work." },
  { q: "Can I download the scripts?", a: "Yes. Each script in the Script Collection has a Download .jsx button — save the file on your computer and run it in Illustrator with File > Scripts > Other Script, or in Photoshop with File > Scripts > Browse. You can also copy the code instead." },
  { q: "Which stock sites does the Metadata Generator support?", a: "Adobe Stock, Shutterstock, Freepik and Dreamstime. Each site has its own rules; generated titles, descriptions and keywords are suggestions you should review before submitting." },
  { q: "How do I get support?", a: "Visit the Support page for help topics and the contact form, or use the Contact page to reach the Team IT Center team." },
];

// Public routes only — login, signup and dashboard are private
// ("use client" pages behind login) and must never appear in the
// sitemap; robots.txt disallows them too. This list feeds sitemap.ts only.
export const ALL_ROUTES = [
  "", "about", "features", "video-studio", "image-upscaler",
  "metadata-generator", "all-stock-tracker", "remove-background", "event-calendar", "vector-scripts", "pricing", "faq", "contact",
  "support", "privacy-policy", "terms", "refund-policy", "cookie-policy",
  "ai-disclaimer", "copyright-ip",
  "blog", ...BLOG_POSTS.map((p) => `blog/${p.slug}`),
];
