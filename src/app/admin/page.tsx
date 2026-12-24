"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import LanguageToggle from "@/components/LanguageToggle";
import OfflineAdmissionPrintSheet, { FEE_TERM } from "@/components/OfflineAdmissionPrintSheet";
import { getSupabase, type CertificateRecord, type ClassAccess, type ClassPayment, type IdCardRecord, type MasterPromptPdf, type NichePdf, type NoticeRecord, type PaidClass, type PaidClassVideo, type Payment, type RegistrationCardRecord, type Script, type StudentBannerPhotoRecord, type StudentPhotoRecord } from "@/lib/supabase/client";
import { uploadViaSignedUrl } from "@/lib/supabase/upload";
import {
  ADMISSION_CLASS_START_DEFAULT,
  ADMISSION_DATES_DEFAULT,
  getAdmissionText,
  setAdmissionText,
} from "@/lib/admissionText";
import { getPricingToggleState, setPricingEnabled } from "@/lib/pricingToggle";
import {
  STUDIO_SECTIONS,
  getStudioSectionToggleStates,
  getStudioToggleState,
  setStudioEnabled,
  setStudioSectionEnabled,
  type StudioToggleState,
} from "@/lib/studioToggle";
import {
  getMyNotifications,
  insertSendBackNotification,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/lib/notifications";
import { AdminNotificationsPanel } from "@/components/Notifications";
import DesignDownloadsAdmin from "@/components/admin/DesignDownloadsAdmin";
import StorePromosAdmin from "@/components/admin/StorePromosAdmin";
import OwnerMfa from "@/components/admin/OwnerMfa";
import BlogAdmin from "@/components/admin/BlogAdmin";
import AdminDashboardStats from "@/components/admin/AdminDashboardStats";
import {
  BANNER_PHOTO_MAX_WIDTH,
  SLIDER_PHOTO_MAX_WIDTH,
  removeStudentPhotoFile,
  resizeDataUrl,
  resizeImageFile,
  uploadStudentPhotoFile,
} from "@/lib/studentPhotosStorage";
import {
  CSVGEN_LINK_DEFAULT,
  CSVGEN_NAME_DEFAULT,
  getCsvgenLink,
  setCsvgenLink,
} from "@/lib/csvgenLink";
import {
  SOCIAL_PLATFORMS,
  getSocialLinks,
  setSocialLinks,
  type SocialPlatformId,
} from "@/lib/socialLinks";
import SocialIcon from "@/components/SocialIcon";
import {
  getHomepageVideo,
  getHomepageVideoToggleState,
  homepageVideoFileKind,
  HOMEPAGE_VIDEO_DEFAULT_SRC,
  HOMEPAGE_VIDEO_MAX_BYTES,
  removeHomepageVideo,
  setHomepageVideoEnabled,
  uploadHomepageVideo,
} from "@/lib/homepageVideo";
import {
  admissionBannerFileKind,
  getAdmissionBanner,
  resetAdmissionBannerImage,
  setAdmissionBannerEnabled,
  uploadAdmissionBannerImage,
  ADMISSION_BANNER_DEFAULT_SRC,
  ADMISSION_BANNER_MAX_BYTES,
} from "@/lib/admissionBanner";
import {
  PAYONEER_LINK_DEFAULT,
  PAYONEER_NAME_DEFAULT,
  getPayoneerLink,
  setPayoneerLink,
} from "@/lib/payoneerLink";
import {
  formatTaka,
  getOfflinePaymentSettings,
  OFFLINE_BKASH_NUMBER_DEFAULT,
  OFFLINE_PAYMENT_AMOUNT_DEFAULT,
  setOfflinePaymentSettings,
} from "@/lib/offlinePayment";
import {
  clearStudentBanner,
  getStudentBanner,
} from "@/lib/studentBanner";
import {
  STOCK_MARKET_LINKS_DEFAULT,
  getStockMarketLinks,
  setStockMarketLinks,
  type StockMarketLink,
} from "@/lib/stockMarketLinks";
import { OWNER_EMAIL } from "@/lib/site";
import { extractYouTubeId, sanitizeFileName } from "@/lib/paidClasses";
import { formatPaidUntil, isMissingFunctionError, isPaidPlanName, isPlanExpired } from "@/lib/plan";
import { logAdminAction } from "@/lib/adminAudit";
import {
  getAdminGeminiKey,
  getFallbackMonthlyCap,
  getFallbackMonthlyUsage,
  setAdminGeminiKey,
  setFallbackMonthlyCap,
} from "@/lib/adminGeminiKey";
import { maskKey } from "@/lib/gemini";
import JSZip from "jszip";
import { useLanguage } from "@/lib/language";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

/** Admin edit/delete (owner, 2026-12-11): true when a delete or
 *  plan edit failed only because supabase-admin-edit-delete.sql
 *  has not run yet — the owner DELETE policy/grant or the
 *  admin_set_plan function is still missing. The panel then
 *  shows the plain-words setup message instead of the raw
 *  database error, and nothing was changed. */
function isEditDeleteSetupError(message: string): boolean {
  return /permission denied|42501|row-level security/i.test(message);
}

/** Accounts that must NEVER be deleted (owner rule, 2026-12-11):
 *  the owner account and Shiuly Begum's account. Contributor
 *  deletion is not offered in this panel at all; these two are
 *  also marked Protected, and the owner account can never be
 *  switched off (the admin_set_plan database function refuses
 *  that too). */
const PROTECTED_ACCOUNT_EMAILS = ["teamitcenter26@gmail.com", "shiulybegum907@gmail.com"];
function isProtectedAccountEmail(email: string | null | undefined): boolean {
  return !!email && PROTECTED_ACCOUNT_EMAILS.includes(email.trim().toLowerCase());
}

/** Fetch offline student photos incl. the show_name/show_photo
 *  flags (owner, 2026-12-11 ~15:40–15:41). Those columns exist
 *  only after supabase-student-photo-show-hide.sql runs; before
 *  that the select errors and we retry without them — absent
 *  flags count as showing, exactly the old behavior. */
async function fetchStudentPhotos(supabase: NonNullable<ReturnType<typeof getSupabase>>) {
  // image_path (speed fix, 2026-12-12) joins the select; before
  // supabase-student-photos-storage.sql runs it errors and we
  // retry the older shapes — absent counts as not migrated.
  const full = await supabase
    .from("student_photos")
    .select("id, image_data, image_path, name, batch, created_at, show_name, show_photo")
    .order("created_at", { ascending: false });
  if (!full.error) return full;
  const withFlags = await supabase
    .from("student_photos")
    .select("id, image_data, name, batch, created_at, show_name, show_photo")
    .order("created_at", { ascending: false });
  if (!withFlags.error || !/show_name|show_photo|column/i.test(withFlags.error.message)) {
    return withFlags;
  }
  return supabase
    .from("student_photos")
    .select("id, image_data, name, batch, created_at")
    .order("created_at", { ascending: false });
}

/** Display src for a student/banner photo: Storage URL once
 *  migrated (speed fix, 2026-12-12), base64 before that. */
function studentPhotoSrc(photo: { image_data: string; image_path?: string | null }): string {
  if (photo.image_path) {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    return `${base}/storage/v1/object/public/student-photos/${photo.image_path}`;
  }
  return photo.image_data;
}

/** True when a student-photo save failed only because the
 *  one-time show/hide setup SQL has not run yet (missing
 *  show_name/show_photo column, or no UPDATE grant — the
 *  original table granted only select/insert/delete). */
function isStudentPhotoSetupError(message: string): boolean {
  return /show_name|show_photo|permission denied|42501/i.test(message);
}

/** Notice Board (owner, 2026-12-11 ~19:38-19:42): PDF only,
 *  max 20 MB — the same limit the notice-pdfs bucket enforces
 *  in supabase-notice-board.sql. */
const NOTICE_PDF_MAX_BYTES = 20 * 1024 * 1024;
function isNoticePdfFile(f: File): boolean {
  return f.type === "application/pdf" || /\.pdf$/i.test(f.name);
}

/** Public URL of a notice PDF (public notice-pdfs bucket) — the
 *  same link homepage visitors open in a new tab. */
function noticePdfUrl(filePath: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  return `${base}/storage/v1/object/public/notice-pdfs/${filePath}`;
}

/** Display label for a script category. Null / anything else counts as Vector. */
function scriptCategoryLabel(category: string | null | undefined): "Vector" | "Photoshop" {
  return category === "photoshop" ? "Photoshop" : "Vector";
}

type AdminSectionId = "overview" | "admission" | "notifications" | "recordedClasses" | "offlineAdmission" | "paidClasses" | "certificates" | "studentPhotos" | "homepageVideo" | "noticeBoard" | "admissionBanner" | "socialLinks" | "contributors" | "plan" | "referrals" | "codes" | "geminiKey" | "scripts" | "promptsNiches" | "contact" | "csvgen" | "payoneer" | "stockMarket" | "creatorAllStudio" | "freeDesignDownload" | "blog" | "storePromos";

/**
 * Left-sidebar navigation (owner, 2026-12-08 ~18:29-18:30, voice
 * call): the admin panel is arranged like the reference image — a
 * dark narrow sidebar on the left, logo at top, icon + label items
 * stacked vertically, profile circle at the bottom. The reference
 * app's own items are NOT ours; only Team IT Creator Studio's own
 * admin sections are listed here.
 *
 * Two-group arrangement (owner, voice call 2026-12-08 ~18:38-18:40):
 * the sidebar is linked/arranged the SAME way as the site header —
 * "Team IT Center" holds the centre's own sections (Online
 * Admission, Offline Admission, Paid Class, Certificate) and
 * "Team IT Creator Studio" holds everything else (Overview,
 * Contributor, Plan & Payment, Referrals, Codes, Scripts, Prompts
 * & Niches, Contact, Settings — Settings is the owner's own Gemini
 * API key box, the old "Gemini key" tab). No OpenAI/ChatGPT key box
 * may ever be added to the admin (owner rule: the ChatGPT key lives
 * in the contributor panel only). The old top tab bars are gone —
 * the sidebar replaces them.
 */
const ADMIN_TAB_GROUPS: {
  id: string;
  labelKey: string;
  tabs: { id: AdminSectionId; labelKey: string }[];
}[] = [
  {
    id: "teamItCenter",
    labelKey: "admin.tabs.groupTeamItCenter",
    tabs: [
      { id: "admission", labelKey: "admin.tabs.admission" },
      // Notifications (owner, 2026-12-13): new-application
      // notifications live inside Team IT Center; clicking
      // opens the notifications panel on the right.
      { id: "notifications", labelKey: "admin.tabs.notifications" },
      // Recorded Classes (owner, voice call 2026-12-10 ~12:55): the
      // owner adds a YouTube Unlisted link + title here; approved
      // students watch them on /recorded-classes.
      { id: "recordedClasses", labelKey: "admin.tabs.recordedClasses" },
      // Offline Admission (owner, voice call 2026-12-08 ~18:18): its
      // own item, fully separate from the online admission item —
      // own box, own list, own applications.
      { id: "offlineAdmission", labelKey: "admin.tabs.offlineAdmission" },
      { id: "paidClasses", labelKey: "admin.tabs.paidClasses" },
      { id: "certificates", labelKey: "admin.tabs.certificates" },
      // Offline student photos (owner, voice call 2026-12-09
      // ~19:25): the owner uploads offline students' passport-size
      // photos here; they slide on the homepage under the heading
      // "আমাদের অফলাইন ছাত্রসমূহ".
      { id: "studentPhotos", labelKey: "admin.tabs.studentPhotos" },
      // Homepage video (owner, voice call 2026-12-11 ~15:46):
      // the owner removes the homepage logo-animation video and
      // uploads a new one here whenever he wishes.
      { id: "homepageVideo", labelKey: "admin.tabs.homepageVideo" },
      // Notice Board (owner, voice call 2026-12-11 ~19:38-19:42):
      // homepage section only — the owner gives a title + PDF
      // here; notices always show on the homepage, newest first,
      // public for everyone; clicking opens the PDF in a new tab.
      { id: "noticeBoard", labelKey: "admin.tabs.noticeBoard" },
      // Admission Banner (owner, voice call 2026-12-12 ~11:35):
      // the "ভর্তি চলছে" banner above the homepage Admission
      // section — show/hide, image and reset, all here. Plain
      // image only, not clickable (owner correction ~11:36).
      { id: "admissionBanner", labelKey: "admin.tabs.admissionBanner" },
      // Social media links (owner, voice call 2026-12-10 ~13:02):
      // the owner adds every social profile link here; the footer
      // on the homepage (and every page) shows the ones he set.
      { id: "socialLinks", labelKey: "admin.tabs.socialLinks" },
    ],
  },
  {
    id: "creatorStudio",
    labelKey: "admin.tabs.groupCreatorStudio",
    tabs: [
      { id: "overview", labelKey: "admin.tabs.overview" },
      { id: "contributors", labelKey: "admin.tabs.contributors" },
      { id: "plan", labelKey: "admin.tabs.plan" },
      { id: "referrals", labelKey: "admin.tabs.referrals" },
      { id: "codes", labelKey: "admin.tabs.codes" },
      { id: "scripts", labelKey: "admin.tabs.scripts" },
      { id: "promptsNiches", labelKey: "admin.tabs.promptsNiches" },
      // Free Design Download (owner, voice call 2026-12-12 ~16:52):
      // the design library is controlled from the Admin panel —
      // add/edit/hide designs here; the section switch is in the
      // Overview section list.
      { id: "freeDesignDownload", labelKey: "admin.tabs.freeDesignDownload" },
      // Store Promos (owner, voice call 2026-12-20 19:35):
      // the Wild Way Prints promo card designs are changed
      // from here; any image size auto-fits to the card.
      { id: "storePromos", labelKey: "admin.tabs.storePromos" },
      // Blog (owner, 2026-12-13): write and edit Creator Blog
      // posts from the Admin panel.
      { id: "blog", labelKey: "admin.tabs.blog" },
      // CSVGen Pro (owner, voice call 2026-12-09 ~16:10): its own
      // item — the owner edits the About-page box name + link here.
      { id: "csvgen", labelKey: "admin.tabs.csvgen" },
      // Payoneer Sign Up (owner, voice call 2026-12-09 ~18:54):
      // its own item — the owner edits the header button name +
      // referral link here.
      { id: "payoneer", labelKey: "admin.tabs.payoneer" },
      // All Stock Market (owner, voice call 2026-12-09 ~16:19): its
      // own item — the owner edits the About-page referral links here.
      { id: "stockMarket", labelKey: "admin.tabs.stockMarket" },
      // Creator All Studio (owner, 2026-12-13): the whole-Studio
      // Show/Hide switch + per-section switches live here, right
      // below All Stock Market — click on the left, everything
      // opens on the right.
      { id: "creatorAllStudio", labelKey: "admin.tabs.creatorAllStudio" },
      { id: "contact", labelKey: "admin.tabs.contact" },
      // Settings opens the owner's own Gemini API key box (the old
      // geminiKey section, content unchanged) — never an OpenAI key.
      { id: "geminiKey", labelKey: "admin.tabs.settings" },
    ],
  },
];

/** Sidebar icons — one inline SVG per section (stroke currentColor,
 *  no emoji). The icon takes the brand cyan when its item is active;
 *  inactive icons stay muted slate. */
const ADMIN_ICONS: Record<AdminSectionId, ReactNode> = {
  overview: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  ),
  admission: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M6 2.5h9l5 5v14H6z" />
      <path d="M14.5 2.5v6h6" />
      <path d="M9 12.5h6M9 16.5h6" />
    </svg>
  ),
  offlineAdmission: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M3 21h18" />
      <path d="M5.5 21V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16" />
      <path d="M9 7h1.5M13.5 7H15M9 11h1.5M13.5 11H15M9 15h1.5M13.5 15H15" />
    </svg>
  ),
  paidClasses: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5l6 3.5-6 3.5z" />
    </svg>
  ),
  certificates: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <circle cx="12" cy="9" r="5" />
      <path d="M8.6 13.4L7 21l5-2.6L17 21l-1.6-7.6" />
    </svg>
  ),
  studentPhotos: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="M21 15l-4.5-4.5L6 21" />
    </svg>
  ),
  // Homepage video (owner, voice call 2026-12-11 ~15:46).
  homepageVideo: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 9h19M7 5v14M17 5v14" />
      <path d="M10.5 10.2l4 1.8-4 1.8z" />
    </svg>
  ),
  // Notice Board (owner, voice call 2026-12-11 ~19:38-19:42).
  noticeBoard: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="3" y="4" width="18" height="14" rx="2" />
      <path d="M7 9h10M7 13h6" />
      <path d="M12 18v3" />
    </svg>
  ),
  // Admission Banner (owner, voice call 2026-12-12 ~11:35):
  // a wide banner with a megaphone mark.
  admissionBanner: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M6 15.5l2.2-4.2a1 1 0 0 1 1.8 0L12 15.5" />
      <path d="M15.5 9.5h3M15.5 13h3" />
    </svg>
  ),
  // Recorded Classes (owner, voice call 2026-12-10 ~12:55).
  // Notifications bell (owner, 2026-12-13).
  notifications: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M6 9.5a6 6 0 0 1 12 0c0 4 1.2 5.6 2 6.5H4c.8-.9 2-2.5 2-6.5" />
      <path d="M10 19.5a2.2 2.2 0 0 0 4 0" />
    </svg>
  ),
  recordedClasses: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M10 9.5l5 2.5-5 2.5z" />
    </svg>
  ),
  // Social media links (owner, voice call 2026-12-10 ~13:02).
  socialLinks: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
    </svg>
  ),
  contributors: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M17.6 15.4c1.9.8 3.3 2.3 3.9 4.6" />
    </svg>
  ),
  plan: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </svg>
  ),
  referrals: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" />
    </svg>
  ),
  codes: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M3.5 11.5v-7h7L21 15l-7 7z" />
      <circle cx="8.5" cy="9.5" r="1.4" />
    </svg>
  ),
  geminiKey: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
    </svg>
  ),
  scripts: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M8 6l-5 6 5 6M16 6l5 6-5 6" />
    </svg>
  ),
  promptsNiches: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M6 2.5h9l5 5v14H6z" />
      <path d="M14.5 2.5v6h6" />
      <path d="M9 13h6M9 17h6" />
    </svg>
  ),
  contact: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3.5 7.5L12 13l8.5-5.5" />
    </svg>
  ),
  csvgen: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9" />
      <path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1" />
    </svg>
  ),
  payoneer: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.5h.01M18 14.5h.01" />
    </svg>
  ),
  stockMarket: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M3 20h18" />
      <path d="M6 20v-6M11 20V6M16 20v-9M21 20V4" />
    </svg>
  ),
  // Free Design Download (owner, voice call 2026-12-12 ~16:52):
  // a poster frame with a download arrow.
  // Creator All Studio (owner, 2026-12-13): a switch in a frame.
  creatorAllStudio: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      <circle cx="15.5" cy="15" r="2.5" />
      <path d="M6.5 15h3" />
    </svg>
  ),
  freeDesignDownload: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M12 7v7M8.5 11.5L12 15l3.5-3.5" />
      <path d="M7 18.5h10" />
    </svg>
  ),
  // Store Promos (owner, 2026-12-20): a price tag.
  storePromos: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M3.5 3.5H12l8.5 8.5-8 8L4 11.5z" />
      <circle cx="8" cy="8" r="1.6" />
    </svg>
  ),
  // Blog (owner, 2026-12-13): an open book.
  blog: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]" aria-hidden="true">
      <path d="M12 6c-1.8-1.5-4.2-2-8-2v14c3.8 0 6.2.5 8 2 1.8-1.5 4.2-2 8-2V4c-3.8 0-6.2.5-8 2z" />
      <path d="M12 6v14" />
    </svg>
  ),
};

/** Flat tab list in bar order, for the section title lookup. */
const ADMIN_TABS: { id: AdminSectionId; labelKey: string }[] = ADMIN_TAB_GROUPS.flatMap((g) => g.tabs);

/** One admission sub-tab: Pending / Approved / Rejected inside the
 *  Admission tab. Opening the Admission tab always lands on Pending
 *  — the student info — not on all three lists stacked in full. */
type AdmissionSubTab = "pending" | "approved" | "rejected" | "sentBack";

/** Pill style for an admission sub-tab button. */
function subTabClassName(active: boolean) {
  return `rounded-full px-4 py-2 text-sm font-semibold ${
    active ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"
  }`;
}

type DashboardProfile = {
  id: string;
  full_name: string | null;
  /** Login email (profiles.email). Null on rows from before the
   *  column existed — the Contributors list then falls back to
   *  the email on the contributor's payments. */
  email: string | null;
  plan: string | null;
  plan_active: boolean;
  /** Paid-plan expiry (profiles.plan_expires_at, supabase-plan-expiry.sql). Null until the DB update is run. */
  plan_expires_at: string | null;
  created_at: string;
};

type DiscountCode = {
  id: string;
  code: string;
  discount_percent: number;
  active: boolean;
  used_by: string | null;
  used_at: string | null;
  created_at: string;
};

/** One message sent through the Contact / Support form (public.contact_messages). */
type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
};

/** One Microstock Contributor Training application (public.admission_applications).
 * Rows come from the in-site form at /admission/apply (older rows came
 * from the admission Google Form via scripts/sync-admission-responses.ts
 * — the Google Form was dropped completely, owner 2026-12-06 ~14:40);
 * the owner approves or rejects each one here. Approval = admission OK — no
 * email, no notification, no other side effect (owner, 2026-12-06 ~12:42). */
type AdmissionApplication = {
  id: string;
  google_response_id: string;
  name: string;
  mobile: string;
  email: string | null;
  district: string;
  device: string;
  payment_method: string;
  sender_number: string;
  trx_id: string;
  confirmed: boolean;
  status: "pending" | "approved" | "rejected" | "sent_back";
  /** Send Back note (owner, 2026-12-11): what the mistake is,
   *  shown to the student. Null unless sent back with a note. */
  correction_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  created_at: string;
  // Login account set in the form (owner, voice call 2026-12-10
  // ~12:53–12:55) — null for applications from before the login
  // system. The recorded-classes page only lets approved linked
  // students in.
  student_user_id: string | null;
};

/** One recorded class (public.recorded_classes) — the owner adds a
 *  YouTube Unlisted link + title in admin; approved students click
 *  the title on /recorded-classes and YouTube opens. */
type RecordedClassRecord = {
  id: string;
  title: string;
  youtube_url: string;
  created_at: string;
};

/** Send Back box (owner, voice call 2026-12-11 ~17:53): on a
 *  pending card, beside Approve/Reject. Clicking Send Back opens
 *  an optional note field ("what is the mistake?") — the note is
 *  shown to the student, who edits the same application and
 *  submits again. */
function SendBackBox({
  busy,
  onSendBack,
}: {
  busy: boolean;
  onSendBack: (note: string) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  if (!open) {
    return (
      <button type="button" disabled={busy} onClick={() => setOpen(true)} className="rounded-lg border border-orange-400 bg-orange-50 px-5 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-100 disabled:opacity-50">
        {t("admin.common.sendBack")}
      </button>
    );
  }
  return (
    <div className="w-full rounded-xl border border-orange-300 bg-orange-50 p-4">
      <label className="block text-sm font-semibold text-navy">{t("admin.common.sendBackNoteLabel")}</label>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t("admin.common.sendBackNotePlaceholder")}
        rows={2}
        className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => onSendBack(note.trim())} className="rounded-lg bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50">
          {busy ? t("admin.common.saving") : t("admin.common.sendBackConfirm")}
        </button>
        <button type="button" disabled={busy} onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:opacity-50">
          {t("admin.common.cancel")}
        </button>
      </div>
    </div>
  );
}

/** Correction note line on a sent-back card — what the owner
 *  wrote to the student. */
function CorrectionNoteLine({ note }: { note: string | null }) {
  const { t } = useLanguage();
  if (!note) return null;
  return (
    <p className="mt-3 rounded-md bg-orange-50 px-3 py-2 text-sm text-orange-900">
      <span className="font-semibold">{t("admin.common.correctionNote")}:</span> {note}
    </p>
  );
}

/** One admission application card — the same fields in every list.
 *  The Approve/Reject buttons render only while the application is
 *  still pending; approved/rejected cards show no buttons. */
/** Editable fields of one online admission application (admin
 *  edit, owner 2026-12-11). Email is deliberately NOT editable:
 *  it is the student's login email, and changing only this copy
 *  would break their login. */
type AdmissionEditFields = {
  name: string;
  mobile: string;
  district: string;
  device: string;
  payment_method: string;
  sender_number: string;
  trx_id: string;
  confirmed: boolean;
};

function AdmissionApplicationCard({
  a,
  reviewingId,
  onReview,
  onSendBack,
  onPrint,
  onDownloadPdf,
  pdfBusyId,
  onSaveEdit,
  onReverseApproval,
  onDelete,
  actionBusyId,
}: {
  a: AdmissionApplication;
  reviewingId: string | null;
  onReview: (id: string, status: "approved" | "rejected") => void;
  onSendBack: (id: string, note: string) => void;
  onPrint: (a: AdmissionApplication) => void;
  onDownloadPdf: (a: AdmissionApplication) => void;
  pdfBusyId: string | null;
  onSaveEdit: (id: string, fields: AdmissionEditFields) => Promise<{ ok: boolean; message?: string }>;
  onReverseApproval: (a: AdmissionApplication) => void;
  onDelete: (a: AdmissionApplication) => void;
  actionBusyId: string | null;
}) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState<AdmissionEditFields>({
    name: a.name, mobile: a.mobile, district: a.district, device: a.device,
    payment_method: a.payment_method, sender_number: a.sender_number,
    trx_id: a.trx_id, confirmed: a.confirmed,
  });
  const [editBusy, setEditBusy] = useState(false);
  const [editMessage, setEditMessage] = useState("");
  const openEdit = () => {
    setEdit({
      name: a.name, mobile: a.mobile, district: a.district, device: a.device,
      payment_method: a.payment_method, sender_number: a.sender_number,
      trx_id: a.trx_id, confirmed: a.confirmed,
    });
    setEditMessage("");
    setEditing((v) => !v);
  };
  const editField = (label: string, key: keyof AdmissionEditFields) => (
    <label className="block">
      <span className="text-sm font-semibold text-navy">{label}</span>
      <input
        type="text"
        value={String(edit[key])}
        onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
        aria-label={label}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
      />
    </label>
  );
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-navy">{a.name}</p>
          <p className="mt-1 text-sm text-slate-600">{t("admin.common.submitted")} {new Date(a.submitted_at).toLocaleString("en-GB")}</p>
        </div>
        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${a.status === "approved" ? "bg-green-100 text-green-800" : a.status === "rejected" ? "bg-red-100 text-red-800" : a.status === "sent_back" ? "bg-orange-100 text-orange-800" : "bg-yellow-100 text-yellow-800"}`}>
          {a.status === "approved" ? t("admin.common.approved") : a.status === "rejected" ? t("admin.common.rejected") : a.status === "sent_back" ? t("admin.common.sentBack") : t("admin.common.pending")}
        </span>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.mobile")}</dt><dd className="text-navy">{a.mobile}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.email")}</dt><dd className="text-navy">{a.email || "—"}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.login")}</dt><dd className="text-navy">{a.student_user_id ? t("admin.admission.loginSet") : t("admin.admission.loginNotSet")}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.district")}</dt><dd className="text-navy">{a.district}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.device")}</dt><dd className="text-navy">{a.device}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.paymentMethod")}</dt><dd className="text-navy">{a.payment_method}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.senderNumber")}</dt><dd className="text-navy">{a.sender_number}</dd></div>
        <div><dt className="font-semibold text-slate-500">TrxID</dt><dd className="text-navy">{a.trx_id}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.confirmation")}</dt><dd className="text-navy">{a.confirmed ? t("admin.admission.confirmed") : t("admin.admission.notConfirmed")}</dd></div>
      </dl>
      {a.reviewed_at && (
        <p className="mt-3 text-xs text-slate-500">{t("admin.common.reviewed")} {new Date(a.reviewed_at).toLocaleString("en-GB")}</p>
      )}
      {a.status === "sent_back" && <CorrectionNoteLine note={a.correction_note} />}
      {editing && (
        <div className="mt-4 rounded-xl border-2 border-navy bg-bg p-4">
          <h4 className="text-base font-bold text-navy">{t("admin.admission.editTitle")}</h4>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {editField(t("admin.edit.nameLabel"), "name")}
            {editField(t("admin.admission.mobile"), "mobile")}
            {editField(t("admin.admission.district"), "district")}
            {editField(t("admin.admission.device"), "device")}
            {editField(t("admin.admission.paymentMethod"), "payment_method")}
            {editField(t("admin.admission.senderNumber"), "sender_number")}
            {editField("TrxID", "trx_id")}
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold text-navy">
              <input
                type="checkbox"
                checked={edit.confirmed}
                onChange={(e) => setEdit({ ...edit, confirmed: e.target.checked })}
                className="h-5 w-5"
              />
              {t("admin.admission.confirmation")}
            </label>
          </div>
          <p className="mt-3 text-xs text-slate-500">{t("admin.admission.emailNote")}</p>
          {editMessage && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{editMessage}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={editBusy}
              onClick={async () => {
                if (!edit.name.trim() || !edit.mobile.trim()) {
                  setEditMessage(t("admin.edit.nameRequired"));
                  return;
                }
                setEditBusy(true);
                setEditMessage("");
                const result = await onSaveEdit(a.id, {
                  name: edit.name.trim(), mobile: edit.mobile.trim(),
                  district: edit.district.trim(), device: edit.device.trim(),
                  payment_method: edit.payment_method.trim(),
                  sender_number: edit.sender_number.trim(),
                  trx_id: edit.trx_id.trim(), confirmed: edit.confirmed,
                });
                setEditBusy(false);
                if (result.ok) setEditing(false);
                else setEditMessage(result.message || "");
              }}
              className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
            >
              {editBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => onPrint(a)} disabled={pdfBusyId !== null} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:opacity-50">
          {t("admin.common.print")}
        </button>
        <button type="button" onClick={() => onDownloadPdf(a)} disabled={pdfBusyId !== null} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:opacity-50">
          {pdfBusyId === a.id ? t("admin.common.generatingPdf") : t("admin.common.pdf")}
        </button>
        <button type="button" onClick={openEdit} aria-expanded={editing} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-semibold text-navy hover:bg-slate-50">
          {t("admin.edit.edit")}
        </button>
        {a.status === "pending" && (
          <>
            <button type="button" disabled={reviewingId === a.id} onClick={() => onReview(a.id, "approved")} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {reviewingId === a.id ? t("admin.common.saving") : t("admin.common.approve")}
            </button>
            <button type="button" disabled={reviewingId === a.id} onClick={() => onReview(a.id, "rejected")} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              {reviewingId === a.id ? t("admin.common.saving") : t("admin.common.reject")}
            </button>
            <SendBackBox busy={reviewingId === a.id} onSendBack={(note) => onSendBack(a.id, note)} />
          </>
        )}
        {a.status === "approved" && (
          <button type="button" disabled={actionBusyId === a.id} onClick={() => onReverseApproval(a)} className="rounded-lg border border-amber-400 bg-amber-50 px-5 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50">
            {actionBusyId === a.id ? t("admin.common.saving") : t("admin.admission.reverseApproval")}
          </button>
        )}
        <button type="button" disabled={actionBusyId === a.id} onClick={() => onDelete(a)} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
          {actionBusyId === a.id ? t("admin.common.deleting") : t("common.delete")}
        </button>
      </div>
    </article>
  );
}

/** One offline admission application (public.offline_admission_applications).
 * Rows come from the self-service form at /offline-admission, filled in
 * by the students themselves (owner, voice call 2026-12-08 ~18:19) —
 * photo + drawn/uploaded signature travel with the application as
 * data URLs, so the admin shows them directly, no signed URL needed.
 * The owner approves or rejects each one here. Approval = admission
 * OK — no email, no notification, no other side effect. */
type OfflineAdmissionApplication = {
  id: string;
  application_date: string;
  name: string;
  father_name: string;
  mother_name: string;
  dob_words: string;
  address: string;
  education: string | null;
  mobile: string;
  email: string | null;
  photo_data: string;
  signature_data: string;
  /** Guardian signature (owner, voice call 2026-12-09 ~19:13):
   *  collected on the public form; null when the guardian was not
   *  present. Shown on the card + print sheet page 3. */
  guardian_signature_data: string | null;
  declaration: boolean;
  status: "pending" | "approved" | "rejected" | "sent_back";
  /** Send Back note (owner, 2026-12-11): what the mistake is,
   *  shown to the student. Null unless sent back with a note. */
  correction_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  created_at: string;
  /** Admin-only office-use fields (supabase-office-fields.sql,
   *  owner, voice call 2026-12-09 ~15:42): null until the admin
   *  fills + saves them in the card below. */
  office_serial_no: string | null;
  office_receiver_signature: string | null;
  office_date: string | null;
  /** Payment (supabase-offline-payment.sql, owner, voice call
   *  2026-12-09 ~19:03): the student's choice from the form's
   *  payment box. 'bkash' or 'cash'; sender mobile + TrxID only
   *  for bKash (null for Cash); amount in taka. Null on rows
   *  submitted before the payment box existed. */
  payment_method: "bkash" | "cash" | null;
  payment_mobile: string | null;
  payment_trxid: string | null;
  payment_amount: number | null;
  /** Session (owner, voice call 2026-12-10 ~14:20): the student's
   *  chosen months + year (e.g. January – June 2027). Stored as
   *  English month names + year. Null on rows submitted before
   *  the session picker existed. */
  session_from_month: string | null;
  session_to_month: string | null;
  session_year: number | null;
  /** Login account (owner, voice call 2026-12-10 ~12:59): set when
   *  the approved student sets a password in the status area on
   *  /offline-admission. Null before that. */
  student_user_id: string | null;
};

/** One offline admission application card — the same fields in every
 *  list. The photo and signature show as thumbnails. The
 *  Approve/Reject buttons render only while the application is still
 *  pending; approved/rejected cards show no buttons. */
/** Editable fields of one offline admission application (admin
 *  edit, owner 2026-12-11). Email is deliberately NOT editable:
 *  it is the student's login email. Photo/signatures and the
 *  admin-only office fields keep their own controls. */
type OfflineAdmissionEditFields = {
  application_date: string;
  name: string;
  father_name: string;
  mother_name: string;
  dob_words: string;
  address: string;
  education: string;
  mobile: string;
  payment_method: string;
  payment_mobile: string;
  payment_trxid: string;
  payment_amount: string;
  session_from_month: string;
  session_to_month: string;
  session_year: string;
};

function OfflineAdmissionApplicationCard({
  a,
  reviewingId,
  onReview,
  onSendBack,
  onPrint,
  onDownloadPdf,
  pdfBusyId,
  onSaveOffice,
  onSaveEdit,
  onReverseApproval,
  onDelete,
  actionBusyId,
}: {
  a: OfflineAdmissionApplication;
  reviewingId: string | null;
  onReview: (id: string, status: "approved" | "rejected") => void;
  onSendBack: (id: string, note: string) => void;
  onPrint: (a: OfflineAdmissionApplication) => void;
  onDownloadPdf: (a: OfflineAdmissionApplication) => void;
  pdfBusyId: string | null;
  onSaveOffice: (
    id: string,
    fields: { office_serial_no: string; office_receiver_signature: string; office_date: string },
  ) => Promise<{ ok: boolean; message?: string }>;
  onSaveEdit: (id: string, fields: OfflineAdmissionEditFields) => Promise<{ ok: boolean; message?: string }>;
  onReverseApproval: (a: OfflineAdmissionApplication) => void;
  onDelete: (a: OfflineAdmissionApplication) => void;
  actionBusyId: string | null;
}) {
  const { t } = useLanguage();
  // Office fields are editable here (owner, voice call 2026-12-09
  // ~15:42): the inputs start from the saved values and the Save
  // button writes them into this student's record.
  const [officeSerial, setOfficeSerial] = useState(a.office_serial_no ?? "");
  const [officeSignature, setOfficeSignature] = useState(a.office_receiver_signature ?? "");
  const [officeDate, setOfficeDate] = useState(a.office_date ?? "");
  const [officeSaving, setOfficeSaving] = useState(false);
  const [officeMessage, setOfficeMessage] = useState("");
  // Student-record edit (owner, 2026-12-11): same one-click
  // open/close as every other box; fields start from the saved
  // record each time the box opens.
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState<OfflineAdmissionEditFields>({
    application_date: a.application_date, name: a.name,
    father_name: a.father_name, mother_name: a.mother_name,
    dob_words: a.dob_words, address: a.address,
    education: a.education ?? "", mobile: a.mobile,
    payment_method: a.payment_method ?? "",
    payment_mobile: a.payment_mobile ?? "",
    payment_trxid: a.payment_trxid ?? "",
    payment_amount: a.payment_amount != null ? String(a.payment_amount) : "",
    session_from_month: a.session_from_month ?? "",
    session_to_month: a.session_to_month ?? "",
    session_year: a.session_year != null ? String(a.session_year) : "",
  });
  const [editBusy, setEditBusy] = useState(false);
  const [editMessage, setEditMessage] = useState("");
  const openEdit = () => {
    setEdit({
      application_date: a.application_date, name: a.name,
      father_name: a.father_name, mother_name: a.mother_name,
      dob_words: a.dob_words, address: a.address,
      education: a.education ?? "", mobile: a.mobile,
      payment_method: a.payment_method ?? "",
      payment_mobile: a.payment_mobile ?? "",
      payment_trxid: a.payment_trxid ?? "",
      payment_amount: a.payment_amount != null ? String(a.payment_amount) : "",
      session_from_month: a.session_from_month ?? "",
      session_to_month: a.session_to_month ?? "",
      session_year: a.session_year != null ? String(a.session_year) : "",
    });
    setEditMessage("");
    setEditing((v) => !v);
  };
  const editField = (label: string, key: keyof OfflineAdmissionEditFields) => (
    <label className="block">
      <span className="text-sm font-semibold text-navy">{label}</span>
      <input
        type="text"
        value={edit[key]}
        onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
        aria-label={label}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
      />
    </label>
  );
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.photo_data} alt={a.name} className="h-24 w-20 shrink-0 rounded-lg border border-slate-300 object-cover" />
          <div>
            <p className="font-semibold text-navy">{a.name}</p>
            <p className="mt-1 text-sm text-slate-600">{t("admin.common.submitted")} {new Date(a.submitted_at).toLocaleString("en-GB")}</p>
            <p className="mt-1 text-sm text-slate-600">{t("admin.offlineAdmission.applicationDate")}: {a.application_date}</p>
          </div>
        </div>
        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${a.status === "approved" ? "bg-green-100 text-green-800" : a.status === "rejected" ? "bg-red-100 text-red-800" : a.status === "sent_back" ? "bg-orange-100 text-orange-800" : "bg-yellow-100 text-yellow-800"}`}>
          {a.status === "approved" ? t("admin.common.approved") : a.status === "rejected" ? t("admin.common.rejected") : a.status === "sent_back" ? t("admin.common.sentBack") : t("admin.common.pending")}
        </span>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.father")}</dt><dd className="text-navy">{a.father_name}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.mother")}</dt><dd className="text-navy">{a.mother_name}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.dob")}</dt><dd className="text-navy">{a.dob_words}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.address")}</dt><dd className="text-navy">{a.address}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.education")}</dt><dd className="text-navy">{a.education || "—"}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.mobile")}</dt><dd className="text-navy">{a.mobile}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.email")}</dt><dd className="text-navy">{a.email || "—"}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.admission.login")}</dt><dd className="text-navy">{a.student_user_id ? t("admin.admission.loginSet") : t("admin.admission.loginNotSet")}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.paymentMethod")}</dt><dd className="text-navy">{a.payment_method === "bkash" ? "বিকাশ" : a.payment_method === "cash" ? "ক্যাশ" : "—"}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.paymentAmount")}</dt><dd className="text-navy">{a.payment_amount != null ? formatTaka(String(a.payment_amount)) : "—"}</dd></div>
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.session")}</dt><dd className="text-navy">{a.session_from_month && a.session_to_month && a.session_year ? `${a.session_from_month} – ${a.session_to_month} ${a.session_year}` : "—"}</dd></div>
        {a.payment_method === "bkash" && (
          <>
            <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.paymentMobile")}</dt><dd className="text-navy">{a.payment_mobile || "—"}</dd></div>
            <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.paymentTrxid")}</dt><dd className="text-navy">{a.payment_trxid || "—"}</dd></div>
          </>
        )}
        <div><dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.declaration")}</dt><dd className="text-navy">{a.declaration ? t("admin.admission.confirmed") : t("admin.admission.notConfirmed")}</dd></div>
        <div>
          <dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.signature")}</dt>
          <dd className="mt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.signature_data} alt={t("admin.offlineAdmission.signature")} className="h-16 w-auto rounded-lg border border-slate-300 bg-white object-contain" />
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-500">{t("admin.offlineAdmission.guardianSignature")}</dt>
          <dd className="mt-1">
            {a.guardian_signature_data ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={a.guardian_signature_data} alt={t("admin.offlineAdmission.guardianSignature")} className="h-16 w-auto rounded-lg border border-slate-300 bg-white object-contain" />
            ) : (
              <span className="text-navy">—</span>
            )}
          </dd>
        </div>
      </dl>
      {/* Admin-only office section (owner, voice call 2026-12-09):
          the fee term and the office-use fields moved here from the
          student's 3-page form — students never see them. The 3
          office fields are EDITABLE + SAVED (owner, voice call
          2026-12-09 ~15:42): the Save button writes them into this
          student's record (supabase-office-fields.sql), and the
          admin Print/PDF shows the saved values. Hardcoded Bengali,
          like the paper form — deliberately not i18n. */}
      <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
        <p className="text-sm font-bold text-navy">
          অফিস কর্তৃক পূরণীয়
          <span className="ml-2 rounded bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">শুধু অ্যাডমিন</span>
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          <span className="font-semibold">শর্ত ১:</span> {FEE_TERM}
        </p>
        <div className="mt-3 space-y-3 text-sm text-slate-700">
          <label className="flex items-end gap-2">
            <span className="shrink-0 font-semibold">ভর্তি ক্রমিক নং:</span>
            <input
              type="text"
              value={officeSerial}
              onChange={(e) => setOfficeSerial(e.target.value)}
              placeholder="—"
              aria-label="ভর্তি ক্রমিক নং"
              className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-navy"
            />
          </label>
          <div className="flex flex-wrap items-end gap-6">
            <label className="flex min-w-0 flex-1 items-end gap-2">
              <span className="shrink-0 font-semibold">গ্রহণকারীর স্বাক্ষর :</span>
              <input
                type="text"
                value={officeSignature}
                onChange={(e) => setOfficeSignature(e.target.value)}
                placeholder="—"
                aria-label="গ্রহণকারীর স্বাক্ষর"
                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-navy"
              />
            </label>
            <label className="flex w-[180px] shrink-0 items-end gap-2">
              <span className="shrink-0 font-semibold">তারিখ :</span>
              <input
                type="date"
                value={officeDate}
                onChange={(e) => setOfficeDate(e.target.value)}
                aria-label="তারিখ"
                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-navy"
              />
            </label>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              disabled={officeSaving}
              onClick={async () => {
                setOfficeSaving(true);
                setOfficeMessage("");
                const result = await onSaveOffice(a.id, {
                  office_serial_no: officeSerial,
                  office_receiver_signature: officeSignature,
                  office_date: officeDate,
                });
                setOfficeSaving(false);
                setOfficeMessage(result.ok ? "সংরক্ষিত ✓" : result.message || "সংরক্ষণ হয়নি");
              }}
              className="rounded-lg bg-navy px-4 py-1.5 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
            >
              {officeSaving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
            </button>
            {officeMessage && <span className="text-sm font-semibold text-navy">{officeMessage}</span>}
          </div>
        </div>
      </div>
      {a.reviewed_at && (
        <p className="mt-3 text-xs text-slate-500">{t("admin.common.reviewed")} {new Date(a.reviewed_at).toLocaleString("en-GB")}</p>
      )}
      {a.status === "sent_back" && <CorrectionNoteLine note={a.correction_note} />}
      {editing && (
        <div className="mt-4 rounded-xl border-2 border-navy bg-bg p-4">
          <h4 className="text-base font-bold text-navy">{t("admin.admission.editTitle")}</h4>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {editField(t("admin.edit.nameLabel"), "name")}
            {editField(t("admin.offlineAdmission.mobile"), "mobile")}
            {editField(t("admin.offlineAdmission.father"), "father_name")}
            {editField(t("admin.offlineAdmission.mother"), "mother_name")}
            {editField(t("admin.offlineAdmission.dob"), "dob_words")}
            {editField(t("admin.offlineAdmission.education"), "education")}
            {editField(t("admin.offlineAdmission.address"), "address")}
            {editField(t("admin.offlineAdmission.applicationDate"), "application_date")}
            <label className="block">
              <span className="text-sm font-semibold text-navy">{t("admin.offlineAdmission.paymentMethod")}</span>
              <select
                value={edit.payment_method}
                onChange={(e) => setEdit({ ...edit, payment_method: e.target.value })}
                aria-label={t("admin.offlineAdmission.paymentMethod")}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="">—</option>
                <option value="bkash">বিকাশ</option>
                <option value="cash">ক্যাশ</option>
              </select>
            </label>
            {editField(t("admin.offlineAdmission.paymentAmount"), "payment_amount")}
            {editField(t("admin.offlineAdmission.paymentMobile"), "payment_mobile")}
            {editField(t("admin.offlineAdmission.paymentTrxid"), "payment_trxid")}
            {editField(t("admin.offlineAdmission.sessionFrom"), "session_from_month")}
            {editField(t("admin.offlineAdmission.sessionTo"), "session_to_month")}
            {editField(t("admin.offlineAdmission.sessionYear"), "session_year")}
          </div>
          <p className="mt-3 text-xs text-slate-500">{t("admin.admission.emailNote")}</p>
          {editMessage && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{editMessage}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={editBusy}
              onClick={async () => {
                if (!edit.name.trim() || !edit.mobile.trim()) {
                  setEditMessage(t("admin.edit.nameRequired"));
                  return;
                }
                setEditBusy(true);
                setEditMessage("");
                const result = await onSaveEdit(a.id, edit);
                setEditBusy(false);
                if (result.ok) setEditing(false);
                else setEditMessage(result.message || "");
              }}
              className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
            >
              {editBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => onPrint(a)} disabled={pdfBusyId !== null} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:opacity-50">
          {t("admin.common.print")}
        </button>
        <button type="button" onClick={() => onDownloadPdf(a)} disabled={pdfBusyId !== null} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:opacity-50">
          {pdfBusyId === a.id ? t("admin.common.generatingPdf") : t("admin.common.pdf")}
        </button>
        <button type="button" onClick={openEdit} aria-expanded={editing} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-semibold text-navy hover:bg-slate-50">
          {t("admin.edit.edit")}
        </button>
        {a.status === "pending" && (
          <>
            <button type="button" disabled={reviewingId === a.id} onClick={() => onReview(a.id, "approved")} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
              {reviewingId === a.id ? t("admin.common.saving") : t("admin.common.approve")}
            </button>
            <button type="button" disabled={reviewingId === a.id} onClick={() => onReview(a.id, "rejected")} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              {reviewingId === a.id ? t("admin.common.saving") : t("admin.common.reject")}
            </button>
            <SendBackBox busy={reviewingId === a.id} onSendBack={(note) => onSendBack(a.id, note)} />
          </>
        )}
        {a.status === "approved" && (
          <button type="button" disabled={actionBusyId === a.id} onClick={() => onReverseApproval(a)} className="rounded-lg border border-amber-400 bg-amber-50 px-5 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50">
            {actionBusyId === a.id ? t("admin.common.saving") : t("admin.admission.reverseApproval")}
          </button>
        )}
        <button type="button" disabled={actionBusyId === a.id} onClick={() => onDelete(a)} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
          {actionBusyId === a.id ? t("admin.common.deleting") : t("common.delete")}
        </button>
      </div>
    </article>
  );
}

/** One student's filled admission form, chosen for printing (owner,
 *  voice call 2026-12-08 ~20:20): the owner prints any student's
 *  form whenever he wishes — a Print button on each application
 *  card sets this; the print sheet renders and window.print()
 *  opens; afterprint clears it again. Null = nothing printing. */
type PrintTarget =
  | { kind: "online"; a: AdmissionApplication }
  | { kind: "offline"; a: OfflineAdmissionApplication };

/** The clean print sheet for one student's filled admission form
 *  (owner, voice call 2026-12-08 ~20:20): Team IT Center logo +
 *  name header like the paper PDF form, the student's photo at the
 *  top-right (offline only), all the application's fields in order,
 *  and the signature (offline only). Rendered off-screen; the
 *  @media print rules at the end of this page show only this sheet
 *  when printing. */
function AdmissionPrintSheet({ target }: { target: PrintTarget }) {
  const { t } = useLanguage();
  const statusText =
    target.a.status === "approved"
      ? t("admin.common.approved")
      : target.a.status === "rejected"
        ? t("admin.common.rejected")
        : target.a.status === "sent_back"
          ? t("admin.common.sentBack")
          : t("admin.common.pending");
  const rows: { label: string; value: string }[] = [];
  if (target.kind === "offline") {
    const a = target.a;
    rows.push(
      { label: t("admin.offlineAdmission.applicationDate"), value: a.application_date },
      { label: t("admin.admission.studentInfoName"), value: a.name },
      { label: t("admin.offlineAdmission.father"), value: a.father_name },
      { label: t("admin.offlineAdmission.mother"), value: a.mother_name },
      { label: t("admin.offlineAdmission.dob"), value: a.dob_words },
      { label: t("admin.offlineAdmission.address"), value: a.address },
      { label: t("admin.offlineAdmission.education"), value: a.education || "—" },
      { label: t("admin.offlineAdmission.mobile"), value: a.mobile },
      { label: t("admin.offlineAdmission.email"), value: a.email || "—" },
      { label: t("admin.offlineAdmission.declaration"), value: a.declaration ? t("admin.admission.confirmed") : t("admin.admission.notConfirmed") },
      { label: t("admin.common.submitted"), value: new Date(a.submitted_at).toLocaleString("en-GB") },
      ...(a.reviewed_at ? [{ label: t("admin.common.reviewed"), value: new Date(a.reviewed_at).toLocaleString("en-GB") }] : []),
      { label: t("admin.common.status"), value: statusText },
    );
  } else {
    const a = target.a;
    rows.push(
      { label: t("admin.admission.studentInfoName"), value: a.name },
      { label: t("admin.admission.mobile"), value: a.mobile },
      { label: t("admin.admission.email"), value: a.email || "—" },
      { label: t("admin.admission.district"), value: a.district },
      { label: t("admin.admission.device"), value: a.device },
      { label: t("admin.admission.paymentMethod"), value: a.payment_method },
      { label: t("admin.admission.senderNumber"), value: a.sender_number },
      { label: "TrxID", value: a.trx_id },
      { label: t("admin.admission.confirmation"), value: a.confirmed ? t("admin.admission.confirmed") : t("admin.admission.notConfirmed") },
      { label: t("admin.common.submitted"), value: new Date(a.submitted_at).toLocaleString("en-GB") },
      ...(a.reviewed_at ? [{ label: t("admin.common.reviewed"), value: new Date(a.reviewed_at).toLocaleString("en-GB") }] : []),
      { label: t("admin.common.status"), value: statusText },
    );
  }
  return (
    <div className="bg-white p-6 text-black">
      <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/team-it-centre-logo.webp" alt="Team IT Center" className="h-16 w-16 shrink-0 rounded-full object-cover" />
          <div>
            <p className="text-2xl font-bold">Team IT Center</p>
            <p className="mt-1 text-sm font-semibold">
              {target.kind === "offline" ? t("offlineAdmission.courseTitle") : t("admin.admission.studentInfoCourseName")}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {t("offlineAdmission.address")} · 01618-422240 · teamitcenter26@gmail.com
            </p>
          </div>
        </div>
        {target.kind === "offline" && (
          <div className="shrink-0 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={target.a.photo_data} alt={target.a.name} className="h-32 w-28 rounded border border-slate-400 object-cover" />
            <p className="mt-1 text-xs text-slate-600">{t("admin.offlineAdmission.photo")}</p>
          </div>
        )}
      </div>
      <h2 className="mt-4 text-center text-lg font-bold">
        {target.kind === "offline" ? t("admin.tabs.offlineAdmission") : t("admin.tabs.admission")}
      </h2>
      <dl className="mt-4">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-4 border-b border-slate-200 py-2 text-sm">
            <dt className="font-semibold text-slate-600">{r.label}</dt>
            <dd className="text-right">{r.value}</dd>
          </div>
        ))}
      </dl>
      {target.kind === "offline" && (
        <div className="mt-6">
          <p className="text-sm font-semibold text-slate-600">{t("admin.offlineAdmission.signature")}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={target.a.signature_data} alt={t("admin.offlineAdmission.signature")} className="mt-2 h-16 w-auto border border-slate-300 bg-white object-contain" />
        </div>
      )}
    </div>
  );
}

/**
 * Admin dashboard (owner only).
 * Only teamitcenter26@gmail.com may open this page; anyone else sees
 * a plain "not allowed" page. Shows contributor + payment stats,
 * the contributors table and the latest payments. Approval itself
 * still happens on /admin/payments — this page never changes data.
 * Needs the "Owner can view all profiles" SELECT policy from
 * supabase-admin.sql, otherwise the contributor list comes back
 * empty (RLS hides other users' rows).
 */
export default function AdminDashboardPage() {
  const { t } = useLanguage();
  const [state, setState] = useState<"loading" | "denied" | "ready">("loading");
  const [profiles, setProfiles] = useState<DashboardProfile[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");
  const [setupMissing, setSetupMissing] = useState(false);
  // Scripts uploaded from here (public.scripts, site-wide). Vector and
  // Photoshop are two fully separate interfaces inside this section
  // (owner, 2026-12-03): the open view fixes the category
  // (public.scripts.category), so the two are never shown together.
  const [scripts, setScripts] = useState<Script[]>([]);
  const [scriptsMissing, setScriptsMissing] = useState(false);
  // Contact form messages (public.contact_messages) — newest first.
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [contactMessagesMissing, setContactMessagesMissing] = useState(false);
  // Admission applications (public.admission_applications) — newest first.
  const [applications, setApplications] = useState<AdmissionApplication[]>([]);
  const [applicationsMissing, setApplicationsMissing] = useState(false);
  const [applicationsError, setApplicationsError] = useState("");
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  // Offline admission applications
  // (public.offline_admission_applications) — newest first. Fully
  // separate from the online applications above: own state, own list,
  // own review handler.
  const [offlineApplications, setOfflineApplications] = useState<OfflineAdmissionApplication[]>([]);
  const [offlineApplicationsMissing, setOfflineApplicationsMissing] = useState(false);
  const [offlineApplicationsError, setOfflineApplicationsError] = useState("");
  const [offlineReviewingId, setOfflineReviewingId] = useState<string | null>(null);
  // Print one student's filled admission form (owner, voice call
  // 2026-12-08 ~20:20): a Print button on each application card
  // sets the target; the effect opens the print dialog once the
  // sheet has rendered, and afterprint clears the target again.
  const [printTarget, setPrintTarget] = useState<PrintTarget | null>(null);
  useEffect(() => {
    if (!printTarget) return;
    const clear = () => setPrintTarget(null);
    window.addEventListener("afterprint", clear);
    const id = window.setTimeout(() => window.print(), 100);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("afterprint", clear);
    };
  }, [printTarget]);
  // Download one student's filled admission form as a PDF file
  // (owner, voice call 2026-12-08 ~20:26): a PDF button beside Print
  // on each application card sets the target; the effect renders the
  // same clean sheet to a canvas and saves it as an A4 PDF named
  // after the student. The sheet is moved on-screen for the capture
  // (html2canvas cannot read an off-screen element reliably) and
  // moved back afterwards. While a PDF is being made, the Print and
  // PDF buttons on every card are disabled so the sheet cannot be
  // switched to another student mid-capture.
  const [pdfTarget, setPdfTarget] = useState<PrintTarget | null>(null);
  const printSheetRef = useRef<HTMLDivElement | null>(null);
  const pdfBusyId = pdfTarget ? pdfTarget.a.id : null;
  // The one sheet rendered off-screen serves both actions: Print
  // (printTarget) and PDF download (pdfTarget); print wins if both
  // are ever set at once.
  const sheetTarget = printTarget ?? pdfTarget;
  useEffect(() => {
    if (!pdfTarget) return;
    let cancelled = false;
    const run = async () => {
      const el = printSheetRef.current;
      if (!el) return;
      const prev = { position: el.style.position, left: el.style.left, top: el.style.top, zIndex: el.style.zIndex };
      el.style.position = "fixed";
      el.style.left = "0";
      el.style.top = "0";
      el.style.zIndex = "9999";
      try {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const { default: html2canvas } = await import("html2canvas");
        const { jsPDF } = await import("jspdf");
        if (cancelled) return;
        // Offline: the sheet is exactly 3 fixed Letter pages matching
        // the owner's paper form (3-page-2.pdf) — capture each page
        // on its own so the download is exactly 3 Letter pages, no
        // slicing. Online keeps the old A4 slicing below.
        if (pdfTarget.kind === "offline") {
          const pages = Array.from(el.querySelectorAll<HTMLElement>("[data-print-page]"));
          const pdf = new jsPDF({ unit: "pt", format: "letter", orientation: "portrait" });
          for (let i = 0; i < pages.length; i++) {
            const canvas = await html2canvas(pages[i], { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
            if (cancelled) return;
            if (i > 0) pdf.addPage("letter", "portrait");
            pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 612, 792);
          }
          pdf.save(`admission-form-${sanitizeFileName(pdfTarget.a.name)}.pdf`);
          return;
        }
        const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
        if (cancelled) return;
        const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
        const pageWidth = 210;
        const pageHeight = 297;
        const margin = 10;
        const imgWidth = pageWidth - margin * 2;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        const img = canvas.toDataURL("image/jpeg", 0.95);
        let heightLeft = imgHeight;
        let position = margin;
        pdf.addImage(img, "JPEG", margin, position, imgWidth, imgHeight);
        heightLeft -= pageHeight - margin * 2;
        while (heightLeft > 0) {
          position = margin - (imgHeight - heightLeft);
          pdf.addPage();
          pdf.addImage(img, "JPEG", margin, position, imgWidth, imgHeight);
          heightLeft -= pageHeight - margin * 2;
        }
        pdf.save(`admission-form-${sanitizeFileName(pdfTarget.a.name)}.pdf`);
      } catch (err) {
        console.error("Failed to generate admission form PDF", err);
      } finally {
        el.style.position = prev.position;
        el.style.left = prev.left;
        el.style.top = prev.top;
        el.style.zIndex = prev.zIndex;
        if (!cancelled) setPdfTarget(null);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [pdfTarget]);
  // Admission page text (owner, 2026-12-06 ~15:03): the two date lines
  // on the public /admission page — "ভর্তি চলবে" and "ক্লাস শুরু" —
  // editable here, stored in app_config, read by the public pages.
  const [admissionTextDates, setAdmissionTextDates] = useState(ADMISSION_DATES_DEFAULT);
  const [admissionTextClassStart, setAdmissionTextClassStart] = useState(ADMISSION_CLASS_START_DEFAULT);
  const [admissionTextBusy, setAdmissionTextBusy] = useState(false);
  const [admissionTextMessage, setAdmissionTextMessage] = useState("");
  const [admissionTextSeedMissing, setAdmissionTextSeedMissing] = useState(false);
  // CSVGen Pro link (owner, 2026-12-09 ~16:10): the name + link in
  // the box on the public /about page — editable here, stored in
  // app_config, read by the About page. Same pattern as the
  // admission text above.
  const [csvgenName, setCsvgenName] = useState(CSVGEN_NAME_DEFAULT);
  const [csvgenLink, setCsvgenLinkField] = useState(CSVGEN_LINK_DEFAULT);
  const [csvgenBusy, setCsvgenBusy] = useState(false);
  const [csvgenMessage, setCsvgenMessage] = useState("");
  const [csvgenSeedMissing, setCsvgenSeedMissing] = useState(false);
  // Pricing system toggle (owner, 2026-12-12): OFF (default) =
  // Studio tools free with ads, pricing hidden; ON = plan system
  // back exactly as before. Stored in app_config, same pattern as
  // the CSVGen Pro link above.
  const [pricingOn, setPricingOn] = useState(false);
  const [pricingBusy, setPricingBusy] = useState(false);
  const [pricingMessage, setPricingMessage] = useState("");
  const [pricingSeedMissing, setPricingSeedMissing] = useState(false);
  // Creator Studio show/hide switch (owner, voice call 2026-12-12
  // ~12:41): OPEN (default) = Studio visible exactly as now;
  // HIDDEN = the whole Studio disappears for customers in one
  // click (owner still sees it). Stored in app_config, same
  // pattern as the pricing toggle above; independent of it.
  const [studioOn, setStudioOn] = useState(true);
  const [studioBusy, setStudioBusy] = useState(false);
  const [studioMessage, setStudioMessage] = useState("");
  const [studioSeedMissing, setStudioSeedMissing] = useState(false);
  // Per-section Creator Studio switches (owner, voice call
  // 2026-12-12 ~13:04): one toggle per Studio section under the
  // master switch, so he can hide/show them one by one.
  const [sectionToggles, setSectionToggles] = useState<Record<string, StudioToggleState>>({});
  const [sectionBusySlug, setSectionBusySlug] = useState<string | null>(null);
  const [sectionMessage, setSectionMessage] = useState("");
  const [sectionSeedMissing, setSectionSeedMissing] = useState(false);
  // Admin notifications (owner, voice call 2026-12-12 ~13:36):
  // new online/offline applications land here (database triggers)
  // so he knows immediately; shown on Overview + sidebar badges.
  const [adminNotifications, setAdminNotifications] = useState<AppNotification[]>([]);
  const [notificationsSetupMissing, setNotificationsSetupMissing] = useState(false);
  // Send Back notification result notice (student notified / could
  // not be), shown at the top of each admission tab.
  const [applicationsNotice, setApplicationsNotice] = useState("");
  const [offlineApplicationsNotice, setOfflineApplicationsNotice] = useState("");
  // Payoneer Sign Up header button (owner, 2026-12-09 ~18:54): the
  // name + referral link in the header button between All Stock
  // Market and CSVGen Pro — editable here, stored in app_config,
  // read by the Header. Same pattern as the CSVGen Pro link above.
  const [payoneerName, setPayoneerName] = useState(PAYONEER_NAME_DEFAULT);
  const [payoneerLink, setPayoneerLinkField] = useState(PAYONEER_LINK_DEFAULT);
  const [payoneerBusy, setPayoneerBusy] = useState(false);
  const [payoneerMessage, setPayoneerMessage] = useState("");
  const [payoneerSeedMissing, setPayoneerSeedMissing] = useState(false);
  // Offline admission payment settings (owner, 2026-12-09 ~19:03):
  // the bKash receiving number + amount the form's payment box
  // shows — editable here, stored in app_config, read by the form.
  const [offlineBkashNumber, setOfflineBkashNumber] = useState(OFFLINE_BKASH_NUMBER_DEFAULT);
  const [offlinePaymentAmount, setOfflinePaymentAmount] = useState(OFFLINE_PAYMENT_AMOUNT_DEFAULT);
  const [offlinePaymentBusy, setOfflinePaymentBusy] = useState(false);
  const [offlinePaymentMessage, setOfflinePaymentMessage] = useState("");
  const [offlinePaymentSeedMissing, setOfflinePaymentSeedMissing] = useState(false);
  // All Stock Market referral links (owner, 2026-12-09 ~16:19): the
  // list of marketplace referral links in the box on the public
  // /about page, next to the CSVGen Pro box — editable here,
  // stored in app_config, read by the About page. Same pattern as
  // the CSVGen Pro link above. No cap on the number of rows.
  const [stockLinks, setStockLinks] = useState<StockMarketLink[]>(STOCK_MARKET_LINKS_DEFAULT);
  const [stockLinksBusy, setStockLinksBusy] = useState(false);
  const [stockLinksMessage, setStockLinksMessage] = useState("");
  const [stockLinksSeedMissing, setStockLinksSeedMissing] = useState(false);
  const pendingApplications = applications.filter((a) => a.status === "pending").length;
  const pendingApplicationList = applications.filter((a) => a.status === "pending");
  const approvedApplicationList = applications.filter((a) => a.status === "approved");
  const rejectedApplicationList = applications.filter((a) => a.status === "rejected");
  const sentBackApplicationList = applications.filter((a) => a.status === "sent_back");
  const pendingOfflineApplications = offlineApplications.filter((a) => a.status === "pending").length;
  const pendingOfflineApplicationList = offlineApplications.filter((a) => a.status === "pending");
  const approvedOfflineApplicationList = offlineApplications.filter((a) => a.status === "approved");
  const rejectedOfflineApplicationList = offlineApplications.filter((a) => a.status === "rejected");
  const sentBackOfflineApplicationList = offlineApplications.filter((a) => a.status === "sent_back");
  // Paid classes (public.paid_classes / paid_class_videos /
  // class_payments, owner 2026-12-06) — the owner creates classes,
  // sets and changes their prices, adds videos (file upload or
  // YouTube link) and approves student bKash payments here.
  const [paidClasses, setPaidClasses] = useState<PaidClass[]>([]);
  const [paidClassVideos, setPaidClassVideos] = useState<PaidClassVideo[]>([]);
  const [classPayments, setClassPayments] = useState<ClassPayment[]>([]);
  const [paidClassesMissing, setPaidClassesMissing] = useState(false);
  const [paidClassesError, setPaidClassesError] = useState("");
  const [classBusy, setClassBusy] = useState(false);
  const [classSaved, setClassSaved] = useState("");
  const [newClassTitle, setNewClassTitle] = useState("");
  const [newClassPrice, setNewClassPrice] = useState("");
  const [newClassDescription, setNewClassDescription] = useState("");
  // Per-class price edit (owner, 2026-12-06 ~13:38): the price is
  // set at creation and can be changed here anytime.
  const [priceEditId, setPriceEditId] = useState<string | null>(null);
  const [priceEditValue, setPriceEditValue] = useState("");
  const [priceBusy, setPriceBusy] = useState(false);
  // Per-class video add form (upload OR YouTube link + description).
  const [videoClassId, setVideoClassId] = useState<string | null>(null);
  const [videoTitle, setVideoTitle] = useState("");
  const [videoDescription, setVideoDescription] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoFileName, setVideoFileName] = useState("");
  const [videoYouTubeUrl, setVideoYouTubeUrl] = useState("");
  const [videoBusy, setVideoBusy] = useState(false);
  // Paid-class video upload limit (owner, 2026-12-06 ~15:48): the free
  // Supabase Storage plan allows 50 MB per file, so a bigger file is
  // refused up front with a clear message instead of failing mid-upload.
  const MAX_VIDEO_UPLOAD_MB = 50;
  const MAX_VIDEO_UPLOAD_BYTES = MAX_VIDEO_UPLOAD_MB * 1024 * 1024;
  /** Shared file pick for both video drafts (create-class box /
   *  per-class form, and the quick-add picker): one size check,
   *  one message — never duplicated. */
  const pickVideoFileInto = (
    f: File | undefined | null,
    setFile: (file: File | null) => void,
    setFileName: (name: string) => void,
    currentTitle: string,
    setTitle: (title: string) => void,
  ) => {
    if (!f) return;
    if (f.size > MAX_VIDEO_UPLOAD_BYTES) {
      setFile(null);
      setFileName("");
      setPaidClassesError(
        `This video is ${(f.size / 1024 / 1024).toFixed(1)} MB — larger than the 50 MB upload limit. Upload it to YouTube as Unlisted and paste the link in Option 2 below instead.`
      );
      return;
    }
    setPaidClassesError("");
    setFile(f);
    setFileName(f.name);
    if (!currentTitle) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  };
  const pickVideoFile = (f: File | undefined | null) =>
    pickVideoFileInto(f, setVideoFile, setVideoFileName, videoTitle, setVideoTitle);
  const pickQuickVideoFile = (f: File | undefined | null) =>
    pickVideoFileInto(f, setQuickFile, setQuickFileName, quickTitle, setQuickTitle);
  // Quick add video (owner, 2026-12-06 ~15:51): he adds many videos
  // one after another — pick the class once, then add video after
  // video to it. Own draft state, so the quick form never fights the
  // create-class box or the per-class "+ Add video" form, which
  // share videoTitle / videoDescription / videoFile above.
  const [quickClassId, setQuickClassId] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickDescription, setQuickDescription] = useState("");
  const [quickFile, setQuickFile] = useState<File | null>(null);
  const [quickFileName, setQuickFileName] = useState("");
  const [quickYouTubeUrl, setQuickYouTubeUrl] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);
  // Per-video description edit (owner writes the description after
  // uploading/adding the video, 2026-12-06 ~13:34).
  const [videoDescEditId, setVideoDescEditId] = useState<string | null>(null);
  const [videoDescEditValue, setVideoDescEditValue] = useState("");
  const [videoDescBusy, setVideoDescBusy] = useState(false);
  const [deletingClassId, setDeletingClassId] = useState<string | null>(null);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [reviewingClassPaymentId, setReviewingClassPaymentId] = useState<string | null>(null);
  const pendingClassPayments = classPayments.filter((p) => p.status === "pending");
  const decidedClassPayments = classPayments.filter((p) => p.status !== "pending");
  // Certificates (public.certificates, owner 2026-12-06) — the owner
  // uploads a certificate file and types the student's registration
  // number with it; students download it from /certificate.
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [certificatesMissing, setCertificatesMissing] = useState(false);
  const [certificatesError, setCertificatesError] = useState("");
  const [certBusy, setCertBusy] = useState(false);
  const [certSaved, setCertSaved] = useState("");
  const [certRegNumber, setCertRegNumber] = useState("");
  const [certMobile, setCertMobile] = useState("");
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certFileName, setCertFileName] = useState("");
  const [deletingCertId, setDeletingCertId] = useState<string | null>(null);
  // ID cards (public.id_cards, owner 2026-12-08) — PDF only, never
  // JPG. The owner uploads an ID card PDF against the SAME
  // registration number as the student's certificate; students
  // download both from /certificate with that one number.
  const [idCards, setIdCards] = useState<IdCardRecord[]>([]);
  const [idCardsMissing, setIdCardsMissing] = useState(false);
  const [idCardBusy, setIdCardBusy] = useState(false);
  const [idCardSaved, setIdCardSaved] = useState("");
  const [idCardRegNumber, setIdCardRegNumber] = useState("");
  const [idCardMobile, setIdCardMobile] = useState("");
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [idCardFileName, setIdCardFileName] = useState("");
  const [deletingIdCardId, setDeletingIdCardId] = useState<string | null>(null);
  // Student registration cards (public.registration_cards, owner
  // voice call 2026-12-10 ~18:53: "শুধু ওই বক্সটাই অ্যাড করবে...
  // আইডি কার্ডের পাশে শুধু অ্যাড করবে") — PDF only, never JPG,
  // same rules as the ID card box. The owner uploads a
  // registration card PDF against the SAME registration number;
  // on /certificate the student downloads the ID card and the
  // registration card together in one click.
  const [regCards, setRegCards] = useState<RegistrationCardRecord[]>([]);
  const [regCardsMissing, setRegCardsMissing] = useState(false);
  const [regCardBusy, setRegCardBusy] = useState(false);
  const [regCardSaved, setRegCardSaved] = useState("");
  const [regCardRegNumber, setRegCardRegNumber] = useState("");
  const [regCardMobile, setRegCardMobile] = useState("");
  const [regCardFile, setRegCardFile] = useState<File | null>(null);
  const [regCardFileName, setRegCardFileName] = useState("");
  const [deletingRegCardId, setDeletingRegCardId] = useState<string | null>(null);
  // Correct a saved registration / mobile number on a certificate,
  // ID card or registration card record (owner, voice call
  // 2026-12-11 ~15:37: students often write the mobile number
  // wrong, so both numbers must be correctable without deleting
  // and re-uploading). One row edits at a time across the three
  // lists; the edit state holds the typed values only.
  const [editingCard, setEditingCard] = useState<{ kind: "certificates" | "idCards" | "regCards"; id: string } | null>(null);
  const [editCardReg, setEditCardReg] = useState("");
  const [editCardMobile, setEditCardMobile] = useState("");
  const [editCardBusy, setEditCardBusy] = useState(false);
  // Recorded classes (public.recorded_classes, owner, voice call
  // 2026-12-10 ~12:55): the owner adds a YouTube Unlisted link +
  // title here; approved students watch them on /recorded-classes.
  const [recordedClasses, setRecordedClasses] = useState<RecordedClassRecord[]>([]);
  const [recordedClassesMissing, setRecordedClassesMissing] = useState(false);
  const [recordedClassesError, setRecordedClassesError] = useState("");
  const [recordedClassesBusy, setRecordedClassesBusy] = useState(false);
  const [recordedClassesSaved, setRecordedClassesSaved] = useState("");
  const [recordedClassTitle, setRecordedClassTitle] = useState("");
  const [recordedClassUrl, setRecordedClassUrl] = useState("");
  const [deletingRecordedClassId, setDeletingRecordedClassId] = useState<string | null>(null);
  // Social media links (owner, voice call 2026-12-10 ~13:02): the
  // owner adds every social profile link here; the footer shows the
  // ones he set. Empty value = hidden on the site.
  const [socialValues, setSocialValues] = useState<Record<SocialPlatformId, string>>({
    facebook: "",
    youtube: "",
    instagram: "",
    tiktok: "",
    whatsapp: "",
    telegram: "",
    linkedin: "",
    x: "",
  });
  const [socialBusy, setSocialBusy] = useState(false);
  const [socialMessage, setSocialMessage] = useState("");
  const [socialSeedMissing, setSocialSeedMissing] = useState(false);
  // Homepage video banner (owner, voice call 2026-12-11 ~15:46):
  // the owner removes the homepage logo-animation video and
  // uploads a new one here whenever he wishes. Empty path = the
  // bundled default video plays. homepageVideoSetupMissing =
  // supabase-homepage-video.sql has not run yet.
  const [homepageVideoPath, setHomepageVideoPath] = useState("");
  const [homepageVideoUrl, setHomepageVideoUrl] = useState<string | null>(null);
  const [homepageVideoSetupMissing, setHomepageVideoSetupMissing] = useState(false);
  const [homepageVideoBusy, setHomepageVideoBusy] = useState(false);
  const [homepageVideoError, setHomepageVideoError] = useState("");
  const [homepageVideoSaved, setHomepageVideoSaved] = useState("");
  const [homepageVideoFile, setHomepageVideoFile] = useState<File | null>(null);
  const [homepageVideoFileName, setHomepageVideoFileName] = useState("");
  // Homepage video show/hide switch (owner, voice call
  // 2026-12-12 ~14:04): SHOW (default) = the video is on the
  // homepage exactly as now; HIDDEN = the whole video block
  // leaves the homepage (nothing deleted — showing again
  // brings the same video back). homepageVideoToggleSeedMissing
  // = supabase-homepage-video-toggle.sql has not run yet.
  const [homepageVideoOn, setHomepageVideoOn] = useState(true);
  const [homepageVideoToggleBusy, setHomepageVideoToggleBusy] = useState(false);
  const [homepageVideoToggleMessage, setHomepageVideoToggleMessage] = useState("");
  const [homepageVideoToggleSeedMissing, setHomepageVideoToggleSeedMissing] = useState(false);
  // Notice Board (public.notices + public notice-pdfs bucket,
  // owner 2026-12-11 ~19:38-19:42) — title + PDF only; the
  // homepage section shows them newest first for everyone.
  // noticesMissing = supabase-notice-board.sql has not run yet.
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [noticesMissing, setNoticesMissing] = useState(false);
  const [noticesError, setNoticesError] = useState("");
  const [noticesSaved, setNoticesSaved] = useState("");
  const [noticeBusy, setNoticeBusy] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeFile, setNoticeFile] = useState<File | null>(null);
  const [noticeFileName, setNoticeFileName] = useState("");
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [editNoticeTitle, setEditNoticeTitle] = useState("");
  const [editNoticeFile, setEditNoticeFile] = useState<File | null>(null);
  const [editNoticeFileName, setEditNoticeFileName] = useState("");
  const [deletingNoticeId, setDeletingNoticeId] = useState<string | null>(null);
  // Admission Banner (owner, voice call 2026-12-12 ~11:35): the
  // "ভর্তি চলছে" banner above the homepage Admission section.
  // Empty image path = the supplied default image shows.
  // admissionBannerSetupMissing = supabase-admission-banner.sql
  // has not run yet (the default banner still shows meanwhile).
  const [admissionBannerEnabled, setAdmissionBannerEnabledState] = useState(true);
  const [admissionBannerImagePath, setAdmissionBannerImagePath] = useState("");
  const [admissionBannerImageSrc, setAdmissionBannerImageSrc] = useState(ADMISSION_BANNER_DEFAULT_SRC);
  const [admissionBannerSetupMissing, setAdmissionBannerSetupMissing] = useState(false);
  const [admissionBannerBusy, setAdmissionBannerBusy] = useState(false);
  const [admissionBannerError, setAdmissionBannerError] = useState("");
  const [admissionBannerSaved, setAdmissionBannerSaved] = useState("");
  const [admissionBannerFile, setAdmissionBannerFile] = useState<File | null>(null);
  const [admissionBannerFileName, setAdmissionBannerFileName] = useState("");
  // Offline student photos (public.student_photos, owner
  // 2026-12-09 ~19:25) — the owner uploads offline students'
  // passport-size photos (name + photo only; batch removed
  // 2026-12-10 ~12:47, owner order: photo + name, nothing else);
  // they slide on the homepage under "আমাদের অফলাইন ছাত্রসমূহ".
  const [studentPhotos, setStudentPhotos] = useState<StudentPhotoRecord[]>([]);
  const [studentPhotosMissing, setStudentPhotosMissing] = useState(false);
  const [studentPhotosError, setStudentPhotosError] = useState("");
  const [studentPhotosBusy, setStudentPhotosBusy] = useState(false);
  const [studentPhotosSaved, setStudentPhotosSaved] = useState("");
  const [studentPhotoName, setStudentPhotoName] = useState("");
  const [studentPhotoFile, setStudentPhotoFile] = useState<File | null>(null);
  const [studentPhotoFileName, setStudentPhotoFileName] = useState("");
  const [deletingStudentPhotoId, setDeletingStudentPhotoId] = useState<string | null>(null);
  // Name edit + show/hide name + show/hide photo per student
  // (owner, voice call 2026-12-11 ~15:40–15:41).
  const [editingStudentPhotoId, setEditingStudentPhotoId] = useState<string | null>(null);
  const [editStudentPhotoName, setEditStudentPhotoName] = useState("");
  const [savingStudentPhotoName, setSavingStudentPhotoName] = useState(false);
  const [togglingStudentPhotoId, setTogglingStudentPhotoId] = useState<string | null>(null);
  // Daily visitor graph (owner, voice call 2026-12-09 ~21:17) — one
  // bar per day for the last 30 days at the top of Overview. The
  // rows come from public.visitor_stats (supabase-visitor-stats.sql);
  // a missing table leaves the graph empty, never breaks the page.
  const [visitorDays, setVisitorDays] = useState<{ date: string; count: number }[]>([]);
  const [visitorStatsMissing, setVisitorStatsMissing] = useState(false);
  const [visitorStatsLoaded, setVisitorStatsLoaded] = useState(false);
  // Group-photo banner SLIDESHOW (owner, voice call 2026-12-09
  // ~19:38 — supersedes the old single-photo replace/restore,
  // which is removed below): the owner uploads several wide group
  // photos; they show one after another on the homepage.
  // studentBannerSrc is kept ONLY to show what the homepage
  // currently displays while no slideshow photo is uploaded yet
  // (the default file, or an old single-photo override) — it is
  // no longer settable from here.
  const [bannerPhotos, setBannerPhotos] = useState<StudentBannerPhotoRecord[]>([]);
  const [bannerPhotosMissing, setBannerPhotosMissing] = useState(false);
  const [bannerPhotosError, setBannerPhotosError] = useState("");
  const [bannerPhotosBusy, setBannerPhotosBusy] = useState(false);
  const [bannerPhotosSaved, setBannerPhotosSaved] = useState("");
  const [bannerPhotoFile, setBannerPhotoFile] = useState<File | null>(null);
  const [bannerPhotoFileName, setBannerPhotoFileName] = useState("");
  const [deletingBannerPhotoId, setDeletingBannerPhotoId] = useState<string | null>(null);
  // One-click photo migration to Storage (speed fix, 2026-12-12).
  const [migratingPhotos, setMigratingPhotos] = useState(false);
  const [studentBannerSrc, setStudentBannerSrc] = useState<string | null>(null);
  const [sTitle, setSTitle] = useState("");
  const [sDescription, setSDescription] = useState("");
  const [sCategory, setSCategory] = useState<"vector" | "photoshop">("vector");
  // Which script collection is open: null = the two options
  // (Vector Scripts / Photoshop Scripts); otherwise only that
  // collection's own upload form + list is shown.
  const [sView, setSView] = useState<"vector" | "photoshop" | null>(null);
  const [sCode, setSCode] = useState("");
  const [sFileName, setSFileName] = useState("");
  // ZIP upload — the scripts found inside the chosen ZIP (one row each).
  const [sZipFiles, setSZipFiles] = useState<{ name: string; title: string; code: string }[]>([]);
  const [sZipName, setSZipName] = useState("");
  const [sZipSkipped, setSZipSkipped] = useState<string[]>([]);
  const [sError, setSError] = useState("");
  const [sSaved, setSSaved] = useState("");
  const [sBusy, setSBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingFreeId, setTogglingFreeId] = useState<string | null>(null);
  const vectorScripts = scripts.filter((s) => s.category !== "photoshop");
  const photoshopScripts = scripts.filter((s) => s.category === "photoshop");
  const viewScripts = sView === "photoshop" ? photoshopScripts : vectorScripts;
  // Master Prompt + All Niche PDFs (owner, 2026-12-07): the owner
  // uploads PDF files here; they show under the Prompt Engineering
  // box for students. One section, two sub-views — same two-option
  // landing as Scripts. Master Prompt works exactly like All Niche,
  // only its box keeps the name "Master Prompt" (owner, 2026-12-07).
  const [masterPromptPdfs, setMasterPromptPdfs] = useState<MasterPromptPdf[]>([]);
  const [promptsMissing, setPromptsMissing] = useState(false);
  const [nichePdfs, setNichePdfs] = useState<NichePdf[]>([]);
  const [nichesMissing, setNichesMissing] = useState(false);
  // Which box is open: null = the two options (Master Prompt / All Niche).
  const [pnView, setPnView] = useState<"master" | "niche" | null>(null);
  const [pnTitle, setPnTitle] = useState("");
  const [pnFile, setPnFile] = useState<File | null>(null);
  const [pnFileName, setPnFileName] = useState("");
  const [pnError, setPnError] = useState("");
  const [pnSaved, setPnSaved] = useState("");
  const [pnBusy, setPnBusy] = useState(false);
  const [deletingPnId, setDeletingPnId] = useState<string | null>(null);
  // Student discount codes (owner, 2026-11-30) — the list stays
  // empty when the discount-codes table is not set up yet.
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [codesMissing, setCodesMissing] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState("");
  const [codeSaved, setCodeSaved] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  // Admin edit/delete (owner, 2026-12-11): one record edits at a
  // time per panel; every destructive action confirms first and
  // writes an audit-log row. Deletes that need
  // supabase-admin-edit-delete.sql show the setup message until
  // that SQL runs — nothing breaks before then.
  const [applicationsSaved, setApplicationsSaved] = useState("");
  const [offlineApplicationsSaved, setOfflineApplicationsSaved] = useState("");
  const [applicationActionBusyId, setApplicationActionBusyId] = useState<string | null>(null);
  const [offlineApplicationActionBusyId, setOfflineApplicationActionBusyId] = useState<string | null>(null);
  const [editingRecordedClassId, setEditingRecordedClassId] = useState<string | null>(null);
  const [recordedEditTitle, setRecordedEditTitle] = useState("");
  const [recordedEditUrl, setRecordedEditUrl] = useState("");
  const [recordedEditBusy, setRecordedEditBusy] = useState(false);
  const [classAccess, setClassAccess] = useState<ClassAccess[]>([]);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [classEditTitle, setClassEditTitle] = useState("");
  const [classEditDescription, setClassEditDescription] = useState("");
  const [classEditBusy, setClassEditBusy] = useState(false);
  const [replacingVideoId, setReplacingVideoId] = useState<string | null>(null);
  const [replaceVideoFile, setReplaceVideoFile] = useState<File | null>(null);
  const [replaceVideoFileName, setReplaceVideoFileName] = useState("");
  const [replaceVideoYouTubeUrl, setReplaceVideoYouTubeUrl] = useState("");
  const [replaceVideoBusy, setReplaceVideoBusy] = useState(false);
  const [purchasersClassId, setPurchasersClassId] = useState<string | null>(null);
  const [removingAccessId, setRemovingAccessId] = useState<string | null>(null);
  const [classPaymentActionBusyId, setClassPaymentActionBusyId] = useState<string | null>(null);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [profileEditName, setProfileEditName] = useState("");
  const [profileEditPlan, setProfileEditPlan] = useState("Free");
  const [profileEditActive, setProfileEditActive] = useState(true);
  const [profileEditExpiry, setProfileEditExpiry] = useState("");
  const [profileEditBusy, setProfileEditBusy] = useState(false);
  const [contributorsError, setContributorsError] = useState("");
  const [contributorsSaved, setContributorsSaved] = useState("");
  const [editingScriptId, setEditingScriptId] = useState<string | null>(null);
  const [scriptEditTitle, setScriptEditTitle] = useState("");
  const [scriptEditDescription, setScriptEditDescription] = useState("");
  const [scriptEditBusy, setScriptEditBusy] = useState(false);
  const [editingPnId, setEditingPnId] = useState<string | null>(null);
  const [pnEditTitle, setPnEditTitle] = useState("");
  const [pnEditBusy, setPnEditBusy] = useState(false);
  const [replacingPnId, setReplacingPnId] = useState<string | null>(null);
  const [pnReplaceFile, setPnReplaceFile] = useState<File | null>(null);
  const [pnReplaceFileName, setPnReplaceFileName] = useState("");
  const [pnReplaceBusy, setPnReplaceBusy] = useState(false);
  const [deletingContactId, setDeletingContactId] = useState<string | null>(null);
  const [contactError, setContactError] = useState("");
  const [contactSaved, setContactSaved] = useState("");
  const [editingCodeId, setEditingCodeId] = useState<string | null>(null);
  const [codeEditValue, setCodeEditValue] = useState("");
  const [codeEditPercent, setCodeEditPercent] = useState("");
  const [codeEditBusy, setCodeEditBusy] = useState(false);
  const [deletingCodeId, setDeletingCodeId] = useState<string | null>(null);
  const [reactivatingCodeId, setReactivatingCodeId] = useState<string | null>(null);
  // Referral summary (Phase 6) — null when the referral tables are
  // not set up yet; the dashboard never crashes on missing tables.
  // Admin key panels loaded (gates the Gemini key badge; true once loadData finishes).
  const [adminKeysLoaded, setAdminKeysLoaded] = useState(false);
  // The owner's Gemini key (owner, 2026-12-03 — key control correction):
  // his paid Gemini key lives ONLY here in the Admin dashboard — never
  // in a contributor dashboard. Restored by owner order 2026-12-08
  // (reversing the Gate 2 CH-54–CH-57 removal): for PAID-plan
  // contributors, when their own key fails with a daily-quota error,
  // generation continues once through this key, server-side, via the
  // gemini-fallback Edge Function — capped monthly (default 500
  // calls/month, set below). Free-plan contributors never take this
  // path. Null = no key saved yet. The seed + owner-only policy
  // update for this key is supabase-admin-gemini-key.sql (ran live
  // 2026-12-03 ~18:10). The fallback usage log + monthly cap live in
  // supabase-gemini-fallback.sql (ran live 2026-12-03 ~18:39); the
  // cap was set to 0 in CH-56 and is set back to 500 at go-live.
  const [geminiKey, setGeminiKey] = useState<string | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiKeyEditing, setGeminiKeyEditing] = useState(false);
  const [geminiKeyBusy, setGeminiKeyBusy] = useState(false);
  const [geminiKeyMessage, setGeminiKeyMessage] = useState("");
  const [geminiKeySeedMissing, setGeminiKeySeedMissing] = useState(false);
  // Monthly fallback budget (restored 2026-12-08 with the admin-key
  // fallback): the cap (calls/month, null = cap row missing) and how
  // many fallback calls have been logged this UTC month (null = the
  // usage table is missing or unreadable — run
  // supabase-gemini-fallback.sql / the grants fix).
  const [fallbackCap, setFallbackCap] = useState<number | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState<number | null>(null);
  const [fallbackCapInput, setFallbackCapInput] = useState("");
  const [fallbackBusy, setFallbackBusy] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState("");
  const [fallbackSeedMissing, setFallbackSeedMissing] = useState(false);
  const [refSummary, setRefSummary] = useState<{
    paidReferrals: number;
    availableCommission: number;
    pendingWithdrawals: number;
  } | null>(null);
  // Top tabs (owner, 2026-12-06): one tab open at a time, full-page.
  // Overview is the landing tab, as before.
  // TOGGLE (owner, 2026-12-06): clicking the item that is already open
  // CLOSES its section — only the sidebar shows, no section content.
  // Clicking a different item opens that section; clicking the open
  // item again closes it. null = every section closed.
  const [activeTab, setActiveTab] = useState<AdminSectionId | null>("overview");
  // Admission sub-tabs: Pending / Approved / Rejected — Pending first.
  const [admissionSubTab, setAdmissionSubTab] = useState<AdmissionSubTab>("pending");
  // Student Information submenu (owner, voice call 2026-12-08 ~20:05):
  // inside Online Admission — one click opens the approved-student
  // info list, one click closes it. Same toggle rule as the sections.
  const [showStudentInfo, setShowStudentInfo] = useState(false);
  // Offline admission sub-tabs — same three lists, own state.
  const [offlineAdmissionSubTab, setOfflineAdmissionSubTab] = useState<AdmissionSubTab>("pending");
  /** Switch tabs. Opening a tab always starts at its top: Admission
   *  lands on Pending, Scripts lands on the two collections.
   *  Clicking the open tab again toggles it closed (see above). */
  const selectTab = (id: AdminSectionId) => {
    if (activeTab === id) {
      // Overview is permanent (owner, 2026-12-13): clicking
      // it again never closes or moves the Overview board.
      if (id === "overview") return;
      setActiveTab(null);
      return;
    }
    if (id === "scripts") {
      setSView(null);
      clearScriptForm();
    }
    if (id === "promptsNiches") {
      setPnView(null);
      clearPnForm();
    }
    if (id === "admission") {
      setAdmissionSubTab("pending");
      setShowStudentInfo(false);
    }
    if (id === "offlineAdmission") setOfflineAdmissionSubTab("pending");
    setActiveTab(id);
  };

  // Left sidebar (owner, 2026-12-08): on phones the sidebar is a
  // slide-over drawer; on desktop it is always visible.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Menu order (owner, 2026-12-13): in Settings he drags /
  // moves every sidebar option up and down and arranges the
  // menu himself. The order is kept per group, saved on this
  // computer (localStorage) and in app_config when available.
  const [menuOrder, setMenuOrder] = useState<Record<string, AdminSectionId[]>>({});
  const [menuOrderSaved, setMenuOrderSaved] = useState(false);
  const [dragTab, setDragTab] = useState<{ groupId: string; id: AdminSectionId } | null>(null);
  const [dropTarget, setDropTarget] = useState<AdminSectionId | null>(null);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("itcs_admin_menu_order");
      if (raw) setMenuOrder(JSON.parse(raw) as Record<string, AdminSectionId[]>);
    } catch {
      // keep default order
    }
    const supabase = getSupabase();
    if (supabase) {
      void supabase
        .from("app_config")
        .select("value")
        .eq("key", "admin_menu_order")
        .maybeSingle()
        .then(({ data }) => {
          if (data?.value) {
            try {
              setMenuOrder(JSON.parse(data.value as string) as Record<string, AdminSectionId[]>);
            } catch {
              // keep local/default order
            }
          }
        });
    }
  }, []);
  // Displayed tabs of a group: the saved order defines membership
  // AND order (owner, 2026-12-13 fix: an option can be dragged
  // into the other group too — e.g. Overview up into the first
  // group). Any tab not present in any saved order stays in its
  // default group, so old saved orders keep working.
  const displayedGroupIds = (group: { id: string; tabs: { id: AdminSectionId; labelKey: string }[] }): AdminSectionId[] => {
    const valid = new Set(ADMIN_TABS.map((x) => x.id));
    const saved = (menuOrder[group.id] ?? []).filter((id) => valid.has(id));
    const claimedElsewhere = new Set(
      ADMIN_TAB_GROUPS.filter((g) => g.id !== group.id).flatMap((g) => menuOrder[g.id] ?? []),
    );
    const rest = group.tabs.map((x) => x.id).filter((id) => !saved.includes(id) && !claimedElsewhere.has(id));
    return [...saved, ...rest];
  };
  const orderedTabs = (group: { id: string; tabs: { id: AdminSectionId; labelKey: string }[] }) => {
    const byId = new Map(ADMIN_TABS.map((x) => [x.id, x]));
    return displayedGroupIds(group)
      .map((id) => byId.get(id))
      .filter((x): x is { id: AdminSectionId; labelKey: string } => Boolean(x));
  };
  const saveMenuOrder = (next: Record<string, AdminSectionId[]>) => {
    setMenuOrder(next);
    try {
      window.localStorage.setItem("itcs_admin_menu_order", JSON.stringify(next));
    } catch {
      // storage unavailable — order still applies this session
    }
    const supabase = getSupabase();
    if (supabase) {
      void supabase
        .from("app_config")
        .upsert({ key: "admin_menu_order", value: JSON.stringify(next), updated_at: new Date().toISOString() }, { onConflict: "key" })
        .then(() => setMenuOrderSaved(true));
    } else {
      setMenuOrderSaved(true);
    }
  };
  const moveMenuTab = (groupId: string, tabs: { id: AdminSectionId }[], id: AdminSectionId, dir: -1 | 1) => {
    const ids = tabs.map((x) => x.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    saveMenuOrder({ ...menuOrder, [groupId]: ids });
  };
  // Drop (owner, 2026-12-13 fix): works within a group AND across
  // groups, and is direction-aware — dragging down onto the next
  // option lands after it, dragging up lands before it (the old
  // insert-before-only drop made a one-step downward drag look
  // like nothing moved, and cross-group drops were ignored).
  const dropMenuTab = (targetGroupId: string, targetId: AdminSectionId) => {
    if (!dragTab || dragTab.id === targetId) {
      setDragTab(null);
      setDropTarget(null);
      return;
    }
    const flat = ADMIN_TAB_GROUPS.flatMap((g) => displayedGroupIds(g));
    const from = flat.indexOf(dragTab.id);
    const to = flat.indexOf(targetId);
    const next: Record<string, AdminSectionId[]> = { ...menuOrder };
    for (const g of ADMIN_TAB_GROUPS) next[g.id] = displayedGroupIds(g).filter((id) => id !== dragTab.id);
    const targetIds = next[targetGroupId] ?? [];
    const at = targetIds.indexOf(targetId);
    targetIds.splice(from >= 0 && from < to ? at + 1 : at, 0, dragTab.id);
    next[targetGroupId] = targetIds;
    setDragTab(null);
    setDropTarget(null);
    saveMenuOrder(next);
  };
  // Drop on a group heading: move the option to the top of that group.
  const dropOnGroupStart = (targetGroupId: string) => {
    if (!dragTab) return;
    const next: Record<string, AdminSectionId[]> = { ...menuOrder };
    for (const g of ADMIN_TAB_GROUPS) next[g.id] = displayedGroupIds(g).filter((id) => id !== dragTab.id);
    next[targetGroupId] = [dragTab.id, ...(next[targetGroupId] ?? [])];
    setDragTab(null);
    setDropTarget(null);
    saveMenuOrder(next);
  };
  const startDragTab = (e: React.DragEvent, groupId: string, id: AdminSectionId) => {
    // setData is required for the drag to start in some browsers.
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
    setDragTab({ groupId, id });
  };
  // Profile box (owner, 2026-12-08): the circle at the bottom of the
  // sidebar opens a small box with the Sign Out button.
  const [profileOpen, setProfileOpen] = useState(false);
  const router = useRouter();
  /** Sign out (same as the old admin header button): Supabase
   *  sign-out, then to /login — never the public homepage. */
  const signOut = async () => {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    router.push("/login");
  };
  /** Sidebar click: the same toggle as the old top tabs (click the
   *  open item again closes it), then close the drawer / profile box. */
  const selectSidebarTab = (id: AdminSectionId) => {
    selectTab(id);
    setSidebarOpen(false);
    setProfileOpen(false);
  };
  /** Sidebar logo click — admin home: dispatch the same
   *  "admin:go-home" the old header logo dispatched (Overview open,
   *  Admission back on Pending, top of page), then close the drawer. */
  const handleLogoClick = () => {
    window.dispatchEvent(new CustomEvent("admin:go-home"));
    setSidebarOpen(false);
    setProfileOpen(false);
  };
  /** One sidebar item — icon + label. LOGO COLOURS ONLY (owner,
   *  2026-12-08 ~18:34-18:35): the sidebar is navy, and the whole
   *  option fills with the logo cyan on HOVER and when ACTIVE —
   *  like before — with white bold text on the fill, so the label
   *  never disappears (colour in the background only, contrasting
   *  readable text). Inactive items stay muted slate with a white
   *  icon/label on hover. No per-section colours in the admin. */
  const renderSidebarItem = (tab: { id: AdminSectionId; labelKey: string }, groupId: string) => {
    const active = activeTab === tab.id;
    const badge = tabBadge(tab.id);
    return (
      <button
        key={tab.id}
        type="button"
        role="tab"
        aria-selected={active}
        // Drag to arrange (owner, 2026-12-13): grab any menu
        // option with the mouse and drop it where he wants it —
        // the menu rearranges itself and saves. A plain click
        // still just opens the option.
        draggable
        onDragStart={(e) => startDragTab(e, groupId, tab.id)}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (dropTarget !== tab.id) setDropTarget(tab.id);
        }}
        onDragLeave={() => {
          if (dropTarget === tab.id) setDropTarget(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          dropMenuTab(groupId, tab.id);
        }}
        onDragEnd={() => {
          setDragTab(null);
          setDropTarget(null);
        }}
        onClick={() => selectSidebarTab(tab.id)}
        className={`flex w-full cursor-grab items-center gap-3 px-4 py-3 text-left transition-colors active:cursor-grabbing lg:flex-col lg:gap-1.5 lg:px-1 lg:py-3 lg:text-center ${
          active
            ? "bg-[#00ADF1] font-bold text-white"
            : "font-bold text-slate-300 hover:bg-[#00ADF1] hover:text-white"
        } ${dropTarget === tab.id && dragTab && dragTab.id !== tab.id ? "shadow-[inset_0_0_0_2px_#ffffff]" : ""} ${
          dragTab?.id === tab.id ? "opacity-50" : ""
        }`}
      >
        <span aria-hidden="true" className="shrink-0">
          {ADMIN_ICONS[tab.id]}
        </span>
        {/* Sidebar label — big and bold (owner, 2026-12-10 ~15:49):
            text-lg on phones, text-sm on the 132px desktop icon
            column (was text-base / lg:text-xs). Labels wrap to two
            lines at most; the nav scrolls, so nothing overflows. */}
        <span className="min-w-0 flex-1 text-lg font-bold leading-snug lg:flex-none lg:text-sm lg:leading-tight">{t(tab.labelKey)}</span>
        {badge ? (
          <span className="ml-auto shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white lg:ml-0">{badge}</span>
        ) : null}
      </button>
    );
  };

  // Owner (2026-12-06): the logo in the admin header returns to the
  // admin home. The header logo is a Link to /admin, which is a no-op
  // when already on /admin, so SiteChrome dispatches "admin:go-home"
  // on logo click and this resets the panel: Overview open (even when
  // a section was toggled closed), Admission back on Pending, and the
  // page scrolled to the top. No reload, no navigation outside admin.
  useEffect(() => {
    const goHome = () => {
      setActiveTab("overview");
      setAdmissionSubTab("pending");
      setShowStudentInfo(false);
      setOfflineAdmissionSubTab("pending");
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("admin:go-home", goHome);
    return () => window.removeEventListener("admin:go-home", goHome);
  }, []);

  /** Save the owner's Gemini API key (owner, 2026-12-03 — key control
   *  correction): his paid Gemini key is managed ONLY here in the
   *  Admin dashboard. Restored 2026-12-08 (owner order): for
   *  paid-plan contributors this key is tried once, server-side,
   *  when their own key fails with a daily-quota error. */
  const saveGeminiKey = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const value = geminiKeyInput.trim();
    if (!value) {
      setGeminiKeyMessage(t("admin.gemini.pasteFirst"));
      return;
    }
    setGeminiKeyMessage("");
    setGeminiKeySeedMissing(false);
    setGeminiKeyBusy(true);
    const result = await setAdminGeminiKey(supabase, value);
    setGeminiKeyBusy(false);
    if (!result.ok) {
      setGeminiKeySeedMissing(result.seedMissing);
      setGeminiKeyMessage(result.message);
      return;
    }
    setGeminiKey(value);
    setGeminiKeyInput("");
    setGeminiKeyEditing(false);
    setGeminiKeyMessage(t("admin.gemini.savedMsg"));
  };

  /** Clear the owner's Gemini API key. Clearing also stops the
   *  fallback (the Edge Function answers key_not_set) until a key
   *  is saved again. */
  const clearGeminiKey = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setGeminiKeyMessage("");
    setGeminiKeySeedMissing(false);
    setGeminiKeyBusy(true);
    const result = await setAdminGeminiKey(supabase, "");
    setGeminiKeyBusy(false);
    if (!result.ok) {
      setGeminiKeySeedMissing(result.seedMissing);
      setGeminiKeyMessage(result.message);
      return;
    }
    setGeminiKey(null);
    setGeminiKeyInput("");
    setGeminiKeyEditing(false);
    setGeminiKeyMessage(t("admin.gemini.clearedMsg"));
  };

  /** Save the monthly fallback budget (calls/month). A cap of 0
   *  switches the fallback off entirely. Only works once the cap
   *  row exists (supabase-gemini-fallback.sql). */
  const saveFallbackCap = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const parsed = parseInt(fallbackCapInput.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setFallbackMessage(t("admin.gemini.fallbackInvalid"));
      return;
    }
    setFallbackMessage("");
    setFallbackSeedMissing(false);
    setFallbackBusy(true);
    const result = await setFallbackMonthlyCap(supabase, parsed);
    setFallbackBusy(false);
    if (!result.ok) {
      setFallbackSeedMissing(result.seedMissing);
      setFallbackMessage(result.message);
      return;
    }
    setFallbackCap(parsed);
    setFallbackMessage(t("admin.gemini.fallbackSaved", { cap: parsed }));
  };

  /** Offline admission columns. The office columns come from
   *  supabase-office-fields.sql; until that SQL runs, a select
   *  naming them errors — so fetchOfflineApplications tries them
   *  first and falls back to the base columns with office fields
   *  null, keeping the admin list working either way. */
  const OFFLINE_BASE_COLUMNS =
    "id, application_date, name, father_name, mother_name, dob_words, address, education, mobile, email, photo_data, signature_data, declaration, student_user_id, status, submitted_at, reviewed_at, created_at";
  const OFFLINE_OFFICE_COLUMNS = "office_serial_no, office_receiver_signature, office_date";
  const OFFLINE_PAYMENT_COLUMNS = "payment_method, payment_mobile, payment_trxid, payment_amount";
  const OFFLINE_GUARDIAN_COLUMNS = "guardian_signature_data";
  const OFFLINE_SESSION_COLUMNS = "session_from_month, session_to_month, session_year";
  /** Fetch online admission applications, newest first. If the
   *  student-login SQL (supabase-admission-student-login.sql) has
   *  not run yet, the student_user_id column does not exist — the
   *  retry without it keeps the list working, with login shown as
   *  "not set" on every card. */
  const fetchOnlineApplications = async (client: NonNullable<ReturnType<typeof getSupabase>>) => {
    const first = await client
      .from("admission_applications")
      .select("id, google_response_id, name, mobile, email, district, device, payment_method, sender_number, trx_id, confirmed, student_user_id, status, correction_note, submitted_at, reviewed_at, created_at")
      .order("submitted_at", { ascending: false });
    if (!first.error && first.data) return { data: first.data as AdmissionApplication[], error: null as { message: string } | null };
    if (first.error && /correction_note/i.test(first.error.message)) {
      // Send Back SQL not run yet — list works, note shows as null.
      const retry = await client
        .from("admission_applications")
        .select("id, google_response_id, name, mobile, email, district, device, payment_method, sender_number, trx_id, confirmed, student_user_id, status, submitted_at, reviewed_at, created_at")
        .order("submitted_at", { ascending: false });
      if (!retry.error && retry.data) {
        return {
          data: (retry.data as Omit<AdmissionApplication, "correction_note">[]).map((r) => ({ ...r, correction_note: null })),
          error: null as { message: string } | null,
        };
      }
    }
    if (first.error && /student_user_id/i.test(first.error.message)) {
      const retry = await client
        .from("admission_applications")
        .select("id, google_response_id, name, mobile, email, district, device, payment_method, sender_number, trx_id, confirmed, status, submitted_at, reviewed_at, created_at")
        .order("submitted_at", { ascending: false });
      if (!retry.error && retry.data) {
        return {
          data: (retry.data as Omit<AdmissionApplication, "student_user_id" | "correction_note">[]).map((r) => ({ ...r, student_user_id: null, correction_note: null })),
          error: null as { message: string } | null,
        };
      }
    }
    return { data: null as AdmissionApplication[] | null, error: first.error };
  };
  const fetchOfflineApplications = async (client: NonNullable<ReturnType<typeof getSupabase>>) => {
    // Level 1 — everything (needs supabase-office-fields.sql +
    // supabase-offline-payment.sql + supabase-offline-guardian-
    // signature.sql + supabase-offline-session.sql all run live).
    const first = await client
      .from("offline_admission_applications")
      .select(`${OFFLINE_BASE_COLUMNS}, correction_note, ${OFFLINE_OFFICE_COLUMNS}, ${OFFLINE_PAYMENT_COLUMNS}, ${OFFLINE_GUARDIAN_COLUMNS}, ${OFFLINE_SESSION_COLUMNS}`)
      .order("submitted_at", { ascending: false });
    if (!first.error && first.data) return { data: first.data as OfflineAdmissionApplication[], error: null as { message: string } | null };
    if (first.error && !isMissingTableError(first.error.message)) {
      // Level 2 — office columns only (payment SQL not run yet):
      // payment fields come back null, the list still works.
      const retry = await client
        .from("offline_admission_applications")
        .select(`${OFFLINE_BASE_COLUMNS}, ${OFFLINE_OFFICE_COLUMNS}`)
        .order("submitted_at", { ascending: false });
      if (!retry.error && retry.data) {
        return {
          data: (retry.data as Omit<OfflineAdmissionApplication, "payment_method" | "payment_mobile" | "payment_trxid" | "payment_amount" | "guardian_signature_data" | "session_from_month" | "session_to_month" | "session_year" | "correction_note">[]).map((r) => ({
            ...r,
            payment_method: null,
            payment_mobile: null,
            payment_trxid: null,
            payment_amount: null,
            guardian_signature_data: null,
            session_from_month: null,
            session_to_month: null,
            session_year: null,
            correction_note: null,
          })),
          error: null as { message: string } | null,
        };
      }
      if (retry.error && !isMissingTableError(retry.error.message)) {
        // Level 3 — base columns only (neither SQL run yet).
        const retry2 = await client
          .from("offline_admission_applications")
          .select(OFFLINE_BASE_COLUMNS)
          .order("submitted_at", { ascending: false });
        if (!retry2.error && retry2.data) {
          return {
            data: (retry2.data as Omit<OfflineAdmissionApplication, "office_serial_no" | "office_receiver_signature" | "office_date" | "payment_method" | "payment_mobile" | "payment_trxid" | "payment_amount" | "guardian_signature_data" | "session_from_month" | "session_to_month" | "session_year" | "correction_note">[]).map((r) => ({
              ...r,
              office_serial_no: null,
              office_receiver_signature: null,
              office_date: null,
              payment_method: null,
              payment_mobile: null,
              payment_trxid: null,
              payment_amount: null,
              guardian_signature_data: null,
              session_from_month: null,
              session_to_month: null,
              session_year: null,
              correction_note: null,
            })),
            error: null as { message: string } | null,
          };
        }
        if (retry2.error && !isMissingTableError(retry2.error.message)) {
          // Level 4 — base columns without student_user_id (the
          // student-login SQL has not run yet): login shows as
          // "not set" on every card.
          const retry3 = await client
            .from("offline_admission_applications")
            .select("id, application_date, name, father_name, mother_name, dob_words, address, education, mobile, email, photo_data, signature_data, declaration, status, submitted_at, reviewed_at, created_at")
            .order("submitted_at", { ascending: false });
          if (!retry3.error && retry3.data) {
            return {
              data: (retry3.data as Omit<OfflineAdmissionApplication, "office_serial_no" | "office_receiver_signature" | "office_date" | "payment_method" | "payment_mobile" | "payment_trxid" | "payment_amount" | "guardian_signature_data" | "student_user_id" | "session_from_month" | "session_to_month" | "session_year" | "correction_note">[]).map((r) => ({
                ...r,
                office_serial_no: null,
                office_receiver_signature: null,
                office_date: null,
                payment_method: null,
                payment_mobile: null,
                payment_trxid: null,
                payment_amount: null,
                guardian_signature_data: null,
                student_user_id: null,
                session_from_month: null,
                session_to_month: null,
                session_year: null,
                correction_note: null,
              })),
              error: null as { message: string } | null,
            };
          }
        }
      }
    }
    return { data: null as OfflineAdmissionApplication[] | null, error: first.error };
  };

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email, plan, plan_active, plan_expires_at, created_at")
      .order("created_at", { ascending: false });
    if (profileError && /email|plan_expires_at|column/i.test(profileError.message)) {
      // email / plan_expires_at column not set up yet — fall back
      // to the base columns; email then comes from payments and
      // expiry shows as "—".
      const fallback = await supabase
        .from("profiles")
        .select("id, full_name, plan, plan_active, created_at")
        .order("created_at", { ascending: false });
      if (!fallback.error && fallback.data) {
        setProfiles(
          ((fallback.data as Omit<DashboardProfile, "email" | "plan_expires_at">[]) || []).map((p) => ({
            ...p,
            email: null,
            plan_expires_at: null,
          })),
        );
      } else if (fallback.error) {
        if (isMissingTableError(fallback.error.message)) {
          setSetupMissing(true);
        } else {
          setError(fallback.error.message);
        }
      }
    } else if (profileError) {
      if (isMissingTableError(profileError.message)) {
        setSetupMissing(true);
      } else {
        setError(profileError.message);
      }
    } else {
      setProfiles((profileData as DashboardProfile[]) || []);
    }
    const { data: paymentData, error: paymentError } = await supabase
      .from("payments")
      .select("id, user_id, email, plan, amount_bdt, discount_code, sender_bkash_number, trx_id, status, created_at")
      .order("created_at", { ascending: false });
    if (paymentError) {
      if (isMissingTableError(paymentError.message)) {
        setSetupMissing(true);
      } else {
        setError(paymentError.message);
      }
    } else {
      setPayments((paymentData as Payment[]) || []);
    }
    const { data: scriptData, error: scriptError } = await supabase
      .from("scripts")
      .select("id, title, description, code, category, is_free, created_at")
      .order("created_at", { ascending: false });
    if (scriptError && /category|column/i.test(scriptError.message)) {
      // category column not set up yet (supabase-scripts-category.sql
      // not run) — fall back to the base columns; every script counts
      // as Vector until the file is run.
      const fallback = await supabase
        .from("scripts")
        .select("id, title, description, code, created_at")
        .order("created_at", { ascending: false });
      if (!fallback.error && fallback.data) {
        setScripts((fallback.data as Script[]) || []);
      } else if (fallback.error) {
        if (isMissingTableError(fallback.error.message)) {
          setScriptsMissing(true);
        }
      }
    } else if (scriptError) {
      if (isMissingTableError(scriptError.message)) {
        setScriptsMissing(true);
      }
    } else {
      setScripts((scriptData as Script[]) || []);
    }
    // Master Prompt PDFs + niche PDFs: a missing table leaves the list
    // empty instead of breaking the dashboard.
    const { data: promptData, error: promptFetchError } = await supabase
      .from("master_prompt_pdfs")
      .select("id, title, file_path, file_size, created_at")
      .order("created_at", { ascending: false });
    if (promptFetchError) {
      if (isMissingTableError(promptFetchError.message)) {
        setPromptsMissing(true);
      }
    } else {
      setMasterPromptPdfs((promptData as MasterPromptPdf[]) || []);
    }
    const { data: nicheData, error: nicheFetchError } = await supabase
      .from("niche_pdfs")
      .select("id, title, file_path, file_size, created_at")
      .order("created_at", { ascending: false });
    if (nicheFetchError) {
      if (isMissingTableError(nicheFetchError.message)) {
        setNichesMissing(true);
      }
    } else {
      setNichePdfs((nicheData as NichePdf[]) || []);
    }
    // Student discount codes: a missing table leaves the list empty
    // instead of breaking the dashboard.
    const { data: codeData, error: codeFetchError } = await supabase
      .from("discount_codes")
      .select("id, code, discount_percent, active, used_by, used_at, created_at")
      .order("created_at", { ascending: false });
    if (codeFetchError) {
      if (isMissingTableError(codeFetchError.message)) {
        setCodesMissing(true);
      }
    } else {
      setCodes((codeData as DiscountCode[]) || []);
    }
    // Contact form messages: a missing table leaves the list empty
    // instead of breaking the dashboard.
    const { data: contactData, error: contactFetchError } = await supabase
      .from("contact_messages")
      .select("id, name, email, message, created_at")
      .order("created_at", { ascending: false });
    if (contactFetchError) {
      if (isMissingTableError(contactFetchError.message)) {
        setContactMessagesMissing(true);
      }
    } else {
      setContactMessages((contactData as ContactMessage[]) || []);
    }
    // Referral summary (Phase 6): live commission + withdrawal counts.
    // Each query settles on its own — a missing referral table leaves
    // the summary as "not set up" instead of breaking the dashboard.
    const [commRes, wdRes] = await Promise.all([
      supabase.from("referral_commissions").select("amount_bdt, status"),
      supabase.from("withdrawal_requests").select("status"),
    ]);
    if (!commRes.error && !wdRes.error && Array.isArray(commRes.data) && Array.isArray(wdRes.data)) {
      const commissions = commRes.data as { amount_bdt: number; status: string }[];
      const withdrawals = wdRes.data as { status: string }[];
      setRefSummary({
        paidReferrals: commissions.filter((c) => c.status !== "reversed").length,
        availableCommission: commissions
          .filter((c) => c.status === "available")
          .reduce((sum, c) => sum + (c.amount_bdt || 0), 0),
        pendingWithdrawals: withdrawals.filter((w) => w.status === "pending").length,
      });
    }
    // Admission applications: a missing table leaves the list empty
    // instead of breaking the dashboard (run supabase-admission-applications.sql).
    const { data: applicationData, error: applicationFetchError } = await fetchOnlineApplications(supabase);
    if (applicationFetchError) {
      if (isMissingTableError(applicationFetchError.message)) {
        setApplicationsMissing(true);
      }
    } else {
      setApplications(applicationData || []);
    }
    // Offline admission applications: a missing table leaves the list
    // empty instead of breaking the dashboard (run
    // supabase-offline-admissions.sql). Fully separate from the online
    // applications above — own table, own state, own list.
    const { data: offlineApplicationData, error: offlineApplicationFetchError } = await fetchOfflineApplications(supabase);
    if (offlineApplicationFetchError) {
      if (isMissingTableError(offlineApplicationFetchError.message)) {
        setOfflineApplicationsMissing(true);
      }
    } else {
      setOfflineApplications(offlineApplicationData || []);
    }
    // Admission page text (owner, 2026-12-06 ~15:03): the two date
    // lines on the public /admission page. The owner edits them from
    // the Admission tab; the public pages read them from app_config.
    // A missing row leaves the current dates in the fields — the
    // editor only saves once supabase-admission-text.sql has run.
    const admissionText = await getAdmissionText(supabase);
    setAdmissionTextDates(admissionText.dates);
    setAdmissionTextClassStart(admissionText.classStart);
    setAdmissionTextSeedMissing(!admissionText.seeded);
    // CSVGen Pro link (owner, 2026-12-09 ~16:10): the name + link
    // in the box on the public /about page. A missing row leaves the
    // current name + link in the fields — the editor only saves once
    // supabase-csvgen-link.sql has run.
    const csvgen = await getCsvgenLink(supabase);
    setCsvgenName(csvgen.name);
    setCsvgenLinkField(csvgen.link);
    setCsvgenSeedMissing(!csvgen.seeded);
    // Pricing system toggle (owner, 2026-12-12): missing seed row
    // reads OFF and the switch shows the setup notice until
    // supabase-pricing-toggle.sql has run.
    const pricingToggle = await getPricingToggleState(supabase);
    setPricingOn(pricingToggle.enabled);
    setPricingSeedMissing(!pricingToggle.seeded);
    // Creator Studio show/hide switch (owner, 2026-12-12): missing
    // seed row reads OPEN and the switch shows the setup notice
    // until supabase-creator-studio-toggle.sql has run.
    const studioToggle = await getStudioToggleState(supabase);
    setStudioOn(studioToggle.enabled);
    setStudioSeedMissing(!studioToggle.seeded);
    // Per-section switches (owner, 2026-12-12 ~13:04): missing
    // seed rows read OPEN and the list shows the setup notice
    // until supabase-studio-section-toggles.sql has run.
    const sectionStates = await getStudioSectionToggleStates(supabase);
    setSectionToggles(sectionStates);
    setSectionSeedMissing(STUDIO_SECTIONS.some((sec) => !sectionStates[sec.slug]?.seeded));
    // Admin notifications (owner, 2026-12-12 ~13:36): the owner's
    // own notification rows (new applications). Missing table
    // reads empty + setup note until supabase-notifications.sql.
    const notifResult = await getMyNotifications(supabase, 50);
    setAdminNotifications(notifResult.notifications);
    setNotificationsSetupMissing(notifResult.setupMissing);
    // Social media links (owner, voice call 2026-12-10 ~13:02):
    // a missing row leaves that platform empty (hidden on the
    // site) — the editor only saves once supabase-social-links.sql
    // has run.
    const social = await getSocialLinks(supabase);
    setSocialValues(social.values);
    setSocialSeedMissing(!social.seeded);
    // Homepage video (owner, voice call 2026-12-11 ~15:46): a
    // missing seed row leaves the default video showing — the
    // upload/remove controls only save once
    // supabase-homepage-video.sql has run.
    const homepageVideo = await getHomepageVideo(supabase);
    setHomepageVideoPath(homepageVideo.path);
    setHomepageVideoUrl(homepageVideo.url);
    setHomepageVideoSetupMissing(!homepageVideo.seeded);
    // Homepage video show/hide switch (owner, 2026-12-12
    // ~14:04): a missing seed row reads as SHOWING — the
    // switch only saves once supabase-homepage-video-toggle.sql
    // has run.
    const homepageVideoToggle = await getHomepageVideoToggleState(supabase);
    setHomepageVideoOn(homepageVideoToggle.enabled);
    setHomepageVideoToggleSeedMissing(!homepageVideoToggle.seeded);
    // Admission Banner (owner, voice call 2026-12-12 ~11:35):
    // missing seed rows leave the supplied default banner
    // showing — the controls only save once
    // supabase-admission-banner.sql has run.
    const admissionBanner = await getAdmissionBanner(supabase);
    setAdmissionBannerEnabledState(admissionBanner.enabled);
    setAdmissionBannerImagePath(admissionBanner.imagePath);
    setAdmissionBannerImageSrc(admissionBanner.imageSrc);
    setAdmissionBannerSetupMissing(!admissionBanner.seeded);
    // Payoneer Sign Up header button (owner, 2026-12-09 ~18:54): a
    // missing row leaves the current name + link in the fields —
    // the editor only saves once supabase-payoneer-link.sql has run.
    const payoneer = await getPayoneerLink(supabase);
    setPayoneerName(payoneer.name);
    setPayoneerLinkField(payoneer.link);
    setPayoneerSeedMissing(!payoneer.seeded);
    // Offline admission payment settings (owner, 2026-12-09 ~19:03):
    // a missing row leaves the current number + amount in the
    // fields — the editor only saves once
    // supabase-offline-payment.sql has run.
    const offlinePayment = await getOfflinePaymentSettings(supabase);
    setOfflineBkashNumber(offlinePayment.bkashNumber);
    setOfflinePaymentAmount(offlinePayment.amount);
    setOfflinePaymentSeedMissing(!offlinePayment.seeded);
    // All Stock Market referral links (owner, 2026-12-09 ~16:19):
    // a missing row leaves the current list in the editor — the
    // editor only saves once supabase-stock-market-links.sql has run.
    const stockMarket = await getStockMarketLinks(supabase);
    setStockLinks(stockMarket.links);
    setStockLinksSeedMissing(!stockMarket.seeded);
    // Paid classes + videos + class payments: a missing table leaves
    // the lists empty instead of breaking the dashboard (run
    // supabase-paid-classes.sql).
    const { data: paidClassData, error: paidClassFetchError } = await supabase
      .from("paid_classes")
      .select("id, title, description, price_bdt, video_count, created_at")
      .order("created_at", { ascending: false });
    if (paidClassFetchError) {
      if (isMissingTableError(paidClassFetchError.message)) setPaidClassesMissing(true);
    } else {
      setPaidClasses((paidClassData as PaidClass[]) || []);
    }
    const { data: paidVideoData, error: paidVideoFetchError } = await supabase
      .from("paid_class_videos")
      .select("id, class_id, kind, title, storage_path, youtube_video_id, description, sort_order, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (paidVideoFetchError) {
      if (isMissingTableError(paidVideoFetchError.message)) setPaidClassesMissing(true);
    } else {
      setPaidClassVideos((paidVideoData as PaidClassVideo[]) || []);
    }
    const { data: classPaymentData, error: classPaymentFetchError } = await supabase
      .from("class_payments")
      .select("id, user_id, class_id, email, amount_bdt, sender_bkash_number, trx_id, status, created_at, reviewed_at")
      .order("created_at", { ascending: false });
    if (classPaymentFetchError) {
      if (isMissingTableError(classPaymentFetchError.message)) setPaidClassesMissing(true);
    } else {
      setClassPayments((classPaymentData as ClassPayment[]) || []);
    }
    // Purchasers (owner, 2026-12-11): who unlocked each class.
    const { data: classAccessData } = await supabase
      .from("class_access")
      .select("id, user_id, class_id, payment_id, granted_at")
      .order("granted_at", { ascending: false });
    if (classAccessData) setClassAccess(classAccessData as ClassAccess[]);
    // Certificates: a missing table leaves the list empty instead of
    // breaking the dashboard (run supabase-certificates.sql).
    const { data: certificateData, error: certificateFetchError } = await supabase
      .from("certificates")
      .select("id, registration_number, mobile_number, file_path, file_name, created_at")
      .order("created_at", { ascending: false });
    if (certificateFetchError) {
      if (isMissingTableError(certificateFetchError.message)) setCertificatesMissing(true);
    } else {
      setCertificates((certificateData as CertificateRecord[]) || []);
    }
    // ID cards: a missing table leaves the list empty instead of
    // breaking the dashboard (run supabase-id-cards.sql).
    const { data: idCardData, error: idCardFetchError } = await supabase
      .from("id_cards")
      .select("id, registration_number, mobile_number, file_path, file_name, file_size, created_at")
      .order("created_at", { ascending: false });
    if (idCardFetchError) {
      if (isMissingTableError(idCardFetchError.message)) setIdCardsMissing(true);
    } else {
      setIdCards((idCardData as IdCardRecord[]) || []);
    }
    // Student registration cards: a missing table leaves the list
    // empty instead of breaking the dashboard (run
    // supabase-registration-cards.sql).
    const { data: regCardData, error: regCardFetchError } = await supabase
      .from("registration_cards")
      .select("id, registration_number, mobile_number, file_path, file_name, file_size, created_at")
      .order("created_at", { ascending: false });
    if (regCardFetchError) {
      if (isMissingTableError(regCardFetchError.message)) setRegCardsMissing(true);
    } else {
      setRegCards((regCardData as RegistrationCardRecord[]) || []);
    }
    // Offline student photos: a missing table leaves the list
    // empty instead of breaking the dashboard (run
    // supabase-student-photos.sql).
    const { data: studentPhotoData, error: studentPhotoFetchError } = await fetchStudentPhotos(supabase);
    if (studentPhotoFetchError) {
      if (isMissingTableError(studentPhotoFetchError.message)) setStudentPhotosMissing(true);
    } else {
      setStudentPhotos((studentPhotoData as StudentPhotoRecord[]) || []);
    }
    // Notice Board: a missing table leaves the list empty and
    // shows the setup message instead of breaking the dashboard
    // (run supabase-notice-board.sql).
    const { data: noticeData, error: noticeFetchError } = await supabase
      .from("notices")
      .select("id, title, file_path, file_name, file_size, created_at")
      .order("created_at", { ascending: false });
    if (noticeFetchError) {
      if (isMissingTableError(noticeFetchError.message)) setNoticesMissing(true);
    } else {
      setNotices((noticeData as NoticeRecord[]) || []);
    }
    // Recorded classes: a missing table leaves the list empty
    // instead of breaking the dashboard (run
    // supabase-admission-student-login.sql).
    const { data: recordedClassData, error: recordedClassFetchError } = await supabase
      .from("recorded_classes")
      .select("id, title, youtube_url, created_at")
      .order("created_at", { ascending: true });
    if (recordedClassFetchError) {
      if (isMissingTableError(recordedClassFetchError.message)) setRecordedClassesMissing(true);
    } else {
      setRecordedClasses((recordedClassData as RecordedClassRecord[]) || []);
    }
    // Group-photo banner slideshow: a missing table leaves the
    // list empty instead of breaking the dashboard (run
    // supabase-student-banner-photos.sql). First uploaded shows
    // first on the homepage, so oldest first here.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let { data: bannerPhotoData, error: bannerPhotoFetchError }: { data: any[] | null; error: { message: string } | null } = await supabase
      .from("student_banner_photos")
      .select("id, image_data, image_path, created_at")
      .order("created_at", { ascending: true });
    if (bannerPhotoFetchError) {
      // image_path column not set up yet (speed-fix SQL not run).
      ({ data: bannerPhotoData, error: bannerPhotoFetchError } = await supabase
        .from("student_banner_photos")
        .select("id, image_data, created_at")
        .order("created_at", { ascending: true }));
    }
    if (bannerPhotoFetchError) {
      if (isMissingTableError(bannerPhotoFetchError.message)) setBannerPhotosMissing(true);
    } else {
      setBannerPhotos((bannerPhotoData as StudentBannerPhotoRecord[]) || []);
    }
    // Daily visitor counts (owner, voice call 2026-12-09 ~21:17):
    // distinct visitors per day for the last 30 days — the graph
    // at the top of Overview. Dates are local (Dhaka) keys, the
    // same day the /api/visit route stamps in Asia/Dhaka time.
    // A missing table (or a missing grant, which the same SQL file
    // fixes) leaves the graph empty instead of breaking the
    // dashboard (run supabase-visitor-stats.sql).
    {
      const localKey = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 29);
      const { data: visitData, error: visitError } = await supabase
        .from("visitor_stats")
        .select("visitor_id, visited_on")
        .gte("visited_on", localKey(fromDate));
      if (visitError) {
        if (isMissingTableError(visitError.message) || /42501|permission denied/i.test(visitError.message)) {
          setVisitorStatsMissing(true);
        }
      } else {
        const perDay = new Map<string, Set<string>>();
        for (const row of (visitData as { visitor_id: string; visited_on: string }[]) || []) {
          if (!row.visited_on) continue;
          let set = perDay.get(row.visited_on);
          if (!set) {
            set = new Set<string>();
            perDay.set(row.visited_on, set);
          }
          set.add(row.visitor_id);
        }
        const days: { date: string; count: number }[] = [];
        for (let i = 29; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = localKey(d);
          days.push({ date: key, count: perDay.get(key)?.size ?? 0 });
        }
        setVisitorDays(days);
      }
      setVisitorStatsLoaded(true);
    }
    // Group-photo banner override: null when no override is saved.
    setStudentBannerSrc(await getStudentBanner(supabase));
    // The owner's admin Gemini key — null when it has not been set yet.
    setGeminiKey(await getAdminGeminiKey(supabase));
    // Monthly fallback budget + usage (restored 2026-12-08 with the
    // fallback): the cap row and the usage log live in
    // supabase-gemini-fallback.sql. A null cap means the cap row is
    // missing; a null usage means the usage table is missing or
    // unreadable (grants fix not run) — the panel says so plainly.
    const cap = await getFallbackMonthlyCap(supabase);
    setFallbackCap(cap);
    setFallbackCapInput(cap === null ? "" : String(cap));
    setFallbackUsed(await getFallbackMonthlyUsage(supabase));
    setAdminKeysLoaded(true);
  };

  const loadCodesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("discount_codes")
      .select("id, code, discount_percent, active, used_by, used_at, created_at")
      .order("created_at", { ascending: false });
    if (!fetchError && data) setCodes(data as DiscountCode[]);
  };

  const loadApplicationsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await fetchOnlineApplications(supabase);
    if (!fetchError && data) setApplications(data);
  };

  /** Approve or reject one application. Approval = admission OK — no
   *  email, no notification, no other side effect (owner, 2026-12-06). */
  const reviewApplication = async (id: string, status: "approved" | "rejected") => {
    const supabase = getSupabase();
    if (!supabase) return;
    setApplicationsError("");
    setReviewingId(id);
    const { error: updateError } = await supabase
      .from("admission_applications")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    setReviewingId(null);
    if (updateError) {
      setApplicationsError(updateError.message);
      return;
    }
    await loadApplicationsOnly();
  };

  const loadOfflineApplicationsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await fetchOfflineApplications(supabase);
    if (!fetchError && data) setOfflineApplications(data);
  };

  /** Approve or reject one offline application — the same rule as the
   *  online one: approval = admission OK, no email, no notification,
   *  no other side effect (owner, 2026-12-08). */
  const reviewOfflineApplication = async (id: string, status: "approved" | "rejected") => {
    const supabase = getSupabase();
    if (!supabase) return;
    setOfflineApplicationsError("");
    setOfflineReviewingId(id);
    const { error: updateError } = await supabase
      .from("offline_admission_applications")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    setOfflineReviewingId(null);
    if (updateError) {
      setOfflineApplicationsError(updateError.message);
      return;
    }
    await loadOfflineApplicationsOnly();
  };

  /** Send one application back for correction (owner, voice call
   *  2026-12-11 ~17:53): status sent_back + optional note the
   *  student sees; the student edits the same application and
   *  submits again (back to pending). Before
   *  supabase-admission-send-back.sql runs, the update fails on
   *  the missing column / old status constraint — show the
   *  setup-needed message instead of the raw error. */
  const sendBackApplication = async (id: string, note: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setApplicationsError("");
    setApplicationsNotice("");
    setReviewingId(id);
    const { error: updateError } = await supabase
      .from("admission_applications")
      .update({ status: "sent_back", correction_note: note || null, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    setReviewingId(null);
    if (updateError) {
      setApplicationsError(
        /correction_note|sent_back|check constraint/i.test(updateError.message)
          ? t("admin.common.sendBackSetupNeeded")
          : updateError.message,
      );
      return;
    }
    // Student notification (owner, 2026-12-12 ~13:32): the
    // correction note reaches the student's account so on login
    // they understand the mistake. A failed insert never undoes
    // the Send Back — it only warns here.
    const sentBackApp = applications.find((a) => a.id === id);
    const notif = await insertSendBackNotification(supabase, {
      applicationKind: "online",
      applicationId: id,
      email: sentBackApp?.email ?? null,
      studentUserId: sentBackApp?.student_user_id ?? null,
      note,
    });
    setApplicationsNotice(
      notif.ok
        ? t("admin.notifications.sendBackSent")
        : notif.reason === "no-account"
          ? t("admin.notifications.sendBackNoAccount")
          : t("admin.notifications.sendBackFailed"),
    );
    await loadApplicationsOnly();
  };

  /** Send one offline application back for correction — same rule
   *  as the online one above. */
  const sendBackOfflineApplication = async (id: string, note: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setOfflineApplicationsError("");
    setOfflineApplicationsNotice("");
    setOfflineReviewingId(id);
    const { error: updateError } = await supabase
      .from("offline_admission_applications")
      .update({ status: "sent_back", correction_note: note || null, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    setOfflineReviewingId(null);
    if (updateError) {
      setOfflineApplicationsError(
        /correction_note|sent_back|check constraint/i.test(updateError.message)
          ? t("admin.common.sendBackSetupNeeded")
          : updateError.message,
      );
      return;
    }
    // Student notification — same rule as the online Send Back
    // above (owner, 2026-12-12 ~13:32-13:36: online AND offline).
    const sentBackOfflineApp = offlineApplications.find((a) => a.id === id);
    const offlineNotif = await insertSendBackNotification(supabase, {
      applicationKind: "offline",
      applicationId: id,
      email: sentBackOfflineApp?.email ?? null,
      studentUserId: sentBackOfflineApp?.student_user_id ?? null,
      note,
    });
    setOfflineApplicationsNotice(
      offlineNotif.ok
        ? t("admin.notifications.sendBackSent")
        : offlineNotif.reason === "no-account"
          ? t("admin.notifications.sendBackNoAccount")
          : t("admin.notifications.sendBackFailed"),
    );
    await loadOfflineApplicationsOnly();
  };

  /** Save the admin-only office fields for one offline application
   *  (owner, voice call 2026-12-09 ~15:42 — "অফিসের ঘর এডিট-সেভ
   *  চালু করো"): serial no, receiver signature, date go into that
   *  student's record (supabase-office-fields.sql), so the admin
   *  Print/PDF shows the filled values. Empty = clear (null). Same
   *  admin-only update pattern as reviewOfflineApplication above. */
  const saveOfflineOfficeFields = async (
    id: string,
    fields: { office_serial_no: string; office_receiver_signature: string; office_date: string },
  ): Promise<{ ok: boolean; message?: string }> => {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, message: "Supabase সংযুক্ত নয়" };
    const { error: updateError } = await supabase
      .from("offline_admission_applications")
      .update({
        office_serial_no: fields.office_serial_no.trim() || null,
        office_receiver_signature: fields.office_receiver_signature.trim() || null,
        office_date: fields.office_date || null,
      })
      .eq("id", id);
    if (updateError) return { ok: false, message: updateError.message };
    await loadOfflineApplicationsOnly();
    return { ok: true };
  };

  /** Audit-log one admin edit/delete action (owner, 2026-12-11).
   *  Best effort like every other audit write: a missing
   *  audit_logs table never blocks the action itself. */
  const auditAdmin = async (
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, unknown>,
  ) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      await logAdminAction(
        supabase,
        { id: data.user.id, email: data.user.email || OWNER_EMAIL },
        action,
        entityType,
        entityId,
        details,
      );
    }
  };

  /** Save an edited online admission record (owner, 2026-12-11).
   *  Email is never touched — it is the student's login email. */
  const saveApplicationEdit = async (
    id: string,
    fields: AdmissionEditFields,
  ): Promise<{ ok: boolean; message?: string }> => {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, message: t("admin.edit.setupNeeded") };
    const { error: updateError } = await supabase
      .from("admission_applications")
      .update(fields)
      .eq("id", id);
    if (updateError) return { ok: false, message: updateError.message };
    await auditAdmin("admission_edit", "admission_application", id, { name: fields.name, mobile: fields.mobile });
    setApplicationsSaved(t("admin.edit.updated", { name: fields.name }));
    await loadApplicationsOnly();
    return { ok: true };
  };

  /** Reverse an online admission approval (owner, 2026-12-11):
   *  back to Pending. The confirmation warns that student login
   *  + recorded-class access stop until re-approved — the
   *  database gates both on status = approved. */
  const reverseApplicationApproval = async (a: AdmissionApplication) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.admission.reverseConfirm", { name: a.name }))) return;
    setApplicationsError("");
    setApplicationsSaved("");
    setApplicationActionBusyId(a.id);
    const { error: updateError } = await supabase
      .from("admission_applications")
      .update({ status: "pending", reviewed_at: null, correction_note: null })
      .eq("id", a.id);
    setApplicationActionBusyId(null);
    if (updateError) {
      setApplicationsError(updateError.message);
      return;
    }
    await auditAdmin("admission_reverse_approval", "admission_application", a.id, { name: a.name, mobile: a.mobile });
    setApplicationsSaved(t("admin.admission.reversed", { name: a.name }));
    await loadApplicationsOnly();
  };

  /** Delete one online admission application forever (owner,
   *  2026-12-11). Needs the owner DELETE policy + grant in
   *  supabase-admin-edit-delete.sql; before that runs, the
   *  delete is refused and the setup message shows instead. */
  const deleteApplication = async (a: AdmissionApplication) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const confirmKey = a.status === "approved"
      ? "admin.admission.deleteApprovedConfirm"
      : "admin.admission.deleteConfirm";
    if (!window.confirm(t(confirmKey, { name: a.name, mobile: a.mobile }))) return;
    setApplicationsError("");
    setApplicationsSaved("");
    setApplicationActionBusyId(a.id);
    const { data: deleted, error: deleteError } = await supabase
      .from("admission_applications")
      .delete()
      .eq("id", a.id)
      .select("id");
    setApplicationActionBusyId(null);
    if (deleteError || !deleted || deleted.length === 0) {
      setApplicationsError(
        deleteError && !isEditDeleteSetupError(deleteError.message)
          ? deleteError.message
          : t("admin.edit.setupNeeded"),
      );
      return;
    }
    await auditAdmin("admission_delete", "admission_application", a.id, { name: a.name, mobile: a.mobile, status: a.status });
    setApplicationsSaved(t("admin.admission.deleted", { name: a.name }));
    await loadApplicationsOnly();
  };

  /** Save an edited offline admission record (owner, 2026-12-11).
   *  Email is never touched — it is the student's login email.
   *  Empty optional fields save as null; amount/year must be
   *  numbers when typed. */
  const saveOfflineApplicationEdit = async (
    id: string,
    fields: OfflineAdmissionEditFields,
  ): Promise<{ ok: boolean; message?: string }> => {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, message: t("admin.edit.setupNeeded") };
    const amountText = fields.payment_amount.trim();
    const amount = amountText === "" ? null : Number(amountText);
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
      return { ok: false, message: t("admin.offlineAdmission.paymentAmount") + ": " + amountText };
    }
    const yearText = fields.session_year.trim();
    const year = yearText === "" ? null : parseInt(yearText, 10);
    if (year !== null && (!Number.isFinite(year) || year < 2000 || year > 2100)) {
      return { ok: false, message: t("admin.offlineAdmission.sessionYear") + ": " + yearText };
    }
    const { error: updateError } = await supabase
      .from("offline_admission_applications")
      .update({
        application_date: fields.application_date.trim(),
        name: fields.name.trim(),
        father_name: fields.father_name.trim(),
        mother_name: fields.mother_name.trim(),
        dob_words: fields.dob_words.trim(),
        address: fields.address.trim(),
        education: fields.education.trim() || null,
        mobile: fields.mobile.trim(),
        payment_method: fields.payment_method || null,
        payment_mobile: fields.payment_mobile.trim() || null,
        payment_trxid: fields.payment_trxid.trim() || null,
        payment_amount: amount,
        session_from_month: fields.session_from_month.trim() || null,
        session_to_month: fields.session_to_month.trim() || null,
        session_year: year,
      })
      .eq("id", id);
    if (updateError) return { ok: false, message: updateError.message };
    await auditAdmin("offline_admission_edit", "offline_admission_application", id, { name: fields.name.trim(), mobile: fields.mobile.trim() });
    setOfflineApplicationsSaved(t("admin.edit.updated", { name: fields.name.trim() }));
    await loadOfflineApplicationsOnly();
    return { ok: true };
  };

  /** Reverse an offline admission approval — same rule and same
   *  login/recorded-class warning as the online one. */
  const reverseOfflineApplicationApproval = async (a: OfflineAdmissionApplication) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.admission.reverseConfirm", { name: a.name }))) return;
    setOfflineApplicationsError("");
    setOfflineApplicationsSaved("");
    setOfflineApplicationActionBusyId(a.id);
    const { error: updateError } = await supabase
      .from("offline_admission_applications")
      .update({ status: "pending", reviewed_at: null, correction_note: null })
      .eq("id", a.id);
    setOfflineApplicationActionBusyId(null);
    if (updateError) {
      setOfflineApplicationsError(updateError.message);
      return;
    }
    await auditAdmin("offline_admission_reverse_approval", "offline_admission_application", a.id, { name: a.name, mobile: a.mobile });
    setOfflineApplicationsSaved(t("admin.admission.reversed", { name: a.name }));
    await loadOfflineApplicationsOnly();
  };

  /** Delete one offline admission application forever. Needs
   *  supabase-admin-edit-delete.sql, like the online delete. */
  const deleteOfflineApplication = async (a: OfflineAdmissionApplication) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const confirmKey = a.status === "approved"
      ? "admin.admission.deleteApprovedConfirm"
      : "admin.admission.deleteConfirm";
    if (!window.confirm(t(confirmKey, { name: a.name, mobile: a.mobile }))) return;
    setOfflineApplicationsError("");
    setOfflineApplicationsSaved("");
    setOfflineApplicationActionBusyId(a.id);
    const { data: deleted, error: deleteError } = await supabase
      .from("offline_admission_applications")
      .delete()
      .eq("id", a.id)
      .select("id");
    setOfflineApplicationActionBusyId(null);
    if (deleteError || !deleted || deleted.length === 0) {
      setOfflineApplicationsError(
        deleteError && !isEditDeleteSetupError(deleteError.message)
          ? deleteError.message
          : t("admin.edit.setupNeeded"),
      );
      return;
    }
    await auditAdmin("offline_admission_delete", "offline_admission_application", a.id, { name: a.name, mobile: a.mobile, status: a.status });
    setOfflineApplicationsSaved(t("admin.admission.deleted", { name: a.name }));
    await loadOfflineApplicationsOnly();
  };

  /** Save the admission page text (owner, 2026-12-06 ~15:03): the two
   *  date lines on the public /admission page. Only works once the
   *  rows exist (supabase-admission-text.sql). */
  const saveAdmissionText = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const dates = admissionTextDates.trim();
    const classStart = admissionTextClassStart.trim();
    if (!dates || !classStart) {
      setAdmissionTextMessage(t("admin.admission.bothLines"));
      return;
    }
    setAdmissionTextMessage("");
    setAdmissionTextSeedMissing(false);
    setAdmissionTextBusy(true);
    const result = await setAdmissionText(supabase, dates, classStart);
    setAdmissionTextBusy(false);
    if (!result.ok) {
      setAdmissionTextSeedMissing(result.seedMissing);
      setAdmissionTextMessage(result.message);
      return;
    }
    setAdmissionTextDates(dates);
    setAdmissionTextClassStart(classStart);
    setAdmissionTextMessage(t("admin.admission.textSaved"));
  };

  /** Save the CSVGen Pro name + link (owner, 2026-12-09 ~16:10):
   *  the name + link in the box on the public /about page. Only
   *  works once the rows exist (supabase-csvgen-link.sql). The link
   *  must be a full http(s) URL — it opens in a new tab. */
  /** Flip the pricing system switch (owner, 2026-12-12). Only
   *  saves once the seed row exists (supabase-pricing-toggle.sql);
   *  until then the site stays OFF and this shows the setup notice. */
  const togglePricingSystem = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const next = !pricingOn;
    setPricingMessage("");
    setPricingBusy(true);
    const result = await setPricingEnabled(supabase, next);
    setPricingBusy(false);
    if (!result.ok) {
      setPricingSeedMissing(result.seedMissing);
      setPricingMessage(result.message);
      return;
    }
    setPricingSeedMissing(false);
    setPricingOn(next);
    setPricingMessage(t(next ? "admin.pricingToggle.savedOn" : "admin.pricingToggle.savedOff"));
  };

  /** Flip the Creator Studio show/hide switch (owner, 2026-12-12).
   *  Only saves once the seed row exists
   *  (supabase-creator-studio-toggle.sql); until then the Studio
   *  stays OPEN and this shows the setup notice. */
  const toggleCreatorStudio = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const next = !studioOn;
    setStudioMessage("");
    setStudioBusy(true);
    const result = await setStudioEnabled(supabase, next);
    setStudioBusy(false);
    if (!result.ok) {
      setStudioSeedMissing(result.seedMissing);
      setStudioMessage(result.message);
      return;
    }
    setStudioSeedMissing(false);
    setStudioOn(next);
    setStudioMessage(t(next ? "admin.studioToggle.savedOn" : "admin.studioToggle.savedOff"));
  };

  /** Flip one Creator Studio section switch (owner, 2026-12-12
   *  ~13:04). Only saves once the seed rows exist
   *  (supabase-studio-section-toggles.sql); until then every
   *  section stays OPEN and this shows the setup notice. */
  const toggleStudioSection = async (slug: string, labelKey: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const next = !(sectionToggles[slug]?.enabled ?? true);
    setSectionMessage("");
    setSectionBusySlug(slug);
    const result = await setStudioSectionEnabled(supabase, slug, next);
    setSectionBusySlug(null);
    if (!result.ok) {
      setSectionSeedMissing(result.seedMissing);
      setSectionMessage(result.message);
      return;
    }
    setSectionSeedMissing(false);
    setSectionToggles((prev) => ({
      ...prev,
      [slug]: { enabled: next, seeded: true },
    }));
    setSectionMessage(
      t(next ? "admin.sectionToggles.savedOn" : "admin.sectionToggles.savedOff", {
        name: t(labelKey),
      }),
    );
  };

  /** Flip the homepage video show/hide switch (owner,
   *  2026-12-12 ~14:04). Only saves once the seed row exists
   *  (supabase-homepage-video-toggle.sql); until then the
   *  video stays SHOWING and this shows the setup notice. The
   *  homepage is ISR 60, so the flip appears within about a
   *  minute. Hiding deletes nothing. */
  const toggleHomepageVideoVisibility = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const next = !homepageVideoOn;
    setHomepageVideoToggleMessage("");
    setHomepageVideoToggleBusy(true);
    const result = await setHomepageVideoEnabled(supabase, next);
    setHomepageVideoToggleBusy(false);
    if (!result.ok) {
      setHomepageVideoToggleSeedMissing(result.seedMissing);
      setHomepageVideoToggleMessage(result.message);
      return;
    }
    setHomepageVideoToggleSeedMissing(false);
    setHomepageVideoOn(next);
    setHomepageVideoToggleMessage(
      t(next ? "admin.homepageVideo.toggleSavedOn" : "admin.homepageVideo.toggleSavedOff"),
    );
  };

  /** Open an admin notification: mark it read and jump to the
   *  relevant admission list (owner, 2026-12-12 ~13:36). */
  const openAdminNotification = (n: AppNotification) => {
    setAdminNotifications((prev) =>
      prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)),
    );
    const supabase = getSupabase();
    if (supabase) void markNotificationRead(supabase, n.id);
    if (n.application_kind === "offline") {
      setOfflineAdmissionSubTab("pending");
      setActiveTab("offlineAdmission");
    } else if (n.application_kind === "online") {
      setAdmissionSubTab("pending");
      setShowStudentInfo(false);
      setActiveTab("admission");
    }
    setSidebarOpen(false);
  };

  /** Mark every admin notification read. */
  const markAllAdminNotificationsRead = () => {
    setAdminNotifications((prev) => prev.map((x) => ({ ...x, is_read: true })));
    const supabase = getSupabase();
    if (supabase) void markAllNotificationsRead(supabase);
  };

  const saveCsvgenLink = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const name = csvgenName.trim();
    const link = csvgenLink.trim();
    if (!name || !link || !/^https?:\/\//i.test(link)) {
      setCsvgenMessage(t("admin.csvgen.bothFields"));
      return;
    }
    setCsvgenMessage("");
    setCsvgenSeedMissing(false);
    setCsvgenBusy(true);
    const result = await setCsvgenLink(supabase, name, link);
    setCsvgenBusy(false);
    if (!result.ok) {
      setCsvgenSeedMissing(result.seedMissing);
      setCsvgenMessage(result.message);
      return;
    }
    setCsvgenName(name);
    setCsvgenLinkField(link);
    setCsvgenMessage(t("admin.csvgen.saved"));
  };

  /** Save the social media links (owner, voice call 2026-12-10
   *  ~13:02): the footer links on the homepage and every page. Only
   *  works once the rows exist (supabase-social-links.sql). A
   *  non-empty link must be a full http(s) URL — it opens in a new
   *  tab; an empty value clears that platform (the footer hides it). */
  const saveSocialLinks = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const values = { ...socialValues };
    for (const p of SOCIAL_PLATFORMS) {
      values[p.id] = values[p.id].trim();
      if (values[p.id] && !/^https?:\/\//i.test(values[p.id])) {
        setSocialMessage(t("admin.socialLinks.invalidUrl", { label: p.label }));
        return;
      }
    }
    setSocialMessage("");
    setSocialSeedMissing(false);
    setSocialBusy(true);
    const result = await setSocialLinks(supabase, values);
    setSocialBusy(false);
    if (!result.ok) {
      setSocialSeedMissing(result.seedMissing);
      setSocialMessage(result.message);
      return;
    }
    setSocialValues(values);
    setSocialMessage(t("admin.socialLinks.saved"));
  };

  /** Homepage video pick (owner, voice call 2026-12-11 ~15:46):
   *  MP4/WebM only, max 50 MB — refused up front with a clear
   *  message instead of failing mid-upload. */
  const pickHomepageVideoFile = (f: File | undefined | null) => {
    if (!f) return;
    setHomepageVideoSaved("");
    if (!homepageVideoFileKind(f)) {
      setHomepageVideoFile(null);
      setHomepageVideoFileName("");
      setHomepageVideoError(t("admin.homepageVideo.invalidFile"));
      return;
    }
    if (f.size > HOMEPAGE_VIDEO_MAX_BYTES) {
      setHomepageVideoFile(null);
      setHomepageVideoFileName("");
      setHomepageVideoError(
        t("admin.homepageVideo.tooBig", { mb: (f.size / 1024 / 1024).toFixed(1) }),
      );
      return;
    }
    setHomepageVideoError("");
    setHomepageVideoFile(f);
    setHomepageVideoFileName(f.name);
  };

  /** Upload/replace the homepage video (owner, voice call
   *  2026-12-11 ~15:46): the new file goes to the homepage-video
   *  Storage bucket and becomes the video the homepage plays;
   *  the previous custom file is deleted. Before the one-time
   *  setup SQL runs this shows the setup-needed message and the
   *  default video keeps playing — never a silent failure. */
  const uploadHomepageVideoFile = async () => {
    const supabase = getSupabase();
    if (!supabase || homepageVideoBusy) return;
    if (!homepageVideoFile) {
      setHomepageVideoError(t("admin.homepageVideo.fileFirst"));
      return;
    }
    setHomepageVideoError("");
    setHomepageVideoSaved("");
    setHomepageVideoBusy(true);
    const result = await uploadHomepageVideo(supabase, homepageVideoFile, homepageVideoPath);
    setHomepageVideoBusy(false);
    if (!result.ok) {
      setHomepageVideoSetupMissing(result.setupMissing);
      setHomepageVideoError(
        result.setupMissing ? t("admin.homepageVideo.setupNeeded") : result.message,
      );
      return;
    }
    setHomepageVideoSetupMissing(false);
    setHomepageVideoPath(result.path);
    setHomepageVideoUrl(result.url);
    setHomepageVideoFile(null);
    setHomepageVideoFileName("");
    setHomepageVideoSaved(t("admin.homepageVideo.uploaded"));
  };

  /** Remove the custom homepage video (owner, voice call
   *  2026-12-11 ~15:46): the bundled default logo-animation
   *  video plays again; the uploaded file is deleted from
   *  Storage. The bundled default itself is never touched. */
  const removeHomepageVideoFile = async () => {
    const supabase = getSupabase();
    if (!supabase || homepageVideoBusy || !homepageVideoPath) return;
    if (!window.confirm(t("admin.homepageVideo.removeConfirm"))) return;
    setHomepageVideoError("");
    setHomepageVideoSaved("");
    setHomepageVideoBusy(true);
    const result = await removeHomepageVideo(supabase, homepageVideoPath);
    setHomepageVideoBusy(false);
    if (!result.ok) {
      setHomepageVideoSetupMissing(result.setupMissing);
      setHomepageVideoError(
        result.setupMissing ? t("admin.homepageVideo.setupNeeded") : result.message,
      );
      return;
    }
    setHomepageVideoSetupMissing(false);
    setHomepageVideoPath("");
    setHomepageVideoUrl(null);
    setHomepageVideoSaved(t("admin.homepageVideo.removed"));
  };

  /** Show/hide the admission banner (owner, voice call
   *  2026-12-12 ~11:35): flips admission_banner_enabled. Only
   *  saves once the seed rows exist
   *  (supabase-admission-banner.sql); until then the supplied
   *  default banner keeps showing and this shows the setup
   *  notice. */
  const toggleAdmissionBanner = async () => {
    const supabase = getSupabase();
    if (!supabase || admissionBannerBusy) return;
    const next = !admissionBannerEnabled;
    setAdmissionBannerError("");
    setAdmissionBannerSaved("");
    setAdmissionBannerBusy(true);
    const result = await setAdmissionBannerEnabled(supabase, next);
    setAdmissionBannerBusy(false);
    if (!result.ok) {
      setAdmissionBannerSetupMissing(result.setupMissing);
      setAdmissionBannerError(
        result.setupMissing ? t("admin.admissionBanner.setupNeeded") : result.message,
      );
      return;
    }
    setAdmissionBannerSetupMissing(false);
    setAdmissionBannerEnabledState(next);
    setAdmissionBannerSaved(
      t(next ? "admin.admissionBanner.shownSaved" : "admin.admissionBanner.hiddenSaved"),
    );
  };

  /** Admission banner image pick (owner, 2026-12-12 ~11:35):
   *  image files only, max 5 MB — refused up front with a clear
   *  message instead of failing mid-upload. */
  const pickAdmissionBannerFile = (f: File | undefined | null) => {
    if (!f) return;
    setAdmissionBannerSaved("");
    if (!admissionBannerFileKind(f)) {
      setAdmissionBannerFile(null);
      setAdmissionBannerFileName("");
      setAdmissionBannerError(t("admin.admissionBanner.invalidFile"));
      return;
    }
    if (f.size > ADMISSION_BANNER_MAX_BYTES) {
      setAdmissionBannerFile(null);
      setAdmissionBannerFileName("");
      setAdmissionBannerError(
        t("admin.admissionBanner.tooBig", { mb: (f.size / 1024 / 1024).toFixed(1) }),
      );
      return;
    }
    setAdmissionBannerError("");
    setAdmissionBannerFile(f);
    setAdmissionBannerFileName(f.name);
  };

  /** Upload/replace the admission banner image (owner,
   *  2026-12-12 ~11:35): the new image goes to the
   *  admission-banner Storage bucket and becomes the banner
   *  the homepage shows; the previous uploaded file is
   *  deleted. Before the one-time setup SQL runs this shows
   *  the setup-needed message and the supplied default banner
   *  keeps showing — never a silent failure. */
  const uploadAdmissionBannerFile = async () => {
    const supabase = getSupabase();
    if (!supabase || admissionBannerBusy) return;
    if (!admissionBannerFile) {
      setAdmissionBannerError(t("admin.admissionBanner.fileFirst"));
      return;
    }
    setAdmissionBannerError("");
    setAdmissionBannerSaved("");
    setAdmissionBannerBusy(true);
    const result = await uploadAdmissionBannerImage(
      supabase,
      admissionBannerFile,
      admissionBannerImagePath,
    );
    setAdmissionBannerBusy(false);
    if (!result.ok) {
      setAdmissionBannerSetupMissing(result.setupMissing);
      setAdmissionBannerError(
        result.setupMissing ? t("admin.admissionBanner.setupNeeded") : result.message,
      );
      return;
    }
    setAdmissionBannerSetupMissing(false);
    setAdmissionBannerImagePath(result.path || "");
    setAdmissionBannerImageSrc(result.src || ADMISSION_BANNER_DEFAULT_SRC);
    setAdmissionBannerFile(null);
    setAdmissionBannerFileName("");
    setAdmissionBannerSaved(t("admin.admissionBanner.uploaded"));
  };

  /** Reset to the supplied default banner (owner, 2026-12-12
   *  ~11:35): the bundled "ভর্তি চলছে" image shows again; the
   *  uploaded file is deleted from Storage. The bundled
   *  default itself is never touched. */
  const resetAdmissionBannerFile = async () => {
    const supabase = getSupabase();
    if (!supabase || admissionBannerBusy || !admissionBannerImagePath) return;
    if (!window.confirm(t("admin.admissionBanner.resetConfirm"))) return;
    setAdmissionBannerError("");
    setAdmissionBannerSaved("");
    setAdmissionBannerBusy(true);
    const result = await resetAdmissionBannerImage(supabase, admissionBannerImagePath);
    setAdmissionBannerBusy(false);
    if (!result.ok) {
      setAdmissionBannerSetupMissing(result.setupMissing);
      setAdmissionBannerError(
        result.setupMissing ? t("admin.admissionBanner.setupNeeded") : result.message,
      );
      return;
    }
    setAdmissionBannerSetupMissing(false);
    setAdmissionBannerImagePath("");
    setAdmissionBannerImageSrc(ADMISSION_BANNER_DEFAULT_SRC);
    setAdmissionBannerSaved(t("admin.admissionBanner.resetDone"));
  };

  /** Save the Payoneer Sign Up name + link (owner, 2026-12-09
   *  ~18:54): the name + referral link in the header button between
   *  All Stock Market and CSVGen Pro. Only works once the rows exist
   *  (supabase-payoneer-link.sql). The link must be a full http(s)
   *  URL — it opens in a new tab. */
  const savePayoneerLink = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const name = payoneerName.trim();
    const link = payoneerLink.trim();
    if (!name || !link || !/^https?:\/\//i.test(link)) {
      setPayoneerMessage(t("admin.payoneer.bothFields"));
      return;
    }
    setPayoneerMessage("");
    setPayoneerSeedMissing(false);
    setPayoneerBusy(true);
    const result = await setPayoneerLink(supabase, name, link);
    setPayoneerBusy(false);
    if (!result.ok) {
      setPayoneerSeedMissing(result.seedMissing);
      setPayoneerMessage(result.message);
      return;
    }
    setPayoneerName(name);
    setPayoneerLinkField(link);
    setPayoneerMessage(t("admin.payoneer.saved"));
  };

  /** Save the offline payment settings (owner, 2026-12-09 ~19:03):
   *  the bKash receiving number + amount the form's payment box
   *  shows. Only works once the rows exist
   *  (supabase-offline-payment.sql). The amount is digits only. */
  const saveOfflinePaymentSettings = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const bkashNumber = offlineBkashNumber.trim();
    const amount = offlinePaymentAmount.trim().replace(/[^\d]/g, "");
    if (!bkashNumber || !amount || Number(amount) <= 0) {
      setOfflinePaymentMessage(t("admin.offlinePayment.bothFields"));
      return;
    }
    setOfflinePaymentMessage("");
    setOfflinePaymentSeedMissing(false);
    setOfflinePaymentBusy(true);
    const result = await setOfflinePaymentSettings(supabase, bkashNumber, amount);
    setOfflinePaymentBusy(false);
    if (!result.ok) {
      setOfflinePaymentSeedMissing(result.seedMissing);
      setOfflinePaymentMessage(result.message);
      return;
    }
    setOfflineBkashNumber(bkashNumber);
    setOfflinePaymentAmount(amount);
    setOfflinePaymentMessage(t("admin.offlinePayment.saved"));
  };

  /** Save the All Stock Market referral links (owner, 2026-12-09
   *  ~16:19): the referral links in the box on the public /about
   *  page, next to the CSVGen Pro box. Only works once the row
   *  exists (supabase-stock-market-links.sql). Rows left blank on
   *  both fields are dropped; every other row needs a name and a
   *  full http(s) link. No cap on the number of links. */
  const saveStockMarketLinks = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const cleaned = stockLinks
      .map((row) => ({ name: row.name.trim(), link: row.link.trim() }))
      .filter((row) => row.name || row.link);
    if (cleaned.some((row) => !row.name || !row.link || !/^https?:\/\//i.test(row.link))) {
      setStockLinksMessage(t("admin.stockMarket.invalid"));
      return;
    }
    setStockLinksMessage("");
    setStockLinksSeedMissing(false);
    setStockLinksBusy(true);
    const result = await setStockMarketLinks(supabase, cleaned);
    setStockLinksBusy(false);
    if (!result.ok) {
      setStockLinksSeedMissing(result.seedMissing);
      setStockLinksMessage(result.message);
      return;
    }
    setStockLinks(cleaned);
    setStockLinksMessage(t("admin.stockMarket.saved"));
  };

  const loadPaidClassesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data: paidClassData } = await supabase
      .from("paid_classes")
      .select("id, title, description, price_bdt, video_count, created_at")
      .order("created_at", { ascending: false });
    if (paidClassData) setPaidClasses(paidClassData as PaidClass[]);
    const { data: paidVideoData } = await supabase
      .from("paid_class_videos")
      .select("id, class_id, kind, title, storage_path, youtube_video_id, description, sort_order, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (paidVideoData) setPaidClassVideos(paidVideoData as PaidClassVideo[]);
    const { data: classPaymentData } = await supabase
      .from("class_payments")
      .select("id, user_id, class_id, email, amount_bdt, sender_bkash_number, trx_id, status, created_at, reviewed_at")
      .order("created_at", { ascending: false });
    if (classPaymentData) setClassPayments(classPaymentData as ClassPayment[]);
    // Purchasers (owner, 2026-12-11): who unlocked each class.
    const { data: classAccessData } = await supabase
      .from("class_access")
      .select("id, user_id, class_id, payment_id, granted_at")
      .order("granted_at", { ascending: false });
    if (classAccessData) setClassAccess(classAccessData as ClassAccess[]);
  };

  const loadCertificatesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase
      .from("certificates")
      .select("id, registration_number, mobile_number, file_path, file_name, created_at")
      .order("created_at", { ascending: false });
    if (data) setCertificates(data as CertificateRecord[]);
  };

  const loadStudentPhotosOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await fetchStudentPhotos(supabase);
    if (data) setStudentPhotos(data as StudentPhotoRecord[]);
  };

  const loadNoticesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("notices")
      .select("id, title, file_path, file_name, file_size, created_at")
      .order("created_at", { ascending: false });
    if (error) {
      if (isMissingTableError(error.message)) setNoticesMissing(true);
      return;
    }
    setNoticesMissing(false);
    if (data) setNotices(data as NoticeRecord[]);
  };

  /** Notice PDF pick (owner, 2026-12-11): PDF only, max 20 MB —
   *  refused up front with a clear message instead of failing
   *  mid-upload. Used by both the add form and the edit form. */
  const pickNoticeFile = (
    f: File | undefined | null,
    setFile: (file: File | null) => void,
    setFileName: (name: string) => void,
  ) => {
    setNoticesSaved("");
    if (!f) {
      setFile(null);
      setFileName("");
      return;
    }
    if (!isNoticePdfFile(f)) {
      setFile(null);
      setFileName("");
      setNoticesError(t("admin.noticeBoard.invalidFile"));
      return;
    }
    if (f.size > NOTICE_PDF_MAX_BYTES) {
      setFile(null);
      setFileName("");
      setNoticesError(t("admin.noticeBoard.tooBig", { mb: (f.size / (1024 * 1024)).toFixed(1) }));
      return;
    }
    setNoticesError("");
    setFile(f);
    setFileName(f.name);
  };

  /** Add a notice (owner, 2026-12-11): title + PDF only. The
   *  file goes to the public notice-pdfs bucket under a random
   *  name; if the row insert fails the uploaded file is removed
   *  so nothing orphaned is left behind. Before
   *  supabase-notice-board.sql runs, the plain setup message
   *  shows and nothing changes. */
  const addNotice = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const title = noticeTitle.trim();
    if (!title) {
      setNoticesError(t("admin.noticeBoard.titleFirst"));
      return;
    }
    if (!noticeFile) {
      setNoticesError(t("admin.noticeBoard.fileFirst"));
      return;
    }
    setNoticesError("");
    setNoticesSaved("");
    setNoticeBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, "notice-pdfs", path, noticeFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setNoticeBusy(false);
      if (/not found|bucket/i.test(uploadError.message)) {
        setNoticesMissing(true);
        setNoticesError(t("admin.noticeBoard.setupNeeded"));
      } else {
        setNoticesError(uploadError.message);
      }
      return;
    }
    const { data: inserted, error } = await supabase
      .from("notices")
      .insert({ title, file_path: path, file_name: noticeFile.name, file_size: noticeFile.size })
      .select("id")
      .single();
    setNoticeBusy(false);
    if (error) {
      await supabase.storage.from("notice-pdfs").remove([path]);
      if (isMissingTableError(error.message)) {
        setNoticesMissing(true);
        setNoticesError(t("admin.noticeBoard.setupNeeded"));
      } else {
        setNoticesError(error.message);
      }
      return;
    }
    await auditAdmin("notice_add", "notice", inserted?.id || path, { title, file_name: noticeFile.name });
    setNoticeTitle("");
    setNoticeFile(null);
    setNoticeFileName("");
    setNoticesSaved(t("admin.noticeBoard.added", { title }));
    await loadNoticesOnly();
  };

  /** Save an edited notice (owner, 2026-12-11): title, and
   *  optionally a replacement PDF. Upload-first-then-update —
   *  the new file is stored before the row changes, and the
   *  old file is removed only after the row points at the new
   *  one, so a failed replace never breaks the live notice. */
  const saveNoticeEdit = async (notice: NoticeRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const title = editNoticeTitle.trim();
    if (!title) {
      setNoticesError(t("admin.edit.titleRequired"));
      return;
    }
    setNoticesError("");
    setNoticesSaved("");
    setNoticeBusy(true);
    let newPath: string | null = null;
    if (editNoticeFile) {
      newPath = `${crypto.randomUUID()}.pdf`;
      const { error: uploadError } = await uploadViaSignedUrl(supabase, "notice-pdfs", newPath, editNoticeFile, { contentType: "application/pdf", upsert: false });
      if (uploadError) {
        setNoticeBusy(false);
        if (/not found|bucket/i.test(uploadError.message)) {
          setNoticesMissing(true);
          setNoticesError(t("admin.noticeBoard.setupNeeded"));
        } else {
          setNoticesError(uploadError.message);
        }
        return;
      }
    }
    const { error } = await supabase
      .from("notices")
      .update(
        newPath && editNoticeFile
          ? { title, file_path: newPath, file_name: editNoticeFile.name, file_size: editNoticeFile.size }
          : { title },
      )
      .eq("id", notice.id);
    setNoticeBusy(false);
    if (error) {
      // Row unchanged — remove the just-uploaded replacement so
      // the live notice keeps its old, working PDF.
      if (newPath) await supabase.storage.from("notice-pdfs").remove([newPath]);
      if (isMissingTableError(error.message)) {
        setNoticesMissing(true);
        setNoticesError(t("admin.noticeBoard.setupNeeded"));
      } else {
        setNoticesError(error.message);
      }
      return;
    }
    await auditAdmin("notice_edit", "notice", notice.id, {
      title,
      replaced_pdf: !!newPath,
      file_name: editNoticeFile?.name || notice.file_name,
    });
    setEditingNoticeId(null);
    setEditNoticeFile(null);
    setEditNoticeFileName("");
    if (newPath) {
      const { error: removeError } = await supabase.storage.from("notice-pdfs").remove([notice.file_path]);
      if (removeError) {
        console.error("[notice-edit] old PDF could not be removed", {
          bucket: "notice-pdfs",
          path: notice.file_path,
          reason: removeError.message,
        });
        setNoticesError(t("admin.noticeBoard.oldFileLeft"));
      }
    }
    setNoticesSaved(t("admin.noticeBoard.updated", { title }));
    await loadNoticesOnly();
  };

  /** Delete a notice (owner, 2026-12-11): confirmation naming
   *  the notice; row FIRST, then the file — a leftover file
   *  after a deleted row is harmless (nothing points to it),
   *  and a partial failure is reported plainly. */
  const deleteNotice = async (notice: NoticeRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.noticeBoard.deleteConfirm", { title: notice.title }))) return;
    setNoticesError("");
    setNoticesSaved("");
    setDeletingNoticeId(notice.id);
    const { error } = await supabase.from("notices").delete().eq("id", notice.id);
    setDeletingNoticeId(null);
    if (error) {
      if (isMissingTableError(error.message)) {
        setNoticesMissing(true);
        setNoticesError(t("admin.noticeBoard.setupNeeded"));
      } else {
        setNoticesError(error.message);
      }
      return;
    }
    await auditAdmin("notice_delete", "notice", notice.id, { title: notice.title, file_name: notice.file_name });
    const { error: removeError } = await supabase.storage.from("notice-pdfs").remove([notice.file_path]);
    if (removeError) {
      console.error("[notice-delete] stored PDF could not be removed", {
        bucket: "notice-pdfs",
        path: notice.file_path,
        reason: removeError.message,
      });
      setNoticesError(t("admin.noticeBoard.deleteFileLeft"));
    }
    if (editingNoticeId === notice.id) setEditingNoticeId(null);
    setNoticesSaved(t("admin.noticeBoard.deleted", { title: notice.title }));
    await loadNoticesOnly();
  };

  const loadBannerPhotosOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let { data }: { data: any[] | null } = await supabase
      .from("student_banner_photos")
      .select("id, image_data, image_path, created_at")
      .order("created_at", { ascending: true });
    if (!data) {
      ({ data } = await supabase
        .from("student_banner_photos")
        .select("id, image_data, created_at")
        .order("created_at", { ascending: true }));
    }
    if (data) setBannerPhotos(data as StudentBannerPhotoRecord[]);
  };

  const loadIdCardsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase
      .from("id_cards")
      .select("id, registration_number, mobile_number, file_path, file_name, file_size, created_at")
      .order("created_at", { ascending: false });
    if (data) setIdCards(data as IdCardRecord[]);
  };

  const loadRegCardsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase
      .from("registration_cards")
      .select("id, registration_number, mobile_number, file_path, file_name, file_size, created_at")
      .order("created_at", { ascending: false });
    if (data) setRegCards(data as RegistrationCardRecord[]);
  };

  /** Insert a paid class from the create form. Returns the new class
   *  id, or null when validation/insert fails. Shared by "Create
   *  class" and by the video buttons in the create box, which create
   *  the class first so the upload is visible before any class
   *  exists (owner, 2026-12-06 ~15:31). */
  const insertPaidClass = async (): Promise<string | null> => {
    const supabase = getSupabase();
    if (!supabase) return null;
    const title = newClassTitle.trim();
    const price = parseInt(newClassPrice.trim(), 10);
    if (!title) {
      setPaidClassesError(t("admin.classes.titleFirst"));
      return null;
    }
    if (!Number.isFinite(price) || price < 0) {
      setPaidClassesError(t("admin.classes.priceTaka"));
      return null;
    }
    setPaidClassesError("");
    setClassSaved("");
    setClassBusy(true);
    const { data: createdClass, error } = await supabase
      .from("paid_classes")
      .insert({
        title,
        description: newClassDescription.trim(),
        price_bdt: price,
      })
      .select("id")
      .single();
    setClassBusy(false);
    if (error) {
      if (isMissingTableError(error.message)) setPaidClassesMissing(true);
      else setPaidClassesError(error.message);
      return null;
    }
    setNewClassTitle("");
    setNewClassPrice("");
    setNewClassDescription("");
    await loadPaidClassesOnly();
    return createdClass ? createdClass.id : null;
  };

  /** Create a paid class (owner, 2026-12-06): title, price in ৳,
   *  description. Class names and prices are his — nothing is
   *  invented here; he types them in the form. */
  const createPaidClass = async () => {
    const classId = await insertPaidClass();
    if (!classId) return;
    setClassSaved(t("admin.classes.classCreated"));
    // The video-upload form opens right away for the new class
    // (owner, 2026-12-06): with no class yet there was no upload
    // visible anywhere, so the owner saw no video-upload option.
    clearVideoForm();
    setVideoClassId(classId);
  };

  /** Create the class from the create box, then add the video that
   *  is already picked in the box (owner, 2026-12-06 ~15:31): the
   *  upload fields live in the create flow itself, so the upload
   *  option is visible on the tab before any class exists. The
   *  per-class form then opens on the new class, so the owner sees
   *  the video there too. */
  const createClassAndUploadVideo = async () => {
    if (!videoFile) {
      setPaidClassesError(t("admin.classes.chooseVideoFirst"));
      return;
    }
    const classId = await insertPaidClass();
    if (!classId) return;
    await uploadClassVideo(classId);
    setVideoClassId(classId);
  };

  const createClassAndAddYouTubeVideo = async () => {
    if (!videoYouTubeUrl.trim()) {
      setPaidClassesError(t("admin.classes.pasteYoutubeFirst"));
      return;
    }
    const classId = await insertPaidClass();
    if (!classId) return;
    await addYouTubeVideo(classId);
    setVideoClassId(classId);
  };

  /** Change a class price (owner, 2026-12-06 ~13:38): the price is
   *  set at creation and can be changed here anytime. Students see
   *  the new price on the homepage, /paid-classes and their
   *  dashboard right away. Already-approved students keep access;
   *  a price change never locks them out. */
  const saveClassPrice = async (classId: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const price = parseInt(priceEditValue.trim(), 10);
    if (!Number.isFinite(price) || price < 0) {
      setPaidClassesError(t("admin.classes.newPriceTaka"));
      return;
    }
    setPaidClassesError("");
    setPriceBusy(true);
    const { error } = await supabase
      .from("paid_classes")
      .update({ price_bdt: price })
      .eq("id", classId);
    setPriceBusy(false);
    if (error) {
      setPaidClassesError(error.message);
      return;
    }
    setPriceEditId(null);
    setPriceEditValue("");
    setClassSaved(t("admin.classes.priceUpdated"));
    await loadPaidClassesOnly();
  };

  /** Delete a class (owner only). Its videos go with it — uploaded
   *  files are removed from Storage first (best effort). */
  const deletePaidClass = async (classId: string, title: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.classes.deleteClassConfirm", { title }))) return;
    setPaidClassesError("");
    setDeletingClassId(classId);
    const videos = paidClassVideos.filter((v) => v.class_id === classId);
    const uploadPaths = videos.filter((v) => v.kind === "upload" && v.storage_path).map((v) => v.storage_path as string);
    if (uploadPaths.length > 0) {
      await supabase.storage.from("paid-class-videos").remove(uploadPaths);
    }
    const { error } = await supabase.from("paid_classes").delete().eq("id", classId);
    setDeletingClassId(null);
    if (error) {
      setPaidClassesError(error.message);
      return;
    }
    setClassSaved(t("admin.classes.classDeleted"));
    await loadPaidClassesOnly();
  };

  /** Clear the per-class video add form. */
  const clearVideoForm = () => {
    setVideoClassId(null);
    setVideoTitle("");
    setVideoDescription("");
    setVideoFile(null);
    setVideoFileName("");
    setVideoYouTubeUrl("");
  };

  /** A video draft — the shared draft by default, or the quick-add
   *  draft when the owner adds from the top picker. Passing a draft
   *  lets uploadClassVideo / addYouTubeVideo serve both forms without
   *  duplicating the upload/insert logic. `clear` runs on success:
   *  the shared draft closes the per-class form, the quick draft
   *  clears only its fields and keeps the class selected. */
  type VideoDraft = {
    file: File | null;
    title: string;
    description: string;
    youTubeUrl: string;
    setBusy: (busy: boolean) => void;
    clear: () => void;
  };

  /** Clear the quick-add video fields only — the picked class stays
   *  selected, so the owner can add the next video right away. */
  const clearQuickVideoForm = () => {
    setQuickTitle("");
    setQuickDescription("");
    setQuickFile(null);
    setQuickFileName("");
    setQuickYouTubeUrl("");
  };

  /** Add a YouTube video to a class (owner, 2026-12-06 ~13:34):
   *  paste the link — the owner sets the video Unlisted on YouTube
   *  first. Only the video ID is stored; the raw link is never
   *  shown to students. Returns true when the video was added. */
  const addYouTubeVideo = async (classId: string, draft?: VideoDraft): Promise<boolean> => {
    const supabase = getSupabase();
    if (!supabase) return false;
    const youTubeUrl = draft?.youTubeUrl ?? videoYouTubeUrl;
    const title = draft?.title ?? videoTitle;
    const description = draft?.description ?? videoDescription;
    const setBusy = draft?.setBusy ?? setVideoBusy;
    const clear = draft?.clear ?? clearVideoForm;
    const videoId = extractYouTubeId(youTubeUrl);
    if (!videoId) {
      setPaidClassesError(t("admin.classes.notYoutubeLink"));
      return false;
    }
    setPaidClassesError("");
    setBusy(true);
    const { error } = await supabase.from("paid_class_videos").insert({
      class_id: classId,
      kind: "youtube",
      title: title.trim() || "YouTube video",
      youtube_video_id: videoId,
      description: description.trim(),
      sort_order: paidClassVideos.filter((v) => v.class_id === classId).length,
    });
    setBusy(false);
    if (error) {
      if (isMissingTableError(error.message)) setPaidClassesMissing(true);
      else setPaidClassesError(error.message);
      return false;
    }
    clear();
    setClassSaved(t("admin.classes.youtubeAdded"));
    await loadPaidClassesOnly();
    return true;
  };

  /** Upload a video file to a class (owner, 2026-12-06 ~13:33):
   *  the file goes to the private paid-class-videos Storage bucket.
   *  Long videos are better as a YouTube (Unlisted) link — the free
   *  Storage plan is small and a big upload can fail. Returns true
   *  when the video was uploaded and saved. */
  const uploadClassVideo = async (classId: string, draft?: VideoDraft): Promise<boolean> => {
    const supabase = getSupabase();
    const file = draft?.file ?? videoFile;
    const title = draft?.title ?? videoTitle;
    const description = draft?.description ?? videoDescription;
    const setBusy = draft?.setBusy ?? setVideoBusy;
    const clear = draft?.clear ?? clearVideoForm;
    if (!supabase || !file) return false;
    if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
      setPaidClassesError(
        t("admin.classes.videoTooBig", { mb: (file.size / 1024 / 1024).toFixed(1) })
      );
      return false;
    }
    setPaidClassesError("");
    setBusy(true);
    const path = `${classId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, "paid-class-videos", path, file, { contentType: file.type || "video/mp4", upsert: false });
    if (uploadError) {
      setBusy(false);
      setPaidClassesError(
        /not found|bucket/i.test(uploadError.message)
          ? t("admin.classes.videoStorageMissing")
          : uploadError.message,
      );
      return false;
    }
    const { error } = await supabase.from("paid_class_videos").insert({
      class_id: classId,
      kind: "upload",
      title: title.trim() || file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
      storage_path: path,
      description: description.trim(),
      sort_order: paidClassVideos.filter((v) => v.class_id === classId).length,
    });
    setBusy(false);
    if (error) {
      // The file is already in Storage — remove it so a failed row
      // does not leave an orphaned video behind.
      await supabase.storage.from("paid-class-videos").remove([path]);
      if (isMissingTableError(error.message)) setPaidClassesMissing(true);
      else setPaidClassesError(error.message);
      return false;
    }
    clear();
    setClassSaved(t("admin.classes.videoUploaded"));
    await loadPaidClassesOnly();
    return true;
  };

  /** Quick add (owner, 2026-12-06 ~15:51): the draft values travel
   *  with the call, so the shared form state is never touched and
   *  the picked class stays selected for the next video. */
  const quickVideoDraft = (): VideoDraft => ({
    file: quickFile,
    title: quickTitle,
    description: quickDescription,
    youTubeUrl: quickYouTubeUrl,
    setBusy: setQuickBusy,
    clear: clearQuickVideoForm,
  });
  const quickAddUploadVideo = async () => {
    if (!quickClassId) {
      setPaidClassesError(t("admin.classes.pickClassFirst"));
      return;
    }
    if (!quickFile) {
      setPaidClassesError(t("admin.classes.chooseVideoFirst"));
      return;
    }
    const ok = await uploadClassVideo(quickClassId, quickVideoDraft());
    if (ok) {
      const target = paidClasses.find((c) => c.id === quickClassId);
      setClassSaved(t("admin.classes.videoAddedTo", { title: target?.title ?? t("admin.classes.theClass") }));
    }
  };
  const quickAddYouTubeVideo = async () => {
    if (!quickClassId) {
      setPaidClassesError(t("admin.classes.pickClassFirst"));
      return;
    }
    if (!quickYouTubeUrl.trim()) {
      setPaidClassesError(t("admin.classes.pasteYoutubeFirst"));
      return;
    }
    const ok = await addYouTubeVideo(quickClassId, quickVideoDraft());
    if (ok) {
      const target = paidClasses.find((c) => c.id === quickClassId);
      setClassSaved(t("admin.classes.youtubeAddedTo", { title: target?.title ?? t("admin.classes.theClass") }));
    }
  };

  /** Save a video's description (owner writes it after adding the
   *  video, 2026-12-06 ~13:34). */
  const saveVideoDescription = async (videoId: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setVideoDescBusy(true);
    const { error } = await supabase
      .from("paid_class_videos")
      .update({ description: videoDescEditValue.trim() })
      .eq("id", videoId);
    setVideoDescBusy(false);
    if (error) {
      setPaidClassesError(error.message);
      return;
    }
    setVideoDescEditId(null);
    setVideoDescEditValue("");
    setClassSaved(t("admin.classes.descriptionSaved"));
    await loadPaidClassesOnly();
  };

  /** Delete one video (owner only). An uploaded file is removed
   *  from Storage as well (best effort). */
  const deleteVideo = async (video: PaidClassVideo) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.classes.deleteVideoConfirm", { title: video.title }))) return;
    setPaidClassesError("");
    setDeletingVideoId(video.id);
    if (video.kind === "upload" && video.storage_path) {
      await supabase.storage.from("paid-class-videos").remove([video.storage_path]);
    }
    const { error } = await supabase.from("paid_class_videos").delete().eq("id", video.id);
    setDeletingVideoId(null);
    if (error) {
      setPaidClassesError(error.message);
      return;
    }
    setClassSaved(t("admin.classes.videoDeleted"));
    await loadPaidClassesOnly();
  };

  /** Approve or reject one class payment. Approving ALSO grants the
   *  student access to that class (one class_access row) — that is
   *  what unlocks the videos for them. Rejecting only flips the
   *  payment status; nothing is unlocked. */
  const reviewClassPayment = async (payment: ClassPayment, status: "approved" | "rejected") => {
    const supabase = getSupabase();
    if (!supabase) return;
    // Confirmation before approve (owner, 2026-12-11): approving
    // unlocks the class for the student, so it never happens on
    // one stray click.
    if (status === "approved") {
      const classTitle = paidClasses.find((c) => c.id === payment.class_id)?.title || t("admin.classes.deletedClass");
      if (!window.confirm(t("admin.classes.approveConfirm", {
        email: payment.email || t("admin.common.noEmail"),
        classTitle,
        amount: payment.amount_bdt.toLocaleString("en-US"),
      }))) return;
    }
    setPaidClassesError("");
    setReviewingClassPaymentId(payment.id);
    const { error: updateError } = await supabase
      .from("class_payments")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", payment.id);
    if (updateError) {
      setReviewingClassPaymentId(null);
      setPaidClassesError(updateError.message);
      return;
    }
    if (status === "approved") {
      const { error: grantError } = await supabase.from("class_access").insert({
        user_id: payment.user_id,
        class_id: payment.class_id,
        payment_id: payment.id,
      });
      if (grantError && !/duplicate|unique/i.test(grantError.message)) {
        setReviewingClassPaymentId(null);
        setPaidClassesError(t("admin.classes.unlockFailed", { error: grantError.message }));
        await loadPaidClassesOnly();
        return;
      }
    }
    setReviewingClassPaymentId(null);
    setClassSaved(t(status === "approved" ? "admin.classes.paymentApproved" : "admin.classes.paymentRejected"));
    await loadPaidClassesOnly();
  };

  /** Edit a paid class's name + description (owner, 2026-12-11).
   *  Price keeps its own Change price control. */
  const saveClassEdit = async (classId: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const title = classEditTitle.trim();
    if (!title) {
      setPaidClassesError(t("admin.edit.titleRequired"));
      return;
    }
    setPaidClassesError("");
    setClassEditBusy(true);
    const { error } = await supabase
      .from("paid_classes")
      .update({ title, description: classEditDescription.trim() })
      .eq("id", classId);
    setClassEditBusy(false);
    if (error) {
      setPaidClassesError(error.message);
      return;
    }
    await auditAdmin("paid_class_edit", "paid_class", classId, { title });
    setEditingClassId(null);
    setClassSaved(t("admin.edit.updated", { name: title }));
    await loadPaidClassesOnly();
  };

  /** Replace one paid-class video (owner, 2026-12-11): a new
   *  uploaded file OR a new YouTube link takes the old video's
   *  place in the same row, so students who bought the class
   *  see the new video and nothing else changes. The old
   *  uploaded file is removed from Storage after the row
   *  points at the new video. */
  const replaceClassVideo = async (video: PaidClassVideo, classTitle: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const youTubeId = replaceVideoYouTubeUrl.trim() ? extractYouTubeId(replaceVideoYouTubeUrl) : null;
    if (!replaceVideoFile && !youTubeId) {
      setPaidClassesError(replaceVideoYouTubeUrl.trim() ? t("admin.classes.notYoutubeLink") : t("admin.classes.chooseReplaceFirst"));
      return;
    }
    if (replaceVideoFile && replaceVideoFile.size > MAX_VIDEO_UPLOAD_BYTES) {
      setPaidClassesError(t("admin.classes.videoTooBig", { mb: (replaceVideoFile.size / 1024 / 1024).toFixed(1) }));
      return;
    }
    if (!window.confirm(t("admin.classes.replaceConfirm", { title: video.title, classTitle }))) return;
    setPaidClassesError("");
    setReplaceVideoBusy(true);
    let newPath: string | null = null;
    if (replaceVideoFile) {
      newPath = `${video.class_id}/${crypto.randomUUID()}-${sanitizeFileName(replaceVideoFile.name)}`;
      const { error: uploadError } = await uploadViaSignedUrl(supabase, "paid-class-videos", newPath, replaceVideoFile, { contentType: replaceVideoFile.type || "video/mp4", upsert: false });
      if (uploadError) {
        setReplaceVideoBusy(false);
        setPaidClassesError(
          /not found|bucket/i.test(uploadError.message)
            ? t("admin.classes.videoStorageMissing")
            : uploadError.message,
        );
        return;
      }
    }
    const { error } = await supabase
      .from("paid_class_videos")
      .update(replaceVideoFile
        ? { kind: "upload", storage_path: newPath, youtube_video_id: null }
        : { kind: "youtube", youtube_video_id: youTubeId, storage_path: null })
      .eq("id", video.id);
    if (error) {
      // The row still points at the old video — remove the new
      // upload so no orphaned file is left behind.
      if (newPath) await supabase.storage.from("paid-class-videos").remove([newPath]);
      setReplaceVideoBusy(false);
      setPaidClassesError(error.message);
      return;
    }
    if (video.kind === "upload" && video.storage_path && video.storage_path !== newPath) {
      await supabase.storage.from("paid-class-videos").remove([video.storage_path]);
    }
    setReplaceVideoBusy(false);
    await auditAdmin("paid_class_video_replace", "paid_class_video", video.id, { title: video.title, classTitle });
    setReplacingVideoId(null);
    setReplaceVideoFile(null);
    setReplaceVideoFileName("");
    setReplaceVideoYouTubeUrl("");
    setClassSaved(t("admin.classes.videoReplaced", { title: video.title }));
    await loadPaidClassesOnly();
  };

  /** Remove one purchaser's access to a class (owner,
   *  2026-12-11): deletes only the class_access unlock row.
   *  The payment record stays exactly as it is. */
  const removePurchaserAccess = async (access: ClassAccess, classTitle: string, email: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.classes.removeAccessConfirm", { email, classTitle }))) return;
    setPaidClassesError("");
    setRemovingAccessId(access.id);
    const { data: deleted, error } = await supabase
      .from("class_access")
      .delete()
      .eq("id", access.id)
      .select("id");
    setRemovingAccessId(null);
    if (error || !deleted || deleted.length === 0) {
      setPaidClassesError(error ? error.message : t("admin.edit.setupNeeded"));
      return;
    }
    await auditAdmin("class_access_remove", "class_access", access.id, { email, classTitle });
    setClassSaved(t("admin.classes.accessRemoved", { email, classTitle }));
    await loadPaidClassesOnly();
  };

  /** Reverse a class-payment approval (owner, 2026-12-11): the
   *  student's unlock row for this payment is removed and the
   *  payment goes back to Pending, ready to approve again. */
  const reverseClassPayment = async (payment: ClassPayment) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const classTitle = paidClasses.find((c) => c.id === payment.class_id)?.title || t("admin.classes.deletedClass");
    const email = payment.email || t("admin.common.noEmail");
    if (!window.confirm(t("admin.classes.reversePaymentConfirm", {
      email, classTitle, amount: payment.amount_bdt.toLocaleString("en-US"),
    }))) return;
    setPaidClassesError("");
    setClassPaymentActionBusyId(payment.id);
    const { error: accessError } = await supabase
      .from("class_access")
      .delete()
      .eq("payment_id", payment.id);
    if (accessError) {
      setClassPaymentActionBusyId(null);
      setPaidClassesError(accessError.message);
      return;
    }
    const { error: updateError } = await supabase
      .from("class_payments")
      .update({ status: "pending", reviewed_at: null })
      .eq("id", payment.id);
    setClassPaymentActionBusyId(null);
    if (updateError) {
      setPaidClassesError(updateError.message);
      await loadPaidClassesOnly();
      return;
    }
    await auditAdmin("class_payment_reverse_approval", "class_payment", payment.id, { email, classTitle, amount_bdt: payment.amount_bdt });
    setClassSaved(t("admin.classes.paymentReversed", { email, classTitle }));
    await loadPaidClassesOnly();
  };

  /** Delete one class-payment record forever (owner,
   *  2026-12-11). An approved payment's unlock row goes with
   *  it. Needs the owner DELETE policy + grant in
   *  supabase-admin-edit-delete.sql; before that runs, the
   *  setup message shows and nothing is changed — the access
   *  row is only removed after the payment delete succeeds,
   *  so a refused delete never cuts a student's access. */
  const deleteClassPayment = async (payment: ClassPayment) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const classTitle = paidClasses.find((c) => c.id === payment.class_id)?.title || t("admin.classes.deletedClass");
    const email = payment.email || t("admin.common.noEmail");
    const confirmKey = payment.status === "approved"
      ? "admin.classes.deleteApprovedPaymentConfirm"
      : "admin.classes.deletePaymentConfirm";
    if (!window.confirm(t(confirmKey, {
      email, classTitle,
      amount: payment.amount_bdt.toLocaleString("en-US"),
      trx: payment.trx_id,
    }))) return;
    setPaidClassesError("");
    setClassPaymentActionBusyId(payment.id);
    const { data: deleted, error: deleteError } = await supabase
      .from("class_payments")
      .delete()
      .eq("id", payment.id)
      .select("id");
    if (deleteError || !deleted || deleted.length === 0) {
      setClassPaymentActionBusyId(null);
      setPaidClassesError(
        deleteError && !isEditDeleteSetupError(deleteError.message)
          ? deleteError.message
          : t("admin.edit.setupNeeded"),
      );
      return;
    }
    // Payment row is gone; now remove its unlock row so the
    // student cannot keep watching a class with no payment
    // record. class_access.payment_id may already be null if
    // the database set it null — then remove by student+class.
    await supabase.from("class_access").delete().eq("payment_id", payment.id);
    // If the unlock row's payment link was already cleared by
    // the database, remove by student+class — but only when no
    // other approved payment for the same student+class keeps
    // their access legitimately.
    const otherApproved = classPayments.some(
      (p) => p.id !== payment.id && p.user_id === payment.user_id
        && p.class_id === payment.class_id && p.status === "approved",
    );
    if (!otherApproved) {
      await supabase.from("class_access").delete()
        .eq("user_id", payment.user_id)
        .eq("class_id", payment.class_id);
    }
    setClassPaymentActionBusyId(null);
    await auditAdmin("class_payment_delete", "class_payment", payment.id, { email, classTitle, amount_bdt: payment.amount_bdt, status: payment.status });
    setClassSaved(t("admin.classes.paymentDeleted", { email, classTitle }));
    await loadPaidClassesOnly();
  };

  /** Upload a certificate (owner, 2026-12-06 ~13:30): a certificate
   *  file (PDF or image) plus the student's registration number.
   *  The file goes to the private certificates Storage bucket under
   *  a random name — no student name in the file path. */
  /** Student-path download check (2026-12-10 download-link bug):
   *  verifies a stored file exactly the way a SIGNED-OUT student
   *  would use it — a raw Storage sign call with ONLY the public
   *  anon key, no owner session. The owner's own signed-in session
   *  must NOT be used for this check: on 2026-12-10 owner-side
   *  signing worked while signed-out signing failed, so an
   *  owner-side check would have hidden the bug. The upload call
   *  itself already proves the object exists; this check proves a
   *  student can actually make a link for it. */
  const checkStudentDownload = async (
    bucket: string,
    path: string,
  ): Promise<{ ok: true } | { ok: false; reason: string }> => {
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!key) return { ok: false, reason: "Supabase is not configured" };
    try {
      // Through the same-origin BFF proxy with x-sb-force-anon:
      // the proxy must NOT inject the owner's session here — the
      // whole point is proving a signed-out student can sign.
      const res = await fetch(
        `/api/sb/storage/v1/object/sign/${bucket}/${encodeURIComponent(path)}`,
        {
          method: "POST",
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            "x-sb-force-anon": "1",
          },
          body: JSON.stringify({ expiresIn: 300 }),
        },
      );
      const body = (await res.json().catch(() => null)) as
        | { signedUrl?: string; message?: string; error?: string }
        | null;
      if (res.ok && body?.signedUrl) return { ok: true };
      return { ok: false, reason: body?.message || body?.error || `storage sign failed (${res.status})` };
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : "network error" };
    }
  };

  const uploadCertificate = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const reg = certRegNumber.trim().toUpperCase();
    if (!reg) {
      setCertificatesError(t("admin.certs.regFirst"));
      return;
    }
    // Mobile number is REQUIRED (owner, 2026-12-08): there are no
    // old records without one, so every upload must include it.
    const mobile = certMobile.trim();
    if (!mobile) {
      setCertificatesError(t("admin.certs.mobileFirst"));
      return;
    }
    if (!certFile) {
      setCertificatesError(t("admin.certs.fileFirst"));
      return;
    }
    setCertificatesError("");
    setCertSaved("");
    setCertBusy(true);
    const ext = certFile.name.includes(".") ? certFile.name.split(".").pop()!.toLowerCase() : "pdf";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, "certificates", path, certFile, { contentType: certFile.type || "application/pdf", upsert: false });
    if (uploadError) {
      setCertBusy(false);
      setCertificatesError(
        /not found|bucket/i.test(uploadError.message)
          ? t("admin.certs.storageMissing")
          : uploadError.message,
      );
      return;
    }
    const { error } = await supabase.from("certificates").insert({
      registration_number: reg,
      mobile_number: mobile,
      file_path: path,
      file_name: certFile.name,
    });
    setCertBusy(false);
    if (error) {
      // The file is already in Storage — remove it so a failed row
      // does not leave an orphaned certificate behind.
      await supabase.storage.from("certificates").remove([path]);
      if (isMissingTableError(error.message)) setCertificatesMissing(true);
      else if (/duplicate|unique/i.test(error.message)) setCertificatesError(t("admin.certs.duplicate", { reg }));
      else setCertificatesError(error.message);
      return;
    }
    // Verify before reporting success (2026-12-10 bug): first as
    // the owner — this proves the stored file can be signed at all.
    // If even that fails, the file itself is unusable: roll the
    // whole upload back so no row ever points at it.
    const { data: ownerSigned, error: ownerSignError } = await supabase.storage
      .from("certificates")
      .createSignedUrl(path, 300, { download: certFile.name });
    if (ownerSignError || !ownerSigned?.signedUrl) {
      await supabase.storage.from("certificates").remove([path]);
      await supabase.from("certificates").delete().eq("registration_number", reg);
      setCertificatesError(
        t("admin.certs.verifyMissing", {
          reason: ownerSignError?.message || "no signed URL was returned",
        }),
      );
      await loadCertificatesOnly();
      return;
    }
    // Then as a signed-out student — the file is fine, but a
    // student still may not be able to make a link (that is what
    // happened on 2026-12-10). The record STAYS — the file is
    // good — but the owner is warned at once instead of a student
    // finding out later.
    const studentCheck = await checkStudentDownload("certificates", path);
    // Keep the registration number + mobile number for the next
    // upload.
    setCertFile(null);
    setCertFileName("");
    if (!studentCheck.ok) {
      setCertificatesError(t("admin.certs.studentCheckFailed", { reg, reason: studentCheck.reason }));
    } else {
      setCertSaved(t("admin.certs.uploaded", { reg }));
    }
    await loadCertificatesOnly();
  };

  /** Delete a certificate (owner only) — row and file together.
   *  Row FIRST, then the file (2026-12-10 hardening): the old
   *  order removed the file first, so a failed row delete left a
   *  row pointing at a missing file — students would see "found
   *  but the link could not be made" forever. A leftover file
   *  after a deleted row is harmless (nothing points to it). */
  const deleteCertificate = async (cert: CertificateRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.certs.deleteConfirm", { reg: cert.registration_number }))) return;
    setCertificatesError("");
    setDeletingCertId(cert.id);
    const { error } = await supabase.from("certificates").delete().eq("id", cert.id);
    setDeletingCertId(null);
    if (error) {
      setCertificatesError(error.message);
      return;
    }
    const { error: removeError } = await supabase.storage.from("certificates").remove([cert.file_path]);
    if (removeError) {
      console.error("[cert-delete] stored file could not be removed", {
        bucket: "certificates",
        path: cert.file_path,
        reason: removeError.message,
      });
      setCertificatesError(t("admin.certs.deleteFileLeft"));
    }
    setCertSaved(t("admin.certs.deleted"));
    await loadCertificatesOnly();
  };

  /** Upload an offline student photo (owner, voice call 2026-12-09
   *  ~19:25; batch removed 2026-12-10 ~12:47 — photo + name only):
   *  the owner types the student's name and picks a passport-size
   *  photo (JPG/PNG/WebP, max 2 MB — same limit as the application
   *  photo). The photo is read as a base64 data URL and stored in
   *  public.student_photos, so the homepage slider reads it with a
   *  plain SELECT — no Storage bucket involved. The batch column is
   *  NOT NULL in the database, so an empty string is stored. */
  const uploadStudentPhoto = () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const name = studentPhotoName.trim();
    if (!name) {
      setStudentPhotosError(t("admin.studentPhotos.nameFirst"));
      return;
    }
    if (!studentPhotoFile) {
      setStudentPhotosError(t("admin.studentPhotos.fileFirst"));
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(studentPhotoFile.type)) {
      setStudentPhotosError(t("admin.studentPhotos.invalidFile"));
      return;
    }
    if (studentPhotoFile.size > 2 * 1024 * 1024) {
      setStudentPhotosError(t("admin.studentPhotos.tooBig"));
      return;
    }
    setStudentPhotosError("");
    setStudentPhotosSaved("");
    setStudentPhotosBusy(true);
    const file = studentPhotoFile;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) {
        setStudentPhotosBusy(false);
        setStudentPhotosError(t("admin.studentPhotos.invalidFile"));
        return;
      }
      // Speed fix (2026-12-12): resize (~400px WebP) and store
      // the file in the student-photos bucket; the row keeps only
      // the path. Any failure (setup SQL not run yet, decode
      // error) falls back to the old base64 insert so the upload
      // never blocks.
      const resized = await resizeImageFile(file, SLIDER_PHOTO_MAX_WIDTH);
      const path = resized ? await uploadStudentPhotoFile(supabase, "slider", resized) : null;
      let { error } = await supabase.from("student_photos").insert({
        image_data: path ? "" : dataUrl,
        ...(path ? { image_path: path } : {}),
        name,
        // Batch no longer collected (owner, 2026-12-10 ~12:47) —
        // photo + name only. Column is NOT NULL, so store "".
        batch: "",
      });
      if (error && path) {
        // image_path column missing — save the old way instead.
        await removeStudentPhotoFile(supabase, path);
        ({ error } = await supabase.from("student_photos").insert({
          image_data: dataUrl,
          name,
          batch: "",
        }));
      }
      setStudentPhotosBusy(false);
      if (error) {
        if (isMissingTableError(error.message)) setStudentPhotosMissing(true);
        else setStudentPhotosError(error.message);
        return;
      }
      setStudentPhotoFile(null);
      setStudentPhotoFileName("");
      setStudentPhotoName("");
      setStudentPhotosSaved(t("admin.studentPhotos.saved"));
      await loadStudentPhotosOnly();
    };
    reader.onerror = () => {
      setStudentPhotosBusy(false);
      setStudentPhotosError(t("admin.studentPhotos.invalidFile"));
    };
    reader.readAsDataURL(file);
  };

  /** Delete an offline student photo (owner only) — the row, plus
   *  its Storage file when it has one (speed fix, 2026-12-12). */
  const deleteStudentPhoto = async (photo: StudentPhotoRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.studentPhotos.deleteConfirm"))) return;
    setStudentPhotosError("");
    setDeletingStudentPhotoId(photo.id);
    const { error } = await supabase.from("student_photos").delete().eq("id", photo.id);
    setDeletingStudentPhotoId(null);
    if (error) {
      setStudentPhotosError(error.message);
      return;
    }
    await removeStudentPhotoFile(supabase, photo.image_path);
    setStudentPhotosSaved(t("admin.studentPhotos.deleted"));
    await loadStudentPhotosOnly();
  };

  /** Correct a student photo's name (owner, voice call 2026-12-11
   *  ~15:40): inline edit per entry, Save/Cancel. Save disables
   *  while saving; success reloads the list and confirms; any
   *  error is shown in plain words and the old name stays saved.
   *  Needs the UPDATE grant from
   *  supabase-student-photo-show-hide.sql — before it runs, the
   *  save shows the setup-needed message instead of crashing. */
  const saveStudentPhotoName = async (photo: StudentPhotoRecord) => {
    if (savingStudentPhotoName) return;
    const supabase = getSupabase();
    if (!supabase) return;
    const name = editStudentPhotoName.trim();
    if (!name) {
      setStudentPhotosError(t("admin.studentPhotos.nameFirst"));
      return;
    }
    setStudentPhotosError("");
    setStudentPhotosSaved("");
    setSavingStudentPhotoName(true);
    const { data, error } = await supabase
      .from("student_photos")
      .update({ name })
      .eq("id", photo.id)
      .select("id");
    setSavingStudentPhotoName(false);
    if (error || !data || data.length === 0) {
      setStudentPhotosError(
        error && isStudentPhotoSetupError(error.message)
          ? t("admin.studentPhotos.setupNeeded")
          : error?.message || t("admin.studentPhotos.setupNeeded"),
      );
      return;
    }
    setEditingStudentPhotoId(null);
    setStudentPhotosSaved(t("admin.studentPhotos.nameUpdated", { name }));
    await loadStudentPhotosOnly();
  };

  /** Show/hide one student's name or photo on the homepage
   *  slider (owner, voice call 2026-12-11 ~15:40–15:41): one
   *  click each, nothing deleted — a hidden photo keeps its
   *  record here and one click brings it back. Same save
   *  reliability: busy state, clear confirmation, plain-words
   *  error (setup-needed before the SQL runs). */
  const toggleStudentPhotoFlag = async (photo: StudentPhotoRecord, flag: "show_name" | "show_photo") => {
    if (togglingStudentPhotoId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    const next = photo[flag] === false;
    setStudentPhotosError("");
    setStudentPhotosSaved("");
    setTogglingStudentPhotoId(photo.id);
    const { data, error } = await supabase
      .from("student_photos")
      .update({ [flag]: next })
      .eq("id", photo.id)
      .select("id");
    setTogglingStudentPhotoId(null);
    if (error || !data || data.length === 0) {
      setStudentPhotosError(
        error && isStudentPhotoSetupError(error.message)
          ? t("admin.studentPhotos.setupNeeded")
          : error?.message || t("admin.studentPhotos.setupNeeded"),
      );
      return;
    }
    setStudentPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, [flag]: next } : p)));
    setStudentPhotosSaved(
      t(
        flag === "show_name"
          ? next
            ? "admin.studentPhotos.nameNowShowing"
            : "admin.studentPhotos.nameNowHidden"
          : next
            ? "admin.studentPhotos.photoNowShowing"
            : "admin.studentPhotos.photoNowHidden",
        { name: photo.name },
      ),
    );
  };

  /** Recorded classes (owner, voice call 2026-12-10 ~12:55): the
   *  owner adds a YouTube Unlisted link + title; approved students
   *  click the title on /recorded-classes and YouTube opens. */
  const loadRecordedClassesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("recorded_classes")
      .select("id, title, youtube_url, created_at")
      .order("created_at", { ascending: true });
    if (fetchError) {
      if (isMissingTableError(fetchError.message)) setRecordedClassesMissing(true);
      else setRecordedClassesError(fetchError.message);
      return;
    }
    setRecordedClasses((data as RecordedClassRecord[]) || []);
  };

  const addRecordedClass = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const title = recordedClassTitle.trim();
    const url = recordedClassUrl.trim();
    if (!title || !url) {
      setRecordedClassesError(t("admin.recordedClasses.fillBoth"));
      return;
    }
    // YouTube watch / short / embed links all open YouTube; anything
    // else is rejected so a mistyped link never reaches students.
    if (!/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
      setRecordedClassesError(t("admin.recordedClasses.invalidUrl"));
      return;
    }
    setRecordedClassesError("");
    setRecordedClassesSaved("");
    setRecordedClassesBusy(true);
    const { error } = await supabase.from("recorded_classes").insert({ title, youtube_url: url });
    setRecordedClassesBusy(false);
    if (error) {
      if (isMissingTableError(error.message)) setRecordedClassesMissing(true);
      else setRecordedClassesError(error.message);
      return;
    }
    setRecordedClassTitle("");
    setRecordedClassUrl("");
    setRecordedClassesSaved(t("admin.recordedClasses.saved"));
    await loadRecordedClassesOnly();
  };

  const deleteRecordedClass = async (row: RecordedClassRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.recordedClasses.deleteConfirm"))) return;
    setRecordedClassesError("");
    setDeletingRecordedClassId(row.id);
    const { error } = await supabase.from("recorded_classes").delete().eq("id", row.id);
    setDeletingRecordedClassId(null);
    if (error) {
      setRecordedClassesError(error.message);
      return;
    }
    setRecordedClassesSaved(t("admin.recordedClasses.deleted"));
    await loadRecordedClassesOnly();
  };

  /** Edit a recorded class's title + YouTube link (owner,
   *  2026-12-11) — same YouTube-only link rule as adding. */
  const saveRecordedClassEdit = async (row: RecordedClassRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const title = recordedEditTitle.trim();
    const url = recordedEditUrl.trim();
    if (!title || !url) {
      setRecordedClassesError(t("admin.recordedClasses.fillBoth"));
      return;
    }
    if (!/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
      setRecordedClassesError(t("admin.recordedClasses.invalidUrl"));
      return;
    }
    setRecordedClassesError("");
    setRecordedClassesSaved("");
    setRecordedEditBusy(true);
    const { error } = await supabase
      .from("recorded_classes")
      .update({ title, youtube_url: url })
      .eq("id", row.id);
    setRecordedEditBusy(false);
    if (error) {
      setRecordedClassesError(error.message);
      return;
    }
    await auditAdmin("recorded_class_edit", "recorded_class", row.id, { title });
    setEditingRecordedClassId(null);
    setRecordedClassesSaved(t("admin.edit.updated", { name: title }));
    await loadRecordedClassesOnly();
  };

  /** Add a photo to the group-photo banner slideshow (owner,
   *  voice call 2026-12-09 ~19:38): the owner picks a wide group
   *  photo (JPG/PNG/WebP, max 2 MB); it is read as a base64 data
   *  URL and stored in public.student_banner_photos, so the
   *  homepage shows it in the slideshow — first uploaded shows
   *  first. On the FIRST upload, a stale single-photo override
   *  from before the slideshow (app_config student_photos_banner)
   *  is cleared as well, so that old photo can never reappear if
   *  the owner later deletes every slideshow photo. */
  const uploadBannerPhoto = () => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!bannerPhotoFile) {
      setBannerPhotosError(t("admin.studentPhotos.bannerFileFirst"));
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(bannerPhotoFile.type)) {
      setBannerPhotosError(t("admin.studentPhotos.invalidFile"));
      return;
    }
    if (bannerPhotoFile.size > 2 * 1024 * 1024) {
      setBannerPhotosError(t("admin.studentPhotos.tooBig"));
      return;
    }
    setBannerPhotosError("");
    setBannerPhotosSaved("");
    setBannerPhotosBusy(true);
    const file = bannerPhotoFile;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) {
        setBannerPhotosBusy(false);
        setBannerPhotosError(t("admin.studentPhotos.invalidFile"));
        return;
      }
      // Speed fix (2026-12-12): resize (~1200px WebP) to the
      // student-photos bucket; base64 fallback as above.
      const resized = await resizeImageFile(file, BANNER_PHOTO_MAX_WIDTH);
      const path = resized ? await uploadStudentPhotoFile(supabase, "banner", resized) : null;
      let { error } = await supabase.from("student_banner_photos").insert({
        image_data: path ? "" : dataUrl,
        ...(path ? { image_path: path } : {}),
      });
      if (error && path) {
        await removeStudentPhotoFile(supabase, path);
        ({ error } = await supabase.from("student_banner_photos").insert({
          image_data: dataUrl,
        }));
      }
      setBannerPhotosBusy(false);
      if (error) {
        if (isMissingTableError(error.message)) setBannerPhotosMissing(true);
        else setBannerPhotosError(error.message);
        return;
      }
      // One-time migration: clear the stale single-photo override
      // (best effort — the upload already succeeded, so a failure
      // here never blocks the save).
      if (studentBannerSrc) {
        const cleared = await clearStudentBanner(supabase);
        if (cleared.ok) setStudentBannerSrc(null);
      }
      setBannerPhotoFile(null);
      setBannerPhotoFileName("");
      setBannerPhotosSaved(t("admin.studentPhotos.bannerAdded"));
      await loadBannerPhotosOnly();
    };
    reader.onerror = () => {
      setBannerPhotosBusy(false);
      setBannerPhotosError(t("admin.studentPhotos.invalidFile"));
    };
    reader.readAsDataURL(file);
  };

  /** Delete a banner slideshow photo (owner only) — the row, plus
   *  its Storage file when it has one (speed fix, 2026-12-12).
   *  When the last photo is deleted,
   *  the homepage falls back to the default group photo. */
  const deleteBannerPhoto = async (photo: StudentBannerPhotoRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.studentPhotos.bannerDeleteConfirm"))) return;
    setBannerPhotosError("");
    setDeletingBannerPhotoId(photo.id);
    const { error } = await supabase.from("student_banner_photos").delete().eq("id", photo.id);
    setDeletingBannerPhotoId(null);
    if (error) {
      setBannerPhotosError(error.message);
      return;
    }
    await removeStudentPhotoFile(supabase, photo.image_path);
    setBannerPhotosSaved(t("admin.studentPhotos.bannerDeleted"));
    await loadBannerPhotosOnly();
  };

  /** One-click migration of existing base64 photos to Storage
   *  (speed fix, owner approval 2026-12-12). For every slider and
   *  banner row without image_path: resize the stored base64,
   *  upload it, and fill image_path. The original image_data is
   *  KEPT in the row — no photo can be lost — the homepage just
   *  stops selecting it. Safe to run again: migrated rows are
   *  skipped. Needs supabase-student-photos-storage.sql first;
   *  before it runs, every row fails cleanly and nothing changes. */
  const migrateStudentPhotos = async () => {
    if (migratingPhotos) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setStudentPhotosError("");
    setStudentPhotosSaved("");
    setMigratingPhotos(true);
    let done = 0;
    let failed = 0;
    const run = async (
      table: "student_photos" | "student_banner_photos",
      kind: "slider" | "banner",
      maxWidth: number,
      rows: { id: string; image_data: string; image_path?: string | null }[],
    ) => {
      for (const row of rows) {
        if (row.image_path || !row.image_data) continue;
        const resized = await resizeDataUrl(row.image_data, maxWidth);
        const path = resized ? await uploadStudentPhotoFile(supabase, kind, resized) : null;
        if (!path) { failed += 1; continue; }
        const { data, error } = await supabase
          .from(table)
          .update({ image_path: path })
          .eq("id", row.id)
          .select("id");
        if (error || !data || data.length === 0) {
          await removeStudentPhotoFile(supabase, path);
          failed += 1;
        } else {
          done += 1;
        }
      }
    };
    await run("student_photos", "slider", SLIDER_PHOTO_MAX_WIDTH, studentPhotos);
    await run("student_banner_photos", "banner", BANNER_PHOTO_MAX_WIDTH, bannerPhotos);
    setMigratingPhotos(false);
    if (failed > 0) {
      setStudentPhotosError(t("admin.studentPhotos.migrateFailed", { done, failed }));
    } else {
      setStudentPhotosSaved(t("admin.studentPhotos.migrateDone", { done }));
    }
    await loadStudentPhotosOnly();
    await loadBannerPhotosOnly();
  };

  /** Upload an ID card PDF (owner, 2026-12-08): an ID card PDF for
   *  the student — the registration number and mobile number are
   *  entered in the ID card box, separately from the certificate
   *  box. PDF ONLY, never JPG: the picker accepts only
   *  application/pdf and the file type is checked again here, so a
   *  JPG picked any other way is refused with a clear message.
   *  The file goes to the private id-cards Storage bucket under
   *  a random name — no student name in the file path. */
  const uploadIdCard = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const reg = idCardRegNumber.trim().toUpperCase();
    if (!reg) {
      setCertificatesError(t("admin.certs.regFirst"));
      return;
    }
    // Mobile number is REQUIRED (owner, 2026-12-08): there are no
    // old records without one, so every upload must include it.
    const mobile = idCardMobile.trim();
    if (!mobile) {
      setCertificatesError(t("admin.certs.mobileFirst"));
      return;
    }
    if (!idCardFile) {
      setCertificatesError(t("admin.idCards.fileFirst"));
      return;
    }
    if (idCardFile.type !== "application/pdf" && !idCardFile.name.toLowerCase().endsWith(".pdf")) {
      setCertificatesError(t("admin.idCards.notPdf"));
      return;
    }
    setCertificatesError("");
    setIdCardSaved("");
    setIdCardBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, "id-cards", path, idCardFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setIdCardBusy(false);
      setCertificatesError(
        /not found|bucket/i.test(uploadError.message)
          ? t("admin.idCards.storageMissing")
          : uploadError.message,
      );
      return;
    }
    const { error } = await supabase.from("id_cards").insert({
      registration_number: reg,
      mobile_number: mobile,
      file_path: path,
      file_name: idCardFile.name,
      file_size: idCardFile.size,
    });
    setIdCardBusy(false);
    if (error) {
      // The file is already in Storage — remove it so a failed row
      // does not leave an orphaned ID card behind.
      await supabase.storage.from("id-cards").remove([path]);
      if (isMissingTableError(error.message)) setIdCardsMissing(true);
      else if (/duplicate|unique/i.test(error.message)) setCertificatesError(t("admin.idCards.duplicate", { reg }));
      else setCertificatesError(error.message);
      return;
    }
    // Verify before reporting success (2026-12-10 bug — see
    // uploadCertificate): owner-side sign first — if even that
    // fails the file is unusable, roll the upload back; then the
    // signed-out student check — the file is fine, but warn at
    // once if a student cannot make a link for it.
    const { data: ownerSigned, error: ownerSignError } = await supabase.storage
      .from("id-cards")
      .createSignedUrl(path, 300, { download: idCardFile.name });
    if (ownerSignError || !ownerSigned?.signedUrl) {
      await supabase.storage.from("id-cards").remove([path]);
      await supabase.from("id_cards").delete().eq("registration_number", reg);
      setCertificatesError(
        t("admin.idCards.verifyMissing", {
          reason: ownerSignError?.message || "no signed URL was returned",
        }),
      );
      await loadIdCardsOnly();
      return;
    }
    const studentCheck = await checkStudentDownload("id-cards", path);
    // Keep the registration number + mobile number, as in
    // uploadCertificate above.
    setIdCardFile(null);
    setIdCardFileName("");
    if (!studentCheck.ok) {
      setCertificatesError(t("admin.idCards.studentCheckFailed", { reg, reason: studentCheck.reason }));
    } else {
      setIdCardSaved(t("admin.idCards.uploaded", { reg }));
    }
    await loadIdCardsOnly();
  };

  /** Delete an ID card (owner only) — row and file together.
   *  Row FIRST, then the file (2026-12-10 hardening — see
   *  deleteCertificate): a failed row delete must never leave a
   *  row pointing at a missing file. */
  const deleteIdCard = async (card: IdCardRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.idCards.deleteConfirm", { reg: card.registration_number }))) return;
    setCertificatesError("");
    setDeletingIdCardId(card.id);
    const { error } = await supabase.from("id_cards").delete().eq("id", card.id);
    setDeletingIdCardId(null);
    if (error) {
      setCertificatesError(error.message);
      return;
    }
    const { error: removeError } = await supabase.storage.from("id-cards").remove([card.file_path]);
    if (removeError) {
      console.error("[cert-delete] stored file could not be removed", {
        bucket: "id-cards",
        path: card.file_path,
        reason: removeError.message,
      });
      setCertificatesError(t("admin.idCards.deleteFileLeft"));
    }
    setIdCardSaved(t("admin.idCards.deleted"));
    await loadIdCardsOnly();
  };

  /** Upload a student registration card (owner, voice call
   *  2026-12-10 ~18:53: "শুধু ওই বক্সটাই অ্যাড করবে... আইডি
   *  কার্ডের পাশে শুধু অ্যাড করবে") — a third upload box beside
   *  the ID card box, mirroring uploadIdCard exactly: the owner
   *  types the registration number + mobile number and picks a
   *  PDF file, separately from the certificate and ID card boxes.
   *  PDF ONLY, never JPG: the picker accepts only application/pdf
   *  and the file type is checked again here, so a JPG picked any
   *  other way is refused with a clear message. The file goes to
   *  the private registration-cards Storage bucket under a random
   *  name — no student name in the file path. */
  const uploadRegistrationCard = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const reg = regCardRegNumber.trim().toUpperCase();
    if (!reg) {
      setCertificatesError(t("admin.certs.regFirst"));
      return;
    }
    // Mobile number is REQUIRED (owner, 2026-12-08): there are no
    // old records without one, so every upload must include it.
    const mobile = regCardMobile.trim();
    if (!mobile) {
      setCertificatesError(t("admin.certs.mobileFirst"));
      return;
    }
    if (!regCardFile) {
      setCertificatesError(t("admin.regCards.fileFirst"));
      return;
    }
    if (regCardFile.type !== "application/pdf" && !regCardFile.name.toLowerCase().endsWith(".pdf")) {
      setCertificatesError(t("admin.regCards.notPdf"));
      return;
    }
    setCertificatesError("");
    setRegCardSaved("");
    setRegCardBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, "registration-cards", path, regCardFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setRegCardBusy(false);
      setCertificatesError(
        /not found|bucket/i.test(uploadError.message)
          ? t("admin.regCards.storageMissing")
          : uploadError.message,
      );
      return;
    }
    const { error } = await supabase.from("registration_cards").insert({
      registration_number: reg,
      mobile_number: mobile,
      file_path: path,
      file_name: regCardFile.name,
      file_size: regCardFile.size,
    });
    setRegCardBusy(false);
    if (error) {
      // The file is already in Storage — remove it so a failed row
      // does not leave an orphaned registration card behind.
      await supabase.storage.from("registration-cards").remove([path]);
      if (isMissingTableError(error.message)) setRegCardsMissing(true);
      else if (/duplicate|unique/i.test(error.message)) setCertificatesError(t("admin.regCards.duplicate", { reg }));
      else setCertificatesError(error.message);
      return;
    }
    // Verify before reporting success (2026-12-10 bug — see
    // uploadCertificate): owner-side sign first — if even that
    // fails the file is unusable, roll the upload back; then the
    // signed-out student check — the file is fine, but warn at
    // once if a student cannot make a link for it.
    const { data: ownerSigned, error: ownerSignError } = await supabase.storage
      .from("registration-cards")
      .createSignedUrl(path, 300, { download: regCardFile.name });
    if (ownerSignError || !ownerSigned?.signedUrl) {
      await supabase.storage.from("registration-cards").remove([path]);
      await supabase.from("registration_cards").delete().eq("registration_number", reg);
      setCertificatesError(
        t("admin.regCards.verifyMissing", {
          reason: ownerSignError?.message || "no signed URL was returned",
        }),
      );
      await loadRegCardsOnly();
      return;
    }
    const studentCheck = await checkStudentDownload("registration-cards", path);
    // Keep the registration number + mobile number, as in
    // uploadCertificate above.
    setRegCardFile(null);
    setRegCardFileName("");
    if (!studentCheck.ok) {
      setCertificatesError(t("admin.regCards.studentCheckFailed", { reg, reason: studentCheck.reason }));
    } else {
      setRegCardSaved(t("admin.regCards.uploaded", { reg }));
    }
    await loadRegCardsOnly();
  };

  /** Delete a student registration card (owner only) — row and file together.
   *  Row FIRST, then the file (2026-12-10 hardening — see
   *  deleteCertificate): a failed row delete must never leave a
   *  row pointing at a missing file. */
  const deleteRegistrationCard = async (card: RegistrationCardRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.regCards.deleteConfirm", { reg: card.registration_number }))) return;
    setCertificatesError("");
    setDeletingRegCardId(card.id);
    const { error } = await supabase.from("registration_cards").delete().eq("id", card.id);
    setDeletingRegCardId(null);
    if (error) {
      setCertificatesError(error.message);
      return;
    }
    const { error: removeError } = await supabase.storage.from("registration-cards").remove([card.file_path]);
    if (removeError) {
      console.error("[cert-delete] stored file could not be removed", {
        bucket: "registration-cards",
        path: card.file_path,
        reason: removeError.message,
      });
      setCertificatesError(t("admin.regCards.deleteFileLeft"));
    }
    setRegCardSaved(t("admin.regCards.deleted"));
    await loadRegCardsOnly();
  };

  /** Correct the registration number + mobile number saved on one
   *  certificate / ID card / registration card record (owner,
   *  voice call 2026-12-11 ~15:37). Only those two columns change;
   *  the file, upload and delete paths are untouched. The
   *  registration number is trimmed + uppercased exactly like the
   *  upload path; the mobile is stored trimmed exactly like the
   *  upload path (the student lookup strips spaces/dashes on both
   *  sides, so storing the trimmed value stays consistent). On
   *  any error the old values stay saved and the row stays in
   *  edit mode so the typing can be fixed — no silent failure. */
  const startCardEdit = (
    kind: "certificates" | "idCards" | "regCards",
    record: { id: string; registration_number: string; mobile_number: string | null },
  ) => {
    setCertificatesError("");
    setEditingCard({ kind, id: record.id });
    setEditCardReg(record.registration_number);
    setEditCardMobile(record.mobile_number ?? "");
  };

  const cancelCardEdit = () => {
    setEditingCard(null);
    setEditCardReg("");
    setEditCardMobile("");
  };

  const saveCardEdit = async () => {
    if (!editingCard || editCardBusy) return;
    const reg = editCardReg.trim().toUpperCase();
    if (!reg) {
      setCertificatesError(t("admin.certs.regFirst"));
      return;
    }
    const mobile = editCardMobile.trim();
    if (!mobile) {
      setCertificatesError(t("admin.certs.mobileFirst"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) return;
    const table =
      editingCard.kind === "certificates"
        ? "certificates"
        : editingCard.kind === "idCards"
          ? "id_cards"
          : "registration_cards";
    setCertificatesError("");
    setEditCardBusy(true);
    const { error } = await supabase
      .from(table)
      .update({ registration_number: reg, mobile_number: mobile })
      .eq("id", editingCard.id);
    setEditCardBusy(false);
    if (error) {
      // Stay in edit mode with the typed values so they can be
      // corrected; the saved record still holds the old values.
      setCertificatesError(
        /duplicate|unique/i.test(error.message)
          ? t("admin.certs.editDuplicate", { reg })
          : error.message,
      );
      return;
    }
    const kind = editingCard.kind;
    cancelCardEdit();
    if (kind === "certificates") {
      setCertSaved(t("admin.certs.recordUpdated", { reg }));
      await loadCertificatesOnly();
    } else if (kind === "idCards") {
      setIdCardSaved(t("admin.certs.recordUpdated", { reg }));
      await loadIdCardsOnly();
    } else {
      setRegCardSaved(t("admin.certs.recordUpdated", { reg }));
      await loadRegCardsOnly();
    }
  };

  const loadScriptsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    // Column fallback chain: newest select first; retry without a
    // column that does not exist yet (is_free / category). Stop on
    // any non-column error.
    const selects = [
      "id, title, description, code, category, is_free, created_at",
      "id, title, description, code, category, created_at",
      "id, title, description, code, created_at",
    ];
    for (const columns of selects) {
      const { data, error: fetchError } = await supabase
        .from("scripts")
        .select(columns)
        .order("created_at", { ascending: false });
      if (!fetchError && data) {
        setScripts(data as unknown as Script[]);
        return;
      }
      if (!fetchError || !/column/i.test(fetchError.message)) return;
    }
  };

  const loadPromptsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("master_prompt_pdfs")
      .select("id, title, file_path, file_size, created_at")
      .order("created_at", { ascending: false });
    if (!fetchError && data) setMasterPromptPdfs(data as MasterPromptPdf[]);
    else if (fetchError && isMissingTableError(fetchError.message)) setPromptsMissing(true);
  };

  const loadNichesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("niche_pdfs")
      .select("id, title, file_path, file_size, created_at")
      .order("created_at", { ascending: false });
    if (!fetchError && data) setNichePdfs(data as NichePdf[]);
    else if (fetchError && isMissingTableError(fetchError.message)) setNichesMissing(true);
  };

  /** Title from a script filename: "export-artboards.jsx" → "export artboards". */
  const humaniseScriptTitle = (fileName: string) => {
    const base = fileName.split("/").pop() || fileName;
    return base.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
  };

  /** A .zip is unzipped in the browser; every .jsx/.js/.txt inside becomes
   *  one script in the collection. Folders of any depth are read; macOS
   *  junk (__MACOSX, dotfiles) is skipped. */
  const loadZipFile = async (file: File) => {
    setSError("");
    setSSaved("");
    setSBusy(true);
    try {
      const zip = await JSZip.loadAsync(file);
      const found: { name: string; title: string; code: string }[] = [];
      const skipped: string[] = [];
      const entries = Object.values(zip.files).filter(
        (entry) =>
          !entry.dir &&
          !/(^|\/)__MACOSX\//.test(entry.name) &&
          !/(^|\/)\./.test(entry.name) &&
          /\.(jsx?|txt)$/i.test(entry.name)
      );
      for (const entry of entries) {
        try {
          const text = await entry.async("string");
          found.push({ name: entry.name, title: humaniseScriptTitle(entry.name), code: text });
        } catch {
          skipped.push(`${entry.name} (${t("admin.scripts.couldNotBeRead")})`);
        }
      }
      if (found.length === 0) {
        setSZipFiles([]);
        setSZipName("");
        setSZipSkipped([]);
        setSError(
          skipped.length > 0
            ? t("admin.scripts.zipNoReadable", { skipped: skipped.join(", ") })
            : t("admin.scripts.zipNoScripts")
        );
        return;
      }
      // A ZIP replaces any single-file / pasted-code selection.
      setSCode("");
      setSFileName("");
      setSTitle("");
      setSZipFiles(found);
      setSZipName(file.name);
      setSZipSkipped(skipped);
      setSError("");
    } catch {
      setSZipFiles([]);
      setSZipName("");
      setSZipSkipped([]);
      setSError(t("admin.scripts.zipCannotOpen"));
    } finally {
      setSBusy(false);
    }
  };

  /** Clear the script upload form (title, code, file/ZIP, messages). */
  const clearScriptForm = () => {
    setSTitle("");
    setSDescription("");
    setSCode("");
    setSFileName("");
    setSZipFiles([]);
    setSZipName("");
    setSZipSkipped([]);
    setSError("");
    setSSaved("");
  };

  /** Open one collection's own interface — its upload form fixes the
   *  category to that collection, so Vector and Photoshop never mix.
   *  Toggles like the sidebar sections (owner, 2026-12-10 ~14:11):
   *  clicking the open collection again closes it back to the two
   *  options (same as the Back button below). */
  const openScriptsView = (view: "vector" | "photoshop") => {
    if (sView === view) {
      backToScriptsOptions();
      return;
    }
    setSCategory(view);
    setSView(view);
    clearScriptForm();
  };

  /** Back from a collection to the two options. */
  const backToScriptsOptions = () => {
    setSView(null);
    clearScriptForm();
  };

  const onScriptFile = (file: File | undefined) => {
    if (!file) return;
    if (/\.zip$/i.test(file.name)) {
      void loadZipFile(file);
      return;
    }
    if (!/\.jsx?$|\.txt$/i.test(file.name)) {
      setSError(t("admin.scripts.chooseFile"));
      return;
    }
    // Single script file — clears any ZIP selection.
    setSZipFiles([]);
    setSZipName("");
    setSZipSkipped([]);
    const reader = new FileReader();
    reader.onload = () => {
      setSCode(String(reader.result || ""));
      setSFileName(file.name);
      setSError("");
      if (!sTitle) setSTitle(humaniseScriptTitle(file.name));
    };
    reader.onerror = () => setSError(t("admin.scripts.fileCannotRead"));
    reader.readAsText(file);
  };

  const uploadScript = async () => {
    setSError("");
    setSSaved("");
    const supabase = getSupabase();
    if (!supabase) return;

    // --- ZIP mode: one row per script found in the ZIP. The title comes
    // from each filename, the Description box is the shared instructions
    // for all of them, and the chosen category applies to all of them.
    // A file that fails (empty, or a database error) is named in the
    // result and the rest still upload. ---
    if (sZipFiles.length > 0) {
      const categoryLabel = scriptCategoryLabel(sCategory);
      const description = sDescription.trim();
      setSBusy(true);
      const uploaded: string[] = [];
      const failed: string[] = [];
      let categoryFallback = false;
      for (const f of sZipFiles) {
        if (!f.code.trim()) {
          failed.push(`${f.title} (${t("admin.scripts.emptyFile")})`);
          continue;
        }
        const { error } = await supabase.from("scripts").insert({
          title: f.title,
          description,
          code: f.code.trim(),
          category: sCategory,
        });
        if (!error) {
          uploaded.push(f.title);
          continue;
        }
        if (/category|column/i.test(error.message)) {
          // Category column not set up yet — save without it so the
          // upload still works (shows under Vector Scripts until
          // supabase-scripts-category.sql is run).
          const retry = await supabase.from("scripts").insert({
            title: f.title,
            description,
            code: f.code.trim(),
          });
          if (!retry.error) {
            uploaded.push(f.title);
            categoryFallback = true;
            continue;
          }
          failed.push(`${f.title} (${retry.error.message})`);
          continue;
        }
        if (isMissingTableError(error.message)) {
          setScriptsMissing(true);
          setSBusy(false);
          setSError(t("admin.scripts.tableMissingTry"));
          return;
        }
        failed.push(`${f.title} (${error.message})`);
      }
      setSBusy(false);
      if (uploaded.length > 0) {
        setSSaved(
          (uploaded.length === 1
            ? t("admin.scripts.zipUploadedOne", { zip: sZipName, category: categoryLabel, names: uploaded.join(", ") })
            : t("admin.scripts.zipUploadedMany", { count: uploaded.length, zip: sZipName, category: categoryLabel, names: uploaded.join(", ") })) +
            (failed.length > 0 ? t("admin.scripts.zipFailed", { count: failed.length, names: failed.join("; ") }) : "") +
            (categoryFallback ? t("admin.scripts.zipCategoryNote") : ""),
        );
        setSZipFiles([]);
        setSZipName("");
        setSZipSkipped([]);
        setSDescription("");
        await loadScriptsOnly();
      } else {
        setSError(t("admin.scripts.nothingUploaded", { failed: failed.join("; ") }));
      }
      return;
    }

    // --- Single script mode (unchanged): pasted code or one .jsx/.js/.txt file. ---
    if (!sTitle.trim()) {
      setSError(t("admin.scripts.titleFirst"));
      return;
    }
    if (!sCode.trim()) {
      setSError(t("admin.scripts.codeFirst"));
      return;
    }
    setSBusy(true);
    const categoryLabel = scriptCategoryLabel(sCategory);
    const { error: insertError } = await supabase.from("scripts").insert({
      title: sTitle.trim(),
      description: sDescription.trim(),
      code: sCode.trim(),
      category: sCategory,
    });
    if (insertError && /category|column/i.test(insertError.message)) {
      // Category column not set up yet (supabase-scripts-category.sql
      // not run) — save without it so the upload still works. The
      // script shows under Vector Scripts until that file is run.
      const retry = await supabase.from("scripts").insert({
        title: sTitle.trim(),
        description: sDescription.trim(),
        code: sCode.trim(),
      });
      setSBusy(false);
      if (retry.error) {
        setSError(retry.error.message);
        return;
      }
      setSSaved(t("admin.scripts.uploadedFallback", { title: sTitle.trim(), category: categoryLabel }));
      setSTitle("");
      setSDescription("");
      setSCode("");
      setSFileName("");
      await loadScriptsOnly();
      return;
    }
    setSBusy(false);
    if (insertError) {
      if (isMissingTableError(insertError.message)) {
        setScriptsMissing(true);
        setSError(t("admin.scripts.tableMissingTry"));
      } else {
        setSError(insertError.message);
      }
      return;
    }
    setSSaved(t("admin.scripts.uploaded", { title: sTitle.trim(), category: categoryLabel }));
    setSTitle("");
    setSDescription("");
    setSCode("");
    setSFileName("");
    await loadScriptsOnly();
  };

  const deleteScript = async (id: string, title: string) => {
    if (!window.confirm(t("admin.scripts.deleteConfirm", { title }))) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setDeletingId(id);
    const { error: deleteError } = await supabase.from("scripts").delete().eq("id", id);
    setDeletingId(null);
    if (deleteError) {
      setSError(deleteError.message);
      return;
    }
    setScripts(scripts.filter((s) => s.id !== id));
  };

  /** Flip one script between Free and Paid (owner, 2026-12-10). The
   *  owner-only UPDATE policy already exists; the local list updates
   *  on success so the badge flips without a reload. New uploads keep
   *  defaulting to paid (is_free=false in the database). */
  const toggleScriptFree = async (id: string, next: boolean) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setSError("");
    setTogglingFreeId(id);
    const { data: updatedRows, error: updateError } = await supabase
      .from("scripts")
      .update({ is_free: next })
      .eq("id", id)
      .select("id, is_free");
    setTogglingFreeId(null);
    if (updateError) {
      setSError(updateError.message);
      return;
    }
    // RLS can silently match zero rows; only flip the badge when the
    // database confirms the row actually changed (owner, 2026-12-13:
    // Make Free looked done but contributors never saw it).
    if (!updatedRows || updatedRows.length === 0) {
      setSError(t("admin.scripts.freeToggleNoRow"));
      return;
    }
    setScripts(scripts.map((s) => (s.id === id ? { ...s, is_free: next } : s)));
  };

  /** Edit a script's title + description (owner, 2026-12-11).
   *  The script code itself is not edited here — re-upload to
   *  change the code. */
  const saveScriptEdit = async (script: Script) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const title = scriptEditTitle.trim();
    if (!title) {
      setSError(t("admin.edit.titleRequired"));
      return;
    }
    setSError("");
    setSSaved("");
    setScriptEditBusy(true);
    const { error: updateError } = await supabase
      .from("scripts")
      .update({ title, description: scriptEditDescription.trim() })
      .eq("id", script.id);
    setScriptEditBusy(false);
    if (updateError) {
      setSError(updateError.message);
      return;
    }
    await auditAdmin("script_edit", "script", script.id, { title });
    setEditingScriptId(null);
    setSSaved(t("admin.edit.updated", { name: title }));
    await loadScriptsOnly();
  };

  /** Clear the Prompts & Niches form (title, file, messages). */
  const clearPnForm = () => {
    setPnTitle("");
    setPnFile(null);
    setPnFileName("");
    setPnError("");
    setPnSaved("");
  };

  /** Open one box's own interface — Master Prompt or All Niche.
   *  Toggles like the sidebar sections (owner, 2026-12-10 ~14:11):
   *  clicking the open box again closes it back to the two options
   *  (same as the Back button below). */
  const openPnView = (view: "master" | "niche") => {
    if (pnView === view) {
      backToPnOptions();
      return;
    }
    setPnView(view);
    clearPnForm();
  };

  /** Back from a box to the two options. */
  const backToPnOptions = () => {
    setPnView(null);
    clearPnForm();
  };

  /** A PDF file for All Niche — only PDFs; the title defaults to the filename. */
  const onPnFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      setPnError(t("admin.prompts.choosePdf"));
      return;
    }
    setPnFile(file);
    setPnFileName(file.name);
    setPnError("");
    if (!pnTitle) setPnTitle(file.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "));
  };

  /** Upload a Master Prompt PDF (owner only) — title + PDF file.
   *  Same as All Niche, only the box keeps the name "Master Prompt"
   *  (owner, 2026-12-07). The file goes to the private
   *  master-prompt-pdfs Storage bucket under a random name. */
  const uploadMasterPromptPdf = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!pnTitle.trim()) {
      setPnError(t("admin.prompts.titleFirst"));
      return;
    }
    if (!pnFile) {
      setPnError(t("admin.prompts.fileFirst"));
      return;
    }
    setPnError("");
    setPnSaved("");
    setPnBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, "master-prompt-pdfs", path, pnFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setPnBusy(false);
      setPnError(
        /not found|bucket/i.test(uploadError.message)
          ? t("admin.prompts.masterStorageMissing")
          : uploadError.message,
      );
      return;
    }
    const { error } = await supabase.from("master_prompt_pdfs").insert({
      title: pnTitle.trim(),
      file_path: path,
      file_size: pnFile.size,
    });
    setPnBusy(false);
    if (error) {
      // The file is already in Storage — remove it so a failed row
      // does not leave an orphaned PDF behind.
      await supabase.storage.from("master-prompt-pdfs").remove([path]);
      if (isMissingTableError(error.message)) setPromptsMissing(true);
      else setPnError(error.message);
      return;
    }
    setPnSaved(t("admin.prompts.masterUploaded", { title: pnTitle.trim() }));
    setPnTitle("");
    setPnFile(null);
    setPnFileName("");
    await loadPromptsOnly();
  };

  /** Delete a Master Prompt PDF (owner only) — row and file together. */
  const deleteMasterPromptPdf = async (pdf: MasterPromptPdf) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.prompts.deleteMasterConfirm", { title: pdf.title }))) return;
    setPnError("");
    setDeletingPnId(pdf.id);
    await supabase.storage.from("master-prompt-pdfs").remove([pdf.file_path]);
    const { error } = await supabase.from("master_prompt_pdfs").delete().eq("id", pdf.id);
    setDeletingPnId(null);
    if (error) {
      setPnError(error.message);
      return;
    }
    setPnSaved(t("admin.prompts.masterDeleted"));
    await loadPromptsOnly();
  };

  /** Upload a niche PDF (owner only) — title + PDF file. The file goes
   *  to the private niche-pdfs Storage bucket under a random name. */
  const uploadNichePdf = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!pnTitle.trim()) {
      setPnError(t("admin.prompts.titleFirst"));
      return;
    }
    if (!pnFile) {
      setPnError(t("admin.prompts.fileFirst"));
      return;
    }
    setPnError("");
    setPnSaved("");
    setPnBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, "niche-pdfs", path, pnFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setPnBusy(false);
      setPnError(
        /not found|bucket/i.test(uploadError.message)
          ? t("admin.prompts.nicheStorageMissing")
          : uploadError.message,
      );
      return;
    }
    const { error } = await supabase.from("niche_pdfs").insert({
      title: pnTitle.trim(),
      file_path: path,
      file_size: pnFile.size,
    });
    setPnBusy(false);
    if (error) {
      // The file is already in Storage — remove it so a failed row
      // does not leave an orphaned PDF behind.
      await supabase.storage.from("niche-pdfs").remove([path]);
      if (isMissingTableError(error.message)) setNichesMissing(true);
      else setPnError(error.message);
      return;
    }
    setPnSaved(t("admin.prompts.nicheUploaded", { title: pnTitle.trim() }));
    setPnTitle("");
    setPnFile(null);
    setPnFileName("");
    await loadNichesOnly();
  };

  /** Delete a niche PDF (owner only) — row and file together. */
  const deleteNichePdf = async (pdf: NichePdf) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.prompts.deleteNicheConfirm", { title: pdf.title }))) return;
    setPnError("");
    setDeletingPnId(pdf.id);
    await supabase.storage.from("niche-pdfs").remove([pdf.file_path]);
    const { error } = await supabase.from("niche_pdfs").delete().eq("id", pdf.id);
    setDeletingPnId(null);
    if (error) {
      setPnError(error.message);
      return;
    }
    setPnSaved(t("admin.prompts.nicheDeleted"));
    await loadNichesOnly();
  };

  /** Rename a Master Prompt / All Niche PDF (owner, 2026-12-11)
   *  — only the title students see; the file is untouched. */
  const renamePdf = async (kind: "master" | "niche", pdf: MasterPromptPdf | NichePdf) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const title = pnEditTitle.trim();
    if (!title) {
      setPnError(t("admin.edit.titleRequired"));
      return;
    }
    setPnError("");
    setPnSaved("");
    setPnEditBusy(true);
    const table = kind === "master" ? "master_prompt_pdfs" : "niche_pdfs";
    const { error } = await supabase.from(table).update({ title }).eq("id", pdf.id);
    setPnEditBusy(false);
    if (error) {
      setPnError(error.message);
      return;
    }
    await auditAdmin("pdf_rename", table, pdf.id, { title });
    setEditingPnId(null);
    setPnSaved(t("admin.edit.updated", { name: title }));
    if (kind === "master") await loadPromptsOnly();
    else await loadNichesOnly();
  };

  /** Replace a Master Prompt / All Niche PDF file (owner,
   *  2026-12-11): the new file uploads first, the row points
   *  at it, then the old file is removed — students always
   *  download a complete file. */
  const replacePdfFile = async (kind: "master" | "niche", pdf: MasterPromptPdf | NichePdf) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!pnReplaceFile) {
      setPnError(t("admin.prompts.chooseReplaceFirst"));
      return;
    }
    if (!window.confirm(t("admin.prompts.replaceConfirm", { title: pdf.title }))) return;
    const bucket = kind === "master" ? "master-prompt-pdfs" : "niche-pdfs";
    const table = kind === "master" ? "master_prompt_pdfs" : "niche_pdfs";
    setPnError("");
    setPnSaved("");
    setPnReplaceBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await uploadViaSignedUrl(supabase, bucket, path, pnReplaceFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setPnReplaceBusy(false);
      setPnError(
        /not found|bucket/i.test(uploadError.message)
          ? t(kind === "master" ? "admin.prompts.masterStorageMissing" : "admin.prompts.nicheStorageMissing")
          : uploadError.message,
      );
      return;
    }
    const { error } = await supabase
      .from(table)
      .update({ file_path: path, file_size: pnReplaceFile.size })
      .eq("id", pdf.id);
    if (error) {
      await supabase.storage.from(bucket).remove([path]);
      setPnReplaceBusy(false);
      setPnError(error.message);
      return;
    }
    await supabase.storage.from(bucket).remove([pdf.file_path]);
    setPnReplaceBusy(false);
    await auditAdmin("pdf_replace_file", table, pdf.id, { title: pdf.title });
    setReplacingPnId(null);
    setPnReplaceFile(null);
    setPnReplaceFileName("");
    setPnSaved(t("admin.prompts.pdfReplaced", { title: pdf.title }));
    if (kind === "master") await loadPromptsOnly();
    else await loadNichesOnly();
  };

  /** Delete one contact message forever (owner, 2026-12-11).
   *  Needs the owner DELETE policy + grant in
   *  supabase-admin-edit-delete.sql; before that runs, the
   *  setup message shows instead. */
  const deleteContactMessage = async (m: ContactMessage) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.contact.deleteConfirm", { name: m.name, email: m.email }))) return;
    setContactError("");
    setContactSaved("");
    setDeletingContactId(m.id);
    const { data: deleted, error: deleteError } = await supabase
      .from("contact_messages")
      .delete()
      .eq("id", m.id)
      .select("id");
    setDeletingContactId(null);
    if (deleteError || !deleted || deleted.length === 0) {
      setContactError(
        deleteError && !isEditDeleteSetupError(deleteError.message)
          ? deleteError.message
          : t("admin.edit.setupNeeded"),
      );
      return;
    }
    await auditAdmin("contact_message_delete", "contact_message", m.id, { name: m.name, email: m.email });
    setContactMessages(contactMessages.filter((x) => x.id !== m.id));
    setContactSaved(t("admin.contact.deleted", { name: m.name }));
  };

  /** Random code in the shape STU-XXXXXX (letters + digits, no look-alikes). */
  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const suffix = Array.from(bytes, (b) => chars[b % chars.length]).join("");
    setCodeInput(`STU-${suffix}`);
    setCodeError("");
    setCodeSaved("");
  };

  const createCode = async () => {
    setCodeError("");
    setCodeSaved("");
    const code = codeInput.trim().toUpperCase();
    if (!code) {
      setCodeError(t("admin.codes.typeOrGenerate"));
      return;
    }
    if (!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(code)) {
      setCodeError(t("admin.codes.format"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) return;
    setCodeBusy(true);
    const { error: insertError } = await supabase.from("discount_codes").insert({
      code,
      discount_percent: 50,
    });
    setCodeBusy(false);
    if (insertError) {
      if (isMissingTableError(insertError.message)) {
        setCodesMissing(true);
        setCodeError(t("admin.codes.tableMissingTry"));
      } else if (/duplicate key|already exists/i.test(insertError.message)) {
        setCodeError(t("admin.codes.exists", { code }));
      } else {
        setCodeError(insertError.message);
      }
      return;
    }
    setCodeSaved(t("admin.codes.created", { code }));
    setCodeInput("");
    await loadCodesOnly();
  };

  const deactivateCode = async (id: string, code: string) => {
    if (!window.confirm(t("admin.codes.deactivateConfirm", { code }))) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setDeactivatingId(id);
    const { error: updateError } = await supabase.from("discount_codes").update({ active: false }).eq("id", id);
    setDeactivatingId(null);
    if (updateError) {
      setCodeError(updateError.message);
      return;
    }
    setCodeSaved(t("admin.codes.deactivated", { code }));
    await loadCodesOnly();
  };

  /** Edit an unused discount code + its percent (owner,
   *  2026-12-11). A used code can never be edited — the
   *  payment that used it references the code text, so
   *  changing it would rewrite history. The code refuses
   *  here even if the button were somehow shown. */
  const saveCodeEdit = async (c: DiscountCode) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (c.used_by) {
      setCodeError(t("admin.codes.usedCannotEdit"));
      return;
    }
    const code = codeEditValue.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(code)) {
      setCodeError(t("admin.codes.format"));
      return;
    }
    const percent = parseInt(codeEditPercent.trim(), 10);
    if (!Number.isFinite(percent) || percent < 1 || percent > 100) {
      setCodeError(t("admin.codes.percentInvalid"));
      return;
    }
    setCodeError("");
    setCodeSaved("");
    setCodeEditBusy(true);
    const { error: updateError } = await supabase
      .from("discount_codes")
      .update({ code, discount_percent: percent })
      .eq("id", c.id)
      .is("used_by", null);
    setCodeEditBusy(false);
    if (updateError) {
      setCodeError(
        /duplicate key|already exists/i.test(updateError.message)
          ? t("admin.codes.exists", { code })
          : updateError.message,
      );
      return;
    }
    await auditAdmin("discount_code_edit", "discount_code", c.id, { code, discount_percent: percent });
    setEditingCodeId(null);
    setCodeSaved(t("admin.codes.updated", { code }));
    await loadCodesOnly();
  };

  /** Reactivate a deactivated, still-unused code (owner,
   *  2026-12-11) — the undo for Deactivate. */
  const reactivateCode = async (c: DiscountCode) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(t("admin.codes.reactivateConfirm", { code: c.code }))) return;
    setCodeError("");
    setCodeSaved("");
    setReactivatingCodeId(c.id);
    const { error: updateError } = await supabase
      .from("discount_codes")
      .update({ active: true })
      .eq("id", c.id);
    setReactivatingCodeId(null);
    if (updateError) {
      setCodeError(updateError.message);
      return;
    }
    await auditAdmin("discount_code_reactivate", "discount_code", c.id, { code: c.code });
    setCodeSaved(t("admin.codes.reactivated", { code: c.code }));
    await loadCodesOnly();
  };

  /** Delete a discount code forever (owner, 2026-12-11). The
   *  owner DELETE policy already exists; the grant comes from
   *  supabase-admin-edit-delete.sql — before that runs, the
   *  setup message shows instead. Deleting a used code does
   *  not change the payment that used it. */
  const deleteCode = async (c: DiscountCode) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const confirmKey = c.used_by ? "admin.codes.deleteUsedConfirm" : "admin.codes.deleteConfirm";
    if (!window.confirm(t(confirmKey, { code: c.code }))) return;
    setCodeError("");
    setCodeSaved("");
    setDeletingCodeId(c.id);
    const { data: deleted, error: deleteError } = await supabase
      .from("discount_codes")
      .delete()
      .eq("id", c.id)
      .select("id");
    setDeletingCodeId(null);
    if (deleteError || !deleted || deleted.length === 0) {
      setCodeError(
        deleteError && !isEditDeleteSetupError(deleteError.message)
          ? deleteError.message
          : t("admin.edit.setupNeeded"),
      );
      return;
    }
    await auditAdmin("discount_code_delete", "discount_code", c.id, { code: c.code, used: !!c.used_by });
    setCodeSaved(t("admin.codes.deleted", { code: c.code }));
    await loadCodesOnly();
  };

  /** Edit a contributor's name / plan / expiry (owner,
   *  2026-12-11). Name saves directly (an allowed profile
   *  column). Plan, active flag and expiry go through the
   *  owner-only admin_set_plan database function
   *  (supabase-admin-edit-delete.sql) because contributors
   *  must never change their own plan — before that SQL
   *  runs, a plan change shows the setup message and
   *  nothing is saved. The owner account can never be
   *  switched off (refused here and in the database).
   *  Contributor deletion is deliberately not offered:
   *  the owner account and Shiuly Begum's account must
   *  never be deleted, and a true account delete needs a
   *  service-role function that does not exist yet. */
  const saveProfileEdit = async (p: DashboardProfile) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const name = profileEditName.trim();
    if (!name) {
      setContributorsError(t("admin.edit.nameRequired"));
      return;
    }
    const email = p.email || paymentEmailByUser[p.id] || "";
    if (email.trim().toLowerCase() === OWNER_EMAIL.toLowerCase() && !profileEditActive) {
      setContributorsError(t("admin.contributors.ownerCannotDeactivate"));
      return;
    }
    const plan = profileEditPlan;
    const expiresAt = plan === "Free" || !profileEditExpiry
      ? null
      : `${profileEditExpiry}T23:59:59+06:00`;
    const currentExpiryDate = p.plan_expires_at ? p.plan_expires_at.slice(0, 10) : "";
    const planChanged = plan !== (p.plan || "Free")
      || profileEditActive !== p.plan_active
      || (plan === "Free" ? currentExpiryDate !== "" && p.plan !== "Free" : profileEditExpiry !== currentExpiryDate);
    setContributorsError("");
    setContributorsSaved("");
    setProfileEditBusy(true);
    if (planChanged) {
      const { data: updated, error: rpcError } = await supabase.rpc("admin_set_plan", {
        p_user_id: p.id,
        p_plan: plan,
        p_plan_active: profileEditActive,
        p_plan_expires_at: expiresAt,
      });
      if (rpcError || updated !== true) {
        setProfileEditBusy(false);
        setContributorsError(
          rpcError && !isMissingFunctionError(rpcError) && !isEditDeleteSetupError(rpcError.message)
            ? rpcError.message
            : t("admin.edit.setupNeeded"),
        );
        return;
      }
    }
    if (name !== (p.full_name || "")) {
      const { error: nameError } = await supabase
        .from("profiles")
        .update({ full_name: name })
        .eq("id", p.id);
      if (nameError) {
        setProfileEditBusy(false);
        setContributorsError(nameError.message);
        return;
      }
    }
    setProfileEditBusy(false);
    await auditAdmin("contributor_edit", "profile", p.id, {
      email, name, plan, plan_active: profileEditActive, plan_expires_at: expiresAt,
    });
    setProfiles(profiles.map((x) => (x.id === p.id
      ? { ...x, full_name: name, plan, plan_active: profileEditActive, plan_expires_at: expiresAt }
      : x)));
    setEditingProfileId(null);
    setContributorsSaved(t("admin.edit.updated", { name }));
  };

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState("denied");
      return;
    }
    supabase.auth.getUser().then(async ({ data }) => {
      const email = data.user?.email || "";
      if (!data.user || email.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
        setState("denied");
        return;
      }
      setState("ready");
      await load();
    });
  }, []);

  // Quick add: default to the first class once classes load, and fall
  // back to the first one if the picked class is deleted.
  useEffect(() => {
    if (paidClasses.length === 0) return;
    if (!quickClassId || !paidClasses.some((c) => c.id === quickClassId)) {
      setQuickClassId(paidClasses[0].id);
    }
  }, [paidClasses, quickClassId]);

  if (state === "loading") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">…</p>
      </section>
    );
  }

  if (state === "denied") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow="Admin" title={t("admin.common.notAllowed")} description={t("admin.common.notAllowedDesc")} />
          <p className="mt-6 text-sm text-slate-600">
            {t("admin.common.ownerOnly")} <Link className="font-semibold text-cyan-dark hover:underline" href="/login">{t("admin.common.loginLink")}</Link>
          </p>
        </div>
      </section>
    );
  }

  const totalContributors = profiles.length;
  const activePlans = profiles.filter((p) => p.plan_active).length;
  // Free Plan count (owner, 2026-11-30): every contributor whose
  // stored plan is 'Free', counted together.
  const freePlanCount = profiles.filter((p) => p.plan === "Free").length;
  // Paid Plans count (owner, 2026-12-03): active plans that are not
  // Free — so Active plans = Free Plan + Paid Plans.
  const paidPlanCount = profiles.filter((p) => p.plan_active && p.plan !== "Free").length;
  const pendingPayments = payments.filter((p) => p.status === "pending").length;
  const approvedRevenue = payments
    .filter((p) => p.status === "approved")
    .reduce((sum, p) => sum + p.amount_bdt, 0);
  const recentPayments = payments.slice(0, 10);
  // Profiles store no email; show the email from a payment where known.
  const paymentEmailByUser: Record<string, string> = {};
  for (const p of payments) {
    if (p.email && !paymentEmailByUser[p.user_id]) paymentEmailByUser[p.user_id] = p.email;
  }
  // Discount codes: who used a code, by the email on their payment.
  const codeUserEmailByCode: Record<string, string> = {};
  for (const p of payments) {
    if (p.discount_code && p.email && !codeUserEmailByCode[p.discount_code.toUpperCase()]) {
      codeUserEmailByCode[p.discount_code.toUpperCase()] = p.email;
    }
  }
  // RLS hides other users' rows if the owner SELECT policy was never
  // run: payments exist (so contributors exist) but no profiles load.
  const profilesBlocked = state === "ready" && payments.length > 0 && profiles.length === 0;

  /** Count badge on a top tab — the same numbers the old collapsible
   *  section headers showed. Null = no badge on that tab. */
  const tabBadge = (id: AdminSectionId): string | null => {
    switch (id) {
      case "notifications": {
        const unreadAll = adminNotifications.filter((n) => !n.is_read).length;
        return unreadAll > 0 ? t("admin.notifications.unread", { count: unreadAll }) : null;
      }
      case "admission": {
        // Unread new-application notifications ride along with the
        // pending count (owner, 2026-12-12 ~13:36).
        const unreadOnline = adminNotifications.filter(
          (n) => !n.is_read && n.application_kind === "online",
        ).length;
        if (pendingApplications > 0 && unreadOnline > 0)
          return `${t("admin.badge.pending", { count: pendingApplications })} · ${t("admin.notifications.unread", { count: unreadOnline })}`;
        if (unreadOnline > 0) return t("admin.notifications.unread", { count: unreadOnline });
        return pendingApplications > 0 ? t("admin.badge.pending", { count: pendingApplications }) : null;
      }
      case "offlineAdmission": {
        const unreadOffline = adminNotifications.filter(
          (n) => !n.is_read && n.application_kind === "offline",
        ).length;
        if (pendingOfflineApplications > 0 && unreadOffline > 0)
          return `${t("admin.badge.pending", { count: pendingOfflineApplications })} · ${t("admin.notifications.unread", { count: unreadOffline })}`;
        if (unreadOffline > 0) return t("admin.notifications.unread", { count: unreadOffline });
        return pendingOfflineApplications > 0 ? t("admin.badge.pending", { count: pendingOfflineApplications }) : null;
      }
      case "overview": {
        const unreadAll = adminNotifications.filter((n) => !n.is_read).length;
        return unreadAll > 0 ? t("admin.notifications.unread", { count: unreadAll }) : null;
      }
      case "paidClasses":
        return pendingClassPayments.length > 0
          ? t(pendingClassPayments.length === 1 ? "admin.badge.paymentToReview" : "admin.badge.paymentsToReview", { count: pendingClassPayments.length })
          : null;
      case "certificates":
        return String(certificates.length);
      case "studentPhotos":
        return String(studentPhotos.length);
      case "contributors":
        return String(totalContributors);
      case "plan":
        return t("admin.badge.pending", { count: pendingPayments });
      case "referrals":
        return refSummary ? t("admin.badge.paid", { count: refSummary.paidReferrals }) : null;
      case "codes":
        return String(codes.length);
      case "geminiKey":
        return !adminKeysLoaded ? null : geminiKey ? t("admin.badge.saved") : t("admin.badge.notSet");
      case "scripts":
        return String(scripts.length);
      case "contact":
        return String(contactMessages.length);
      default:
        return null;
    }
  };

  // Daily visitor graph totals (owner, 2026-12-09 ~21:17): today's
  // count is the last day in the 30-day window; the total is the
  // sum of all 30 days; the range label shows the window's dates.
  const visitorTodayCount = visitorDays.length > 0 ? visitorDays[visitorDays.length - 1].count : 0;
  const visitorTotalCount = visitorDays.reduce((sum, d) => sum + d.count, 0);
  const visitorMaxCount = Math.max(1, ...visitorDays.map((d) => d.count));
  const visitorTodayKey = visitorDays.length > 0 ? visitorDays[visitorDays.length - 1].date : "";
  const visitorRangeLabel =
    visitorDays.length === 30
      ? `${new Date(`${visitorDays[0].date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${new Date(`${visitorDays[29].date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
      : "";
  const stats = [
    { labelKey: "admin.dashboard.statTotalContributors", value: String(totalContributors) },
    { labelKey: "admin.dashboard.statActivePlans", value: String(activePlans) },
    { labelKey: "admin.dashboard.statFreePlan", value: String(freePlanCount) },
    { labelKey: "admin.dashboard.statPaidPlans", value: String(paidPlanCount) },
    { labelKey: "admin.dashboard.statPendingPayments", value: String(pendingPayments) },
    { labelKey: "admin.dashboard.statApprovedRevenue", value: `BDT ${approvedRevenue.toLocaleString("en-US")}` },
  ];

  return (
    <div className="flex min-h-screen bg-bg">
      {/* Brand watermark — interface only (owner, 2026-12-08 ~18:34).
          Same pattern as the Metadata Generator: the Team IT logo,
          large and faint (~5% opacity), rotated -12°, fixed so it
          stays put while the page scrolls. pointer-events-none +
          aria-hidden: it can never intercept a click and screen
          readers ignore it. The JPG is clipped to a circle so its
          solid blue background never shows as a faint blue square
          (the reason the Metadata Generator uses text instead). It
          touches no output — never a download or exported file. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 flex select-none items-center justify-center overflow-hidden"
      >
        <div className="rotate-[-12deg]">
          <Image
            src="/team-it-centre-logo.webp"
            alt=""
            width={480}
            height={480}
            className="h-[min(58vw,460px)] w-[min(58vw,460px)] rounded-full opacity-[0.05]"
          />
        </div>
      </div>

      {/* Mobile drawer backdrop. */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label={t("admin.sidebar.closeMenu")}
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 cursor-default bg-black/50 lg:hidden"
        />
      )}

      {/* Left sidebar (owner, 2026-12-08 ~18:29-18:30): dark navy,
          narrow, logo at top, icon + label items stacked vertically,
          profile circle at the bottom. LOGO COLOURS ONLY (owner,
          2026-12-08 ~18:34): navy #08276A sidebar, cyan #00ADF1
          fill on hover/active, white text — no new colours, no
          per-section colours. On phones it is a slide-over drawer. */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-navy text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:w-[132px] lg:shrink-0 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label={t("admin.sidebar.menu")}
      >
        {/* Logo — click returns to admin home (Overview open,
            Admission back on Pending, top of page). */}
        <div className="flex items-center justify-between px-3 pt-4 lg:justify-center lg:px-1 lg:pt-5">
          <button
            type="button"
            onClick={handleLogoClick}
            className="flex min-w-0 items-center gap-2 lg:flex-col lg:gap-1.5"
            aria-label="Team IT Center — admin dashboard"
          >
            <Image src="/team-it-centre-logo.webp" alt="Team IT Center" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full ring-2 ring-white/30" />
            <span className="min-w-0 text-left leading-tight lg:text-center">
              <span className="block truncate text-sm font-bold text-white">Team IT Center</span>
              <span className="block text-[11px] text-slate-400">{t("nav.admin")}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label={t("admin.sidebar.closeMenu")}
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* Nav — scrolls on its own when the list is taller than the
            screen, so the logo and the footer stay put. */}
        <nav className="mt-4 flex-1 overflow-y-auto pb-2" role="tablist" aria-label={t("admin.tabs.ariaSections")}>
          {ADMIN_TAB_GROUPS.map((group) => (
            <div key={group.id} className="mt-2 first:mt-0">
              <p
                className="px-4 pb-1 pt-2 text-xs font-bold uppercase tracking-wider text-slate-400 lg:px-1 lg:text-center"
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dropOnGroupStart(group.id);
                }}
              >
                {t(group.labelKey)}
              </p>
              {orderedTabs(group).map((tab) => renderSidebarItem(tab, group.id))}
            </div>
          ))}
        </nav>

        {/* Footer — language toggle and profile circle. Settings now
            lives in the Team IT Creator Studio group above (owner,
            voice call 2026-12-08 ~18:38-18:40). */}
        <div className="border-t border-white/10 px-2 py-3">
          <div className="mt-2 hidden justify-center lg:flex">
            <LanguageToggle />
          </div>
          <div className="relative mt-3 flex justify-center">
            {/* Profile circle — the owner's initial "M" (Md Abdullah
                Al-Amir), like the "M" in the reference image. Click
                opens his admin box with the Sign Out button. */}
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-haspopup="true"
              aria-expanded={profileOpen}
              aria-label="Team IT Center — admin box"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00ADF1] text-base font-bold text-white ring-2 ring-white/30 hover:bg-[#0093CE]"
            >
              M
            </button>
            {profileOpen && (
              <div className="absolute bottom-12 left-3 z-50 w-64 rounded-xl border border-slate-200 bg-white p-4 text-navy shadow-xl lg:bottom-0 lg:left-[140px]">
                <p className="text-sm font-bold text-navy">Team IT Center</p>
                <p className="mt-0.5 break-all text-xs text-slate-500">{OWNER_EMAIL}</p>
                <button
                  type="button"
                  onClick={signOut}
                  className="mt-3 w-full rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark"
                >
                  {t("nav.signOut")}
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Right content area. */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar — hamburger opens the sidebar drawer. */}
        <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label={t("admin.sidebar.openMenu")}
            className="rounded-lg border border-slate-300 p-2 text-navy hover:bg-bg"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <span className="text-base font-bold text-navy">{t("nav.admin")}</span>
          <span className="ml-auto">
            <LanguageToggle />
          </span>
        </div>

        <section className="px-4 py-6 sm:px-6 lg:px-8">
          <div>
            {/* No page header here (owner, 2026-12-13): the
                "Admin / Admin dashboard / Overview of
                contributors…" heading is not needed in the
                Admin Panel — the sidebar already shows where
                he is. */}
            {(setupMissing || profilesBlocked) && (
              <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.dashboard.setupContributors")}
              </p>
            )}
            {error && <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

            {/* Section content — hidden entirely when every item is
                toggled closed (activeTab null): only the sidebar
                shows, plus this hint on the right. */}
            {activeTab !== null ? (<div className="mt-6 rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-8 sm:py-8">
          {/* Section heading — one-click toggle (owner, 2026-12-10
              ~15:51): clicking the open section's heading closes the
              panel back to the empty "Choose a section" state, the
              same rule as the sidebar. The sidebar reopens it. One
              shared heading serves every section, so this covers all
              of them (Overview, Contributor, Plan & Payment,
              Referrals, Codes, Scripts, Prompts & Niches, CSVGen Pro,
              Recorded Classes, Social Media, Online Admission,
              Offline Admission, Paid Class, Certificate, and the
              rest). selectTab(activeTab) toggles the open tab closed. */}
          <button
            type="button"
            data-section-heading-toggle
            onClick={() => { if (activeTab) selectTab(activeTab); }}
            aria-expanded={activeTab !== null}
            aria-label={t("admin.sidebar.closeMenu")}
            title={t("admin.sidebar.closeMenu")}
            className="flex cursor-pointer items-center gap-3 text-left text-3xl font-bold text-navy hover:text-cyan-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
          >
            <span>{t(ADMIN_TABS.find((tab) => tab.id === activeTab)?.labelKey ?? "admin.tabs.overview")}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className="h-6 w-6 shrink-0" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          {activeTab === "overview" && (<>
            <OwnerMfa />
            {/* Admissions + design-downloads dashboard (owner,
                voice call 2026-12-12 ~19:49-19:52): first thing
                on the Admin home, in graph form — students
                admitted online + offline and design downloads,
                today + total, per-design counts, recent list.
                Display only; every switch below is untouched. */}
            <AdminDashboardStats>
            {/* Daily visitors graph (owner, voice call 2026-12-09
                ~21:17): one bar per day for the last 30 days, at
                the top of Overview — above the stat cards. Plain
                CSS/Tailwind bars, no chart package. Today's bar is
                navy, other days cyan, empty days a faint grey
                baseline. Counts are distinct visitors per day. */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-navy">{t("admin.dashboard.visitorsTitle")}</h3>
                  <p className="mt-1 text-sm text-slate-600">{t("admin.dashboard.visitorsLast30")}{visitorRangeLabel ? ` · ${visitorRangeLabel}` : ""}</p>
                </div>
                <div className="flex gap-6">
                  <div>
                    <p className="text-sm font-medium text-slate-600">{t("admin.dashboard.visitorsToday")}</p>
                    <p className="text-2xl font-bold text-navy">{visitorStatsLoaded ? visitorTodayCount : "…"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-600">{t("admin.dashboard.visitorsLast30")}</p>
                    <p className="text-2xl font-bold text-navy">{visitorStatsLoaded ? visitorTotalCount : "…"}</p>
                  </div>
                </div>
              </div>
              {visitorStatsMissing ? (
                <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">{t("admin.dashboard.visitorsMissing")}</p>
              ) : !visitorStatsLoaded ? (
                <p className="mt-4 text-sm text-slate-600">…</p>
              ) : visitorTotalCount === 0 ? (
                <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.dashboard.visitorsEmpty")}</p>
              ) : (
                <div className="mt-5 flex items-end gap-1" role="img" aria-label={`${t("admin.dashboard.visitorsTitle")} — ${t("admin.dashboard.visitorsLast30")}`}>
                  {visitorDays.map((d) => (
                    <div key={d.date} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${d.date}: ${d.count}`}>
                      <span className="text-[10px] font-semibold leading-none text-navy">{d.count > 0 ? d.count : ""}</span>
                      <div
                        className={`w-full rounded-t ${d.count > 0 ? (d.date === visitorTodayKey ? "bg-navy" : "bg-cyan") : "bg-slate-200"}`}
                        style={{ height: `${Math.max(d.count > 0 ? 6 : 2, (d.count / visitorMaxCount) * 64)}px` }}
                      />
                      <span className="text-[10px] leading-none text-slate-500">{Number(d.date.slice(8, 10))}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            </AdminDashboardStats>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {stats.map((s) => (
                <div key={s.labelKey} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">{t(s.labelKey)}</p>
                  <p className="mt-2 text-2xl font-bold text-navy">{s.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/admin/payments" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("admin.dashboard.paymentsReview")}</Link>
              <Link href="/admin/referrals" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("admin.dashboard.referralMgmt")}</Link>
              <Link href="/admin/withdrawals" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">{t("admin.dashboard.withdrawalReview")}</Link>
            </div>
            {/* Admin notifications moved to the top of the
                Online Admission tab (owner, 2026-12-13) so he
                sees new applications together with the online
                admission list. */}
            {/* Creator Studio Show/Hide + section switches
                moved to the Creator All Studio tab (owner,
                2026-12-13). */}
          </>)}

          {activeTab === "creatorAllStudio" && (<>
            {/* Creator Studio show/hide switch (owner, voice call
                2026-12-12 ~12:41): one click hides the ENTIRE
                Studio from customers; institute + blog stay open;
                the owner still sees the Studio while hidden. */}
            <div className="mb-8 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.studioToggle.title")}</h3>
              <p className="mt-2 text-sm text-slate-600">{t("admin.studioToggle.desc")}</p>
              <p className={`mt-4 inline-block rounded-full px-3 py-1 text-sm font-semibold ${studioOn ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                {studioOn ? t("admin.studioToggle.on") : t("admin.studioToggle.off")}
              </p>
              <div>
                <button
                  type="button"
                  onClick={toggleCreatorStudio}
                  disabled={studioBusy}
                  className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {studioBusy ? t("admin.common.saving") : studioOn ? t("admin.studioToggle.hide") : t("admin.studioToggle.show")}
                </button>
              </div>
              {studioSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.studioToggle.setupNeeded")}
                </p>
              )}
              {studioMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${studioSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{studioMessage}</p>
              )}
            </div>
            {/* Per-section Creator Studio switches (owner, voice
                call 2026-12-12 ~13:04): each section/tool has its
                own toggle under the master switch — hide/show one
                by one, or all together with the master above. */}
            <div className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.sectionToggles.title")}</h3>
              <p className="mt-2 text-sm text-slate-600">{t("admin.sectionToggles.desc")}</p>
              {!studioOn && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.sectionToggles.masterHiddenNote")}
                </p>
              )}
              <ul className="mt-4 divide-y divide-slate-100">
                {STUDIO_SECTIONS.map((sec) => {
                  const state = sectionToggles[sec.slug];
                  const on = state?.enabled ?? true;
                  return (
                    <li key={sec.slug} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="min-w-0 flex-1 text-sm font-semibold text-navy">{t(sec.labelKey)}</span>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                        {on ? t("admin.sectionToggles.on") : t("admin.sectionToggles.off")}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleStudioSection(sec.slug, sec.labelKey)}
                        disabled={sectionBusySlug !== null}
                        className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                      >
                        {sectionBusySlug === sec.slug
                          ? t("admin.common.saving")
                          : on
                            ? t("admin.sectionToggles.hide")
                            : t("admin.sectionToggles.show")}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {sectionSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.sectionToggles.setupNeeded")}
                </p>
              )}
              {sectionMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${sectionSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{sectionMessage}</p>
              )}
            </div>
          </>)}

          {activeTab === "notifications" && (
            /* Admin notifications (owner, 2026-12-13): the
               Notifications item inside Team IT Center opens
               this panel on the right — new online/offline
               applications appear here immediately; click a
               notification opens that admission list. */
            <AdminNotificationsPanel
              notifications={adminNotifications}
              setupMissing={notificationsSetupMissing}
              onOpen={openAdminNotification}
              onMarkAllRead={markAllAdminNotificationsRead}
            />
          )}

          {activeTab === "admission" && (
            <>
            <p className="text-sm text-slate-600">{t("admin.admission.intro")}</p>

            {!applicationsMissing && (
              <>
                {/* Online student count panel (owner, voice call
                    2026-12-08 ~20:05): approved online students
                    only — the same number as the homepage online
                    count. Reuses the applications already loaded
                    for this section; no new query, no new SQL. */}
                <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
                  <p className="text-sm font-medium text-slate-600">{t("admin.admission.onlineCountTitle")}</p>
                  <p className="mt-2 text-3xl font-bold text-navy">{approvedApplicationList.length}</p>
                  <p className="mt-1 text-sm text-slate-600">{t("admin.admission.onlineCountDesc")}</p>
                </div>

                {/* Student Information submenu (owner, voice call
                    2026-12-08 ~20:05): one click opens the approved
                    online students' info list, one click closes it.
                    The Pending/Approved/Rejected review sub-tabs
                    below are untouched. Admission date is the
                    approval date (reviewed_at); course is the
                    section's course for every student. */}
                <div className="mt-6">
                  <button
                    type="button"
                    aria-expanded={showStudentInfo}
                    onClick={() => setShowStudentInfo((v) => !v)}
                    className="flex w-full items-center justify-between rounded-xl border-2 border-navy bg-white px-5 py-3 text-left text-base font-bold text-navy hover:bg-bg"
                  >
                    <span>{t("admin.admission.studentInfo")} ({approvedApplicationList.length})</span>
                    <span aria-hidden="true" className={`text-xl leading-none transition-transform ${showStudentInfo ? "rotate-90" : ""}`}>›</span>
                  </button>
                  {showStudentInfo && (
                    approvedApplicationList.length === 0 ? (
                      <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.admission.noApproved")}</p>
                    ) : (
                      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                        <table className="w-full min-w-[640px] text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 bg-bg text-navy">
                              <th scope="col" className="px-4 py-3 font-bold">{t("admin.admission.studentInfoName")}</th>
                              <th scope="col" className="px-4 py-3 font-bold">{t("admin.admission.mobile")}</th>
                              <th scope="col" className="px-4 py-3 font-bold">{t("admin.admission.email")}</th>
                              <th scope="col" className="px-4 py-3 font-bold">{t("admin.admission.studentInfoCourse")}</th>
                              <th scope="col" className="px-4 py-3 font-bold">{t("admin.admission.studentInfoDate")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {approvedApplicationList.map((a) => (
                              <tr key={a.id} className="border-b border-slate-100 last:border-0">
                                <td className="px-4 py-3 font-semibold text-navy">{a.name}</td>
                                <td className="px-4 py-3 text-slate-700">{a.mobile}</td>
                                <td className="px-4 py-3 text-slate-700">{a.email || "—"}</td>
                                <td className="px-4 py-3 text-slate-700">{t("admin.admission.studentInfoCourseName")}</td>
                                <td className="px-4 py-3 text-slate-700">{new Date(a.reviewed_at ?? a.submitted_at).toLocaleDateString("en-GB")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )
                  )}
                </div>
              </>
            )}

            {/* Admission page text (owner, 2026-12-06 ~15:03): the two
                date lines on the public admission page — change them
                here whenever the dates change, no code change needed. */}
            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.admission.textTitle")}</h3>
              <p className="mt-1 text-sm text-slate-600">{t("admin.admission.textDesc")}</p>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-admission-dates">{t("admin.admission.datesLabel")}</label>
              <input
                id="admin-admission-dates"
                type="text"
                value={admissionTextDates}
                onChange={(e) => setAdmissionTextDates(e.target.value)}
                placeholder={t("admin.admission.datesPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-admission-class-start">{t("admin.admission.classStartLabel")}</label>
              <input
                id="admin-admission-class-start"
                type="text"
                value={admissionTextClassStart}
                onChange={(e) => setAdmissionTextClassStart(e.target.value)}
                placeholder={t("admin.admission.classStartPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <button type="button" onClick={saveAdmissionText} disabled={admissionTextBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {admissionTextBusy ? t("admin.common.saving") : t("admin.admission.saveText")}
              </button>
              {admissionTextSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.admission.textMissing")}
                </p>
              )}
              {admissionTextMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${admissionTextSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{admissionTextMessage}</p>
              )}
            </div>
            {applicationsMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.admission.tableMissing")}
              </p>
            )}
            {applicationsNotice && (
              <p className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">{applicationsNotice}</p>
            )}
            {applicationsError && (
              <p className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{applicationsError}</p>
            )}
            {applicationsSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-700">{applicationsSaved}</p>
            )}
            {!applicationsMissing && (
              <>
                {/* Student lists as sub-tabs (owner, 2026-12-06): the
                    Admission tab opens on Pending — the student info —
                    not on all three lists stacked in full. The three
                    sub-tabs always show, with counts (0 when empty) —
                    even with no applications yet (2026-12-06 ~15:31),
                    so the owner can see the lists exist. */}
                <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label={t("admin.admission.ariaApplications")}>
                  <button type="button" role="tab" aria-selected={admissionSubTab === "pending"} onClick={() => setAdmissionSubTab("pending")} className={subTabClassName(admissionSubTab === "pending")}>
                    {t("admin.common.pending")} ({pendingApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={admissionSubTab === "approved"} onClick={() => setAdmissionSubTab("approved")} className={subTabClassName(admissionSubTab === "approved")}>
                    {t("admin.common.approved")} ({approvedApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={admissionSubTab === "rejected"} onClick={() => setAdmissionSubTab("rejected")} className={subTabClassName(admissionSubTab === "rejected")}>
                    {t("admin.common.rejected")} ({rejectedApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={admissionSubTab === "sentBack"} onClick={() => setAdmissionSubTab("sentBack")} className={subTabClassName(admissionSubTab === "sentBack")}>
                    {t("admin.common.sentBack")} ({sentBackApplicationList.length})
                  </button>
                </div>
                {admissionSubTab === "pending" && (
                  pendingApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{applications.length === 0 ? t("admin.admission.noApplications") : t("admin.admission.noPending")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {pendingApplicationList.map((a) => (
                        <AdmissionApplicationCard key={a.id} a={a} reviewingId={reviewingId} onReview={reviewApplication} onSendBack={sendBackApplication} onPrint={(app) => setPrintTarget({ kind: "online", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "online", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveApplicationEdit} onReverseApproval={reverseApplicationApproval} onDelete={deleteApplication} actionBusyId={applicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
                {admissionSubTab === "approved" && (
                  approvedApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.admission.noApproved")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {approvedApplicationList.map((a) => (
                        <AdmissionApplicationCard key={a.id} a={a} reviewingId={reviewingId} onReview={reviewApplication} onSendBack={sendBackApplication} onPrint={(app) => setPrintTarget({ kind: "online", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "online", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveApplicationEdit} onReverseApproval={reverseApplicationApproval} onDelete={deleteApplication} actionBusyId={applicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
                {admissionSubTab === "rejected" && (
                  rejectedApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.admission.noRejected")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {rejectedApplicationList.map((a) => (
                        <AdmissionApplicationCard key={a.id} a={a} reviewingId={reviewingId} onReview={reviewApplication} onSendBack={sendBackApplication} onPrint={(app) => setPrintTarget({ kind: "online", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "online", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveApplicationEdit} onReverseApproval={reverseApplicationApproval} onDelete={deleteApplication} actionBusyId={applicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
                {admissionSubTab === "sentBack" && (
                  sentBackApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.admission.noSentBack")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {sentBackApplicationList.map((a) => (
                        <AdmissionApplicationCard key={a.id} a={a} reviewingId={reviewingId} onReview={reviewApplication} onSendBack={sendBackApplication} onPrint={(app) => setPrintTarget({ kind: "online", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "online", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveApplicationEdit} onReverseApproval={reverseApplicationApproval} onDelete={deleteApplication} actionBusyId={applicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
              </>
            )}
            </>
          )}

          {activeTab === "recordedClasses" && (<>
            {/* Recorded Classes (owner, voice call 2026-12-10 ~12:55):
                the owner adds a YouTube Unlisted link + title here;
                approved students click the title on
                /recorded-classes and YouTube opens. Only approved
                students can enter that page (DB-enforced). */}
            <div className="rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.recordedClasses.title")}</h3>
              <p className="mt-1 text-sm text-slate-600">{t("admin.recordedClasses.desc")}</p>
              {recordedClassesMissing && (
                <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{t("admin.recordedClasses.tableMissing")}</p>
              )}
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-recorded-class-title">{t("admin.recordedClasses.titleLabel")}</label>
              <input
                id="admin-recorded-class-title"
                type="text"
                value={recordedClassTitle}
                onChange={(e) => setRecordedClassTitle(e.target.value)}
                placeholder={t("admin.recordedClasses.titlePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-recorded-class-url">{t("admin.recordedClasses.urlLabel")}</label>
              <input
                id="admin-recorded-class-url"
                type="url"
                value={recordedClassUrl}
                onChange={(e) => setRecordedClassUrl(e.target.value)}
                placeholder={t("admin.recordedClasses.urlPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              {recordedClassesError && (
                <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{recordedClassesError}</p>
              )}
              {recordedClassesSaved && (
                <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{recordedClassesSaved}</p>
              )}
              <button type="button" disabled={recordedClassesBusy} onClick={addRecordedClass} className="mt-4 rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {recordedClassesBusy ? t("admin.recordedClasses.adding") : t("admin.recordedClasses.addButton")}
              </button>
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.recordedClasses.title")} ({recordedClasses.length})</h3>
            {recordedClasses.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.recordedClasses.noClasses")}</p>
            ) : (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {recordedClasses.map((c) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">{c.title}</p>
                        <a href={c.youtube_url} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-cyan-dark hover:underline">{c.youtube_url}</a>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          aria-expanded={editingRecordedClassId === c.id}
                          onClick={() => {
                            if (editingRecordedClassId === c.id) {
                              setEditingRecordedClassId(null);
                            } else {
                              setEditingRecordedClassId(c.id);
                              setRecordedEditTitle(c.title);
                              setRecordedEditUrl(c.youtube_url);
                            }
                          }}
                          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                        >
                          {t("admin.edit.edit")}
                        </button>
                        <button type="button" disabled={deletingRecordedClassId === c.id} onClick={() => deleteRecordedClass(c)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deletingRecordedClassId === c.id ? t("admin.common.deleting") : t("common.delete")}
                        </button>
                      </div>
                    </div>
                    {editingRecordedClassId === c.id && (
                      <div className="mt-3 rounded-xl border-2 border-navy bg-bg p-4">
                        <label className="block text-sm font-semibold text-navy" htmlFor={`recorded-edit-title-${c.id}`}>{t("admin.recordedClasses.titleLabel")}</label>
                        <input
                          id={`recorded-edit-title-${c.id}`}
                          type="text"
                          value={recordedEditTitle}
                          onChange={(e) => setRecordedEditTitle(e.target.value)}
                          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                        />
                        <label className="mt-3 block text-sm font-semibold text-navy" htmlFor={`recorded-edit-url-${c.id}`}>{t("admin.recordedClasses.urlLabel")}</label>
                        <input
                          id={`recorded-edit-url-${c.id}`}
                          type="url"
                          value={recordedEditUrl}
                          onChange={(e) => setRecordedEditUrl(e.target.value)}
                          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                        />
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" disabled={recordedEditBusy} onClick={() => saveRecordedClassEdit(c)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                            {recordedEditBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                          </button>
                          <button type="button" onClick={() => setEditingRecordedClassId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>)}

          {activeTab === "socialLinks" && (<>
            {/* Social media links (owner, voice call 2026-12-10
                ~13:02): the owner adds every social profile link
                here; the footer on the homepage (and every page)
                shows the ones he set, and a visitor clicking one
                goes straight to that profile. Empty = hidden. */}
            <p className="text-sm text-slate-600">{t("admin.socialLinks.desc")}</p>
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.socialLinks.title")}</h3>
              {SOCIAL_PLATFORMS.map((p) => (
                <div key={p.id} className="mt-4">
                  <label className="flex items-center gap-2 text-sm font-semibold text-navy" htmlFor={`admin-social-${p.id}`}>
                    <SocialIcon platform={p.id} className="h-5 w-5 text-navy" />
                    {p.label}
                  </label>
                  <input
                    id={`admin-social-${p.id}`}
                    type="url"
                    value={socialValues[p.id]}
                    onChange={(e) => setSocialValues((v) => ({ ...v, [p.id]: e.target.value }))}
                    placeholder={p.placeholder}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                </div>
              ))}
              <button type="button" onClick={saveSocialLinks} disabled={socialBusy} className="mt-5 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {socialBusy ? t("admin.socialLinks.saving") : t("admin.socialLinks.saveButton")}
              </button>
              {socialSeedMissing && (
                <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{t("admin.socialLinks.seedMissing")}</p>
              )}
              {socialMessage && !socialSeedMissing && (
                <p className={`mt-4 rounded-md px-3 py-2 text-sm font-medium ${socialMessage === t("admin.socialLinks.saved") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{socialMessage}</p>
              )}
            </div>
          </>)}

          {activeTab === "offlineAdmission" && (<>
            {/* Offline Admission (owner, voice call 2026-12-08 ~18:18):
                a SEPARATE panel from Online Admission — its own tab,
                box and list. In-person course "Computer Basics with
                Graphics Design + AI Course". Applications come from
                the /offline-admission form, filled in by the students
                themselves. Toggle behaviour like every other section:
                one click opens the box, clicking the same tab again
                closes/hides everything. */}
            <p className="text-sm text-slate-600">{t("admin.offlineAdmission.intro")}</p>
            {/* Payment settings (owner, voice call 2026-12-09
                ~19:03): the bKash number + amount the form's
                payment box shows — the owner controls both here,
                no code change. Students who choose bKash enter
                their sender number + TrxID; Cash shows only the
                amount. */}
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.offlinePayment.title")}</h3>
              <p className="mt-1 text-sm text-slate-600">{t("admin.offlinePayment.desc")}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-navy" htmlFor="admin-offline-bkash">{t("admin.offlinePayment.bkashLabel")}</label>
                  <input
                    id="admin-offline-bkash"
                    type="text"
                    value={offlineBkashNumber}
                    onChange={(e) => setOfflineBkashNumber(e.target.value)}
                    inputMode="tel"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-navy" htmlFor="admin-offline-amount">{t("admin.offlinePayment.amountLabel")}</label>
                  <input
                    id="admin-offline-amount"
                    type="text"
                    value={offlinePaymentAmount}
                    onChange={(e) => setOfflinePaymentAmount(e.target.value)}
                    inputMode="numeric"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                  <p className="mt-1 text-xs text-slate-500">{formatTaka(offlinePaymentAmount)}</p>
                </div>
              </div>
              <button type="button" onClick={saveOfflinePaymentSettings} disabled={offlinePaymentBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {offlinePaymentBusy ? t("admin.common.saving") : t("admin.offlinePayment.save")}
              </button>
              {offlinePaymentSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.offlinePayment.missing")}
                </p>
              )}
              {offlinePaymentMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${offlinePaymentSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{offlinePaymentMessage}</p>
              )}
            </div>
            {offlineApplicationsMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.offlineAdmission.tableMissing")}
              </p>
            )}
            {offlineApplicationsNotice && (
              <p className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">{offlineApplicationsNotice}</p>
            )}
            {offlineApplicationsError && (
              <p className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{offlineApplicationsError}</p>
            )}
            {offlineApplicationsSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-700">{offlineApplicationsSaved}</p>
            )}
            {!offlineApplicationsMissing && (
              <>
                <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label={t("admin.offlineAdmission.ariaApplications")}>
                  <button type="button" role="tab" aria-selected={offlineAdmissionSubTab === "pending"} onClick={() => setOfflineAdmissionSubTab("pending")} className={subTabClassName(offlineAdmissionSubTab === "pending")}>
                    {t("admin.common.pending")} ({pendingOfflineApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={offlineAdmissionSubTab === "approved"} onClick={() => setOfflineAdmissionSubTab("approved")} className={subTabClassName(offlineAdmissionSubTab === "approved")}>
                    {t("admin.common.approved")} ({approvedOfflineApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={offlineAdmissionSubTab === "rejected"} onClick={() => setOfflineAdmissionSubTab("rejected")} className={subTabClassName(offlineAdmissionSubTab === "rejected")}>
                    {t("admin.common.rejected")} ({rejectedOfflineApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={offlineAdmissionSubTab === "sentBack"} onClick={() => setOfflineAdmissionSubTab("sentBack")} className={subTabClassName(offlineAdmissionSubTab === "sentBack")}>
                    {t("admin.common.sentBack")} ({sentBackOfflineApplicationList.length})
                  </button>
                </div>
                {offlineAdmissionSubTab === "pending" && (
                  pendingOfflineApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{offlineApplications.length === 0 ? t("admin.offlineAdmission.noApplications") : t("admin.offlineAdmission.noPending")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {pendingOfflineApplicationList.map((a) => (
                        <OfflineAdmissionApplicationCard key={a.id} a={a} reviewingId={offlineReviewingId} onReview={reviewOfflineApplication} onSendBack={sendBackOfflineApplication} onSaveOffice={saveOfflineOfficeFields} onPrint={(app) => setPrintTarget({ kind: "offline", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "offline", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveOfflineApplicationEdit} onReverseApproval={reverseOfflineApplicationApproval} onDelete={deleteOfflineApplication} actionBusyId={offlineApplicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
                {offlineAdmissionSubTab === "approved" && (
                  approvedOfflineApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.offlineAdmission.noApproved")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {approvedOfflineApplicationList.map((a) => (
                        <OfflineAdmissionApplicationCard key={a.id} a={a} reviewingId={offlineReviewingId} onReview={reviewOfflineApplication} onSendBack={sendBackOfflineApplication} onSaveOffice={saveOfflineOfficeFields} onPrint={(app) => setPrintTarget({ kind: "offline", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "offline", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveOfflineApplicationEdit} onReverseApproval={reverseOfflineApplicationApproval} onDelete={deleteOfflineApplication} actionBusyId={offlineApplicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
                {offlineAdmissionSubTab === "rejected" && (
                  rejectedOfflineApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.offlineAdmission.noRejected")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {rejectedOfflineApplicationList.map((a) => (
                        <OfflineAdmissionApplicationCard key={a.id} a={a} reviewingId={offlineReviewingId} onReview={reviewOfflineApplication} onSendBack={sendBackOfflineApplication} onSaveOffice={saveOfflineOfficeFields} onPrint={(app) => setPrintTarget({ kind: "offline", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "offline", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveOfflineApplicationEdit} onReverseApproval={reverseOfflineApplicationApproval} onDelete={deleteOfflineApplication} actionBusyId={offlineApplicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
                {offlineAdmissionSubTab === "sentBack" && (
                  sentBackOfflineApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.offlineAdmission.noSentBack")}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {sentBackOfflineApplicationList.map((a) => (
                        <OfflineAdmissionApplicationCard key={a.id} a={a} reviewingId={offlineReviewingId} onReview={reviewOfflineApplication} onSendBack={sendBackOfflineApplication} onSaveOffice={saveOfflineOfficeFields} onPrint={(app) => setPrintTarget({ kind: "offline", a: app })} onDownloadPdf={(app) => { if (!printTarget) setPdfTarget({ kind: "offline", a: app }); }} pdfBusyId={pdfBusyId} onSaveEdit={saveOfflineApplicationEdit} onReverseApproval={reverseOfflineApplicationApproval} onDelete={deleteOfflineApplication} actionBusyId={offlineApplicationActionBusyId} />
                      ))}
                    </div>
                  )
                )}
              </>
            )}
            </>
          )}

          {activeTab === "paidClasses" && (<>
            <p className="text-sm text-slate-600">{t("admin.classes.intro")}</p>
            {paidClassesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.classes.tableMissing")}
              </p>
            )}
            {paidClassesError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{paidClassesError}</p>
            )}
            {classSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{classSaved}</p>
            )}

            {/* Quick add video (owner, 2026-12-06 ~15:51): he adds many
                videos one after another — pick the class once, then add
                video after video to it. The picker lists the classes
                that exist; the Adobe Stock / Shutterstock / Dreamstime
                buttons appear here by themselves once he creates those
                classes below. The class stays selected after each add,
                so the next video goes straight in. */}
            <div className="mt-6 rounded-xl border-2 border-cyan bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.classes.quickTitle")}</h3>
              <p className="mt-1 text-sm text-slate-600">{t("admin.classes.quickDesc")}</p>
              {paidClasses.length === 0 ? (
                <p className="mt-4 rounded-lg border border-slate-200 bg-bg px-4 py-3 text-sm text-slate-600">{t("admin.classes.quickNoClasses")}</p>
              ) : (
                <>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {paidClasses.map((c) => {
                      const count = paidClassVideos.filter((v) => v.class_id === c.id).length;
                      const selected = c.id === quickClassId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => { setQuickClassId(c.id); setPaidClassesError(""); }}
                          className={selected ? "rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white" : "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg"}
                        >
                          {c.title} ({count})
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-quick-video-title">{t("admin.classes.videoTitleLabel")}</label>
                  <input
                    id="admin-quick-video-title"
                    type="text"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder={t("admin.classes.videoTitlePh")}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                  />
                  <p className="mt-4 text-sm font-semibold text-navy">{t("admin.classes.option1")}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                      {t("admin.classes.chooseVideoFile")}<input
                        key={quickFile ? quickFileName : "empty"}
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => pickQuickVideoFile(e.target.files?.[0])}
                      />
                    </label>
                    {quickFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {quickFileName}</span>}
                    <button type="button" disabled={quickBusy || !quickFile} onClick={quickAddUploadVideo} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                      {quickBusy ? t("admin.common.uploading") : t("admin.classes.uploadVideo")}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{t("admin.classes.maxSize")}</p>
                  <p className="mt-4 text-sm font-semibold text-navy">{t("admin.classes.option2")}</p>
                  <input
                    type="url"
                    value={quickYouTubeUrl}
                    onChange={(e) => setQuickYouTubeUrl(e.target.value)}
                    placeholder={t("admin.classes.youtubePh")}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                  />
                  <button type="button" disabled={quickBusy || !quickYouTubeUrl.trim()} onClick={quickAddYouTubeVideo} className="mt-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {quickBusy ? t("admin.common.adding") : t("admin.classes.addYoutube")}
                  </button>
                  <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-quick-video-desc">{t("admin.classes.videoDescLabel")}</label>
                  <textarea
                    id="admin-quick-video-desc"
                    value={quickDescription}
                    onChange={(e) => setQuickDescription(e.target.value)}
                    rows={2}
                    placeholder={t("admin.classes.videoDescPh")}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                  />
                </>
              )}
            </div>

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.classes.createTitle")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-class-title">{t("admin.classes.classTitleLabel")}</label>
              <input
                id="admin-class-title"
                type="text"
                value={newClassTitle}
                onChange={(e) => setNewClassTitle(e.target.value)}
                placeholder={t("admin.classes.classTitlePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-class-price">{t("admin.classes.priceLabel")}</label>
              <input
                id="admin-class-price"
                type="number"
                min={0}
                value={newClassPrice}
                onChange={(e) => setNewClassPrice(e.target.value)}
                placeholder={t("admin.classes.pricePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-class-desc">{t("admin.classes.descLabel")}</label>
              <textarea
                id="admin-class-desc"
                value={newClassDescription}
                onChange={(e) => setNewClassDescription(e.target.value)}
                rows={3}
                placeholder={t("admin.classes.descPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />

              {/* Videos for the new class (owner, 2026-12-06 ~15:31):
                  the upload is visible here in the create flow itself,
                  before any class exists — with zero classes the tab
                  showed no upload option at all. The buttons create
                  the class first (title + price above), then add the
                  video to it. Shares the video draft state with the
                  per-class "+ Add video" form below. */}
              <div className="mt-6 rounded-xl border border-slate-200 bg-bg p-5">
                <h4 className="text-sm font-bold text-navy">{t("admin.classes.newVideosTitle")}</h4>
                <p className="mt-1 text-sm text-slate-600">{t("admin.classes.newVideosDesc")}</p>
                <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-new-video-title">{t("admin.classes.videoTitleLabel")}</label>
                <input
                  id="admin-new-video-title"
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder={t("admin.classes.videoTitlePh")}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                />
                <p className="mt-4 text-sm font-semibold text-navy">{t("admin.classes.option1")}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                    {t("admin.classes.chooseVideoFile")}<input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => pickVideoFile(e.target.files?.[0])}
                    />
                  </label>
                  {videoFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {videoFileName}</span>}
                  <button type="button" disabled={classBusy || videoBusy || !videoFile} onClick={createClassAndUploadVideo} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {videoBusy ? t("admin.common.uploading") : t("admin.classes.uploadVideo")}
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">{t("admin.classes.maxSize")}</p>
                <p className="mt-4 text-sm font-semibold text-navy">{t("admin.classes.option2")}</p>
                <input
                  type="url"
                  value={videoYouTubeUrl}
                  onChange={(e) => setVideoYouTubeUrl(e.target.value)}
                  placeholder={t("admin.classes.youtubePh")}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                />
                <button type="button" disabled={classBusy || videoBusy || !videoYouTubeUrl.trim()} onClick={createClassAndAddYouTubeVideo} className="mt-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                  {videoBusy ? t("admin.common.adding") : t("admin.classes.addYoutube")}
                </button>
                <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-new-video-desc">{t("admin.classes.videoDescLabel")}</label>
                <textarea
                  id="admin-new-video-desc"
                  value={videoDescription}
                  onChange={(e) => setVideoDescription(e.target.value)}
                  rows={2}
                  placeholder={t("admin.classes.videoDescPh")}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                />
              </div>

              <button type="button" onClick={createPaidClass} disabled={classBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {classBusy ? t("admin.common.creating") : t("admin.classes.createClass")}
              </button>
              <p className="mt-3 text-sm text-slate-600">{t("admin.classes.afterCreate")}</p>
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.classes.classesHeading")} ({paidClasses.length})</h3>
            {paidClasses.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.classes.noClasses")}</p>
            ) : (
              <div className="mt-3 space-y-4">
                {paidClasses.map((c) => {
                  const classVideos = paidClassVideos.filter((v) => v.class_id === c.id);
                  return (
                    <article key={c.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-lg font-bold text-navy">{c.title}</p>
                          <p className="mt-1 text-sm text-slate-600">{c.description || t("admin.classes.noDescription")}</p>
                          <p className="mt-2 text-sm text-slate-600">
                            {classVideos.length} {classVideos.length === 1 ? t("admin.common.video") : t("admin.common.videos")} · {t("admin.common.created")} {new Date(c.created_at).toLocaleDateString("en-GB")}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            aria-expanded={editingClassId === c.id}
                            onClick={() => {
                              if (editingClassId === c.id) {
                                setEditingClassId(null);
                              } else {
                                setEditingClassId(c.id);
                                setClassEditTitle(c.title);
                                setClassEditDescription(c.description || "");
                              }
                            }}
                            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                          >
                            {t("admin.classes.editClass")}
                          </button>
                          <button type="button" disabled={deletingClassId === c.id} onClick={() => deletePaidClass(c.id, c.title)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                            {deletingClassId === c.id ? t("admin.common.deleting") : t("admin.classes.deleteClass")}
                          </button>
                        </div>
                      </div>

                      {editingClassId === c.id && (
                        <div className="mt-4 rounded-xl border-2 border-navy bg-bg p-4">
                          <label className="block text-sm font-semibold text-navy" htmlFor={`class-edit-title-${c.id}`}>{t("admin.classes.classTitleLabel")}</label>
                          <input
                            id={`class-edit-title-${c.id}`}
                            type="text"
                            value={classEditTitle}
                            onChange={(e) => setClassEditTitle(e.target.value)}
                            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                          />
                          <label className="mt-3 block text-sm font-semibold text-navy" htmlFor={`class-edit-desc-${c.id}`}>{t("admin.classes.descLabel")}</label>
                          <textarea
                            id={`class-edit-desc-${c.id}`}
                            value={classEditDescription}
                            onChange={(e) => setClassEditDescription(e.target.value)}
                            rows={3}
                            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                          />
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" disabled={classEditBusy} onClick={() => saveClassEdit(c.id)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                              {classEditBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                            </button>
                            <button type="button" onClick={() => setEditingClassId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                          </div>
                        </div>
                      )}

                      {/* Purchasers (owner, 2026-12-11): who bought
                          this class, with remove-access per student.
                          One click opens, one click closes. */}
                      <div className="mt-4">
                        <button
                          type="button"
                          aria-expanded={purchasersClassId === c.id}
                          onClick={() => setPurchasersClassId(purchasersClassId === c.id ? null : c.id)}
                          className="flex w-full items-center justify-between rounded-lg border-2 border-navy bg-white px-4 py-3 text-left text-base font-bold text-navy hover:bg-bg"
                        >
                          <span>{t("admin.classes.purchasers")} ({classAccess.filter((x) => x.class_id === c.id).length})</span>
                          <span aria-hidden="true" className={`text-xl leading-none transition-transform ${purchasersClassId === c.id ? "rotate-90" : ""}`}>›</span>
                        </button>
                        {purchasersClassId === c.id && (
                          classAccess.filter((x) => x.class_id === c.id).length === 0 ? (
                            <p className="mt-3 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">{t("admin.classes.noPurchasers")}</p>
                          ) : (
                            <div className="mt-3 space-y-2">
                              {classAccess.filter((x) => x.class_id === c.id).map((access) => {
                                const buyerEmail = profiles.find((pr) => pr.id === access.user_id)?.email
                                  || paymentEmailByUser[access.user_id]
                                  || classPayments.find((cp) => cp.id === access.payment_id)?.email
                                  || access.user_id;
                                return (
                                  <div key={access.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
                                    <p className="text-slate-700">
                                      <strong className="text-navy">{buyerEmail}</strong>
                                      {" · "}{t("admin.classes.grantedOn", { date: new Date(access.granted_at).toLocaleDateString("en-GB") })}
                                    </p>
                                    <button
                                      type="button"
                                      disabled={removingAccessId === access.id}
                                      onClick={() => removePurchaserAccess(access, c.title, buyerEmail)}
                                      className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                    >
                                      {removingAccessId === access.id ? t("admin.common.deleting") : t("admin.classes.removeAccess")}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-bg px-4 py-3">
                        <span className="text-sm font-semibold text-navy">{t("admin.classes.price")}</span>
                        {priceEditId === c.id ? (
                          <>
                            <input
                              type="number"
                              min={0}
                              value={priceEditValue}
                              onChange={(e) => setPriceEditValue(e.target.value)}
                              aria-label={t("admin.classes.newPriceAria")}
                              className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                            />
                            <button type="button" disabled={priceBusy} onClick={() => saveClassPrice(c.id)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                              {priceBusy ? t("admin.common.saving") : t("admin.classes.savePrice")}
                            </button>
                            <button type="button" onClick={() => { setPriceEditId(null); setPriceEditValue(""); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white">{t("common.cancel")}</button>
                          </>
                        ) : (
                          <>
                            <span className="text-lg font-bold text-navy">৳{c.price_bdt.toLocaleString("en-US")}</span>
                            <button type="button" onClick={() => { setPriceEditId(c.id); setPriceEditValue(String(c.price_bdt)); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">{t("admin.classes.changePrice")}</button>
                          </>
                        )}
                      </div>

                      <h4 className="mt-5 text-sm font-bold text-navy">{t("admin.classes.videosHeading")} ({classVideos.length})</h4>
                      {classVideos.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-600">{t("admin.classes.noVideos")}</p>
                      ) : (
                        <div className="mt-2 space-y-3">
                          {classVideos.map((v) => (
                            <div key={v.id} className="rounded-lg border border-slate-200 bg-bg p-4">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <p className="font-semibold text-navy">
                                    {v.title}{" "}
                                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${v.kind === "youtube" ? "bg-red-100 text-red-800" : "bg-cyan/10 text-navy"}`}>
                                      {v.kind === "youtube" ? "YouTube" : t("admin.classes.videoFileKind")}
                                    </span>
                                  </p>
                                  {v.description ? (
                                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{v.description}</p>
                                  ) : (
                                    <p className="mt-1 text-sm italic text-slate-500">{t("admin.classes.noDescription")}</p>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    aria-expanded={replacingVideoId === v.id}
                                    onClick={() => {
                                      if (replacingVideoId === v.id) {
                                        setReplacingVideoId(null);
                                      } else {
                                        setReplacingVideoId(v.id);
                                        setReplaceVideoFile(null);
                                        setReplaceVideoFileName("");
                                        setReplaceVideoYouTubeUrl("");
                                      }
                                    }}
                                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-navy hover:bg-bg"
                                  >
                                    {t("admin.classes.replaceVideo")}
                                  </button>
                                  <button type="button" disabled={deletingVideoId === v.id} onClick={() => deleteVideo(v)} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                                    {deletingVideoId === v.id ? t("admin.common.deleting") : t("admin.classes.deleteVideo")}
                                  </button>
                                </div>
                              </div>
                              {replacingVideoId === v.id && (
                                <div className="mt-3 rounded-xl border-2 border-navy bg-white p-4">
                                  <h5 className="text-sm font-bold text-navy">{t("admin.classes.replaceVideo")} — {v.title}</h5>
                                  <p className="mt-1 text-sm text-slate-600">{t("admin.classes.replaceVideoDesc")}</p>
                                  <p className="mt-3 text-sm font-semibold text-navy">{t("admin.classes.option1")}</p>
                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                                      {t("admin.classes.chooseVideoFile")}<input
                                        type="file"
                                        accept="video/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (!f) return;
                                          if (f.size > MAX_VIDEO_UPLOAD_BYTES) {
                                            setPaidClassesError(t("admin.classes.videoTooBig", { mb: (f.size / 1024 / 1024).toFixed(1) }));
                                            return;
                                          }
                                          setPaidClassesError("");
                                          setReplaceVideoFile(f);
                                          setReplaceVideoFileName(f.name);
                                        }}
                                      />
                                    </label>
                                    {replaceVideoFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {replaceVideoFileName}</span>}
                                  </div>
                                  <p className="mt-2 text-xs text-slate-500">{t("admin.classes.maxSize")}</p>
                                  <p className="mt-3 text-sm font-semibold text-navy">{t("admin.classes.option2")}</p>
                                  <input
                                    type="url"
                                    value={replaceVideoYouTubeUrl}
                                    onChange={(e) => setReplaceVideoYouTubeUrl(e.target.value)}
                                    placeholder={t("admin.classes.youtubePh")}
                                    aria-label={t("admin.classes.option2")}
                                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                                  />
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    <button type="button" disabled={replaceVideoBusy} onClick={() => replaceClassVideo(v, c.title)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                      {replaceVideoBusy ? t("admin.common.uploading") : t("admin.classes.replaceVideo")}
                                    </button>
                                    <button type="button" onClick={() => setReplacingVideoId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                                  </div>
                                </div>
                              )}
                              {videoDescEditId === v.id ? (
                                <div className="mt-3">
                                  <label className="block text-sm font-semibold text-navy" htmlFor={`video-desc-${v.id}`}>{t("admin.classes.descriptionLabel")}</label>
                                  <textarea
                                    id={`video-desc-${v.id}`}
                                    value={videoDescEditValue}
                                    onChange={(e) => setVideoDescEditValue(e.target.value)}
                                    rows={2}
                                    placeholder={t("admin.classes.videoDescPhShort")}
                                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                                  />
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    <button type="button" disabled={videoDescBusy} onClick={() => saveVideoDescription(v.id)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                      {videoDescBusy ? t("admin.common.saving") : t("admin.classes.saveDescription")}
                                    </button>
                                    <button type="button" onClick={() => { setVideoDescEditId(null); setVideoDescEditValue(""); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                                  </div>
                                </div>
                              ) : (
                                <button type="button" onClick={() => { setVideoDescEditId(v.id); setVideoDescEditValue(v.description || ""); }} className="mt-3 text-sm font-semibold text-cyan-dark hover:underline">{t("admin.classes.editDescription")}</button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {videoClassId === c.id ? (
                        <div className="mt-4 rounded-xl border-2 border-navy bg-white p-5">
                          <h4 className="text-sm font-bold text-navy">{t("admin.classes.addVideoTo", { title: c.title })}</h4>
                          <label className="mt-4 block text-sm font-semibold text-navy" htmlFor={`video-title-${c.id}`}>{t("admin.classes.videoTitleLabel")}</label>
                          <input
                            id={`video-title-${c.id}`}
                            type="text"
                            value={videoTitle}
                            onChange={(e) => setVideoTitle(e.target.value)}
                            placeholder={t("admin.classes.videoTitlePh")}
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                          />
                          <p className="mt-4 text-sm font-semibold text-navy">{t("admin.classes.option1")}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                              {t("admin.classes.chooseVideoFile")}<input
                                type="file"
                                accept="video/*"
                                className="hidden"
                                onChange={(e) => pickVideoFile(e.target.files?.[0])}
                              />
                            </label>
                            {videoFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {videoFileName}</span>}
                            <button type="button" disabled={videoBusy || !videoFile} onClick={() => uploadClassVideo(c.id)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                              {videoBusy ? t("admin.common.uploading") : t("admin.classes.uploadVideo")}
                            </button>
                          </div>
                          <p className="mt-2 text-xs text-slate-500">{t("admin.classes.maxSize")}</p>
                          <p className="mt-4 text-sm font-semibold text-navy">{t("admin.classes.option2")}</p>
                          <input
                            type="url"
                            value={videoYouTubeUrl}
                            onChange={(e) => setVideoYouTubeUrl(e.target.value)}
                            placeholder={t("admin.classes.youtubePh")}
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                          />
                          <button type="button" disabled={videoBusy || !videoYouTubeUrl.trim()} onClick={() => addYouTubeVideo(c.id)} className="mt-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                            {videoBusy ? t("admin.common.adding") : t("admin.classes.addYoutube")}
                          </button>
                          <label className="mt-4 block text-sm font-semibold text-navy" htmlFor={`video-desc-new-${c.id}`}>{t("admin.classes.descAfterUpload")}</label>
                          <textarea
                            id={`video-desc-new-${c.id}`}
                            value={videoDescription}
                            onChange={(e) => setVideoDescription(e.target.value)}
                            rows={2}
                            placeholder={t("admin.classes.videoDescPh")}
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                          />
                          <button type="button" onClick={clearVideoForm} className="mt-3 text-sm font-semibold text-slate-600 hover:underline">{t("admin.classes.cancelCloseForm")}</button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => { clearVideoForm(); setVideoClassId(c.id); }} className="mt-4 w-full rounded-lg bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navyDark sm:w-auto">{t("admin.classes.addVideoBtn")}</button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.classes.paymentsToReview")} ({pendingClassPayments.length} {t("admin.common.pending")})</h3>
            <p className="mt-1 text-sm text-slate-600">{t("admin.classes.paymentsReviewDesc")}</p>
            {pendingClassPayments.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.classes.noPendingPayments")}</p>
            ) : (
              <div className="mt-3 space-y-3">
                {pendingClassPayments.map((p) => (
                  <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">{paidClasses.find((c) => c.id === p.class_id)?.title || t("admin.classes.deletedClass")}</p>
                        <p className="mt-1 text-sm text-slate-600">{p.email || t("admin.common.noEmail")} · {t("admin.common.submitted")} {new Date(p.created_at).toLocaleString("en-GB")}</p>
                      </div>
                      <span className="rounded-full bg-yellow-100 px-2 py-1 text-xs font-semibold text-yellow-800">{t("admin.common.pending")}</span>
                    </div>
                    <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                      <div><dt className="font-semibold text-slate-500">{t("admin.classes.amount")}</dt><dd className="font-semibold text-navy">৳{p.amount_bdt.toLocaleString("en-US")}</dd></div>
                      <div><dt className="font-semibold text-slate-500">{t("admin.classes.senderBkash")}</dt><dd className="text-navy">{p.sender_bkash_number}</dd></div>
                      <div><dt className="font-semibold text-slate-500">TrxID</dt><dd className="text-navy">{p.trx_id}</dd></div>
                      <div><dt className="font-semibold text-slate-500">{t("admin.classes.studentAccount")}</dt><dd className="text-navy">{p.email || "—"}</dd></div>
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" disabled={reviewingClassPaymentId === p.id} onClick={() => reviewClassPayment(p, "approved")} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                        {reviewingClassPaymentId === p.id ? t("admin.common.saving") : t("admin.classes.approveUnlock")}
                      </button>
                      <button type="button" disabled={reviewingClassPaymentId === p.id} onClick={() => reviewClassPayment(p, "rejected")} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        {reviewingClassPaymentId === p.id ? t("admin.common.saving") : t("admin.classes.rejectX")}
                      </button>
                      <button type="button" disabled={classPaymentActionBusyId === p.id} onClick={() => deleteClassPayment(p)} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        {classPaymentActionBusyId === p.id ? t("admin.common.deleting") : t("common.delete")}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {decidedClassPayments.length > 0 && (
              <>
                <h3 className="mt-8 text-base font-bold text-navy">{t("admin.classes.decidedPayments")} ({decidedClassPayments.length})</h3>
                <div className="mt-3 space-y-2">
                  {decidedClassPayments.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                      <p className="text-slate-700">
                        <strong className="text-navy">{paidClasses.find((c) => c.id === p.class_id)?.title || t("admin.classes.deletedClass")}</strong>
                        {" · "}{p.email || t("admin.common.noEmail")}{" · ৳"}{p.amount_bdt.toLocaleString("en-US")}{" · TrxID "}{p.trx_id}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.status === "approved" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                          {p.status === "approved" ? t("admin.common.approved") : t("admin.common.rejected")}
                        </span>
                        {p.status === "approved" && (
                          <button type="button" disabled={classPaymentActionBusyId === p.id} onClick={() => reverseClassPayment(p)} className="rounded-lg border border-amber-400 bg-amber-50 px-4 py-1.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50">
                            {classPaymentActionBusyId === p.id ? t("admin.common.saving") : t("admin.admission.reverseApproval")}
                          </button>
                        )}
                        <button type="button" disabled={classPaymentActionBusyId === p.id} onClick={() => deleteClassPayment(p)} className="rounded-lg border border-red-300 px-4 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {classPaymentActionBusyId === p.id ? t("admin.common.deleting") : t("common.delete")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>)}

          {activeTab === "certificates" && (<>
            <p className="text-sm text-slate-600">{t("admin.certs.intro")}</p>
            {certificatesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.certs.tableMissing")}
              </p>
            )}
            {idCardsMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.idCards.tableMissing")}
              </p>
            )}
            {regCardsMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.regCards.tableMissing")}
              </p>
            )}
            {certificatesError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{certificatesError}</p>
            )}
            {certSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{certSaved}</p>
            )}
            {idCardSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{idCardSaved}</p>
            )}
            {regCardSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{regCardSaved}</p>
            )}

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.certs.uploadTitle")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-cert-reg">{t("admin.certs.regLabel")}</label>
              <input
                id="admin-cert-reg"
                type="text"
                value={certRegNumber}
                onChange={(e) => setCertRegNumber(e.target.value)}
                placeholder={t("admin.certs.regPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-cert-mobile">{t("admin.certs.mobileLabel")}</label>
              <input
                id="admin-cert-mobile"
                type="tel"
                required
                value={certMobile}
                onChange={(e) => setCertMobile(e.target.value)}
                placeholder={t("admin.certs.mobilePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.certs.fileLabel")}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.certs.chooseFile")}<input
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setCertFile(f);
                        setCertFileName(f.name);
                      }
                    }}
                  />
                </label>
                {certFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {certFileName}</span>}
              </div>
              <button type="button" onClick={uploadCertificate} disabled={certBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {certBusy ? t("admin.common.uploading") : t("admin.certs.uploadBtn")}
              </button>
            </div>

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.idCards.uploadTitle")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-idcard-reg">{t("admin.certs.regLabel")}</label>
              <input
                id="admin-idcard-reg"
                type="text"
                value={idCardRegNumber}
                onChange={(e) => setIdCardRegNumber(e.target.value)}
                placeholder={t("admin.certs.regPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-idcard-mobile">{t("admin.certs.mobileLabel")}</label>
              <input
                id="admin-idcard-mobile"
                type="tel"
                required
                value={idCardMobile}
                onChange={(e) => setIdCardMobile(e.target.value)}
                placeholder={t("admin.certs.mobilePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.idCards.fileLabel")}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.idCards.chooseFile")}<input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setIdCardFile(f);
                        setIdCardFileName(f.name);
                      }
                    }}
                  />
                </label>
                {idCardFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {idCardFileName}</span>}
              </div>
              <button type="button" onClick={uploadIdCard} disabled={idCardBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {idCardBusy ? t("admin.common.uploading") : t("admin.idCards.uploadBtn")}
              </button>
            </div>

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.regCards.uploadTitle")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-regcard-reg">{t("admin.certs.regLabel")}</label>
              <input
                id="admin-regcard-reg"
                type="text"
                value={regCardRegNumber}
                onChange={(e) => setRegCardRegNumber(e.target.value)}
                placeholder={t("admin.certs.regPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-regcard-mobile">{t("admin.certs.mobileLabel")}</label>
              <input
                id="admin-regcard-mobile"
                type="tel"
                required
                value={regCardMobile}
                onChange={(e) => setRegCardMobile(e.target.value)}
                placeholder={t("admin.certs.mobilePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.regCards.fileLabel")}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.regCards.chooseFile")}<input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setRegCardFile(f);
                        setRegCardFileName(f.name);
                      }
                    }}
                  />
                </label>
                {regCardFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {regCardFileName}</span>}
              </div>
              <button type="button" onClick={uploadRegistrationCard} disabled={regCardBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {regCardBusy ? t("admin.common.uploading") : t("admin.regCards.uploadBtn")}
              </button>
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.certs.heading")} ({certificates.length})</h3>
            {certificates.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.certs.noCerts")}</p>
            ) : (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {certificates.map((cert) => (
                  <div key={cert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    {editingCard?.kind === "certificates" && editingCard.id === cert.id ? (
                      <div className="w-full">
                        <label className="block text-sm font-semibold text-navy">{t("admin.certs.regLabel")}</label>
                        <input
                          type="text"
                          value={editCardReg}
                          onChange={(e) => setEditCardReg(e.target.value)}
                          placeholder={t("admin.certs.regPh")}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                        />
                        <label className="mt-3 block text-sm font-semibold text-navy">{t("admin.certs.mobileLabel")}</label>
                        <input
                          type="tel"
                          value={editCardMobile}
                          onChange={(e) => setEditCardMobile(e.target.value)}
                          placeholder={t("admin.certs.mobilePh")}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                        />
                        <p className="mt-2 text-sm text-slate-600">{cert.file_name} · {t("admin.common.uploaded")} {new Date(cert.created_at).toLocaleDateString("en-GB")}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" disabled={editCardBusy} onClick={saveCardEdit} className="rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                            {editCardBusy ? t("admin.common.saving") : t("common.save")}
                          </button>
                          <button type="button" disabled={editCardBusy} onClick={cancelCardEdit} className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-bg disabled:opacity-50">
                            {t("common.cancel")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="font-semibold text-navy">{cert.registration_number}</p>
                          {cert.mobile_number && <p className="text-sm text-slate-600">{t("admin.certs.mobileShort")}: {cert.mobile_number}</p>}
                          <p className="text-sm text-slate-600">{cert.file_name} · {t("admin.common.uploaded")} {new Date(cert.created_at).toLocaleDateString("en-GB")}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => startCardEdit("certificates", cert)} className="rounded-lg border border-navy px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
                            {t("admin.certs.editBtn")}
                          </button>
                          <button type="button" disabled={deletingCertId === cert.id} onClick={() => deleteCertificate(cert)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                            {deletingCertId === cert.id ? t("admin.common.deleting") : t("common.delete")}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.idCards.heading")} ({idCards.length})</h3>
            {idCards.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.idCards.noCards")}</p>
            ) : (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {idCards.map((card) => (
                  <div key={card.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    {editingCard?.kind === "idCards" && editingCard.id === card.id ? (
                      <div className="w-full">
                        <label className="block text-sm font-semibold text-navy">{t("admin.certs.regLabel")}</label>
                        <input
                          type="text"
                          value={editCardReg}
                          onChange={(e) => setEditCardReg(e.target.value)}
                          placeholder={t("admin.certs.regPh")}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                        />
                        <label className="mt-3 block text-sm font-semibold text-navy">{t("admin.certs.mobileLabel")}</label>
                        <input
                          type="tel"
                          value={editCardMobile}
                          onChange={(e) => setEditCardMobile(e.target.value)}
                          placeholder={t("admin.certs.mobilePh")}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                        />
                        <p className="mt-2 text-sm text-slate-600">{card.file_name || "id-card.pdf"} · {t("admin.common.uploaded")} {new Date(card.created_at).toLocaleDateString("en-GB")}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" disabled={editCardBusy} onClick={saveCardEdit} className="rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                            {editCardBusy ? t("admin.common.saving") : t("common.save")}
                          </button>
                          <button type="button" disabled={editCardBusy} onClick={cancelCardEdit} className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-bg disabled:opacity-50">
                            {t("common.cancel")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="font-semibold text-navy">{card.registration_number}</p>
                          {card.mobile_number && <p className="text-sm text-slate-600">{t("admin.certs.mobileShort")}: {card.mobile_number}</p>}
                          <p className="text-sm text-slate-600">{card.file_name || "id-card.pdf"} · {t("admin.common.uploaded")} {new Date(card.created_at).toLocaleDateString("en-GB")}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => startCardEdit("idCards", card)} className="rounded-lg border border-navy px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
                            {t("admin.certs.editBtn")}
                          </button>
                          <button type="button" disabled={deletingIdCardId === card.id} onClick={() => deleteIdCard(card)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                            {deletingIdCardId === card.id ? t("admin.common.deleting") : t("common.delete")}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.regCards.heading")} ({regCards.length})</h3>
            {regCards.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.regCards.noCards")}</p>
            ) : (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {regCards.map((card) => (
                  <div key={card.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    {editingCard?.kind === "regCards" && editingCard.id === card.id ? (
                      <div className="w-full">
                        <label className="block text-sm font-semibold text-navy">{t("admin.certs.regLabel")}</label>
                        <input
                          type="text"
                          value={editCardReg}
                          onChange={(e) => setEditCardReg(e.target.value)}
                          placeholder={t("admin.certs.regPh")}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                        />
                        <label className="mt-3 block text-sm font-semibold text-navy">{t("admin.certs.mobileLabel")}</label>
                        <input
                          type="tel"
                          value={editCardMobile}
                          onChange={(e) => setEditCardMobile(e.target.value)}
                          placeholder={t("admin.certs.mobilePh")}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                        />
                        <p className="mt-2 text-sm text-slate-600">{card.file_name || "registration-card.pdf"} · {t("admin.common.uploaded")} {new Date(card.created_at).toLocaleDateString("en-GB")}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" disabled={editCardBusy} onClick={saveCardEdit} className="rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                            {editCardBusy ? t("admin.common.saving") : t("common.save")}
                          </button>
                          <button type="button" disabled={editCardBusy} onClick={cancelCardEdit} className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-bg disabled:opacity-50">
                            {t("common.cancel")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="font-semibold text-navy">{card.registration_number}</p>
                          {card.mobile_number && <p className="text-sm text-slate-600">{t("admin.certs.mobileShort")}: {card.mobile_number}</p>}
                          <p className="text-sm text-slate-600">{card.file_name || "registration-card.pdf"} · {t("admin.common.uploaded")} {new Date(card.created_at).toLocaleDateString("en-GB")}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => startCardEdit("regCards", card)} className="rounded-lg border border-navy px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
                            {t("admin.certs.editBtn")}
                          </button>
                          <button type="button" disabled={deletingRegCardId === card.id} onClick={() => deleteRegistrationCard(card)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                            {deletingRegCardId === card.id ? t("admin.common.deleting") : t("common.delete")}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>)}

          {activeTab === "studentPhotos" && (<>
            <p className="text-sm text-slate-600">{t("admin.studentPhotos.intro")}</p>
            {/* Speed fix (2026-12-12): one-click move of old
                base64 photos to Storage. Shows only while some
                photo is not migrated yet. */}
            {(studentPhotos.some((p) => !p.image_path && p.image_data) ||
              bannerPhotos.some((p) => !p.image_path && p.image_data)) && (
              <div className="mt-4 rounded-xl border-2 border-cyan bg-white p-4">
                <p className="text-sm font-semibold text-navy">{t("admin.studentPhotos.migrateTitle")}</p>
                <p className="mt-1 text-sm text-slate-600">{t("admin.studentPhotos.migrateDesc")}</p>
                <button
                  type="button"
                  onClick={migrateStudentPhotos}
                  disabled={migratingPhotos}
                  className="mt-3 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {migratingPhotos ? t("admin.studentPhotos.migrating") : t("admin.studentPhotos.migrateBtn")}
                </button>
              </div>
            )}
            {studentPhotosMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.studentPhotos.tableMissing")}
              </p>
            )}
            {studentPhotosError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{studentPhotosError}</p>
            )}
            {studentPhotosSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{studentPhotosSaved}</p>
            )}

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.studentPhotos.uploadTitle")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-student-photo-name">{t("admin.studentPhotos.nameLabel")}</label>
              <input
                id="admin-student-photo-name"
                type="text"
                value={studentPhotoName}
                onChange={(e) => setStudentPhotoName(e.target.value)}
                placeholder={t("admin.studentPhotos.namePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.studentPhotos.fileLabel")}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.studentPhotos.chooseFile")}<input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setStudentPhotoFile(f);
                        setStudentPhotoFileName(f.name);
                      }
                    }}
                  />
                </label>
                {studentPhotoFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {studentPhotoFileName}</span>}
              </div>
              <button type="button" onClick={uploadStudentPhoto} disabled={studentPhotosBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {studentPhotosBusy ? t("admin.common.uploading") : t("admin.studentPhotos.uploadBtn")}
              </button>
            </div>

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.studentPhotos.bannerTitle")}</h3>
              <p className="mt-1 text-sm text-slate-600">{t("admin.studentPhotos.bannerDesc")}</p>
              {bannerPhotosMissing && (
                <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.studentPhotos.bannerTableMissing")}
                </p>
              )}
              {bannerPhotos.length === 0 && (
                <>
                  <p className="mt-4 text-sm font-semibold text-navy">{t("admin.studentPhotos.bannerCurrent")}</p>
                  <img src={studentBannerSrc ?? "/team-it-students-group.webp"} alt={t("admin.studentPhotos.bannerCurrent")} className="mt-2 h-auto w-full rounded-xl border border-slate-200" />
                </>
              )}
              {bannerPhotosError && (
                <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{bannerPhotosError}</p>
              )}
              {bannerPhotosSaved && (
                <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{bannerPhotosSaved}</p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.studentPhotos.bannerChooseFile")}<input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setBannerPhotoFile(f);
                        setBannerPhotoFileName(f.name);
                      }
                    }}
                  />
                </label>
                {bannerPhotoFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {bannerPhotoFileName}</span>}
              </div>
              <button type="button" onClick={uploadBannerPhoto} disabled={bannerPhotosBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {bannerPhotosBusy ? t("admin.common.uploading") : t("admin.studentPhotos.bannerAddBtn")}
              </button>
              {bannerPhotos.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600">{t("admin.studentPhotos.bannerNoPhotos")}</p>
              ) : (
                <div className="mt-4 space-y-2">
                  {bannerPhotos.map((photo, i) => (
                    <div key={photo.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                      <div className="flex items-center gap-3">
                        <img src={studentPhotoSrc(photo)} alt={t("admin.studentPhotos.bannerPhotoLabel", { n: i + 1 })} className="aspect-video w-32 shrink-0 rounded-lg border border-slate-200 object-cover" />
                        <div>
                          <p className="font-semibold text-navy">{t("admin.studentPhotos.bannerPhotoLabel", { n: i + 1 })}</p>
                          <p className="text-sm text-slate-600">{t("admin.common.uploaded")} {new Date(photo.created_at).toLocaleDateString("en-GB")}</p>
                        </div>
                      </div>
                      <button type="button" disabled={deletingBannerPhotoId === photo.id} onClick={() => deleteBannerPhoto(photo)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        {deletingBannerPhotoId === photo.id ? t("admin.common.deleting") : t("common.delete")}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.studentPhotos.heading")} ({studentPhotos.length})</h3>
            {studentPhotos.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.studentPhotos.noPhotos")}</p>
            ) : (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {studentPhotos.map((photo) => (
                  <div key={photo.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-3">
                      <img src={studentPhotoSrc(photo)} alt={photo.name} className={`aspect-[35/45] w-16 shrink-0 rounded-lg border border-slate-200 object-cover ${photo.show_photo === false ? "opacity-40" : ""}`} />
                      {editingStudentPhotoId === photo.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editStudentPhotoName}
                            onChange={(e) => setEditStudentPhotoName(e.target.value)}
                            placeholder={t("admin.studentPhotos.namePh")}
                            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-3 text-base text-slate-700"
                          />
                          <button type="button" disabled={savingStudentPhotoName} onClick={() => saveStudentPhotoName(photo)} className="rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                            {savingStudentPhotoName ? t("admin.common.saving") : t("common.save")}
                          </button>
                          <button type="button" disabled={savingStudentPhotoName} onClick={() => setEditingStudentPhotoId(null)} className="rounded-lg border border-slate-300 px-5 py-3 text-base font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                            {t("common.cancel")}
                          </button>
                        </div>
                      ) : (
                        <div>
                          <p className="font-semibold text-navy">{photo.name}</p>
                        </div>
                      )}
                    </div>
                    {editingStudentPhotoId !== photo.id && (
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Show/hide photo + name (owner, 2026-12-11
                            ~15:40–15:41): two one-click toggles,
                            big and bold, state always visible.
                            Hiding deletes nothing. */}
                        <button
                          type="button"
                          aria-pressed={photo.show_photo !== false}
                          disabled={togglingStudentPhotoId !== null}
                          onClick={() => toggleStudentPhotoFlag(photo, "show_photo")}
                          className={`rounded-lg px-5 py-3 text-base font-bold disabled:opacity-50 ${photo.show_photo === false ? "border-2 border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200" : "bg-green-600 text-white hover:bg-green-700"}`}
                        >
                          {photo.show_photo === false ? t("admin.studentPhotos.photoHidden") : t("admin.studentPhotos.photoShowing")}
                        </button>
                        <button
                          type="button"
                          aria-pressed={photo.show_name !== false}
                          disabled={togglingStudentPhotoId !== null}
                          onClick={() => toggleStudentPhotoFlag(photo, "show_name")}
                          className={`rounded-lg px-5 py-3 text-base font-bold disabled:opacity-50 ${photo.show_name === false ? "border-2 border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200" : "bg-green-600 text-white hover:bg-green-700"}`}
                        >
                          {photo.show_name === false ? t("admin.studentPhotos.nameHidden") : t("admin.studentPhotos.nameShowing")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStudentPhotoId(photo.id);
                            setEditStudentPhotoName(photo.name);
                            setStudentPhotosError("");
                          }}
                          className="rounded-lg border border-navy px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
                        >
                          {t("admin.certs.editBtn")}
                        </button>
                        <button type="button" disabled={deletingStudentPhotoId === photo.id} onClick={() => deleteStudentPhoto(photo)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deletingStudentPhotoId === photo.id ? t("admin.common.deleting") : t("common.delete")}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>)}

          {activeTab === "homepageVideo" && (<>
            {/* Homepage video (owner, voice call 2026-12-11
                ~15:46): the owner removes the homepage
                logo-animation video and uploads a new one here
                whenever he wishes. Removing brings the bundled
                default back — the default file is never deleted.
                Show/hide switch (owner, 2026-12-12 ~14:04) sits
                at the top: hide the video from the homepage or
                show it again, deleting nothing. One click on
                the sidebar item opens this section, clicking it
                again closes it, like every section. */}
            <p className="text-sm text-slate-600">{t("admin.homepageVideo.intro")}</p>
            {homepageVideoError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{homepageVideoError}</p>
            )}
            {homepageVideoSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{homepageVideoSaved}</p>
            )}
            {/* Homepage video show/hide switch (owner, voice
                call 2026-12-12 ~14:04): one click hides the
                video from the homepage, one click shows it
                again — nothing is deleted either way. */}
            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-lg font-bold text-navy">{t("admin.homepageVideo.toggleTitle")}</h3>
              <p className="mt-2 text-sm text-slate-600">{t("admin.homepageVideo.toggleDesc")}</p>
              <p className={`mt-4 inline-block rounded-full px-3 py-1 text-sm font-semibold ${homepageVideoOn ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                {homepageVideoOn ? t("admin.homepageVideo.toggleOn") : t("admin.homepageVideo.toggleOff")}
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => void toggleHomepageVideoVisibility()}
                  disabled={homepageVideoToggleBusy}
                  className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {homepageVideoToggleBusy ? t("admin.common.saving") : homepageVideoOn ? t("admin.homepageVideo.toggleHide") : t("admin.homepageVideo.toggleShow")}
                </button>
              </div>
              {homepageVideoToggleSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.homepageVideo.toggleSetupNeeded")}
                </p>
              )}
              {homepageVideoToggleMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${homepageVideoToggleSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{homepageVideoToggleMessage}</p>
              )}
            </div>
            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-lg font-bold text-navy">{t("admin.homepageVideo.title")}</h3>
              <p className="mt-2 text-base font-bold text-navy">
                {!homepageVideoOn
                  ? t("admin.homepageVideo.currentHidden")
                  : homepageVideoPath
                    ? t("admin.homepageVideo.currentCustom")
                    : t("admin.homepageVideo.currentDefault")}
              </p>
              <video
                key={homepageVideoUrl || HOMEPAGE_VIDEO_DEFAULT_SRC}
                src={homepageVideoUrl || HOMEPAGE_VIDEO_DEFAULT_SRC}
                controls
                muted
                loop
                playsInline
                preload="metadata"
                className="mt-3 h-auto w-full max-w-2xl rounded-xl border border-slate-200"
              />
              {homepageVideoSetupMissing && (
                <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.homepageVideo.setupNeeded")}
                </p>
              )}
              <label className="mt-5 block text-sm font-semibold text-navy">{t("admin.homepageVideo.fileLabel")}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.homepageVideo.chooseFile")}<input
                    type="file"
                    accept="video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => {
                      pickHomepageVideoFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {homepageVideoFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {homepageVideoFileName}</span>}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" onClick={uploadHomepageVideoFile} disabled={homepageVideoBusy} className="rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                  {homepageVideoBusy
                    ? t("admin.common.uploading")
                    : homepageVideoPath
                      ? t("admin.homepageVideo.replaceBtn")
                      : t("admin.homepageVideo.uploadBtn")}
                </button>
                {homepageVideoPath && (
                  <button type="button" onClick={removeHomepageVideoFile} disabled={homepageVideoBusy} className="rounded-lg border border-red-300 px-6 py-3 text-base font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">
                    {t("admin.homepageVideo.removeBtn")}
                  </button>
                )}
              </div>
            </div>
          </>)}

          {activeTab === "noticeBoard" && (<>
            {/* Notice Board (owner, voice call 2026-12-11
                ~19:38-19:42): homepage section only — the owner
                gives only a title + PDF here; notices always
                show on the homepage, newest first, public for
                everyone; clicking one opens its PDF in a new
                tab. Edit (title, replace PDF) and Delete with
                confirmation, like the rest of the panel. */}
            <p className="text-sm text-slate-600">{t("admin.noticeBoard.intro")}</p>
            {noticesError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{noticesError}</p>
            )}
            {noticesSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{noticesSaved}</p>
            )}
            {noticesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.noticeBoard.setupNeeded")}
              </p>
            )}
            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-lg font-bold text-navy">{t("admin.noticeBoard.addTitle")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.noticeBoard.titleLabel")}</label>
              <input
                type="text"
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder={t("admin.noticeBoard.titlePlaceholder")}
                aria-label={t("admin.noticeBoard.titleLabel")}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.noticeBoard.fileLabel")}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.noticeBoard.chooseFile")}<input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      pickNoticeFile(e.target.files?.[0], setNoticeFile, setNoticeFileName);
                      e.target.value = "";
                    }}
                  />
                </label>
                {noticeFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {noticeFileName}</span>}
              </div>
              <button type="button" onClick={addNotice} disabled={noticeBusy} className="mt-5 rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                {noticeBusy ? t("admin.common.uploading") : t("admin.noticeBoard.addBtn")}
              </button>
            </div>
            <h3 className="mt-8 text-lg font-bold text-navy">{t("admin.noticeBoard.listTitle")}</h3>
            {notices.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.noticeBoard.none")}</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {notices.map((notice) => (
                  <li key={notice.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <span className="min-w-0 flex-1 text-base font-bold text-navy">{notice.title}</span>
                      <span className="text-sm text-slate-500">{new Date(notice.created_at).toLocaleDateString("en-GB")}</span>
                      <a href={noticePdfUrl(notice.file_path)} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark">
                        {t("admin.noticeBoard.viewPdf")}
                      </a>
                      <button
                        type="button"
                        aria-expanded={editingNoticeId === notice.id}
                        onClick={() => {
                          if (editingNoticeId === notice.id) {
                            setEditingNoticeId(null);
                          } else {
                            setEditingNoticeId(notice.id);
                            setEditNoticeTitle(notice.title);
                            setEditNoticeFile(null);
                            setEditNoticeFileName("");
                            setNoticesError("");
                            setNoticesSaved("");
                          }
                        }}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                      >
                        {t("admin.edit.edit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNotice(notice)}
                        disabled={deletingNoticeId === notice.id}
                        className="rounded-lg border border-red-300 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingNoticeId === notice.id ? t("admin.common.deleting") : t("admin.noticeBoard.deleteBtn")}
                      </button>
                    </div>
                    {notice.file_name && <p className="mt-1 text-xs text-slate-500">{notice.file_name}</p>}
                    {editingNoticeId === notice.id && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-bg p-4">
                        <h4 className="text-base font-bold text-navy">{t("admin.noticeBoard.editTitle")}</h4>
                        <label className="mt-3 block text-sm font-semibold text-navy">{t("admin.noticeBoard.titleLabel")}</label>
                        <input
                          type="text"
                          value={editNoticeTitle}
                          onChange={(e) => setEditNoticeTitle(e.target.value)}
                          aria-label={t("admin.noticeBoard.titleLabel")}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-700"
                        />
                        <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.noticeBoard.replaceFileLabel")}</label>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                            {t("admin.noticeBoard.chooseFile")}<input
                              type="file"
                              accept="application/pdf,.pdf"
                              className="hidden"
                              onChange={(e) => {
                                pickNoticeFile(e.target.files?.[0], setEditNoticeFile, setEditNoticeFileName);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {editNoticeFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {editNoticeFileName}</span>}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <button type="button" onClick={() => saveNoticeEdit(notice)} disabled={noticeBusy} className="rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                            {noticeBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                          </button>
                          <button type="button" onClick={() => setEditingNoticeId(null)} disabled={noticeBusy} className="rounded-lg border border-slate-300 px-6 py-3 text-base font-bold text-slate-700 hover:bg-white disabled:opacity-50">
                            {t("admin.common.cancel")}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>)}

          {activeTab === "admissionBanner" && (<>
            {/* Admission Banner (owner, voice call 2026-12-12
                ~11:35): the "ভর্তি চলছে" banner above the
                homepage Admission section. The owner shows/hides
                it, replaces the image, or resets back to the
                supplied default here. Plain image only — not
                clickable (owner correction ~11:36). One click on
                the sidebar item opens this section, clicking it
                again closes it, like every section. */}
            <p className="text-sm text-slate-600">{t("admin.admissionBanner.intro")}</p>
            {admissionBannerError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{admissionBannerError}</p>
            )}
            {admissionBannerSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{admissionBannerSaved}</p>
            )}
            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-lg font-bold text-navy">{t("admin.admissionBanner.title")}</h3>
              <p className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold ${admissionBannerEnabled ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-700"}`}>
                {admissionBannerEnabled ? t("admin.admissionBanner.showing") : t("admin.admissionBanner.hidden")}
              </p>
              <div>
                <button
                  type="button"
                  onClick={toggleAdmissionBanner}
                  disabled={admissionBannerBusy}
                  className="mt-3 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {admissionBannerBusy
                    ? t("admin.common.saving")
                    : admissionBannerEnabled
                      ? t("admin.admissionBanner.hideBtn")
                      : t("admin.admissionBanner.showBtn")}
                </button>
              </div>
              <p className="mt-5 text-base font-bold text-navy">
                {admissionBannerImagePath
                  ? t("admin.admissionBanner.currentCustom")
                  : t("admin.admissionBanner.currentDefault")}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={admissionBannerImageSrc}
                src={admissionBannerImageSrc}
                alt="ভর্তি চলছে — ভর্তির জন্য ক্লিক করুন"
                className="mt-3 h-auto w-full max-w-2xl rounded-xl border border-slate-200"
              />
              {admissionBannerSetupMissing && (
                <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.admissionBanner.setupNeeded")}
                </p>
              )}
              <label className="mt-5 block text-sm font-semibold text-navy">{t("admin.admissionBanner.fileLabel")}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.admissionBanner.chooseFile")}<input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      pickAdmissionBannerFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {admissionBannerFileName && <span className="text-xs text-slate-500">{t("admin.common.selected")}: {admissionBannerFileName}</span>}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" onClick={uploadAdmissionBannerFile} disabled={admissionBannerBusy} className="rounded-lg bg-navy px-6 py-3 text-base font-bold text-white hover:bg-navyDark disabled:opacity-50">
                  {admissionBannerBusy
                    ? t("admin.common.uploading")
                    : admissionBannerImagePath
                      ? t("admin.admissionBanner.replaceBtn")
                      : t("admin.admissionBanner.uploadBtn")}
                </button>
                {admissionBannerImagePath && (
                  <button type="button" onClick={resetAdmissionBannerFile} disabled={admissionBannerBusy} className="rounded-lg border border-red-300 px-6 py-3 text-base font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">
                    {t("admin.admissionBanner.resetBtn")}
                  </button>
                )}
              </div>
            </div>
          </>)}

          {activeTab === "freeDesignDownload" && (
            <DesignDownloadsAdmin />
          )}

          {activeTab === "storePromos" && (
            <StorePromosAdmin />
          )}

              {activeTab === "blog" && (
            <BlogAdmin />
          )}

          {activeTab === "contributors" && (<>
            <p className="text-sm text-slate-600">{t("admin.contributors.noDeleteNote")}</p>
            {contributorsError && (
              <p className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{contributorsError}</p>
            )}
            {contributorsSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-700">{contributorsSaved}</p>
            )}
            {false ? (
              <p className="mt-4 text-sm text-slate-600">{t("admin.contributors.loading")}</p>
            ) : profiles.length === 0 ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.contributors.none")}</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="px-4 py-3 font-semibold">{t("admin.contributors.colName")}</th>
                      <th className="px-4 py-3 font-semibold">{t("admin.contributors.colEmail")}</th>
                      <th className="px-4 py-3 font-semibold">{t("admin.contributors.colPlan")}</th>
                      <th className="px-4 py-3 font-semibold">{t("admin.contributors.colPaidUntil")}</th>
                      <th className="px-4 py-3 font-semibold">{t("admin.contributors.colStatus")}</th>
                      <th className="px-4 py-3 font-semibold">{t("admin.contributors.colJoined")}</th>
                      <th className="px-4 py-3 font-semibold">{t("admin.contributors.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profiles.map((p) => {
                      const profileEmail = p.email || paymentEmailByUser[p.id] || "";
                      const isOwnerProfile = profileEmail.trim().toLowerCase() === OWNER_EMAIL.toLowerCase();
                      const isProtectedProfile = isProtectedAccountEmail(profileEmail);
                      return (
                      <Fragment key={p.id}>
                      <tr className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3 font-medium text-navy">
                          {p.full_name || "—"}
                          {isProtectedProfile && (
                            <span className="ml-2 inline-block rounded-full bg-navy px-2.5 py-0.5 align-middle text-xs font-semibold text-white">{t("admin.contributors.protected")}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{profileEmail || "—"}</td>
                        <td className="px-4 py-3 text-slate-600">{p.plan || t("admin.contributors.noPlan")}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {isPaidPlanName(p.plan)
                            ? isPlanExpired(p.plan_expires_at)
                              ? `${t("admin.contributors.expired")} ${formatPaidUntil(p.plan_expires_at)}`
                              : formatPaidUntil(p.plan_expires_at)
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.plan_active ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
                            {p.plan_active ? t("admin.common.active") : t("admin.common.inactive")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{new Date(p.created_at).toLocaleDateString("en-GB")}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            aria-expanded={editingProfileId === p.id}
                            onClick={() => {
                              if (editingProfileId === p.id) {
                                setEditingProfileId(null);
                              } else {
                                setEditingProfileId(p.id);
                                setProfileEditName(p.full_name || "");
                                setProfileEditPlan(p.plan || "Free");
                                setProfileEditActive(p.plan_active);
                                setProfileEditExpiry(p.plan_expires_at ? p.plan_expires_at.slice(0, 10) : "");
                                setContributorsError("");
                                setContributorsSaved("");
                              }
                            }}
                            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                          >
                            {t("admin.edit.edit")}
                          </button>
                        </td>
                      </tr>
                      {editingProfileId === p.id && (
                        <tr key={`${p.id}-edit`} className="border-b border-slate-100 bg-bg">
                          <td colSpan={7} className="px-4 py-4">
                            <h4 className="text-base font-bold text-navy">{t("admin.contributors.editTitle")} — {profileEmail || p.full_name || ""}</h4>
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                              <label className="block">
                                <span className="text-sm font-semibold text-navy">{t("admin.edit.nameLabel")}</span>
                                <input
                                  type="text"
                                  value={profileEditName}
                                  onChange={(e) => setProfileEditName(e.target.value)}
                                  aria-label={t("admin.edit.nameLabel")}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                                />
                              </label>
                              <label className="block">
                                <span className="text-sm font-semibold text-navy">{t("admin.contributors.planLabel")}</span>
                                <select
                                  value={profileEditPlan}
                                  onChange={(e) => setProfileEditPlan(e.target.value)}
                                  aria-label={t("admin.contributors.planLabel")}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                                >
                                  {["Free", "1 Month", "3 Months", "6 Months", "12 Months"].map((planName) => (
                                    <option key={planName} value={planName}>{planName}</option>
                                  ))}
                                  {p.plan && !["Free", "1 Month", "3 Months", "6 Months", "12 Months"].includes(p.plan) && (
                                    <option value={p.plan}>{p.plan}</option>
                                  )}
                                </select>
                              </label>
                              <label className="block">
                                <span className="text-sm font-semibold text-navy">{t("admin.contributors.expiryLabel")}</span>
                                <input
                                  type="date"
                                  value={profileEditExpiry}
                                  onChange={(e) => setProfileEditExpiry(e.target.value)}
                                  aria-label={t("admin.contributors.expiryLabel")}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                                />
                                <span className="mt-1 block text-xs text-slate-500">{t("admin.contributors.expiryNote")}</span>
                              </label>
                              <label className="flex items-center gap-2 self-center text-sm font-semibold text-navy">
                                <input
                                  type="checkbox"
                                  checked={profileEditActive}
                                  disabled={isOwnerProfile}
                                  onChange={(e) => setProfileEditActive(e.target.checked)}
                                  className="h-5 w-5"
                                />
                                {t("admin.contributors.activeLabel")}
                                {isOwnerProfile && <span className="text-xs font-normal text-slate-500">({t("admin.contributors.ownerCannotDeactivate")})</span>}
                              </label>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={profileEditBusy} onClick={() => saveProfileEdit(p)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                {profileEditBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                              </button>
                              <button type="button" onClick={() => setEditingProfileId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                            </div>
                          </td>
                        </tr>
                      )}
                      </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>)}

          {activeTab === "plan" && (<>
            {/* Pricing system toggle (owner, 2026-12-12) */}
            <div className="mb-8 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.pricingToggle.title")}</h3>
              <p className="mt-2 text-sm text-slate-600">{t("admin.pricingToggle.desc")}</p>
              <p className={`mt-4 inline-block rounded-full px-3 py-1 text-sm font-semibold ${pricingOn ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-700"}`}>
                {pricingOn ? t("admin.pricingToggle.on") : t("admin.pricingToggle.off")}
              </p>
              <div>
                <button
                  type="button"
                  onClick={togglePricingSystem}
                  disabled={pricingBusy}
                  className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {pricingBusy ? t("admin.common.saving") : pricingOn ? t("admin.pricingToggle.turnOff") : t("admin.pricingToggle.turnOn")}
                </button>
              </div>
              {pricingSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.pricingToggle.setupNeeded")}
                </p>
              )}
              {pricingMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${pricingSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{pricingMessage}</p>
              )}
            </div>
            <h3 className="text-base font-bold text-navy">{t("admin.plan.recentPayments")}</h3>
            {false ? (
              <p className="mt-4 text-sm text-slate-600">{t("admin.plan.loadingPayments")}</p>
            ) : recentPayments.length === 0 ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.plan.noPayments")}</p>
            ) : (
              <div className="mt-4 space-y-3">
                {recentPayments.map((p) => (
                  <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">{p.plan} · BDT {p.amount_bdt.toLocaleString("en-US")}</p>
                        <p className="mt-1 text-sm text-slate-600">{p.email || t("admin.common.noEmail")} · {new Date(p.created_at).toLocaleString("en-GB")}</p>
                        <p className="mt-1 text-sm text-slate-600">{t("admin.plan.sentFromBkash")} <strong className="text-navy">{p.sender_bkash_number}</strong> · TrxID: <strong className="text-navy">{p.trx_id}</strong></p>
                      </div>
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.status === "approved" ? "bg-green-100 text-green-800" : p.status === "pending" ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}`}>
                        {t(`admin.status.${p.status}`)}
                      </span>
                    </div>
                  </article>
                ))}
                <p className="pt-2 text-sm text-slate-600">
                  <Link className="font-semibold text-cyan-dark hover:underline" href="/admin/payments">{t("admin.plan.reviewAll")}</Link>
                </p>
              </div>
            )}
          </>)}

          {activeTab === "referrals" && (<>
            {refSummary === null ? (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                {t("admin.referralsTab.statsMissing")}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">{t("admin.referralsTab.paidReferrals")}</p>
                  <p className="mt-2 text-2xl font-bold text-navy">{refSummary.paidReferrals}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">{t("admin.referralsTab.availableCommission")}</p>
                  <p className="mt-2 text-2xl font-bold text-navy">৳{refSummary.availableCommission.toLocaleString("en-US")}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">{t("admin.referralsTab.pendingWithdrawals")}</p>
                  <p className="mt-2 text-2xl font-bold text-navy">{refSummary.pendingWithdrawals}</p>
                </div>
              </div>
            )}
          </>)}

          {activeTab === "codes" && (<>
            <p className="text-sm text-slate-600">{t("admin.codes.intro")}</p>
            {codesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.codes.tableMissing")}
              </p>
            )}
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <label className="block text-sm font-semibold text-navy" htmlFor="admin-discount-code">{t("admin.codes.newCodeLabel")}</label>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  id="admin-discount-code"
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder={t("admin.codes.codePh")}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-slate-700"
                />
                <button type="button" onClick={generateCode} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">{t("admin.codes.generateOne")}</button>
                <button type="button" onClick={createCode} disabled={codeBusy} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                  {codeBusy ? t("admin.common.creating") : t("admin.codes.createCode")}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">{t("admin.codes.fixed")}</p>
              {codeError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{codeError}</p>}
              {codeSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{codeSaved}</p>}
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">{t("admin.codes.heading")} ({codes.length})</h3>
            {codes.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.codes.noCodes")}</p>
            ) : (
              <div className="mt-3 space-y-3">
                {codes.map((c) => (
                  <article key={c.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-navy">{c.code} <span className="text-sm font-normal text-slate-500">· {c.discount_percent}% {t("admin.codes.off")}</span></p>
                      <p className="mt-1 text-sm text-slate-600">
                        {c.used_by ? (
                          <>{c.used_at ? t("admin.codes.usedOn", { date: new Date(c.used_at).toLocaleDateString("en-GB") }) : t("admin.common.used")}{codeUserEmailByCode[c.code.toUpperCase()] ? t("admin.codes.usedBy", { email: codeUserEmailByCode[c.code.toUpperCase()] }) : ""}</>
                        ) : c.active ? (
                          t("admin.common.unused")
                        ) : (
                          t("admin.common.inactive")
                        )}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{t("admin.common.created")} {new Date(c.created_at).toLocaleDateString("en-GB")}</p>
                      {c.used_by && <p className="mt-1 text-xs text-slate-500">{t("admin.codes.usedCannotEdit")}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${c.used_by ? "bg-slate-100 text-slate-600" : c.active ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                        {c.used_by ? t("admin.common.used") : c.active ? t("admin.common.unused") : t("admin.common.inactive")}
                      </span>
                      {!c.used_by && (
                        <button
                          type="button"
                          aria-expanded={editingCodeId === c.id}
                          onClick={() => {
                            if (editingCodeId === c.id) {
                              setEditingCodeId(null);
                            } else {
                              setEditingCodeId(c.id);
                              setCodeEditValue(c.code);
                              setCodeEditPercent(String(c.discount_percent));
                            }
                          }}
                          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                        >
                          {t("admin.edit.edit")}
                        </button>
                      )}
                      {c.active && !c.used_by && (
                        <button type="button" disabled={deactivatingId === c.id} onClick={() => deactivateCode(c.id, c.code)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deactivatingId === c.id ? t("admin.common.deactivating") : t("admin.codes.deactivate")}
                        </button>
                      )}
                      {!c.active && !c.used_by && (
                        <button type="button" disabled={reactivatingCodeId === c.id} onClick={() => reactivateCode(c)} className="rounded-lg border border-green-300 px-4 py-2 text-sm font-semibold text-green-700 hover:bg-green-50 disabled:opacity-50">
                          {reactivatingCodeId === c.id ? t("admin.common.saving") : t("admin.codes.reactivate")}
                        </button>
                      )}
                      <button type="button" disabled={deletingCodeId === c.id} onClick={() => deleteCode(c)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        {deletingCodeId === c.id ? t("admin.common.deleting") : t("common.delete")}
                      </button>
                    </div>
                    </div>
                    {editingCodeId === c.id && !c.used_by && (
                      <div className="mt-3 rounded-xl border-2 border-navy bg-bg p-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block">
                            <span className="text-sm font-semibold text-navy">{t("admin.codes.newCodeLabel")}</span>
                            <input
                              type="text"
                              value={codeEditValue}
                              onChange={(e) => setCodeEditValue(e.target.value.toUpperCase())}
                              aria-label={t("admin.codes.newCodeLabel")}
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold uppercase tracking-wide text-slate-700"
                            />
                          </label>
                          <label className="block">
                            <span className="text-sm font-semibold text-navy">{t("admin.codes.percentLabel")}</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={codeEditPercent}
                              onChange={(e) => setCodeEditPercent(e.target.value)}
                              aria-label={t("admin.codes.percentLabel")}
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                            />
                          </label>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" disabled={codeEditBusy} onClick={() => saveCodeEdit(c)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                            {codeEditBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                          </button>
                          <button type="button" onClick={() => setEditingCodeId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>)}

          {/* Admin Gemini key — the owner's paid Gemini key (owner,
              2026-12-03, key control correction): managed ONLY here in
              the Admin dashboard, never in a contributor dashboard.
              Contributors generate with their own keys first; this key
              steps in once, as a fallback, when a contributor's own
              key fails (owner decision 2026-12-03 ~18:06: FALLBACK).
              That use runs on this key — the owner's Google billing. */}
          {activeTab === "geminiKey" && (<>
            {/* Menu order (owner, 2026-12-13): drag an option, or
                use the up/down buttons, to arrange the left menu
                himself. Saved automatically. */}
            <div className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.menuOrder.title")}</h3>
              <p className="mt-2 text-sm text-slate-600">{t("admin.menuOrder.desc")}</p>
              {ADMIN_TAB_GROUPS.map((group) => (
                <div key={group.id} className="mt-5">
                  <p
                    className="text-xs font-bold uppercase tracking-wider text-slate-500"
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      dropOnGroupStart(group.id);
                    }}
                  >
                    {t(group.labelKey)}
                  </p>
                  <ul className="mt-2 divide-y divide-slate-100">
                    {orderedTabs(group).map((tab) => (
                      <li
                        key={tab.id}
                        draggable
                        onDragStart={(e) => startDragTab(e, group.id, tab.id)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dropTarget !== tab.id) setDropTarget(tab.id);
                        }}
                        onDragLeave={() => {
                          if (dropTarget === tab.id) setDropTarget(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          dropMenuTab(group.id, tab.id);
                        }}
                        onDragEnd={() => {
                          setDragTab(null);
                          setDropTarget(null);
                        }}
                        className={`flex items-center gap-3 py-2 ${dropTarget === tab.id && dragTab && dragTab.id !== tab.id ? "rounded-md shadow-[inset_0_0_0_2px_#00ADF1]" : ""} ${dragTab?.id === tab.id ? "opacity-50" : ""}`}
                      >
                        <span aria-hidden="true" className="cursor-grab text-slate-400">⠿</span>
                        <span className="min-w-0 flex-1 text-sm font-semibold text-navy">{t(tab.labelKey)}</span>
                        <button
                          type="button"
                          aria-label={t("admin.menuOrder.up")}
                          onClick={() => moveMenuTab(group.id, orderedTabs(group), tab.id, -1)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-sm font-bold text-navy hover:border-cyan"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={t("admin.menuOrder.down")}
                          onClick={() => moveMenuTab(group.id, orderedTabs(group), tab.id, 1)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-sm font-bold text-navy hover:border-cyan"
                        >
                          ↓
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => saveMenuOrder({})}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:border-cyan"
                >
                  {t("admin.menuOrder.reset")}
                </button>
                {menuOrderSaved ? <span className="text-sm font-medium text-emerald-700">{t("admin.menuOrder.saved")}</span> : null}
              </div>
            </div>
            <p className="text-sm text-slate-600">
              {t("admin.gemini.intro")}
            </p>
            {geminiKey && !geminiKeyEditing ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700">
                  {maskKey(geminiKey)}
                </span>
                <span className="text-sm text-emerald-700">{t("admin.gemini.saved")}</span>
                <button
                  type="button"
                  onClick={() => {
                    setGeminiKeyInput(geminiKey);
                    setGeminiKeyEditing(true);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >{t("admin.gemini.change")}</button>
                <button
                  type="button"
                  onClick={clearGeminiKey}
                  disabled={geminiKeyBusy}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >{t("admin.gemini.clear")}</button>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <input
                  type={showGeminiKey ? "text" : "password"}
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void saveGeminiKey();
                  }}
                  placeholder={t("admin.gemini.pastePh")}
                  aria-label={t("admin.gemini.keyAria")}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {showGeminiKey ? t("admin.gemini.hide") : t("admin.gemini.show")}
                </button>
                <button
                  type="button"
                  onClick={saveGeminiKey}
                  disabled={geminiKeyBusy}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {geminiKeyBusy ? t("admin.common.saving") : t("admin.gemini.saveKey")}
                </button>
                <a
                  href="https://aistudio.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >{t("admin.gemini.getKey")}</a>
                {geminiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setGeminiKeyEditing(false);
                      setGeminiKeyInput("");
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >{t("common.cancel")}</button>
                )}
              </div>
            )}
            {/* Monthly fallback budget (restored 2026-12-08 with the
                admin-key fallback): how much of the owner's paid key
                paid-plan contributors have used this month, and the
                monthly cap. A cap of 0 switches the fallback off. */}
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-800">{t("admin.gemini.fallbackTitle")}</p>
              <p className="mt-1 text-sm text-slate-600">
                {fallbackUsed === null || fallbackCap === null
                  ? t("admin.gemini.fallbackNotSetup")
                  : t("admin.gemini.fallbackUsed", { used: fallbackUsed, cap: fallbackCap })}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label htmlFor="fallback-cap" className="text-sm text-slate-700">
                  {t("admin.gemini.fallbackCapLabel")}
                </label>
                <input
                  id="fallback-cap"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={fallbackCapInput}
                  onChange={(e) => setFallbackCapInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void saveFallbackCap();
                  }}
                  aria-label={t("admin.gemini.fallbackCapLabel")}
                  className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={saveFallbackCap}
                  disabled={fallbackBusy}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {fallbackBusy ? t("admin.common.saving") : t("admin.gemini.fallbackSave")}
                </button>
              </div>
              {fallbackMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${fallbackSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
                  {fallbackMessage}
                </p>
              )}
            </div>
            {geminiKeySeedMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.gemini.keyMissing")}
              </p>
            )}
            {geminiKeyMessage && <p className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${geminiKeySeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{geminiKeyMessage}</p>}
          </>)}

          {activeTab === "scripts" && (<>
            {scriptsMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.scripts.tableMissing")}
              </p>
            )}
            {sView === null ? (
              <>
                <p className="text-sm text-slate-600">{t("admin.scripts.intro")}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => openScriptsView("vector")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">{t("admin.scripts.vectorScripts")}</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {vectorScripts.length} {vectorScripts.length === 1 ? t("admin.common.script") : t("admin.common.scripts")} — {t("admin.scripts.illustratorScripts")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openScriptsView("photoshop")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">{t("admin.scripts.photoshopScripts")}</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {photoshopScripts.length} {photoshopScripts.length === 1 ? t("admin.common.script") : t("admin.common.scripts")} — {t("admin.scripts.photoshopScriptsSub")}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={backToScriptsOptions}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg"
                >{t("admin.scripts.backToCollections")}</button>
                <h3 className="mt-4 text-lg font-bold text-navy">
                  {sView === "photoshop" ? t("admin.scripts.photoshopScripts") : t("admin.scripts.vectorScripts")} ({viewScripts.length})
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {t("admin.scripts.uploadHere", { category: sView === "photoshop" ? t("admin.scripts.photoshop") : t("admin.scripts.vector") })}
                </p>
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <label className="block text-sm font-semibold text-navy" htmlFor="admin-script-title">{t("admin.scripts.titleLabel")}</label>
              <input
                id="admin-script-title"
                type="text"
                value={sTitle}
                onChange={(e) => setSTitle(e.target.value)}
                placeholder={t("admin.scripts.titlePh")}
                disabled={sZipFiles.length > 0}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:bg-slate-100 disabled:text-slate-400"
              />

              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-script-desc">{t("admin.scripts.descLabel")}</label>
              <textarea
                id="admin-script-desc"
                value={sDescription}
                onChange={(e) => setSDescription(e.target.value)}
                rows={3}
                placeholder={t("admin.scripts.descPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />

              <p className="mt-4 rounded-lg border border-slate-200 bg-bg px-3 py-2 text-sm text-slate-700">
                {t("admin.scripts.categoryLabel")} <strong className="text-navy">{sView === "photoshop" ? "Photoshop" : "Vector"}</strong>
                {t("admin.scripts.categoryNote", { category: sView === "photoshop" ? "Photoshop" : "Vector", suffix: sView === "photoshop" ? t("admin.scripts.photoshopParen") : t("admin.scripts.illustratorParen") })}
              </p>

              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-script-code">{t("admin.scripts.codeLabel")}</label>
              <textarea
                id="admin-script-code"
                value={sCode}
                onChange={(e) => setSCode(e.target.value)}
                rows={8}
                placeholder={t("admin.scripts.codePh")}
                disabled={sZipFiles.length > 0}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-700 disabled:bg-slate-100 disabled:text-slate-400"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  {t("admin.scripts.uploadJsxOrZip")}<input type="file" accept=".jsx,.js,.txt,.zip" className="hidden" onChange={(e) => onScriptFile(e.target.files?.[0])} />
                </label>
                {sFileName && <span className="text-xs text-slate-500">{t("admin.common.loaded")}: {sFileName}</span>}
                <p className="w-full text-xs text-slate-500">{t("admin.scripts.zipNote", { category: sView === "photoshop" ? t("admin.scripts.photoshop") : t("admin.scripts.vector") })}</p>
              </div>

              {sZipFiles.length > 0 && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-bg px-3 py-2">
                  <p className="text-sm font-semibold text-navy">{t("admin.scripts.zipFound", { count: sZipFiles.length, word: sZipFiles.length > 1 ? t("admin.common.scripts") : t("admin.common.script"), name: sZipName })}</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                    {sZipFiles.map((f) => (
                      <li key={f.name}>{f.title} <span className="text-xs text-slate-500">({f.name})</span></li>
                    ))}
                  </ul>
                  {sZipSkipped.length > 0 && (
                    <p className="mt-2 text-xs text-slate-500">{t("admin.scripts.skipped")} {sZipSkipped.join("; ")}.</p>
                  )}
                </div>
              )}

              {sError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{sError}</p>}
              {sSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{sSaved}</p>}

              <button type="button" onClick={uploadScript} disabled={sBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {sBusy ? t("admin.common.uploading") : sZipFiles.length > 0 ? (sZipFiles.length === 1 ? t("admin.scripts.uploadOne") : t("admin.scripts.uploadCount", { count: sZipFiles.length })) : t("admin.scripts.uploadScript")}
              </button>
            </div>

              {viewScripts.length === 0 ? (
                <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{sView === "photoshop" ? t("admin.scripts.noPhotoshop") : t("admin.scripts.noVector")}</p>
              ) : (
                <div className="mt-8 space-y-3">
                  {viewScripts.map((s) => (
                    <article key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">
                          {s.title}
                          {s.is_free === true ? (
                            <span className="ml-2 inline-block rounded-full bg-green-100 px-2.5 py-0.5 align-middle text-xs font-semibold text-green-800">{t("admin.scripts.freeBadge")}</span>
                          ) : (
                            <span className="ml-2 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 align-middle text-xs font-semibold text-amber-800">{t("admin.scripts.paidBadge")}</span>
                          )}
                        </p>
                        {s.description && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{s.description}</p>}
                        <p className="mt-1 text-sm text-slate-600">{new Date(s.created_at).toLocaleDateString("en-GB")}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={editingScriptId === s.id}
                          onClick={() => {
                            if (editingScriptId === s.id) {
                              setEditingScriptId(null);
                            } else {
                              setEditingScriptId(s.id);
                              setScriptEditTitle(s.title);
                              setScriptEditDescription(s.description || "");
                            }
                          }}
                          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                        >
                          {t("admin.edit.edit")}
                        </button>
                        <button type="button" disabled={togglingFreeId === s.id} onClick={() => toggleScriptFree(s.id, s.is_free !== true)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg disabled:opacity-50">
                          {s.is_free === true ? t("admin.scripts.makePaid") : t("admin.scripts.makeFree")}
                        </button>
                        <button type="button" disabled={deletingId === s.id} onClick={() => deleteScript(s.id, s.title)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deletingId === s.id ? t("admin.common.deleting") : t("common.delete")}
                        </button>
                      </div>
                      </div>
                      {editingScriptId === s.id && (
                        <div className="mt-3 rounded-xl border-2 border-navy bg-bg p-4">
                          <label className="block text-sm font-semibold text-navy" htmlFor={`script-edit-title-${s.id}`}>{t("admin.scripts.titleLabel")}</label>
                          <input
                            id={`script-edit-title-${s.id}`}
                            type="text"
                            value={scriptEditTitle}
                            onChange={(e) => setScriptEditTitle(e.target.value)}
                            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                          />
                          <label className="mt-3 block text-sm font-semibold text-navy" htmlFor={`script-edit-desc-${s.id}`}>{t("admin.scripts.descLabel")}</label>
                          <textarea
                            id={`script-edit-desc-${s.id}`}
                            value={scriptEditDescription}
                            onChange={(e) => setScriptEditDescription(e.target.value)}
                            rows={3}
                            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                          />
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" disabled={scriptEditBusy} onClick={() => saveScriptEdit(s)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                              {scriptEditBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                            </button>
                            <button type="button" onClick={() => setEditingScriptId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
              </>
            )}
          </>)}

          {activeTab === "promptsNiches" && (<>
            {(promptsMissing || nichesMissing) && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.prompts.tableMissing")}
              </p>
            )}
            {pnView === null ? (
              <>
                <p className="text-sm text-slate-600">{t("admin.prompts.intro")}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => openPnView("master")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">{t("admin.prompts.masterPrompt")}</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {masterPromptPdfs.length} PDF{masterPromptPdfs.length === 1 ? "" : "s"} — {t("admin.prompts.masterSub")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPnView("niche")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">{t("admin.prompts.allNiche")}</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {nichePdfs.length} PDF{nichePdfs.length === 1 ? "" : "s"} — {t("admin.prompts.nicheSub")}
                    </span>
                  </button>
                </div>
              </>
            ) : pnView === "master" ? (
              <>
                <button
                  type="button"
                  onClick={backToPnOptions}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg"
                >{t("admin.prompts.backToBoxes")}</button>
                <h3 className="mt-4 text-lg font-bold text-navy">{t("admin.prompts.masterPrompt")} ({masterPromptPdfs.length})</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {t("admin.prompts.masterDesc")}
                </p>
                <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
                  <label className="block text-sm font-semibold text-navy" htmlFor="admin-prompt-title">{t("admin.prompts.pdfTitleLabel")}</label>
                  <input
                    id="admin-prompt-title"
                    type="text"
                    value={pnTitle}
                    onChange={(e) => setPnTitle(e.target.value)}
                    placeholder={t("admin.prompts.masterTitlePh")}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                  <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.prompts.pdfFileLabel")}</label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                      {t("admin.prompts.choosePdfFile")}<input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => onPnFile(e.target.files?.[0])} />
                    </label>
                    {pnFileName && <span className="text-xs text-slate-500">{t("admin.common.loaded")}: {pnFileName}</span>}
                  </div>
                  {pnError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{pnError}</p>}
                  {pnSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{pnSaved}</p>}
                  <button type="button" onClick={uploadMasterPromptPdf} disabled={pnBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {pnBusy ? t("admin.common.uploading") : t("admin.prompts.uploadMaster")}
                  </button>
                </div>
                {masterPromptPdfs.length === 0 ? (
                  <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.prompts.noMaster")}</p>
                ) : (
                  <div className="mt-8 space-y-3">
                    {masterPromptPdfs.map((pdf) => (
                      <article key={pdf.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-navy">{pdf.title}</p>
                            <p className="mt-1 text-sm text-slate-600">{pdf.file_size !== null ? `${(pdf.file_size / 1024).toFixed(0)} KB · ` : ""}{new Date(pdf.created_at).toLocaleDateString("en-GB")}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              aria-expanded={editingPnId === pdf.id}
                              onClick={() => {
                                if (editingPnId === pdf.id) {
                                  setEditingPnId(null);
                                } else {
                                  setEditingPnId(pdf.id);
                                  setPnEditTitle(pdf.title);
                                  setReplacingPnId(null);
                                }
                              }}
                              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                            >
                              {t("admin.prompts.rename")}
                            </button>
                            <button
                              type="button"
                              aria-expanded={replacingPnId === pdf.id}
                              onClick={() => {
                                if (replacingPnId === pdf.id) {
                                  setReplacingPnId(null);
                                } else {
                                  setReplacingPnId(pdf.id);
                                  setPnReplaceFile(null);
                                  setPnReplaceFileName("");
                                  setEditingPnId(null);
                                }
                              }}
                              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                            >
                              {t("admin.prompts.replacePdf")}
                            </button>
                            <button type="button" disabled={deletingPnId === pdf.id} onClick={() => deleteMasterPromptPdf(pdf)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                              {deletingPnId === pdf.id ? t("admin.common.deleting") : t("common.delete")}
                            </button>
                          </div>
                        </div>
                        {editingPnId === pdf.id && (
                          <div className="mt-3 rounded-xl border-2 border-navy bg-bg p-4">
                            <label className="block text-sm font-semibold text-navy" htmlFor={`pn-edit-title-${pdf.id}`}>{t("admin.prompts.pdfTitleLabel")}</label>
                            <input
                              id={`pn-edit-title-${pdf.id}`}
                              type="text"
                              value={pnEditTitle}
                              onChange={(e) => setPnEditTitle(e.target.value)}
                              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={pnEditBusy} onClick={() => renamePdf("master", pdf)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                {pnEditBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                              </button>
                              <button type="button" onClick={() => setEditingPnId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                            </div>
                          </div>
                        )}
                        {replacingPnId === pdf.id && (
                          <div className="mt-3 rounded-xl border-2 border-navy bg-bg p-4">
                            <h5 className="text-sm font-bold text-navy">{t("admin.prompts.replacePdf")} — {pdf.title}</h5>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                                {t("admin.prompts.choosePdfFile")}<input
                                  type="file"
                                  accept="application/pdf,.pdf"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) {
                                      setPnError(t("admin.prompts.choosePdf"));
                                      return;
                                    }
                                    setPnError("");
                                    setPnReplaceFile(f);
                                    setPnReplaceFileName(f.name);
                                  }}
                                />
                              </label>
                              {pnReplaceFileName && <span className="text-xs text-slate-500">{t("admin.common.loaded")}: {pnReplaceFileName}</span>}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={pnReplaceBusy} onClick={() => replacePdfFile("master", pdf)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                {pnReplaceBusy ? t("admin.common.uploading") : t("admin.prompts.replacePdf")}
                              </button>
                              <button type="button" onClick={() => setReplacingPnId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                            </div>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={backToPnOptions}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg"
                >{t("admin.prompts.backToBoxes")}</button>
                <h3 className="mt-4 text-lg font-bold text-navy">{t("admin.prompts.allNiche")} ({nichePdfs.length})</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {t("admin.prompts.nicheDesc")}
                </p>
                <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
                  <label className="block text-sm font-semibold text-navy" htmlFor="admin-niche-title">{t("admin.prompts.pdfTitleLabel")}</label>
                  <input
                    id="admin-niche-title"
                    type="text"
                    value={pnTitle}
                    onChange={(e) => setPnTitle(e.target.value)}
                    placeholder={t("admin.prompts.nicheTitlePh")}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                  <label className="mt-4 block text-sm font-semibold text-navy">{t("admin.prompts.pdfFileLabel")}</label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                      {t("admin.prompts.choosePdfFile")}<input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => onPnFile(e.target.files?.[0])} />
                    </label>
                    {pnFileName && <span className="text-xs text-slate-500">{t("admin.common.loaded")}: {pnFileName}</span>}
                  </div>
                  {pnError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{pnError}</p>}
                  {pnSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{pnSaved}</p>}
                  <button type="button" onClick={uploadNichePdf} disabled={pnBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {pnBusy ? t("admin.common.uploading") : t("admin.prompts.uploadNiche")}
                  </button>
                </div>
                {nichePdfs.length === 0 ? (
                  <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.prompts.noNiche")}</p>
                ) : (
                  <div className="mt-8 space-y-3">
                    {nichePdfs.map((pdf) => (
                      <article key={pdf.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-navy">{pdf.title}</p>
                            <p className="mt-1 text-sm text-slate-600">{pdf.file_size !== null ? `${(pdf.file_size / 1024).toFixed(0)} KB · ` : ""}{new Date(pdf.created_at).toLocaleDateString("en-GB")}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              aria-expanded={editingPnId === pdf.id}
                              onClick={() => {
                                if (editingPnId === pdf.id) {
                                  setEditingPnId(null);
                                } else {
                                  setEditingPnId(pdf.id);
                                  setPnEditTitle(pdf.title);
                                  setReplacingPnId(null);
                                }
                              }}
                              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                            >
                              {t("admin.prompts.rename")}
                            </button>
                            <button
                              type="button"
                              aria-expanded={replacingPnId === pdf.id}
                              onClick={() => {
                                if (replacingPnId === pdf.id) {
                                  setReplacingPnId(null);
                                } else {
                                  setReplacingPnId(pdf.id);
                                  setPnReplaceFile(null);
                                  setPnReplaceFileName("");
                                  setEditingPnId(null);
                                }
                              }}
                              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg"
                            >
                              {t("admin.prompts.replacePdf")}
                            </button>
                            <button type="button" disabled={deletingPnId === pdf.id} onClick={() => deleteNichePdf(pdf)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                              {deletingPnId === pdf.id ? t("admin.common.deleting") : t("common.delete")}
                            </button>
                          </div>
                        </div>
                        {editingPnId === pdf.id && (
                          <div className="mt-3 rounded-xl border-2 border-navy bg-bg p-4">
                            <label className="block text-sm font-semibold text-navy" htmlFor={`pn-edit-title-${pdf.id}`}>{t("admin.prompts.pdfTitleLabel")}</label>
                            <input
                              id={`pn-edit-title-${pdf.id}`}
                              type="text"
                              value={pnEditTitle}
                              onChange={(e) => setPnEditTitle(e.target.value)}
                              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={pnEditBusy} onClick={() => renamePdf("niche", pdf)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                {pnEditBusy ? t("admin.common.saving") : t("admin.edit.saveChanges")}
                              </button>
                              <button type="button" onClick={() => setEditingPnId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                            </div>
                          </div>
                        )}
                        {replacingPnId === pdf.id && (
                          <div className="mt-3 rounded-xl border-2 border-navy bg-bg p-4">
                            <h5 className="text-sm font-bold text-navy">{t("admin.prompts.replacePdf")} — {pdf.title}</h5>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                                {t("admin.prompts.choosePdfFile")}<input
                                  type="file"
                                  accept="application/pdf,.pdf"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) {
                                      setPnError(t("admin.prompts.choosePdf"));
                                      return;
                                    }
                                    setPnError("");
                                    setPnReplaceFile(f);
                                    setPnReplaceFileName(f.name);
                                  }}
                                />
                              </label>
                              {pnReplaceFileName && <span className="text-xs text-slate-500">{t("admin.common.loaded")}: {pnReplaceFileName}</span>}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={pnReplaceBusy} onClick={() => replacePdfFile("niche", pdf)} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                {pnReplaceBusy ? t("admin.common.uploading") : t("admin.prompts.replacePdf")}
                              </button>
                              <button type="button" onClick={() => setReplacingPnId(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">{t("common.cancel")}</button>
                            </div>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </>)}

          {activeTab === "contact" && (<>
            <p className="text-sm text-slate-600">{t("admin.contact.intro")}</p>
            {contactMessagesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                {t("admin.contact.tableMissing")}
              </p>
            )}
            {contactError && (
              <p className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{contactError}</p>
            )}
            {contactSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-700">{contactSaved}</p>
            )}
            {contactMessages.length === 0 && !contactMessagesMissing ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("admin.contact.noMessages")}</p>
            ) : (
              <div className="mt-4 space-y-3">
                {contactMessages.map((m) => (
                  <article key={m.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                        {m.name}
                        {/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email) ? (
                          <a href={`mailto:${m.email}`} className="text-sm font-semibold text-cyan-dark hover:underline">{m.email}</a>
                        ) : (
                          <span className="text-sm font-semibold text-cyan-dark">{m.email}</span>
                        )}
                      </p>
                      <button type="button" disabled={deletingContactId === m.id} onClick={() => deleteContactMessage(m)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        {deletingContactId === m.id ? t("admin.common.deleting") : t("common.delete")}
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{new Date(m.created_at).toLocaleString("en-GB")}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{m.message}</p>
                  </article>
                ))}
              </div>
            )}
          </>)}

          {activeTab === "csvgen" && (<>
            {/* CSVGen Pro link (owner, 2026-12-09 ~16:10): the name +
                link in the box on the public /about page — change them
                here, no code change needed. The link still opens in a
                new tab to the external panel. */}
            <p className="text-sm text-slate-600">{t("admin.csvgen.desc")}</p>
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.csvgen.title")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-csvgen-name">{t("admin.csvgen.nameLabel")}</label>
              <input
                id="admin-csvgen-name"
                type="text"
                value={csvgenName}
                onChange={(e) => setCsvgenName(e.target.value)}
                placeholder={t("admin.csvgen.namePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-csvgen-link">{t("admin.csvgen.linkLabel")}</label>
              <input
                id="admin-csvgen-link"
                type="url"
                value={csvgenLink}
                onChange={(e) => setCsvgenLinkField(e.target.value)}
                placeholder={t("admin.csvgen.linkPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <button type="button" onClick={saveCsvgenLink} disabled={csvgenBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {csvgenBusy ? t("admin.common.saving") : t("admin.csvgen.save")}
              </button>
              {csvgenSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.csvgen.missing")}
                </p>
              )}
              {csvgenMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${csvgenSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{csvgenMessage}</p>
              )}
            </div>
          </>)}

          {activeTab === "payoneer" && (<>
            {/* Payoneer Sign Up header button (owner, 2026-12-09
                ~18:54): the name + referral link in the header
                button between All Stock Market and CSVGen Pro —
                change them here, no code change needed. The link
                still opens in a new tab to Payoneer, where new
                contributors open an account. */}
            <p className="text-sm text-slate-600">{t("admin.payoneer.desc")}</p>
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.payoneer.title")}</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-payoneer-name">{t("admin.payoneer.nameLabel")}</label>
              <input
                id="admin-payoneer-name"
                type="text"
                value={payoneerName}
                onChange={(e) => setPayoneerName(e.target.value)}
                placeholder={t("admin.payoneer.namePh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-payoneer-link">{t("admin.payoneer.linkLabel")}</label>
              <input
                id="admin-payoneer-link"
                type="url"
                value={payoneerLink}
                onChange={(e) => setPayoneerLinkField(e.target.value)}
                placeholder={t("admin.payoneer.linkPh")}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <button type="button" onClick={savePayoneerLink} disabled={payoneerBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {payoneerBusy ? t("admin.common.saving") : t("admin.payoneer.save")}
              </button>
              {payoneerSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.payoneer.missing")}
                </p>
              )}
              {payoneerMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${payoneerSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{payoneerMessage}</p>
              )}
            </div>
          </>)}

          {activeTab === "stockMarket" && (<>
            {/* All Stock Market referral links (owner, 2026-12-09
                ~16:19): the referral links in the box on the public
                /about page, next to the CSVGen Pro box — change
                them here, no code change needed. Each row is one
                marketplace; add as many as needed. */}
            <p className="text-sm text-slate-600">{t("admin.stockMarket.desc")}</p>
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">{t("admin.stockMarket.title")}</h3>
              {stockLinks.length === 0 && (
                <p className="mt-3 text-sm text-slate-500">{t("admin.stockMarket.noLinks")}</p>
              )}
              {stockLinks.map((row, i) => (
                <div key={i} className="mt-4 rounded-lg border border-slate-200 p-4">
                  <label className="block text-sm font-semibold text-navy" htmlFor={`admin-stock-name-${i}`}>{t("admin.stockMarket.nameLabel")}</label>
                  <input
                    id={`admin-stock-name-${i}`}
                    type="text"
                    value={row.name}
                    onChange={(e) => setStockLinks(stockLinks.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))}
                    placeholder={t("admin.stockMarket.namePh")}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                  <label className="mt-3 block text-sm font-semibold text-navy" htmlFor={`admin-stock-link-${i}`}>{t("admin.stockMarket.linkLabel")}</label>
                  <input
                    id={`admin-stock-link-${i}`}
                    type="url"
                    value={row.link}
                    onChange={(e) => setStockLinks(stockLinks.map((r, j) => (j === i ? { ...r, link: e.target.value } : r)))}
                    placeholder={t("admin.stockMarket.linkPh")}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                  <button type="button" onClick={() => setStockLinks(stockLinks.filter((_, j) => j !== i))} className="mt-3 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                    {t("admin.stockMarket.removeRow")}
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setStockLinks([...stockLinks, { name: "", link: "" }])} className="mt-4 rounded-lg border border-navy px-5 py-3 text-sm font-semibold text-navy hover:bg-bg">
                {t("admin.stockMarket.addRow")}
              </button>
              <button type="button" onClick={saveStockMarketLinks} disabled={stockLinksBusy} className="ml-3 mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {stockLinksBusy ? t("admin.common.saving") : t("admin.stockMarket.save")}
              </button>
              {stockLinksSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  {t("admin.stockMarket.missing")}
                </p>
              )}
              {stockLinksMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${stockLinksSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{stockLinksMessage}</p>
              )}
            </div>
          </>)}
        </div>) : (
          <p className="mt-6 rounded-xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600 shadow-sm">{t("admin.sidebar.chooseSection")}</p>
        )}
          </div>
        </section>
      </div>
      {/* Print one admission form (owner, voice call 2026-12-08
          ~20:20): when printing, hide the whole admin panel and
          show only the selected student's form sheet. The sheet
          itself sits off-screen while on screen, so its images
          are already loaded when the print dialog opens. Page
          size/margins come from globals.css (@page A4, 12mm). */}
      <style>{`@media print {
  body * { visibility: hidden !important; }
  #admin-print-sheet, #admin-print-sheet * { visibility: visible !important; }
  #admin-print-sheet { display: block !important; position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; }
  ${sheetTarget?.kind === "offline" ? "@page { size: letter; margin: 0; }" : ""}
}`}</style>
      {sheetTarget && (
        <div
          id="admin-print-sheet"
          ref={printSheetRef}
          className={sheetTarget.kind === "offline" ? "fixed left-[-10000px] top-0 w-[816px] bg-white" : "fixed left-[-10000px] top-0 w-[210mm] bg-white"}
        >
          {sheetTarget.kind === "offline" ? (
            <OfflineAdmissionPrintSheet a={sheetTarget.a} />
          ) : (
            <AdmissionPrintSheet target={sheetTarget} />
          )}
        </div>
      )}
    </div>
  );
}
