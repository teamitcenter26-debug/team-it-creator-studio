import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import SectionHeading from "@/components/SectionHeading";
import PaidClassList from "@/components/PaidClassList";
import StudentGroupBanner from "@/components/StudentGroupBanner";
import StudentPhotoSlider from "@/components/StudentPhotoSlider";
import { getStudentBanner, STUDENT_BANNER_DEFAULT_SRC } from "@/lib/studentBanner";
import { getHomepageVideo, getHomepageVideoEnabled, HOMEPAGE_VIDEO_DEFAULT_SRC } from "@/lib/homepageVideo";
import {
  getAdmissionBanner,
  ADMISSION_BANNER_DEFAULT_SRC,
  type AdmissionBanner,
} from "@/lib/admissionBanner";
import { T } from "@/lib/language";
import { SITE_URL } from "@/lib/site";
import { getSupabase, type PaidClass } from "@/lib/supabase/client";
import { unstable_cache } from "next/cache";
import { studentPhotoUrl } from "@/lib/studentPhotosStorage";

// Homepage restructure (owner, voice call 2026-12-08 ~19:29): the
// homepage (/) is now the Team IT Center page — ONLY Centre things:
// a simple Centre hero, the Our Students band, admission info
// (Online Admission, Offline Admission) and the Paid Classes
// section. The old Studio homepage (hero, Video Studio, pricing,
// tool overviews, Benefits, How it works, FAQ, CTA) moved to
// /creator-studio. The owner will arrange/decorate this Centre page
// himself later — it stays clean and simple for now. Every fact
// here (course names, contacts) already exists in the repo —
// nothing new is claimed on this page.

/** Homepage caching (speed fix, owner approval 2026-12-12):
 *  the page is regenerated at most once a minute (ISR) instead of
 *  on every visit. Student counts, notices, banner and photos
 *  tolerate that freshness — an admin change (new approval,
 *  notice, banner toggle, photo) appears within ~60 seconds
 *  instead of instantly. This replaces force-dynamic +
 *  force-no-store, which made every visit re-run all Supabase
 *  queries (and, with base64 photos, ship a 3.76 MB page). The
 *  old empty-cache incident (2026-12-09) cannot recur the same
 *  way: ISR re-runs the data functions on regeneration, so a
 *  stale empty result lives at most one minute. */
export const revalidate = 300;

type StudentCounts = { online: number; offline: number; total: number };

/** Owner-supplied base counts (owner, voice call 2026-12-08 ~20:49):
 *  students from earlier batches. The RPC counts only this intake's
 *  approved applications, so the base is added on top of the RPC
 *  numbers below — new approvals still increase the displayed
 *  numbers. */
const BASE_ONLINE_STUDENTS = 23;
const BASE_OFFLINE_STUDENTS = 26;

/** Approved students only — public.get_student_counts() returns just
 *  the three numbers (no names, no personal data). Returns null when
 *  Supabase is not configured, the SQL has not run yet, or the call
 *  fails — the section is then hidden and the page never errors. */
async function getStudentCounts(): Promise<StudentCounts | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("get_student_counts");
    if (error || !data) return null;
    const rpcOnline = Number((data as { online?: unknown }).online);
    const rpcOffline = Number((data as { offline?: unknown }).offline);
    if (!Number.isFinite(rpcOnline) || !Number.isFinite(rpcOffline) || rpcOnline < 0 || rpcOffline < 0) return null;
    const online = rpcOnline + BASE_ONLINE_STUDENTS;
    const offline = rpcOffline + BASE_OFFLINE_STUDENTS;
    return { online, offline, total: online + offline };
  } catch {
    return null;
  }
}

/** Offline student photos for the homepage slider (owner, voice
 *  call 2026-12-09 ~19:25): the owner uploads passport-size photos
 *  from the admin panel; they slide in their own section between
 *  the Admissions section and the Paid Classes section. Newest
 *  first, at most 20. Returns [] when Supabase is not configured,
 *  the SQL has not run yet, or the call fails — the slider then
 *  renders nothing and the page never errors.
 *
 *  Speed fix (2026-12-12): photos live in the student-photos
 *  Storage bucket and the slider serves plain URLs. Rows not yet
 *  migrated (image_path null, only base64 image_data) still show
 *  via a second targeted fetch, so nothing disappears before the
 *  admin migration runs; once migrated, image_data is never
 *  selected here again. */
async function getStudentPhotos(): Promise<{ id: string; src: string; name: string; batch: string; show_name: boolean }[]> {
  try {
    const supabase = getSupabase();
    if (!supabase) return [];
    // show_name/show_photo (owner, 2026-12-11) and image_path
    // (2026-12-12) exist only after their setup SQL runs; before
    // that the select errors and we retry the old shape — every
    // photo and name shows, exactly as before.
    // Security fix 2026-12-17 (L7): read the public view, which
    // only exposes show_photo rows and nulls the name when
    // show_name=false — the base table's anon read exposed raw
    // names/images for hidden rows too. Falls back to the base
    // table only until the view's SQL has run.
    const view = await supabase
      .from("student_photos_public")
      .select("id, image_path, name, batch")
      .order("created_at", { ascending: false })
      .limit(20);
    const first = view.error
      ? await supabase
          .from("student_photos")
          .select("id, image_path, name, batch, show_name, show_photo")
          .eq("show_photo", true)
          .order("created_at", { ascending: false })
          .limit(20)
      : view;
    if (first.error) {
      const retry = await supabase
        .from("student_photos")
        .select("id, image_data, name, batch")
        .order("created_at", { ascending: false })
        .limit(20);
      if (retry.error || !retry.data) return [];
      return (retry.data as { id: string; image_data: string; name: string; batch: string }[])
        .filter((p) => typeof p.image_data === "string" && p.image_data.length > 0)
        .map((p) => ({ id: p.id, src: p.image_data, name: p.name, batch: p.batch, show_name: true }));
    }
    const rows = (first.data ?? []) as {
      id: string; image_path: string | null; name: string | null; batch: string;
      show_name?: boolean; show_photo?: boolean;
    }[];
    // Unmigrated rows only: fetch their base64 fallback by id.
    const missingIds = rows.filter((r) => !r.image_path).map((r) => r.id);
    const fallback = new Map<string, string>();
    if (missingIds.length > 0) {
      const { data } = await supabase
        .from(view.error ? "student_photos" : "student_photos_public")
        .select("id, image_data")
        .in("id", missingIds);
      for (const r of (data ?? []) as { id: string; image_data: string }[]) {
        if (typeof r.image_data === "string" && r.image_data.length > 0) fallback.set(r.id, r.image_data);
      }
    }
    return rows
      .map((p) => ({
        id: p.id,
        src: p.image_path ? studentPhotoUrl(supabase, p.image_path) : (fallback.get(p.id) ?? ""),
        // Hidden name/batch never leave the server (the public
        // view already nulls the name when show_name=false).
        name: p.show_name === false || !p.name ? "" : p.name,
        batch: p.show_name === false || !p.name ? "" : p.batch,
        show_name: p.show_name !== false && !!p.name,
        show_photo: p.show_photo,
      }))
      .filter((p) => p.src.length > 0 && p.show_photo !== false)
      .map(({ show_photo: _hidden, ...p }) => p);
  } catch {
    return [];
  }
}

/** Group-photo banner SLIDESHOW photos (owner, voice call
 *  2026-12-09 ~19:38): the owner uploads several wide group
 *  photos from the admin panel; they show one after another above
 *  the "আমাদের অফলাইন ছাত্রসমূহ" heading. First uploaded shows
 *  first (created_at ascending), at most 20. Returns [] when
 *  Supabase is not configured, the SQL has not run yet, or the
 *  call fails — the banner then falls back to the old single
 *  override or the default file, and the page never errors.
 *  Speed fix (2026-12-12): Storage URLs preferred, base64
 *  fallback for unmigrated rows (same as getStudentPhotos). */
async function getBannerPhotos(): Promise<string[]> {
  try {
    const supabase = getSupabase();
    if (!supabase) return [];
    const first = await supabase
      .from("student_banner_photos")
      .select("id, image_path")
      .order("created_at", { ascending: true })
      .limit(20);
    if (first.error) {
      const retry = await supabase
        .from("student_banner_photos")
        .select("image_data")
        .order("created_at", { ascending: true })
        .limit(20);
      if (retry.error || !retry.data) return [];
      return (retry.data as { image_data: string }[])
        .map((p) => p.image_data)
        .filter((src) => typeof src === "string" && src.length > 0);
    }
    const rows = (first.data ?? []) as { id: string; image_path: string | null }[];
    const missingIds = rows.filter((r) => !r.image_path).map((r) => r.id);
    const fallback = new Map<string, string>();
    if (missingIds.length > 0) {
      const { data } = await supabase
        .from("student_banner_photos")
        .select("id, image_data")
        .in("id", missingIds);
      for (const r of (data ?? []) as { id: string; image_data: string }[]) {
        if (typeof r.image_data === "string" && r.image_data.length > 0) fallback.set(r.id, r.image_data);
      }
    }
    return rows
      .map((r) => (r.image_path ? studentPhotoUrl(supabase, r.image_path) : (fallback.get(r.id) ?? "")))
      .filter((src) => src.length > 0);
  } catch {
    return [];
  }
}

/** Group-photo banner override (owner, voice call 2026-12-09
 *  ~19:30): the admin-uploaded replacement for the default group
 *  photo, read from app_config (src/lib/studentBanner.ts).
 *  Returns null when there is no override — the homepage then
 *  shows the default file public/team-it-students-group.webp. */
async function getStudentBannerSrc(): Promise<string | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    return await getStudentBanner(supabase);
  } catch {
    return null;
  }
}

/** Homepage video banner (owner, voice call 2026-12-11 ~15:46):
 *  the owner controls the homepage video from the Admin panel —
 *  upload a new one or remove it back to the bundled default.
 *  The custom video's URL comes from app_config
 *  (src/lib/homepageVideo.ts); with none set (or before the
 *  one-time setup SQL runs) the bundled logo-animation video
 *  plays exactly as before, and the page never errors.
 *  Show/hide switch (owner, voice call 2026-12-12 ~14:04): the
 *  owner can also hide the video entirely from the Admin panel
 *  and show it again — read server-side here so a hidden video
 *  never renders (no poster, no download, no flash). Default
 *  SHOW; this page is ISR 60, so a flip appears within about a
 *  minute. */
async function getHomepageVideoBanner(): Promise<{ src: string; enabled: boolean }> {
  try {
    const supabase = getSupabase();
    if (!supabase) return { src: HOMEPAGE_VIDEO_DEFAULT_SRC, enabled: true };
    const [video, enabled] = await Promise.all([
      getHomepageVideo(supabase),
      getHomepageVideoEnabled(supabase),
    ]);
    return { src: video.url || HOMEPAGE_VIDEO_DEFAULT_SRC, enabled };
  } catch {
    return { src: HOMEPAGE_VIDEO_DEFAULT_SRC, enabled: true };
  }
}

/** Admission banner (owner, voice call 2026-12-12 ~11:35): the
 *  owner-supplied "ভর্তি চলছে" banner above the Admission
 *  section, controlled from the Admin panel (show/hide, image
 *  — src/lib/admissionBanner.ts). Plain image only, NOT
 *  clickable (owner correction ~11:36). Defaults to ON with
 *  the supplied image when Supabase is not configured, the
 *  setup SQL has not run yet, or the call fails — the banner
 *  shows from the first deploy and the page never errors.
 *  Institute side: no ads in this section. */
async function getAdmissionBannerSettings(): Promise<AdmissionBanner> {
  const fallback: AdmissionBanner = {
    enabled: true,
    imagePath: "",
    imageSrc: ADMISSION_BANNER_DEFAULT_SRC,
    seeded: false,
  };
  try {
    const supabase = getSupabase();
    if (!supabase) return fallback;
    return await getAdmissionBanner(supabase);
  } catch {
    return fallback;
  }
}

/** Notice board (owner, voice call 2026-12-11 ~19:38-19:42):
 *  homepage section only — the owner gives a title + PDF from
 *  the Admin panel; notices always show here, newest first,
 *  public for everyone (no login); clicking one opens the PDF
 *  (public notice-pdfs bucket) in a new tab. Returns [] when
 *  Supabase is not configured, supabase-notice-board.sql has
 *  not run yet, or the call fails — the section then shows its
 *  "no notices yet" line and the page never errors. */
async function getNotices(): Promise<{ id: string; title: string; url: string; created_at: string }[]> {
  try {
    const supabase = getSupabase();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("notices")
      .select("id, title, file_path, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error || !data) return [];
    return (data as { id: string; title: string; file_path: string; created_at: string }[])
      .filter((n) => typeof n.title === "string" && n.title.length > 0 && typeof n.file_path === "string" && n.file_path.length > 0)
      .map((n) => ({
        id: n.id,
        title: n.title,
        created_at: n.created_at,
        url: supabase.storage.from("notice-pdfs").getPublicUrl(n.file_path).data.publicUrl,
      }));
  } catch {
    return [];
  }
}

/** Paid classes for the homepage section, fetched on the server
 *  (speed fix, 2026-12-12) so the cards render with the page —
 *  no "loading" flash. Null when Supabase is not configured or
 *  the table is missing; PaidClassList then fetches client-side
 *  exactly as before. */
async function getPaidClasses(): Promise<PaidClass[] | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("paid_classes")
      .select("id, title, description, price_bdt, video_count, created_at")
      .order("created_at", { ascending: false });
    if (error || !data) return null;
    return data as PaidClass[];
  } catch {
    return null;
  }
}

export const metadata: Metadata = {
  // Team IT Center SEO (owner, voice call 2026-12-08 ~20:32): absolute
  // title so the global " | Team IT Creator Studio" template does not
  // append Studio branding to the Centre's search result.
  // Owner approval 2026-12-10 ~20:56 (tapped "হ্যাঁ, টাইটেলে Bangladesh যোগ করো"):
  // "Bangladesh" added to the <title> — matches his article branding and the
  // OG/Twitter titles below.
  title: { absolute: "Team IT Center Bangladesh — Admissions, Courses & Paid Classes in Nabiganj, Habiganj" },
  description: "Team IT Center admissions — online Microstock Contributor Training and in-person Computer Basics with Graphics Design + AI Course, plus paid video classes.",
  keywords: ["Team IT Center", "টিম আইটি সেন্টার", "Team IT Centre", "freelancing training centre Habiganj", "ফ্রিল্যান্সিং ট্রেনিং সেন্টার হবিগঞ্জ", "graphic design course Habiganj", "গ্রাফিক ডিজাইন কোর্স", "digital marketing course", "ডিজিটাল মার্কেটিং", "video editing course", "ভিডিও এডিটিং", "POD dropshipping", "microstock contributor training", "মাইক্রোস্টক", "online admission", "অনলাইন ভর্তি", "offline admission", "অফলাইন ভর্তি", "Nabiganj", "নবীগঞ্জ", "Habiganj", "হবিগঞ্জ", "Aushkandi Bazar", "আউশকান্দি বাজার", "Adobe Stock", "Shutterstock", "Dreamstime",
  // Hidden-keyword SEO (owner, voice call 2026-12-10 ~20:47 — "গুপন SEO"):
  // his article's 10 SEO tags (team-it-center-bangladesh-article-seo-2026-12-10.md),
  // focus keyword "Team IT Center Bangladesh" first. Meta only — no visible copy changed.
  "Team IT Center Bangladesh", "Graphic Design Training", "AI Tools", "Digital Skills Bangladesh", "Team IT Creator Studio", "Stock Contributor", "AI Image Upscaler", "Freelancing Bangladesh", "Metadata Generator"],
  alternates: { canonical: "/" },
  openGraph: {
    url: "/",
    type: "website",
    siteName: "Team IT Center",
    // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): OG/Twitter titles carry
    // his focus phrase "Team IT Center Bangladesh" (his own article branding).
    // The <title> above now matches them (owner approval 2026-12-10 ~20:56).
    title: "Team IT Center Bangladesh — Admissions, Courses & Paid Classes in Nabiganj, Habiganj",
    description: "Team IT Center admissions — online Microstock Contributor Training and in-person Computer Basics with Graphics Design + AI Course, plus paid video classes.",
    images: [{ url: "/og-image-centre.jpg", width: 1200, height: 630, alt: "Team IT Center" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Team IT Center Bangladesh — Admissions, Courses & Paid Classes in Nabiganj, Habiganj",
    description: "Team IT Center admissions — online Microstock Contributor Training and in-person Computer Basics with Graphics Design + AI Course, plus paid video classes.",
    images: ["/og-image-centre.jpg"],
  },
};

// JSON-LD structured data (Team IT Center SEO, owner 2026-12-08
// ~20:32; brand-name SEO ~20:46): EducationalOrganization with
// verified Centre facts only. alternateName covers both spellings
// of the Centre name plus the Studio brand; subOrganization names
// Team IT Creator Studio so both brand names are in the data.
const centreJsonLd = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: "Team IT Center",
  alternateName: ["Team IT Centre", "Team IT Center Bangladesh", "Team IT Creator Studio"],
  url: SITE_URL,
  logo: `${SITE_URL}/team-it-centre-logo.jpg`,
  description: "Team IT Center is a freelancing training centre in Nabiganj, Habiganj, Bangladesh, offering Graphic Design with AI, Digital Marketing, Video Editing, POD Dropshipping, Computer Basics with Graphics Design + AI, and Microstock Contributor Training (Adobe Stock, Shutterstock, Dreamstime), with online and offline admissions.",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): his article's 10 SEO
  // tags as the schema.org keywords field — legitimate structured data,
  // never visible page copy.
  keywords: "Team IT Center Bangladesh, Graphic Design Training, AI Tools, Digital Skills Bangladesh, Team IT Creator Studio, Stock Contributor, AI Image Upscaler, Freelancing Bangladesh, Metadata Generator, Team IT Center",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Saudia Mansion, Aushkandi Bazar",
    addressLocality: "Nabiganj",
    addressRegion: "Habiganj",
    addressCountry: "BD",
  },
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+8801618422240",
    email: "teamitcenter26@gmail.com",
    contactType: "admissions",
  },
  // Social-profile SEO (owner, 2026-12-11 ~15:16): his confirmed
  // Facebook page + YouTube channel, so Google connects the website
  // with both profiles as the same institution.
  sameAs: [
    "https://teamitcenter.com",
    "https://www.facebook.com/TeamITCenterOfficial",
    "https://www.youtube.com/@teamitcenterofficial",
  ],
  subOrganization: {
    "@type": "Organization",
    name: "Team IT Creator Studio",
    url: `${SITE_URL}/creator-studio`,
    description: "Team IT Creator Studio is a product of Team IT Center — creator tools for stock contributors and designers: Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, IP Risk Checker, Prompt Engineering, Event Calendar and Creator Blog.",
  },
};

// WebSite schema (brand-search SEO, owner 2026-12-17): tells Google
// the site's name is "Team IT Center" so a bare "Team IT Center"
// search connects to this homepage, not only to "teamitcenter.com".
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Team IT Center",
  alternateName: ["teamitcenter.com", "Team IT Center Bangladesh"],
  url: SITE_URL,
  publisher: { "@type": "EducationalOrganization", name: "Team IT Center", url: SITE_URL },
};

/**
 * Cached homepage data (speed fix, owner order 2026-12-18):
 * the eight Supabase reads below used to run on every
 * homepage regeneration, stacking cross-region round trips
 * into the first paint — and the homepage is where Google
 * sends visitors. Each read is cached for 5 minutes; admin
 * changes (photos, notices, classes) appear within ~5
 * minutes.
 */
const getStudentCountsCached = unstable_cache(getStudentCounts, ["home-student-counts-v1"], { revalidate: 300 });
const getStudentPhotosCached = unstable_cache(getStudentPhotos, ["home-student-photos-v1"], { revalidate: 300 });
const getBannerPhotosCached = unstable_cache(getBannerPhotos, ["home-banner-photos-v1"], { revalidate: 300 });
const getStudentBannerSrcCached = unstable_cache(getStudentBannerSrc, ["home-student-banner-src-v1"], { revalidate: 300 });
const getHomepageVideoBannerCached = unstable_cache(getHomepageVideoBanner, ["home-video-banner-v1"], { revalidate: 300 });
const getAdmissionBannerSettingsCached = unstable_cache(getAdmissionBannerSettings, ["home-admission-banner-v1"], { revalidate: 300 });
const getNoticesCached = unstable_cache(getNotices, ["home-notices-v1"], { revalidate: 300 });
const getPaidClassesCached = unstable_cache(getPaidClasses, ["home-paid-classes-v1"], { revalidate: 300 });

export default async function HomePage() {
  // Speed fix (2026-12-12): all homepage data in parallel — the
  // seven queries used to run one after another, stacking
  // cross-region round trips into the first paint.
  const [counts, photos, slideshowPhotos, bannerOverride, homepageVideo, admissionBanner, notices, paidClasses] =
    await Promise.all([
      getStudentCountsCached(),
      getStudentPhotosCached(),
      getBannerPhotosCached(),
      getStudentBannerSrcCached(),
      getHomepageVideoBannerCached(),
      getAdmissionBannerSettingsCached(),
      getNoticesCached(),
      getPaidClassesCached(),
    ]);
  // Banner fallback chain (slideshow, owner voice call 2026-12-09
  // ~19:38): uploaded slideshow photos first; when none are
  // uploaded yet, the old single-photo override (if the owner set
  // one before the slideshow); otherwise the default supplied
  // group photo — so the banner always shows.
  const bannerSrcs =
    slideshowPhotos.length > 0
      ? slideshowPhotos
      : bannerOverride
        ? [bannerOverride]
        : [STUDENT_BANNER_DEFAULT_SRC];
  // AdSense low-value fix, part C: the homepage only lists paid
  // classes that actually have videos. A class with 0 videos
  // looked unfinished ("0 videos" + a Locked badge) and is not
  // something a visitor can use yet, so it stays off the homepage
  // until the owner adds its videos; it remains on /paid-classes
  // with an honest "videos are being added" line. No numbers are
  // invented — the real video_count decides. Null (server fetch
  // unavailable) keeps the section and PaidClassList filters the
  // same way after its client fetch.
  const visiblePaidClasses =
    paidClasses === null ? null : paidClasses.filter((c) => c.video_count > 0);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(centreJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }} />
      {/* Centre hero — logo, name and motto only (same hero pattern
          as the admission pages). No Studio content here. */}
      <section id="centre-hero" className="bg-gradient-to-br from-navy via-navy to-indigo text-white">
        {/* Homepage hero entrance + page motion (owner, voice call
            2026-12-09 ~20:32, title staged ~20:53, scroll-in
            ~20:53, per-element staging ~21:04): when someone
            visits the homepage, the hero dissolves in one element
            after another — logo slides in first, then the title
            appears DIM and brightens to full white as it rises,
            then motto, description and the address/mobile/email
            line dissolve in after it; and every section below the
            hero stages its own elements in one after another as it
            scrolls into view. Same calm 0.9s ease-out feel
            throughout. Scoped <style> here so this page alone
            carries it. */}
        <style>{`
          /* Hero title entrance — staged dim-to-bright (owner, voice
             call 2026-12-09 ~20:53): in the reference site's intro
             spirit, the huge name fades in DIM first and brightens
             to full white as it rises — it appears muted, then
             resolves bright. The 45% stop holds the dim stage
             before the final brighten. */
          @keyframes hero-title-in {
            0% { opacity: 0; transform: translateY(16px); }
            45% { opacity: 0.35; transform: translateY(6px); }
            100% { opacity: 1; transform: translateY(0); }
          }
          .hero-title-in { animation: hero-title-in 0.9s cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: 0.15s; }
          @keyframes hero-text-in {
            from { opacity: 0; transform: translateY(16px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .hero-text-in { animation: hero-text-in 0.9s cubic-bezier(0.22, 1, 0.36, 1) both; }
          .hero-text-in-2 { animation-delay: 0.35s; }
          .hero-text-in-3 { animation-delay: 0.55s; }
          .hero-text-in-4 { animation-delay: 0.75s; }
          @media (prefers-reduced-motion: reduce) {
            .hero-title-in, .hero-text-in { animation: none; }
          }
          /* Hero mouse parallax (owner, voice call 2026-12-09 ~20:34,
             corrected ~20:45, deepened ~20:53): EVERY hero element
             follows the visitor's mouse — logo, title, motto,
             description and the address/mobile/email line, each at
             its own depth so the hero feels layered and alive, not
             printed. The small script at the end of this section
             eases --hero-mx / --hero-my (-1..1) toward the pointer
             a little each animation frame (soft trailing lag, gentle
             settle-back on mouse leave); the values below are the
             travel in pixels. No CSS transition here — the script's
             easing owns the motion. Reduced motion / touch: no
             mouse motion at all. */
          .hero-px { will-change: transform; }
          .hero-px-logo { transform: translate3d(calc(var(--hero-mx, 0) * 14px), calc(var(--hero-my, 0) * 10px), 0); }
          .hero-px-title { transform: translate3d(calc(var(--hero-mx, 0) * 10px), calc(var(--hero-my, 0) * 7px), 0); }
          .hero-px-motto { transform: translate3d(calc(var(--hero-mx, 0) * 8px), calc(var(--hero-my, 0) * 6px), 0); }
          .hero-px-desc { transform: translate3d(calc(var(--hero-mx, 0) * 6px), calc(var(--hero-my, 0) * 4px), 0); }
          .hero-px-contact { transform: translate3d(calc(var(--hero-mx, 0) * 4px), calc(var(--hero-my, 0) * 3px), 0); }
          @media (prefers-reduced-motion: reduce) {
            .hero-px { transform: none; }
          }
          /* Per-element staged entrance for the sections below the
             hero (owner, voice call 2026-12-09 ~21:04): the SAME
             staged rule as the hero — when a section scrolls into
             view, its elements dissolve in one after another in
             sequence (heading first, then subtext, then the content
             one by one), instead of the whole section fading in as
             one block. The script at the end of the page adds
             .is-visible once per section (IntersectionObserver);
             each .home-step inside then runs with its own delay.
             Same calm 0.9s easing as the hero. Without JavaScript
             the <noscript> style below keeps every element visible. */
          .home-stage .home-step { opacity: 0; transform: translateY(24px); transition: opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1); }
          .home-stage.is-visible .home-step { opacity: 1; transform: translateY(0); }
          .home-stage.is-visible .home-step-1 { transition-delay: 0s; }
          .home-stage.is-visible .home-step-2 { transition-delay: 0.2s; }
          .home-stage.is-visible .home-step-3 { transition-delay: 0.4s; }
          .home-stage.is-visible .home-step-4 { transition-delay: 0.6s; }
          .home-stage.is-visible .home-step-5 { transition-delay: 0.8s; }
          /* Paid-class cards, one after another (owner, ~21:04):
             the cards are rendered by PaidClassList (untouched),
             so their stagger is CSS-only — each card dissolves in
             after the one before it. The wrapper itself has no
             transition, so only the cards move. */
          .home-stage .home-step-cards article { opacity: 0; transform: translateY(24px); transition: opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1); }
          .home-stage.is-visible .home-step-cards article { opacity: 1; transform: translateY(0); }
          .home-stage.is-visible .home-step-cards article:nth-child(1) { transition-delay: 0.2s; }
          .home-stage.is-visible .home-step-cards article:nth-child(2) { transition-delay: 0.4s; }
          .home-stage.is-visible .home-step-cards article:nth-child(3) { transition-delay: 0.6s; }
          .home-stage.is-visible .home-step-cards article:nth-child(4) { transition-delay: 0.8s; }
          .home-stage.is-visible .home-step-cards article:nth-child(n+5) { transition-delay: 1s; }
          @media (prefers-reduced-motion: reduce) {
            .home-stage .home-step, .home-stage .home-step-cards article { opacity: 1; transform: none; transition: none; }
          }
        `}</style>
        <noscript>
          <style>{`.home-stage .home-step, .home-stage .home-step-cards article { opacity: 1 !important; transform: none !important; }`}</style>
        </noscript>
        <div className="mx-auto flex max-w-[1600px] flex-col items-center gap-8 px-4 py-16 text-center sm:px-6 lg:px-8 lg:py-20">
          <div className="hero-px hero-px-logo rounded-2xl bg-white p-2 shadow-xl">
            <Image
              src="/team-it-centre-logo.webp"
              alt="Team IT Center"
              width={96}
              height={96}
              className="hero-logo-in h-20 w-20 rounded-xl sm:h-24 sm:w-24"
              priority
            />
          </div>
          <div>
            <div className="hero-px hero-px-title">
              <h1 className="hero-title-in text-4xl font-bold leading-tight sm:text-5xl">Team IT Center</h1>
            </div>
            <div className="hero-px hero-px-motto">
              <p className="hero-text-in hero-text-in-2 mt-4 text-xl font-semibold text-cyan">
                <T k="offlineAdmission.motto" />
              </p>
            </div>
            <div className="hero-px hero-px-desc">
              <p className="hero-text-in hero-text-in-3 mx-auto mt-4 max-w-2xl text-lg text-white/85">
                <T k="offlineAdmission.heroDesc" />
              </p>
            </div>
            <div className="hero-px hero-px-contact">
              <p className="hero-text-in hero-text-in-4 mx-auto mt-4 max-w-2xl text-base text-white/75">
                <T k="offlineAdmission.addressLabel" />: <T k="offlineAdmission.address" />
                {" · "}
                <T k="offlineAdmission.phoneLabel" />: 01618-422240
                {" · "}
                <T k="offlineAdmission.emailLabel" />: teamitcenter26@gmail.com
              </p>
            </div>
          </div>
        </div>
        {/* Hero mouse parallax driver (owner, voice call 2026-12-09
            ~20:34, deepened ~20:53): tiny inline script — on mouse
            move over the hero it eases --hero-mx / --hero-my (-1..1)
            toward the pointer a little each animation frame, so all
            five hero elements trail the mouse with a soft lag and
            settle back gently when it leaves. No listeners at all
            under prefers-reduced-motion or on touch devices.
            next/script runs it after hydration and again on
            client-side navigation to this page. */}
        <Script id="centre-hero-parallax" strategy="afterInteractive">{`
          (function () {
            function initHeroParallax() {
              if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
              if (!window.matchMedia("(pointer: fine)").matches) return;
              var hero = document.getElementById("centre-hero");
              if (!hero) return;
              var target = { x: 0, y: 0 };
              var current = { x: 0, y: 0 };
              var raf = null;
              function tick() {
                current.x += (target.x - current.x) * 0.12;
                current.y += (target.y - current.y) * 0.12;
                hero.style.setProperty("--hero-mx", current.x.toFixed(3));
                hero.style.setProperty("--hero-my", current.y.toFixed(3));
                if (Math.abs(target.x - current.x) > 0.001 || Math.abs(target.y - current.y) > 0.001) {
                  raf = requestAnimationFrame(tick);
                } else {
                  hero.style.setProperty("--hero-mx", target.x.toFixed(3));
                  hero.style.setProperty("--hero-my", target.y.toFixed(3));
                  raf = null;
                }
              }
              function kick() {
                if (raf === null) raf = requestAnimationFrame(tick);
              }
              hero.addEventListener("mousemove", function (e) {
                var r = hero.getBoundingClientRect();
                var mx = ((e.clientX - r.left) / r.width) * 2 - 1;
                var my = ((e.clientY - r.top) / r.height) * 2 - 1;
                target.x = Math.max(-1, Math.min(1, mx));
                target.y = Math.max(-1, Math.min(1, my));
                kick();
              });
              hero.addEventListener("mouseleave", function () {
                target.x = 0;
                target.y = 0;
                kick();
              });
            }
            if (document.readyState === "loading") {
              document.addEventListener("DOMContentLoaded", initHeroParallax);
            } else {
              initHeroParallax();
            }
          })();
        `}</Script>
      </section>

      {/* Student counts (owner, 2026-12-08 ~18:42-18:43) — JUST the
          numbers, approved students only: online, offline and total.
          Hidden until supabase-student-counts.sql runs (getStudentCounts
          returns null), so the page never errors before then. */}
      {counts && (
        <section className="home-stage bg-navy" aria-labelledby="students-title">
          <div className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="students-title" className="home-step home-step-1 text-center text-2xl font-bold text-white sm:text-3xl"><T k="home.studentsTitle" /></h2>
            <p className="home-step home-step-2 mt-2 text-center text-sm text-white/80"><T k="home.studentsDesc" /></p>
            <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-3">
              <div className="home-step home-step-3 rounded-xl bg-white/10 px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.online}</p>
                <p className="mt-2 text-sm font-medium text-cyan"><T k="home.studentsOnline" /></p>
              </div>
              <div className="home-step home-step-4 rounded-xl bg-white/10 px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.offline}</p>
                <p className="mt-2 text-sm font-medium text-cyan"><T k="home.studentsOffline" /></p>
              </div>
              <div className="home-step home-step-5 rounded-xl bg-cyan px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.total}</p>
                <p className="mt-2 text-sm font-semibold text-white"><T k="home.studentsTotal" /></p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Admission banner (owner, voice call 2026-12-12 ~11:35):
          the owner-supplied "ভর্তি চলছে / ভর্তির জন্য নিচে ক্লিক
          করুন" banner, directly ABOVE the Admission section.
          The owner controls it from the Admin panel ("ভর্তি
          ব্যানার / Admission Banner"): show/hide, replace the
          image, reset to this supplied image. Plain image
          only — NOT clickable, no link (owner correction
          ~11:36). Institute side — no ads here. */}
      {admissionBanner.enabled && (
        <section className="home-stage mx-auto max-w-[1600px] px-4 pt-14 sm:px-6 lg:px-8" aria-label="Admission banner">
          <div className="home-step home-step-1 mx-auto max-w-5xl">
            {/* Plain <img>: the image may be an uploaded file on
                the public Supabase bucket (no next/image remote
                config on this site — same as the blog featured
                image). width/height keep the layout steady. */}
            <img
              src={admissionBanner.imageSrc}
              alt="ভর্তি চলছে — ভর্তির জন্য ক্লিক করুন"
              width={1672}
              height={941}
              className="h-auto w-full rounded-2xl shadow-sm"
            />
          </div>
        </section>
      )}

      {/* Admissions — Online Admission and Offline Admission cards.
          Each card reuses its own admission page's copy; the buttons
          go to the apply/info pages. */}
      <section className="home-stage mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="home-step home-step-1 text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="centre.admissionsEyebrow" /></p>
          <h2 className="home-step home-step-2 mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="centre.admissionsTitle" /></h2>
          <p className="home-step home-step-3 mt-3 text-base text-slate-600"><T k="centre.admissionsDesc" /></p>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
          <div className="home-step home-step-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-navy"><T k="nav.admission" /></h3>
            <p className="mt-2 text-slate-600"><T k="admission.heroDesc" /></p>
            <Link href="/admission/apply" className="mt-6 inline-block rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark"><T k="admission.applyButton" /></Link>
          </div>
          <div className="home-step home-step-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-navy"><T k="nav.offlineAdmission" /></h3>
            <p className="mt-2 text-slate-600"><T k="offlineAdmission.heroDesc" /></p>
            <Link href="/offline-admission" className="mt-6 inline-block rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark"><T k="admission.applyButton" /></Link>
          </div>
        </div>
      </section>

      {/* Courses + founder (AdSense low-value fix, part C): real
          institute content on the homepage — the four courses the
          owner named, where the center is, who founded it and how
          to reach it. No invented numbers, durations or promises. */}
      <section className="home-stage bg-bg" aria-labelledby="courses-title">
        <div className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="home-step home-step-1 text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="home.coursesEyebrow" /></p>
            <h2 id="courses-title" className="home-step home-step-2 mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="home.coursesTitle" /></h2>
            <p className="home-step home-step-3 mt-3 text-base text-slate-600"><T k="home.coursesDesc" /></p>
          </div>
          <div className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2">
            {([
              ["about.centreCourse1", "home.course1Desc"],
              ["about.centreCourse2", "home.course2Desc"],
              ["about.centreCourse3", "home.course3Desc"],
              ["about.centreCourse4", "home.course4Desc"],
            ] as const).map(([nameKey, descKey], i) => (
              <div key={nameKey} className={`home-step home-step-${i + 2} rounded-2xl border border-slate-200 bg-white p-6 shadow-sm`}>
                <h3 className="text-lg font-bold text-navy"><T k={nameKey} /></h3>
                <p className="mt-2 text-slate-600"><T k={descKey} /></p>
              </div>
            ))}
          </div>
          <div className="home-step home-step-5 mx-auto mt-8 max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-navy"><T k="home.founderTitle" /></h3>
            <p className="mt-2 leading-relaxed text-slate-600"><T k="home.founderDesc" /></p>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Link href="/about" className="font-semibold text-cyan-dark hover:underline"><T k="home.aboutCta" /></Link>
              <Link href="/contact" className="font-semibold text-cyan-dark hover:underline"><T k="home.contactCta" /></Link>
            </p>
          </div>
        </div>
      </section>

      {/* Notice Board (owner, voice call 2026-12-11 ~19:38-19:42):
          homepage section only — no header link, no separate
          page. The owner gives a title + PDF from the Admin
          panel; notices always show here, newest first, public
          for everyone; clicking a notice opens its PDF in a new
          tab. AdSense low-value fix, part C: with no notices the
          whole section is hidden instead of showing an empty
          "No notices yet" box — it returns by itself as soon as
          the owner publishes the first real notice. */}
      {notices.length > 0 && (
      <section className="home-stage bg-white" aria-labelledby="notice-board-title">
        <div className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 id="notice-board-title" className="home-step home-step-1 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="home.noticeTitle" /></h2>
            <p className="home-step home-step-2 mt-3 text-base text-slate-600"><T k="home.noticeDesc" /></p>
          </div>
          <div className="home-step home-step-3 mx-auto mt-10 max-w-3xl">
              <ul className="space-y-3">
                {notices.map((notice) => (
                  <li key={notice.id}>
                    <a
                      href={notice.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-slate-200 bg-bg px-6 py-4 shadow-sm transition-colors hover:border-cyan"
                    >
                      <span className="min-w-0 flex-1 text-base font-bold text-navy">{notice.title}</span>
                      <span className="text-sm text-slate-500">{new Date(notice.created_at).toLocaleDateString("en-GB")}</span>
                      <span className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white"><T k="home.noticeOpen" /></span>
                    </a>
                  </li>
                ))}
              </ul>
          </div>
        </div>
      </section>
      )}

      {/* Offline student photo section (owner, voice call 2026-12-09
          ~19:25, placement corrected ~19:26 then ~19:27; group
          banner ~19:30, banner changeable from admin ~19:30,
          banner animation ~19:31, banner slideshow ~19:38): its
          OWN section — NOT inside the navy count band. Final order:
          hero → count band → Admissions → Notice Board (moved
          above the students, owner voice call 2026-12-12) →
          group banner slideshow
          → "আমাদের অফলাইন ছাত্রসমূহ" heading → carousel → Paid
          Classes. The banner ALWAYS shows: the uploaded slideshow
          photos one after another, or the old single override when
          no slideshow photo exists yet, or the default supplied
          group photo; the heading + carousel show only once the
          owner uploads the first student photo. */}
      {/* The whole section renders only when it has something
          to show: the video (unless the owner hid it with the
          Admin show/hide switch, 2026-12-12 ~14:04) and/or the
          student photos — a hidden video leaves no empty gap. */}
      {(homepageVideo.enabled || photos.length > 0) && (
      <section className="home-stage bg-bg">
        <div className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
          {homepageVideo.enabled && (
            <div className="home-step home-step-1">
              <StudentGroupBanner photos={bannerSrcs} videoSrc={homepageVideo.src} />
            </div>
          )}
          {photos.length > 0 && (
            <>
              <h2 id="offline-students-title" className={`home-step home-step-2 ${homepageVideo.enabled ? "mt-10 " : ""}text-center text-2xl font-bold text-navy sm:text-3xl`}><T k="home.studentsOfflineTitle" /></h2>
              <div className="home-step home-step-3 mt-8">
                <StudentPhotoSlider photos={photos} />
              </div>
            </>
          )}
        </div>
      </section>
      )}

      {/* Paid Classes (owner, 2026-12-06) — video classes from
          Team IT Center. Every class stays locked until the owner
          approves that student's bKash payment. AdSense low-value
          fix, part C: hidden on the homepage while no class has
          videos yet (see visiblePaidClasses above). */}
      {(visiblePaidClasses === null || visiblePaidClasses.length > 0) && (
      <section className="home-stage" aria-labelledby="paid-classes-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <div className="home-step home-step-1">
            <SectionHeading eyebrow={<T k="home.classesEyebrow" />} title={<T k="home.classesTitle" />} description={<T k="home.classesDesc" />} />
          </div>
          <div className="home-step-cards mt-10">
            <PaidClassList initialClasses={visiblePaidClasses} onlyWithVideos />
          </div>
          <p className="home-step home-step-5 mt-6 text-center text-sm"><Link href="/paid-classes" className="font-semibold text-cyan-dark hover:underline"><T k="home.classesSeeAll" /></Link></p>
        </div>
      </section>
      )}

      {/* Facebook groups live ONLY on the Free Design page
          (owner, voice call 2026-12-17 21:29): not on the
          homepage, not in the footer, nowhere else. */}

      {/* Scroll-in reveal driver (owner, voice call 2026-12-09
          ~20:53, per-element staging ~21:04): watches every
          .home-stage section and adds .is-visible the first time
          it scrolls into view, so each section's elements dissolve
          in one after another with their own delays — once only.
          No-op under prefers-reduced-motion (the CSS above keeps
          everything visible) and when IntersectionObserver is
          unavailable (all sections show at once). next/script runs
          it after hydration and again on client-side navigation. */}
      <Script id="home-section-reveal" strategy="afterInteractive">{`
        (function () {
          function initHomeReveal() {
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            var sections = document.querySelectorAll(".home-stage");
            if (!sections.length) return;
            if (!("IntersectionObserver" in window)) {
              sections.forEach(function (el) { el.classList.add("is-visible"); });
              return;
            }
            var observer = new IntersectionObserver(function (entries) {
              entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                  entry.target.classList.add("is-visible");
                  observer.unobserve(entry.target);
                }
              });
            }, { threshold: 0.15 });
            sections.forEach(function (el) { observer.observe(el); });
          }
          if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", initHomeReveal);
          } else {
            initHomeReveal();
          }
        })();
      `}</Script>
    </>
  );
}
