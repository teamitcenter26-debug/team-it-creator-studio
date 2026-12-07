"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type CertificateRecord, type ClassPayment, type MasterPromptPdf, type NichePdf, type PaidClass, type PaidClassVideo, type Payment, type Script } from "@/lib/supabase/client";
import {
  ADMISSION_CLASS_START_DEFAULT,
  ADMISSION_DATES_DEFAULT,
  getAdmissionText,
  setAdmissionText,
} from "@/lib/admissionText";
import { OWNER_EMAIL } from "@/lib/site";
import { ADMIN_TAB_COLOURS } from "@/lib/sectionColours";
import { extractYouTubeId, sanitizeFileName } from "@/lib/paidClasses";
import { formatPaidUntil, isPaidPlanName, isPlanExpired } from "@/lib/plan";
import {
  getAdminGeminiKey,
  setAdminGeminiKey,
} from "@/lib/adminGeminiKey";
import { maskKey } from "@/lib/gemini";
import JSZip from "jszip";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

/** Display label for a script category. Null / anything else counts as Vector. */
function scriptCategoryLabel(category: string | null | undefined): "Vector" | "Photoshop" {
  return category === "photoshop" ? "Photoshop" : "Vector";
}

type AdminSectionId = "overview" | "admission" | "paidClasses" | "certificates" | "contributors" | "plan" | "referrals" | "codes" | "geminiKey" | "scripts" | "promptsNiches" | "contact";

/**
 * Top-tab navigation (owner, 2026-12-06): the admin panel must NOT
 * stack its sections one below another. Every section is a tab in a
 * top bar; clicking a tab opens that section full-page, big. The
 * tabs are grouped (owner, 2026-12-06 ~15:46, arrangement delegated
 * to my judgment; FINAL grouping 2026-12-06): bar 1 is the student
 * side (ভর্তি, Paid Class, Certificate); bar 2 is the CONTRIBUTOR
 * bar — it holds ONLY contributor-related tabs (Contributor,
 * Overview, Plan & Payment, Referrals, Codes), so Contributor stays
 * separate from ভর্তি / Paid Class while its related tabs sit
 * together with it; bar 3 is tools & content (Gemini key, Scripts,
 * Contact). Each bar is its own visually distinct box (see
 * barClassName / labelClassName), so the three bars read as three
 * separate rows, not one long bar. Bar backgrounds are SOLID pale
 * tints (not translucent) so the sticky bars stay readable while
 * the page scrolls underneath them.
 */
const ADMIN_TAB_GROUPS: {
  id: string;
  label: string;
  /** Bar chrome — each bar visually distinct from the others. */
  barClassName: string;
  labelClassName: string;
  tabs: { id: AdminSectionId; label: string }[];
}[] = [
  {
    id: "students",
    label: "শিক্ষার্থী",
    barClassName: "border-[#00ADF1] bg-[#EAF7FE]",
    labelClassName: "bg-[#0093CE]",
    tabs: [
      { id: "admission", label: "ভর্তি / Admission" },
      { id: "paidClasses", label: "পেইড ক্লাস / Paid Classes" },
      { id: "certificates", label: "সার্টিফিকেট / Certificates" },
    ],
  },
  {
    id: "contributor",
    label: "কন্ট্রিবিউটর",
    barClassName: "border-[#4F46E5] bg-[#EEF2FF]",
    labelClassName: "bg-[#4F46E5]",
    tabs: [
      { id: "contributors", label: "Contributor" },
      { id: "overview", label: "Overview" },
      { id: "plan", label: "Plan & Payment" },
      { id: "referrals", label: "Referrals" },
      { id: "codes", label: "Codes" },
    ],
  },
  {
    id: "tools",
    label: "টুলস ও কনটেন্ট",
    barClassName: "border-navy bg-[#EDF1F8]",
    labelClassName: "bg-navy",
    tabs: [
      { id: "geminiKey", label: "Gemini key" },
      { id: "scripts", label: "Scripts" },
      { id: "promptsNiches", label: "Prompts & Niches" },
      { id: "contact", label: "Contact" },
    ],
  },
];

/** Flat tab list in bar order, for the section title lookup. */
const ADMIN_TABS: { id: AdminSectionId; label: string }[] = ADMIN_TAB_GROUPS.flatMap((g) => g.tabs);

/** One admission sub-tab: Pending / Approved / Rejected inside the
 *  Admission tab. Opening the Admission tab always lands on Pending
 *  — the student info — not on all three lists stacked in full. */
type AdmissionSubTab = "pending" | "approved" | "rejected";

/** Pill style for an admission sub-tab button. */
function subTabClassName(active: boolean) {
  return `rounded-full px-4 py-2 text-sm font-semibold ${
    active ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"
  }`;
}

type DashboardProfile = {
  id: string;
  full_name: string | null;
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
  status: "pending" | "approved" | "rejected";
  submitted_at: string;
  reviewed_at: string | null;
  created_at: string;
};

/** One admission application card — the same fields in every list.
 *  The Approve/Reject buttons render only while the application is
 *  still pending; approved/rejected cards show no buttons. */
function AdmissionApplicationCard({
  a,
  reviewingId,
  onReview,
}: {
  a: AdmissionApplication;
  reviewingId: string | null;
  onReview: (id: string, status: "approved" | "rejected") => void;
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-navy">{a.name}</p>
          <p className="mt-1 text-sm text-slate-600">Submitted {new Date(a.submitted_at).toLocaleString("en-GB")}</p>
        </div>
        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${a.status === "approved" ? "bg-green-100 text-green-800" : a.status === "rejected" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"}`}>
          {a.status === "approved" ? "Approved" : a.status === "rejected" ? "Rejected" : "Pending"}
        </span>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold text-slate-500">Mobile</dt><dd className="text-navy">{a.mobile}</dd></div>
        <div><dt className="font-semibold text-slate-500">Email</dt><dd className="text-navy">{a.email || "—"}</dd></div>
        <div><dt className="font-semibold text-slate-500">District</dt><dd className="text-navy">{a.district}</dd></div>
        <div><dt className="font-semibold text-slate-500">Device</dt><dd className="text-navy">{a.device}</dd></div>
        <div><dt className="font-semibold text-slate-500">Payment method</dt><dd className="text-navy">{a.payment_method}</dd></div>
        <div><dt className="font-semibold text-slate-500">Sender number</dt><dd className="text-navy">{a.sender_number}</dd></div>
        <div><dt className="font-semibold text-slate-500">TrxID</dt><dd className="text-navy">{a.trx_id}</dd></div>
        <div><dt className="font-semibold text-slate-500">Confirmation</dt><dd className="text-navy">{a.confirmed ? "Confirmed ✓" : "Not confirmed"}</dd></div>
      </dl>
      {a.reviewed_at && (
        <p className="mt-3 text-xs text-slate-500">Reviewed {new Date(a.reviewed_at).toLocaleString("en-GB")}</p>
      )}
      {a.status === "pending" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={reviewingId === a.id} onClick={() => onReview(a.id, "approved")} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
            {reviewingId === a.id ? "Saving…" : "Approve"}
          </button>
          <button type="button" disabled={reviewingId === a.id} onClick={() => onReview(a.id, "rejected")} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
            {reviewingId === a.id ? "Saving…" : "Reject"}
          </button>
        </div>
      )}
    </article>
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
  // Admission page text (owner, 2026-12-06 ~15:03): the two date lines
  // on the public /admission page — "ভর্তি চলবে" and "ক্লাস শুরু" —
  // editable here, stored in app_config, read by the public pages.
  const [admissionTextDates, setAdmissionTextDates] = useState(ADMISSION_DATES_DEFAULT);
  const [admissionTextClassStart, setAdmissionTextClassStart] = useState(ADMISSION_CLASS_START_DEFAULT);
  const [admissionTextBusy, setAdmissionTextBusy] = useState(false);
  const [admissionTextMessage, setAdmissionTextMessage] = useState("");
  const [admissionTextSeedMissing, setAdmissionTextSeedMissing] = useState(false);
  const pendingApplications = applications.filter((a) => a.status === "pending").length;
  const pendingApplicationList = applications.filter((a) => a.status === "pending");
  const approvedApplicationList = applications.filter((a) => a.status === "approved");
  const rejectedApplicationList = applications.filter((a) => a.status === "rejected");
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
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certFileName, setCertFileName] = useState("");
  const [deletingCertId, setDeletingCertId] = useState<string | null>(null);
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
  // Referral summary (Phase 6) — null when the referral tables are
  // not set up yet; the dashboard never crashes on missing tables.
  // Admin key panels loaded (gates the Gemini key badge; true once loadData finishes).
  const [adminKeysLoaded, setAdminKeysLoaded] = useState(false);
  // The owner's Gemini key (owner, 2026-12-03 — key control correction):
  // his paid Gemini key lives ONLY here in the Admin dashboard — never
  // in a contributor dashboard. Gate 2 (CH-54–CH-57) REMOVED the
  // admin-key fallback: this key is NO LONGER tried when a
  // contributor's own key fails — contributors generate with their
  // own key only. Null = no key saved yet. The seed + owner-only
  // policy update for this key is supabase-admin-gemini-key.sql (ran
  // live 2026-12-03 ~18:10). The fallback usage log + monthly cap
  // (supabase-gemini-fallback.sql, ran live 2026-12-03 ~18:39) stay
  // in the database as a historical record; the cap is set to 0 in
  // CH-56 and the panel that showed them was removed in CH-57.
  const [geminiKey, setGeminiKey] = useState<string | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiKeyEditing, setGeminiKeyEditing] = useState(false);
  const [geminiKeyBusy, setGeminiKeyBusy] = useState(false);
  const [geminiKeyMessage, setGeminiKeyMessage] = useState("");
  const [geminiKeySeedMissing, setGeminiKeySeedMissing] = useState(false);
  // Gate 2 (CH-57): the monthly fallback budget panel + "Used: N /
  // 500" counter were REMOVED with the admin-key fallback. No
  // fallback state lives in this component any more.
  const [refSummary, setRefSummary] = useState<{
    paidReferrals: number;
    availableCommission: number;
    pendingWithdrawals: number;
  } | null>(null);
  // Top tabs (owner, 2026-12-06): one tab open at a time, full-page.
  // Overview is the landing tab, as before.
  // TOGGLE (owner, 2026-12-06): clicking the tab that is already open
  // CLOSES its section — only the tab bars show, no section content.
  // Clicking a different tab opens that section; clicking the open tab
  // again closes it. null = every section closed.
  const [activeTab, setActiveTab] = useState<AdminSectionId | null>("overview");
  // Admission sub-tabs: Pending / Approved / Rejected — Pending first.
  const [admissionSubTab, setAdmissionSubTab] = useState<AdmissionSubTab>("pending");
  /** Switch tabs. Opening a tab always starts at its top: Admission
   *  lands on Pending, Scripts lands on the two collections.
   *  Clicking the open tab again toggles it closed (see above). */
  const selectTab = (id: AdminSectionId) => {
    if (activeTab === id) {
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
    if (id === "admission") setAdmissionSubTab("pending");
    setActiveTab(id);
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
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("admin:go-home", goHome);
    return () => window.removeEventListener("admin:go-home", goHome);
  }, []);

  /** Save the owner's Gemini API key (owner, 2026-12-03 — key control
   *  correction): his paid Gemini key is managed ONLY here in the
   *  Admin dashboard. Gate 2 (CH-54–CH-57) removed the admin-key
   *  fallback: this key is no longer tried when a contributor's own
   *  key fails. */
  const saveGeminiKey = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const value = geminiKeyInput.trim();
    if (!value) {
      setGeminiKeyMessage("Paste the Gemini API key first.");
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
    setGeminiKeyMessage("Gemini API key saved — this is the owner's admin key, managed here only.");
  };

  /** Clear the owner's Gemini API key. (Gate 2 note: clearing no
   *  longer "switches the fallback off" — the fallback was removed
   *  in CH-54–CH-57; a contributor whose own key fails simply gets
   *  the honest error.) */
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
    setGeminiKeyMessage("Gemini API key cleared from the admin dashboard.");
  };

  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, plan, plan_active, plan_expires_at, created_at")
      .order("created_at", { ascending: false });
    if (profileError && /plan_expires_at|column/i.test(profileError.message)) {
      // plan_expires_at column not set up yet (supabase-plan-expiry.sql
      // not run) — fall back to the base columns; expiry shows as "—".
      const fallback = await supabase
        .from("profiles")
        .select("id, full_name, plan, plan_active, created_at")
        .order("created_at", { ascending: false });
      if (!fallback.error && fallback.data) {
        setProfiles(
          ((fallback.data as Omit<DashboardProfile, "plan_expires_at">[]) || []).map((p) => ({
            ...p,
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
      .select("id, title, description, code, category, created_at")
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
    const { data: applicationData, error: applicationFetchError } = await supabase
      .from("admission_applications")
      .select("id, google_response_id, name, mobile, email, district, device, payment_method, sender_number, trx_id, confirmed, status, submitted_at, reviewed_at, created_at")
      .order("submitted_at", { ascending: false });
    if (applicationFetchError) {
      if (isMissingTableError(applicationFetchError.message)) {
        setApplicationsMissing(true);
      }
    } else {
      setApplications((applicationData as AdmissionApplication[]) || []);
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
    // Certificates: a missing table leaves the list empty instead of
    // breaking the dashboard (run supabase-certificates.sql).
    const { data: certificateData, error: certificateFetchError } = await supabase
      .from("certificates")
      .select("id, registration_number, file_path, file_name, created_at")
      .order("created_at", { ascending: false });
    if (certificateFetchError) {
      if (isMissingTableError(certificateFetchError.message)) setCertificatesMissing(true);
    } else {
      setCertificates((certificateData as CertificateRecord[]) || []);
    }
    // The owner's admin Gemini key — null when it has not been set yet.
    setGeminiKey(await getAdminGeminiKey(supabase));
    // Gate 2 (CH-57): the fallback budget + usage reads were removed
    // with the admin panel. The cap is set to 0 in CH-56 (SQL) and
    // the usage table stays as a historical record.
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
    const { data, error: fetchError } = await supabase
      .from("admission_applications")
      .select("id, google_response_id, name, mobile, email, district, device, payment_method, sender_number, trx_id, confirmed, status, submitted_at, reviewed_at, created_at")
      .order("submitted_at", { ascending: false });
    if (!fetchError && data) setApplications(data as AdmissionApplication[]);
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

  /** Save the admission page text (owner, 2026-12-06 ~15:03): the two
   *  date lines on the public /admission page. Only works once the
   *  rows exist (supabase-admission-text.sql). */
  const saveAdmissionText = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const dates = admissionTextDates.trim();
    const classStart = admissionTextClassStart.trim();
    if (!dates || !classStart) {
      setAdmissionTextMessage("Type both lines first — the admission period and the class start.");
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
    setAdmissionTextMessage("Admission page text saved — the public admission page now shows the new dates.");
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
  };

  const loadCertificatesOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase
      .from("certificates")
      .select("id, registration_number, file_path, file_name, created_at")
      .order("created_at", { ascending: false });
    if (data) setCertificates(data as CertificateRecord[]);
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
      setPaidClassesError("Enter a class title first.");
      return null;
    }
    if (!Number.isFinite(price) || price < 0) {
      setPaidClassesError("Enter the class price in taka (0 or more).");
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
    setClassSaved("Class created — add its first video below.");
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
      setPaidClassesError("Choose a video file first.");
      return;
    }
    const classId = await insertPaidClass();
    if (!classId) return;
    await uploadClassVideo(classId);
    setVideoClassId(classId);
  };

  const createClassAndAddYouTubeVideo = async () => {
    if (!videoYouTubeUrl.trim()) {
      setPaidClassesError("Paste a YouTube link first.");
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
      setPaidClassesError("Enter the new price in taka (0 or more).");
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
    setClassSaved("Price updated.");
    await loadPaidClassesOnly();
  };

  /** Delete a class (owner only). Its videos go with it — uploaded
   *  files are removed from Storage first (best effort). */
  const deletePaidClass = async (classId: string, title: string) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(`Delete the class "${title}" and all its videos? This cannot be undone.`)) return;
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
    setClassSaved("Class deleted.");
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
      setPaidClassesError("That does not look like a YouTube link — paste a watch, youtu.be, embed or Shorts link.");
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
    setClassSaved("YouTube video added — write its description with the edit box below if you have not already.");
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
        `This video is ${(file.size / 1024 / 1024).toFixed(1)} MB — larger than the 50 MB upload limit. Upload it to YouTube as Unlisted and paste the link in Option 2 below instead.`
      );
      return false;
    }
    setPaidClassesError("");
    setBusy(true);
    const path = `${classId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage
      .from("paid-class-videos")
      .upload(path, file, { contentType: file.type || "video/mp4", upsert: false });
    if (uploadError) {
      setBusy(false);
      setPaidClassesError(
        /not found|bucket/i.test(uploadError.message)
          ? "Video storage is not set up yet — run supabase-paid-classes.sql in the Supabase dashboard (SQL Editor), then reload this page."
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
    setClassSaved("Video uploaded — write its description with the edit box below if you have not already.");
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
      setPaidClassesError("Pick a class first — create one below if there is none yet.");
      return;
    }
    if (!quickFile) {
      setPaidClassesError("Choose a video file first.");
      return;
    }
    const ok = await uploadClassVideo(quickClassId, quickVideoDraft());
    if (ok) {
      const target = paidClasses.find((c) => c.id === quickClassId);
      setClassSaved(`Video added to "${target?.title ?? "the class"}" — add the next one.`);
    }
  };
  const quickAddYouTubeVideo = async () => {
    if (!quickClassId) {
      setPaidClassesError("Pick a class first — create one below if there is none yet.");
      return;
    }
    if (!quickYouTubeUrl.trim()) {
      setPaidClassesError("Paste a YouTube link first.");
      return;
    }
    const ok = await addYouTubeVideo(quickClassId, quickVideoDraft());
    if (ok) {
      const target = paidClasses.find((c) => c.id === quickClassId);
      setClassSaved(`YouTube video added to "${target?.title ?? "the class"}" — add the next one.`);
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
    setClassSaved("Description saved.");
    await loadPaidClassesOnly();
  };

  /** Delete one video (owner only). An uploaded file is removed
   *  from Storage as well (best effort). */
  const deleteVideo = async (video: PaidClassVideo) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(`Delete the video "${video.title}"? This cannot be undone.`)) return;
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
    setClassSaved("Video deleted.");
    await loadPaidClassesOnly();
  };

  /** Approve or reject one class payment. Approving ALSO grants the
   *  student access to that class (one class_access row) — that is
   *  what unlocks the videos for them. Rejecting only flips the
   *  payment status; nothing is unlocked. */
  const reviewClassPayment = async (payment: ClassPayment, status: "approved" | "rejected") => {
    const supabase = getSupabase();
    if (!supabase) return;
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
        setPaidClassesError(`Payment approved, but the class could not be unlocked: ${grantError.message}`);
        await loadPaidClassesOnly();
        return;
      }
    }
    setReviewingClassPaymentId(null);
    setClassSaved(status === "approved" ? "Payment approved — the class is unlocked for that student." : "Payment rejected.");
    await loadPaidClassesOnly();
  };

  /** Upload a certificate (owner, 2026-12-06 ~13:30): a certificate
   *  file (PDF or image) plus the student's registration number.
   *  The file goes to the private certificates Storage bucket under
   *  a random name — no student name in the file path. */
  const uploadCertificate = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const reg = certRegNumber.trim().toUpperCase();
    if (!reg) {
      setCertificatesError("Type the student's registration number first.");
      return;
    }
    if (!certFile) {
      setCertificatesError("Choose the certificate file first (PDF or image).");
      return;
    }
    setCertificatesError("");
    setCertSaved("");
    setCertBusy(true);
    const ext = certFile.name.includes(".") ? certFile.name.split(".").pop()!.toLowerCase() : "pdf";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("certificates")
      .upload(path, certFile, { contentType: certFile.type || "application/pdf", upsert: false });
    if (uploadError) {
      setCertBusy(false);
      setCertificatesError(
        /not found|bucket/i.test(uploadError.message)
          ? "Certificate storage is not set up yet — run supabase-certificates.sql in the Supabase dashboard (SQL Editor), then reload this page."
          : uploadError.message,
      );
      return;
    }
    const { error } = await supabase.from("certificates").insert({
      registration_number: reg,
      file_path: path,
      file_name: certFile.name,
    });
    setCertBusy(false);
    if (error) {
      // The file is already in Storage — remove it so a failed row
      // does not leave an orphaned certificate behind.
      await supabase.storage.from("certificates").remove([path]);
      if (isMissingTableError(error.message)) setCertificatesMissing(true);
      else if (/duplicate|unique/i.test(error.message)) setCertificatesError(`A certificate for registration number ${reg} already exists — delete it first to replace it.`);
      else setCertificatesError(error.message);
      return;
    }
    setCertRegNumber("");
    setCertFile(null);
    setCertFileName("");
    setCertSaved(`Certificate uploaded for ${reg}.`);
    await loadCertificatesOnly();
  };

  /** Delete a certificate (owner only) — row and file together. */
  const deleteCertificate = async (cert: CertificateRecord) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(`Delete the certificate for ${cert.registration_number}? Students with that number will no longer find it.`)) return;
    setCertificatesError("");
    setDeletingCertId(cert.id);
    await supabase.storage.from("certificates").remove([cert.file_path]);
    const { error } = await supabase.from("certificates").delete().eq("id", cert.id);
    setDeletingCertId(null);
    if (error) {
      setCertificatesError(error.message);
      return;
    }
    setCertSaved("Certificate deleted.");
    await loadCertificatesOnly();
  };

  const loadScriptsOnly = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: fetchError } = await supabase
      .from("scripts")
      .select("id, title, description, code, category, created_at")
      .order("created_at", { ascending: false });
    if (!fetchError && data) {
      setScripts(data as Script[]);
      return;
    }
    if (fetchError && /category|column/i.test(fetchError.message)) {
      // Category column not set up yet — retry without it.
      const fallback = await supabase
        .from("scripts")
        .select("id, title, description, code, created_at")
        .order("created_at", { ascending: false });
      if (!fallback.error && fallback.data) setScripts(fallback.data as Script[]);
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
          skipped.push(`${entry.name} (could not be read)`);
        }
      }
      if (found.length === 0) {
        setSZipFiles([]);
        setSZipName("");
        setSZipSkipped([]);
        setSError(
          skipped.length > 0
            ? `That ZIP has no readable script files inside (${skipped.join(", ")}). Put .jsx, .js or .txt files in the ZIP and try again.`
            : "That ZIP has no .jsx, .js or .txt script files inside. Put script files in the ZIP and try again."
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
      setSError("That ZIP file could not be opened. Check it is a valid .zip file and try again.");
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
   *  category to that collection, so Vector and Photoshop never mix. */
  const openScriptsView = (view: "vector" | "photoshop") => {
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
      setSError("Please choose a .jsx, .js, .txt or .zip file.");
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
    reader.onerror = () => setSError("That file could not be read. Please try again.");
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
          failed.push(`${f.title} (empty file)`);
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
          setSError("The scripts table is not set up yet. Run supabase-scripts.sql in the Supabase dashboard (SQL Editor), then try again.");
          return;
        }
        failed.push(`${f.title} (${error.message})`);
      }
      setSBusy(false);
      if (uploaded.length > 0) {
        setSSaved(
          `${uploaded.length} script${uploaded.length > 1 ? "s" : ""} uploaded from “${sZipName}” under ${categoryLabel} — ${uploaded.join(", ")}.${failed.length > 0 ? ` ${failed.length} failed: ${failed.join("; ")}.` : ""}${categoryFallback ? " Note: they show under Vector Scripts until supabase-scripts-category.sql is run in the Supabase dashboard." : ""}`
        );
        setSZipFiles([]);
        setSZipName("");
        setSZipSkipped([]);
        setSDescription("");
        await loadScriptsOnly();
      } else {
        setSError(`Nothing was uploaded. ${failed.join("; ")}.`);
      }
      return;
    }

    // --- Single script mode (unchanged): pasted code or one .jsx/.js/.txt file. ---
    if (!sTitle.trim()) {
      setSError("Please give the script a title.");
      return;
    }
    if (!sCode.trim()) {
      setSError("Please paste the script code, or upload a .jsx file.");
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
      setSSaved(`“${sTitle.trim()}” uploaded — it now shows in the Script Collection for all contributors. Note: it shows under Vector Scripts until supabase-scripts-category.sql is run in the Supabase dashboard; run it to enable the ${categoryLabel} category.`);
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
        setSError("The scripts table is not set up yet. Run supabase-scripts.sql in the Supabase dashboard (SQL Editor), then try again.");
      } else {
        setSError(insertError.message);
      }
      return;
    }
    setSSaved(`“${sTitle.trim()}” uploaded under ${categoryLabel} — it now shows under ${categoryLabel} Scripts in the Script Collection for all contributors.`);
    setSTitle("");
    setSDescription("");
    setSCode("");
    setSFileName("");
    await loadScriptsOnly();
  };

  const deleteScript = async (id: string, title: string) => {
    if (!window.confirm(`Delete the script “${title}”? It will disappear from the Script Collection for everyone.`)) return;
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

  /** Clear the Prompts & Niches form (title, file, messages). */
  const clearPnForm = () => {
    setPnTitle("");
    setPnFile(null);
    setPnFileName("");
    setPnError("");
    setPnSaved("");
  };

  /** Open one box's own interface — Master Prompt or All Niche. */
  const openPnView = (view: "master" | "niche") => {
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
      setPnError("Please choose a PDF file.");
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
      setPnError("Give the PDF a title first.");
      return;
    }
    if (!pnFile) {
      setPnError("Choose the PDF file first.");
      return;
    }
    setPnError("");
    setPnSaved("");
    setPnBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("master-prompt-pdfs")
      .upload(path, pnFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setPnBusy(false);
      setPnError(
        /not found|bucket/i.test(uploadError.message)
          ? "Master Prompt PDF storage is not set up yet — run supabase-master-prompt-pdfs.sql in the Supabase dashboard (SQL Editor), then reload this page."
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
    setPnSaved(`Master Prompt PDF “${pnTitle.trim()}” uploaded — students see it under the Prompt Engineering box.`);
    setPnTitle("");
    setPnFile(null);
    setPnFileName("");
    await loadPromptsOnly();
  };

  /** Delete a Master Prompt PDF (owner only) — row and file together. */
  const deleteMasterPromptPdf = async (pdf: MasterPromptPdf) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(`Delete the Master Prompt PDF “${pdf.title}”? Students will no longer be able to download it.`)) return;
    setPnError("");
    setDeletingPnId(pdf.id);
    await supabase.storage.from("master-prompt-pdfs").remove([pdf.file_path]);
    const { error } = await supabase.from("master_prompt_pdfs").delete().eq("id", pdf.id);
    setDeletingPnId(null);
    if (error) {
      setPnError(error.message);
      return;
    }
    setPnSaved("Master Prompt PDF deleted.");
    await loadPromptsOnly();
  };

  /** Upload a niche PDF (owner only) — title + PDF file. The file goes
   *  to the private niche-pdfs Storage bucket under a random name. */
  const uploadNichePdf = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!pnTitle.trim()) {
      setPnError("Give the PDF a title first.");
      return;
    }
    if (!pnFile) {
      setPnError("Choose the PDF file first.");
      return;
    }
    setPnError("");
    setPnSaved("");
    setPnBusy(true);
    const path = `${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("niche-pdfs")
      .upload(path, pnFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) {
      setPnBusy(false);
      setPnError(
        /not found|bucket/i.test(uploadError.message)
          ? "Niche PDF storage is not set up yet — run supabase-master-prompts-niches.sql in the Supabase dashboard (SQL Editor), then reload this page."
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
    setPnSaved(`Niche PDF “${pnTitle.trim()}” uploaded — students see it under the Prompt Engineering box.`);
    setPnTitle("");
    setPnFile(null);
    setPnFileName("");
    await loadNichesOnly();
  };

  /** Delete a niche PDF (owner only) — row and file together. */
  const deleteNichePdf = async (pdf: NichePdf) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!window.confirm(`Delete the niche PDF “${pdf.title}”? Students will no longer be able to download it.`)) return;
    setPnError("");
    setDeletingPnId(pdf.id);
    await supabase.storage.from("niche-pdfs").remove([pdf.file_path]);
    const { error } = await supabase.from("niche_pdfs").delete().eq("id", pdf.id);
    setDeletingPnId(null);
    if (error) {
      setPnError(error.message);
      return;
    }
    setPnSaved("Niche PDF deleted.");
    await loadNichesOnly();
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
      setCodeError("Type a code, or generate one.");
      return;
    }
    if (!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(code)) {
      setCodeError("Codes use letters, digits and hyphens only (3–32 characters).");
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
        setCodeError("The discount-codes table is not set up yet. Run supabase-discount-codes.sql in the Supabase dashboard (SQL Editor), then try again.");
      } else if (/duplicate key|already exists/i.test(insertError.message)) {
        setCodeError(`The code “${code}” already exists — pick another one.`);
      } else {
        setCodeError(insertError.message);
      }
      return;
    }
    setCodeSaved(`Code “${code}” created — 50% off one paid-plan purchase, single use.`);
    setCodeInput("");
    await loadCodesOnly();
  };

  const deactivateCode = async (id: string, code: string) => {
    if (!window.confirm(`Deactivate the code “${code}”? It will stop working at once — nobody can use it afterwards.`)) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setDeactivatingId(id);
    const { error: updateError } = await supabase.from("discount_codes").update({ active: false }).eq("id", id);
    setDeactivatingId(null);
    if (updateError) {
      setCodeError(updateError.message);
      return;
    }
    setCodeSaved(`Code “${code}” deactivated.`);
    await loadCodesOnly();
  };

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState("denied");
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      const email = data.session?.user?.email || "";
      if (!data.session?.user || email.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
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

  if (state === "denied") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow="Admin" title="Not allowed" description="You are not allowed to view this page." />
          <p className="mt-6 text-sm text-slate-600">
            This page is for the site owner only. <Link className="font-semibold text-cyan-dark hover:underline" href="/login">Log in →</Link>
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
      case "admission":
        return pendingApplications > 0 ? `${pendingApplications} pending` : null;
      case "paidClasses":
        return pendingClassPayments.length > 0
          ? `${pendingClassPayments.length} payment${pendingClassPayments.length === 1 ? "" : "s"} to review`
          : null;
      case "certificates":
        return String(certificates.length);
      case "contributors":
        return String(totalContributors);
      case "plan":
        return `${pendingPayments} pending`;
      case "referrals":
        return refSummary ? `${refSummary.paidReferrals} paid` : null;
      case "codes":
        return String(codes.length);
      case "geminiKey":
        return !adminKeysLoaded ? null : geminiKey ? "Saved" : "Not set";
      case "scripts":
        return String(scripts.length);
      case "contact":
        return String(contactMessages.length);
      default:
        return null;
    }
  };

  const stats = [
    { label: "Total contributors", value: state === "loading" ? "…" : String(totalContributors) },
    { label: "Active plans", value: state === "loading" ? "…" : String(activePlans) },
    { label: "Free Plan", value: state === "loading" ? "…" : String(freePlanCount) },
    { label: "Paid Plans", value: state === "loading" ? "…" : String(paidPlanCount) },
    { label: "Pending payments", value: state === "loading" ? "…" : String(pendingPayments) },
    { label: "Total approved revenue (BDT)", value: state === "loading" ? "…" : `BDT ${approvedRevenue.toLocaleString("en-US")}` },
  ];

  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div>
        <SectionHeading align="left" eyebrow="Admin" title="Admin dashboard" description="Overview of contributors, plans and payments." />
        {(setupMissing || profilesBlocked) && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            The contributor list is not set up yet. Run supabase-admin.sql in the Supabase dashboard (SQL Editor), then reload this page.
          </p>
        )}
        {error && <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        {/* Top tab bars (owner, 2026-12-06): every section is a tab up
            here — nothing stacked below. THREE separate bars, one per
            group (2026-12-06 ~15:46, final grouping 2026-12-06):
            bar 1 the student side (cyan, Admission's colour), bar 2
            the contributor bar — only contributor-related tabs
            (indigo, Contributor's colour), bar 3 tools & content
            (navy). Each bar is its own rounded box with a coloured
            label pill, visually distinct — not one continuous bar.
            The outer wrapper is sticky, so ALL THREE bars stay put
            while the section below scrolls. All 11 tabs visible
            without a horizontal scroll. Polish: uniform gaps and
            padding on every bar, one label-pill size, solid pale bar
            backgrounds (readable over scrolled content), a soft
            shadow under each bar, and smooth colour transitions on
            the tabs. */}
        <div className="sticky top-0 z-10 mt-8 space-y-2" role="tablist" aria-label="Admin sections">
          {ADMIN_TAB_GROUPS.map((group) => (
            <div
              key={group.id}
              className={`flex flex-wrap items-center gap-2 rounded-xl border-2 px-4 py-3 shadow-sm ${group.barClassName}`}
            >
              <span className={`mr-1 shrink-0 rounded-full px-3 py-1 text-xs font-bold text-white ${group.labelClassName}`}>{group.label}</span>
              {group.tabs.map((tab) => {
                const active = activeTab === tab.id;
                const badge = tabBadge(tab.id);
                // Per-tab colour (owner, 2026-12-06 — colours delegated
                // to my analysis): the open tab shows in its own
                // colour — coloured bold text, tinted background and a
                // coloured 2px border. Inactive tabs stay neutral.
                // Inactive pills also use a 2px border so the bar does
                // not jump when a tab opens or closes.
                const c = ADMIN_TAB_COLOURS[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectTab(tab.id)}
                    className={`whitespace-nowrap rounded-full border-2 px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                      active ? `${c.border} ${c.tint} ${c.text} font-bold shadow-sm` : "border-slate-300 bg-white text-navy hover:border-slate-400 hover:bg-bg"
                    }`}
                  >
                    {tab.label}
                    {badge ? (
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${active ? `bg-white ${c.text}` : "bg-navy/10 text-navy"}`}>{badge}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Section content — hidden entirely when every tab is toggled
            closed (activeTab null): only the three tab bars show. */}
        {activeTab !== null && (<div className="mt-6 rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-8 sm:py-8">
          <h2 className="text-2xl font-bold text-navy">{ADMIN_TABS.find((t) => t.id === activeTab)?.label}</h2>
          {activeTab === "overview" && (<>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {stats.map((s) => (
                <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">{s.label}</p>
                  <p className="mt-2 text-2xl font-bold text-navy">{s.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/admin/payments" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Payments review →</Link>
              <Link href="/admin/referrals" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Referral management →</Link>
              <Link href="/admin/withdrawals" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">Withdrawal review →</Link>
            </div>
          </>)}

          {activeTab === "admission" && (
            <>
            <p className="text-sm text-slate-600">Microstock Contributor Training — admissions 16–30 December 2026, classes from January 2027. Applications below come from the admission form on our website (/admission/apply). Review each one and approve it — approval means the admission is OK.</p>

            {/* Admission page text (owner, 2026-12-06 ~15:03): the two
                date lines on the public admission page — change them
                here whenever the dates change, no code change needed. */}
            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">Admission page text</h3>
              <p className="mt-1 text-sm text-slate-600">Change the dates shown on the public admission page (/admission and /admission/apply) — the new text shows there right away after you save.</p>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-admission-dates">ভর্তি চলবে — admission period</label>
              <input
                id="admin-admission-dates"
                type="text"
                value={admissionTextDates}
                onChange={(e) => setAdmissionTextDates(e.target.value)}
                placeholder="Example: ১৬–৩০ ডিসেম্বর ২০২৬"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-admission-class-start">ক্লাস শুরু — class start</label>
              <input
                id="admin-admission-class-start"
                type="text"
                value={admissionTextClassStart}
                onChange={(e) => setAdmissionTextClassStart(e.target.value)}
                placeholder="Example: জানুয়ারি ২০২৭"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <button type="button" onClick={saveAdmissionText} disabled={admissionTextBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {admissionTextBusy ? "Saving…" : "Save text"}
              </button>
              {admissionTextSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  The admission text is not set up yet. Run supabase-admission-text.sql in the Supabase dashboard (SQL Editor), then reload this page and try again.
                </p>
              )}
              {admissionTextMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${admissionTextSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{admissionTextMessage}</p>
              )}
            </div>
            {applicationsMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The admission-applications table is not set up yet. Run supabase-admission-applications.sql in the Supabase dashboard (SQL Editor), then reload this page.
              </p>
            )}
            {applicationsError && (
              <p className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{applicationsError}</p>
            )}
            {!applicationsMissing && (
              <>
                {/* Student lists as sub-tabs (owner, 2026-12-06): the
                    Admission tab opens on Pending — the student info —
                    not on all three lists stacked in full. The three
                    sub-tabs always show, with counts (0 when empty) —
                    even with no applications yet (2026-12-06 ~15:31),
                    so the owner can see the lists exist. */}
                <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Admission applications">
                  <button type="button" role="tab" aria-selected={admissionSubTab === "pending"} onClick={() => setAdmissionSubTab("pending")} className={subTabClassName(admissionSubTab === "pending")}>
                    Pending ({pendingApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={admissionSubTab === "approved"} onClick={() => setAdmissionSubTab("approved")} className={subTabClassName(admissionSubTab === "approved")}>
                    Approved ({approvedApplicationList.length})
                  </button>
                  <button type="button" role="tab" aria-selected={admissionSubTab === "rejected"} onClick={() => setAdmissionSubTab("rejected")} className={subTabClassName(admissionSubTab === "rejected")}>
                    Rejected ({rejectedApplicationList.length})
                  </button>
                </div>
                {admissionSubTab === "pending" && (
                  pendingApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{applications.length === 0 ? "No applications yet. New applications from the website form (/admission/apply) appear here." : "No pending applications."}</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {pendingApplicationList.map((a) => (
                        <AdmissionApplicationCard key={a.id} a={a} reviewingId={reviewingId} onReview={reviewApplication} />
                      ))}
                    </div>
                  )
                )}
                {admissionSubTab === "approved" && (
                  approvedApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No approved students yet.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {approvedApplicationList.map((a) => (
                        <AdmissionApplicationCard key={a.id} a={a} reviewingId={reviewingId} onReview={reviewApplication} />
                      ))}
                    </div>
                  )
                )}
                {admissionSubTab === "rejected" && (
                  rejectedApplicationList.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No rejected applications.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {rejectedApplicationList.map((a) => (
                        <AdmissionApplicationCard key={a.id} a={a} reviewingId={reviewingId} onReview={reviewApplication} />
                      ))}
                    </div>
                  )
                )}
              </>
            )}
            </>
          )}

          {activeTab === "paidClasses" && (<>
            <p className="text-sm text-slate-600">Video classes students pay for with bKash. Create a class, set its price, add its videos — then check each student&apos;s payment here and Approve it. Only after your approval does the class unlock for that student, so they can watch online from home. Every class stays locked until then.</p>
            {paidClassesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The paid-classes tables are not set up yet. Run supabase-paid-classes.sql in the Supabase dashboard (SQL Editor), then reload this page.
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
              <h3 className="text-base font-bold text-navy">Quick add video — pick a class, add videos one after another</h3>
              <p className="mt-1 text-sm text-slate-600">Choose the class below, then add a video — it goes to the end of that class. The class stays selected, so you can add the next video right away.</p>
              {paidClasses.length === 0 ? (
                <p className="mt-4 rounded-lg border border-slate-200 bg-bg px-4 py-3 text-sm text-slate-600">No classes yet — create a class below first, then it appears here as a button.</p>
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
                  <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-quick-video-title">Video title</label>
                  <input
                    id="admin-quick-video-title"
                    type="text"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder="Example: Class 1 — Getting started"
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                  />
                  <p className="mt-4 text-sm font-semibold text-navy">Option 1 — Upload a video file from your computer</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                      Choose a video file
                      <input
                        key={quickFile ? quickFileName : "empty"}
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => pickQuickVideoFile(e.target.files?.[0])}
                      />
                    </label>
                    {quickFileName && <span className="text-xs text-slate-500">Selected: {quickFileName}</span>}
                    <button type="button" disabled={quickBusy || !quickFile} onClick={quickAddUploadVideo} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                      {quickBusy ? "Uploading…" : "Upload video"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">Maximum 50 MB per file — for a bigger video, use the YouTube link below (no size limit, no storage used).</p>
                  <p className="mt-4 text-sm font-semibold text-navy">Option 2 — YouTube link</p>
                  <input
                    type="url"
                    value={quickYouTubeUrl}
                    onChange={(e) => setQuickYouTubeUrl(e.target.value)}
                    placeholder="Paste a YouTube link — set the video to Unlisted on YouTube first"
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                  />
                  <button type="button" disabled={quickBusy || !quickYouTubeUrl.trim()} onClick={quickAddYouTubeVideo} className="mt-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {quickBusy ? "Adding…" : "Add YouTube video"}
                  </button>
                  <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-quick-video-desc">Video description — what this video covers</label>
                  <textarea
                    id="admin-quick-video-desc"
                    value={quickDescription}
                    onChange={(e) => setQuickDescription(e.target.value)}
                    rows={2}
                    placeholder="Write what this video covers — students will read it on the watch page."
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                  />
                </>
              )}
            </div>

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">Create a new class</h3>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-class-title">Class title</label>
              <input
                id="admin-class-title"
                type="text"
                value={newClassTitle}
                onChange={(e) => setNewClassTitle(e.target.value)}
                placeholder="Example: Graphic Design with AI — Batch 1"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-class-price">Price (৳) — you can change it later, anytime</label>
              <input
                id="admin-class-price"
                type="number"
                min={0}
                value={newClassPrice}
                onChange={(e) => setNewClassPrice(e.target.value)}
                placeholder="Example: 1000"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-class-desc">Description — what will students learn?</label>
              <textarea
                id="admin-class-desc"
                value={newClassDescription}
                onChange={(e) => setNewClassDescription(e.target.value)}
                rows={3}
                placeholder="Write a short description students will read before they pay."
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
                <h4 className="text-sm font-bold text-navy">Videos for this class — add now (optional)</h4>
                <p className="mt-1 text-sm text-slate-600">Add the first video right here — the class is created first, then the video goes into it. You can also create the class empty and add videos later.</p>
                <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-new-video-title">Video title</label>
                <input
                  id="admin-new-video-title"
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="Example: Class 1 — Getting started"
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                />
                <p className="mt-4 text-sm font-semibold text-navy">Option 1 — Upload a video file from your computer</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                    Choose a video file
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => pickVideoFile(e.target.files?.[0])}
                    />
                  </label>
                  {videoFileName && <span className="text-xs text-slate-500">Selected: {videoFileName}</span>}
                  <button type="button" disabled={classBusy || videoBusy || !videoFile} onClick={createClassAndUploadVideo} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {videoBusy ? "Uploading…" : "Upload video"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">Maximum 50 MB per file — for a bigger video, use the YouTube link below (no size limit, no storage used).</p>
                <p className="mt-4 text-sm font-semibold text-navy">Option 2 — YouTube link</p>
                <input
                  type="url"
                  value={videoYouTubeUrl}
                  onChange={(e) => setVideoYouTubeUrl(e.target.value)}
                  placeholder="Paste a YouTube link — set the video to Unlisted on YouTube first"
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                />
                <button type="button" disabled={classBusy || videoBusy || !videoYouTubeUrl.trim()} onClick={createClassAndAddYouTubeVideo} className="mt-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                  {videoBusy ? "Adding…" : "Add YouTube video"}
                </button>
                <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-new-video-desc">Video description — what this video covers</label>
                <textarea
                  id="admin-new-video-desc"
                  value={videoDescription}
                  onChange={(e) => setVideoDescription(e.target.value)}
                  rows={2}
                  placeholder="Write what this video covers — students will read it on the watch page."
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                />
              </div>

              <button type="button" onClick={createPaidClass} disabled={classBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {classBusy ? "Creating…" : "Create class"}
              </button>
              <p className="mt-3 text-sm text-slate-600">After you create the class, its video-upload form opens right away below — upload a video file from your computer or paste a YouTube (Unlisted) link.</p>
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">Classes ({paidClasses.length})</h3>
            {paidClasses.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No classes yet — create the first one above.</p>
            ) : (
              <div className="mt-3 space-y-4">
                {paidClasses.map((c) => {
                  const classVideos = paidClassVideos.filter((v) => v.class_id === c.id);
                  return (
                    <article key={c.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-lg font-bold text-navy">{c.title}</p>
                          <p className="mt-1 text-sm text-slate-600">{c.description || "No description yet."}</p>
                          <p className="mt-2 text-sm text-slate-600">
                            {classVideos.length} video{classVideos.length === 1 ? "" : "s"} · Created {new Date(c.created_at).toLocaleDateString("en-GB")}
                          </p>
                        </div>
                        <button type="button" disabled={deletingClassId === c.id} onClick={() => deletePaidClass(c.id, c.title)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deletingClassId === c.id ? "Deleting…" : "Delete class"}
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-bg px-4 py-3">
                        <span className="text-sm font-semibold text-navy">Price:</span>
                        {priceEditId === c.id ? (
                          <>
                            <input
                              type="number"
                              min={0}
                              value={priceEditValue}
                              onChange={(e) => setPriceEditValue(e.target.value)}
                              aria-label="New price in taka"
                              className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                            />
                            <button type="button" disabled={priceBusy} onClick={() => saveClassPrice(c.id)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                              {priceBusy ? "Saving…" : "Save price"}
                            </button>
                            <button type="button" onClick={() => { setPriceEditId(null); setPriceEditValue(""); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white">
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="text-lg font-bold text-navy">৳{c.price_bdt.toLocaleString("en-US")}</span>
                            <button type="button" onClick={() => { setPriceEditId(c.id); setPriceEditValue(String(c.price_bdt)); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
                              Change price
                            </button>
                          </>
                        )}
                      </div>

                      <h4 className="mt-5 text-sm font-bold text-navy">Videos ({classVideos.length})</h4>
                      {classVideos.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-600">No videos in this class yet — add the first one below.</p>
                      ) : (
                        <div className="mt-2 space-y-3">
                          {classVideos.map((v) => (
                            <div key={v.id} className="rounded-lg border border-slate-200 bg-bg p-4">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <p className="font-semibold text-navy">
                                    {v.title}{" "}
                                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${v.kind === "youtube" ? "bg-red-100 text-red-800" : "bg-cyan/10 text-navy"}`}>
                                      {v.kind === "youtube" ? "YouTube" : "Video file"}
                                    </span>
                                  </p>
                                  {v.description ? (
                                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{v.description}</p>
                                  ) : (
                                    <p className="mt-1 text-sm italic text-slate-500">No description yet.</p>
                                  )}
                                </div>
                                <button type="button" disabled={deletingVideoId === v.id} onClick={() => deleteVideo(v)} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                                  {deletingVideoId === v.id ? "Deleting…" : "Delete video"}
                                </button>
                              </div>
                              {videoDescEditId === v.id ? (
                                <div className="mt-3">
                                  <label className="block text-sm font-semibold text-navy" htmlFor={`video-desc-${v.id}`}>Description</label>
                                  <textarea
                                    id={`video-desc-${v.id}`}
                                    value={videoDescEditValue}
                                    onChange={(e) => setVideoDescEditValue(e.target.value)}
                                    rows={2}
                                    placeholder="Write what this video covers."
                                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                                  />
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    <button type="button" disabled={videoDescBusy} onClick={() => saveVideoDescription(v.id)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                                      {videoDescBusy ? "Saving…" : "Save description"}
                                    </button>
                                    <button type="button" onClick={() => { setVideoDescEditId(null); setVideoDescEditValue(""); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button type="button" onClick={() => { setVideoDescEditId(v.id); setVideoDescEditValue(v.description || ""); }} className="mt-3 text-sm font-semibold text-cyan-dark hover:underline">
                                  Edit description
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {videoClassId === c.id ? (
                        <div className="mt-4 rounded-xl border-2 border-navy bg-white p-5">
                          <h4 className="text-sm font-bold text-navy">Add a video to “{c.title}”</h4>
                          <label className="mt-4 block text-sm font-semibold text-navy" htmlFor={`video-title-${c.id}`}>Video title</label>
                          <input
                            id={`video-title-${c.id}`}
                            type="text"
                            value={videoTitle}
                            onChange={(e) => setVideoTitle(e.target.value)}
                            placeholder="Example: Class 1 — Getting started"
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                          />
                          <p className="mt-4 text-sm font-semibold text-navy">Option 1 — Upload a video file from your computer</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                              Choose a video file
                              <input
                                type="file"
                                accept="video/*"
                                className="hidden"
                                onChange={(e) => pickVideoFile(e.target.files?.[0])}
                              />
                            </label>
                            {videoFileName && <span className="text-xs text-slate-500">Selected: {videoFileName}</span>}
                            <button type="button" disabled={videoBusy || !videoFile} onClick={() => uploadClassVideo(c.id)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                              {videoBusy ? "Uploading…" : "Upload video"}
                            </button>
                          </div>
                          <p className="mt-2 text-xs text-slate-500">Maximum 50 MB per file — for a bigger video, use the YouTube link below (no size limit, no storage used).</p>
                          <p className="mt-4 text-sm font-semibold text-navy">Option 2 — YouTube link</p>
                          <input
                            type="url"
                            value={videoYouTubeUrl}
                            onChange={(e) => setVideoYouTubeUrl(e.target.value)}
                            placeholder="Paste a YouTube link — set the video to Unlisted on YouTube first"
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                          />
                          <button type="button" disabled={videoBusy || !videoYouTubeUrl.trim()} onClick={() => addYouTubeVideo(c.id)} className="mt-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                            {videoBusy ? "Adding…" : "Add YouTube video"}
                          </button>
                          <label className="mt-4 block text-sm font-semibold text-navy" htmlFor={`video-desc-new-${c.id}`}>Description — write it after uploading / adding the video</label>
                          <textarea
                            id={`video-desc-new-${c.id}`}
                            value={videoDescription}
                            onChange={(e) => setVideoDescription(e.target.value)}
                            rows={2}
                            placeholder="Write what this video covers — students will read it on the watch page."
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                          />
                          <button type="button" onClick={clearVideoForm} className="mt-3 text-sm font-semibold text-slate-600 hover:underline">
                            Cancel — close this form
                          </button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => { clearVideoForm(); setVideoClassId(c.id); }} className="mt-4 w-full rounded-lg bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navyDark sm:w-auto">
                          + Add video — upload a file or paste a YouTube link
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <h3 className="mt-8 text-base font-bold text-navy">Payments to review ({pendingClassPayments.length} pending)</h3>
            <p className="mt-1 text-sm text-slate-600">Check each student&apos;s bKash payment, then Approve it — approval unlocks the class for that student only. Rejecting unlocks nothing.</p>
            {pendingClassPayments.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No pending class payments.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {pendingClassPayments.map((p) => (
                  <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">{paidClasses.find((c) => c.id === p.class_id)?.title || "Deleted class"}</p>
                        <p className="mt-1 text-sm text-slate-600">{p.email || "No email"} · Submitted {new Date(p.created_at).toLocaleString("en-GB")}</p>
                      </div>
                      <span className="rounded-full bg-yellow-100 px-2 py-1 text-xs font-semibold text-yellow-800">Pending</span>
                    </div>
                    <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                      <div><dt className="font-semibold text-slate-500">Amount</dt><dd className="font-semibold text-navy">৳{p.amount_bdt.toLocaleString("en-US")}</dd></div>
                      <div><dt className="font-semibold text-slate-500">Sender bKash number</dt><dd className="text-navy">{p.sender_bkash_number}</dd></div>
                      <div><dt className="font-semibold text-slate-500">TrxID</dt><dd className="text-navy">{p.trx_id}</dd></div>
                      <div><dt className="font-semibold text-slate-500">Student account</dt><dd className="text-navy">{p.email || "—"}</dd></div>
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" disabled={reviewingClassPaymentId === p.id} onClick={() => reviewClassPayment(p, "approved")} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                        {reviewingClassPaymentId === p.id ? "Saving…" : "✓ Approve — unlock the class"}
                      </button>
                      <button type="button" disabled={reviewingClassPaymentId === p.id} onClick={() => reviewClassPayment(p, "rejected")} className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        {reviewingClassPaymentId === p.id ? "Saving…" : "✕ Reject"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {decidedClassPayments.length > 0 && (
              <>
                <h3 className="mt-8 text-base font-bold text-navy">Decided payments ({decidedClassPayments.length})</h3>
                <div className="mt-3 space-y-2">
                  {decidedClassPayments.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                      <p className="text-slate-700">
                        <strong className="text-navy">{paidClasses.find((c) => c.id === p.class_id)?.title || "Deleted class"}</strong>
                        {" · "}{p.email || "No email"}{" · ৳"}{p.amount_bdt.toLocaleString("en-US")}{" · TrxID "}{p.trx_id}
                      </p>
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.status === "approved" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                        {p.status === "approved" ? "Approved" : "Rejected"}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>)}

          {activeTab === "certificates" && (<>
            <p className="text-sm text-slate-600">Upload a certificate file and type the student&apos;s registration number with it. The student then types that number on the /certificate page and downloads their certificate. Only the exact number finds a certificate — there is no public list anywhere.</p>
            {certificatesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The certificates table is not set up yet. Run supabase-certificates.sql in the Supabase dashboard (SQL Editor), then reload this page.
              </p>
            )}
            {certificatesError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{certificatesError}</p>
            )}
            {certSaved && (
              <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{certSaved}</p>
            )}

            <div className="mt-6 rounded-xl border-2 border-navy bg-white p-6">
              <h3 className="text-base font-bold text-navy">Upload a certificate</h3>
              <label className="mt-4 block text-sm font-semibold text-navy">Certificate file (PDF or image)</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  Choose a PDF or image file
                  <input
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
                {certFileName && <span className="text-xs text-slate-500">Selected: {certFileName}</span>}
              </div>
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-cert-reg">Student registration number</label>
              <input
                id="admin-cert-reg"
                type="text"
                value={certRegNumber}
                onChange={(e) => setCertRegNumber(e.target.value)}
                placeholder="Example: TIC-2026-001"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />
              <button type="button" onClick={uploadCertificate} disabled={certBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {certBusy ? "Uploading…" : "Upload certificate"}
              </button>
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">Certificates ({certificates.length})</h3>
            {certificates.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No certificates uploaded yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {certificates.map((cert) => (
                  <div key={cert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <div>
                      <p className="font-semibold text-navy">{cert.registration_number}</p>
                      <p className="text-sm text-slate-600">{cert.file_name} · Uploaded {new Date(cert.created_at).toLocaleDateString("en-GB")}</p>
                    </div>
                    <button type="button" disabled={deletingCertId === cert.id} onClick={() => deleteCertificate(cert)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                      {deletingCertId === cert.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>)}

          {activeTab === "contributors" && (<>
            {state === "loading" ? (
              <p className="text-sm text-slate-600">Loading contributors…</p>
            ) : profiles.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No contributors yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="px-4 py-3 font-semibold">Name</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold">Plan</th>
                      <th className="px-4 py-3 font-semibold">Paid until</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profiles.map((p) => (
                      <tr key={p.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3 font-medium text-navy">{p.full_name || "—"}</td>
                        <td className="px-4 py-3 text-slate-600">{paymentEmailByUser[p.id] || "—"}</td>
                        <td className="px-4 py-3 text-slate-600">{p.plan || "No plan"}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {isPaidPlanName(p.plan)
                            ? isPlanExpired(p.plan_expires_at)
                              ? `Expired ${formatPaidUntil(p.plan_expires_at)}`
                              : formatPaidUntil(p.plan_expires_at)
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.plan_active ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
                            {p.plan_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{new Date(p.created_at).toLocaleDateString("en-GB")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>)}

          {activeTab === "plan" && (<>
            <h3 className="text-base font-bold text-navy">Recent payments</h3>
            {state === "loading" ? (
              <p className="mt-4 text-sm text-slate-600">Loading payments…</p>
            ) : recentPayments.length === 0 ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No payments yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {recentPayments.map((p) => (
                  <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">{p.plan} · BDT {p.amount_bdt.toLocaleString("en-US")}</p>
                        <p className="mt-1 text-sm text-slate-600">{p.email || "No email"} · {new Date(p.created_at).toLocaleString("en-GB")}</p>
                        <p className="mt-1 text-sm text-slate-600">Sent from bKash: <strong className="text-navy">{p.sender_bkash_number}</strong> · TrxID: <strong className="text-navy">{p.trx_id}</strong></p>
                      </div>
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.status === "approved" ? "bg-green-100 text-green-800" : p.status === "pending" ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}`}>
                        {p.status[0].toUpperCase() + p.status.slice(1)}
                      </span>
                    </div>
                  </article>
                ))}
                <p className="pt-2 text-sm text-slate-600">
                  <Link className="font-semibold text-cyan-dark hover:underline" href="/admin/payments">Review all payments and approve →</Link>
                </p>
              </div>
            )}
          </>)}

          {activeTab === "referrals" && (<>
            {refSummary === null ? (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                Referral stats will appear here once the database update is live (run supabase-referrals.sql).
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">Successful paid referrals</p>
                  <p className="mt-2 text-2xl font-bold text-navy">{refSummary.paidReferrals}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">Available commission (BDT)</p>
                  <p className="mt-2 text-2xl font-bold text-navy">৳{refSummary.availableCommission.toLocaleString("en-US")}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">Pending withdrawals</p>
                  <p className="mt-2 text-2xl font-bold text-navy">{refSummary.pendingWithdrawals}</p>
                </div>
              </div>
            )}
          </>)}

          {activeTab === "codes" && (<>
            <p className="text-sm text-slate-600">One code per Team IT Center student — each code gives 50% off one paid-plan purchase, single use. Create a code here and give it to the student. Admission-exam students get a code the same way — one per student, same 50% off, single use.</p>
            {codesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The discount-codes table is not set up yet. Run supabase-discount-codes.sql in the Supabase dashboard (SQL Editor), then reload this page.
              </p>
            )}
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <label className="block text-sm font-semibold text-navy" htmlFor="admin-discount-code">New code</label>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  id="admin-discount-code"
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Example: STU-XXXXXX"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-slate-700"
                />
                <button type="button" onClick={generateCode} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
                  Generate one
                </button>
                <button type="button" onClick={createCode} disabled={codeBusy} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                  {codeBusy ? "Creating…" : "Create code"}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">Fixed 50% off, single use. The code works until it is used once or deactivated.</p>
              {codeError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{codeError}</p>}
              {codeSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{codeSaved}</p>}
            </div>

            <h3 className="mt-8 text-base font-bold text-navy">Codes ({codes.length})</h3>
            {codes.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No codes created yet.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {codes.map((c) => (
                  <article key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div>
                      <p className="font-semibold text-navy">{c.code} <span className="text-sm font-normal text-slate-500">· {c.discount_percent}% off</span></p>
                      <p className="mt-1 text-sm text-slate-600">
                        {c.used_by ? (
                          <>Used{c.used_at ? ` on ${new Date(c.used_at).toLocaleDateString("en-GB")}` : ""}{codeUserEmailByCode[c.code.toUpperCase()] ? ` by ${codeUserEmailByCode[c.code.toUpperCase()]}` : ""}</>
                        ) : c.active ? (
                          "Unused"
                        ) : (
                          "Inactive"
                        )}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">Created {new Date(c.created_at).toLocaleDateString("en-GB")}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${c.used_by ? "bg-slate-100 text-slate-600" : c.active ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                        {c.used_by ? "Used" : c.active ? "Unused" : "Inactive"}
                      </span>
                      {c.active && !c.used_by && (
                        <button type="button" disabled={deactivatingId === c.id} onClick={() => deactivateCode(c.id, c.code)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deactivatingId === c.id ? "Deactivating…" : "Deactivate"}
                        </button>
                      )}
                    </div>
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
            <p className="text-sm text-slate-600">
              Admin key — the owner&apos;s paid Gemini key, managed here and only here. Contributors generate with
              their own keys first; when a contributor&apos;s own key fails, generation tries this admin key once
              (Gemini only). That use runs on this key — the owner&apos;s Google billing. It does not unlock site
              features; those are gated by the paid plan. A free key saved here changes nothing — the fallback only
              lifts Google&apos;s limits when this is a paid/billing-enabled Google key.
            </p>
            {geminiKey && !geminiKeyEditing ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700">
                  {maskKey(geminiKey)}
                </span>
                <span className="text-sm text-emerald-700">Saved ✓</span>
                <button
                  type="button"
                  onClick={() => {
                    setGeminiKeyInput(geminiKey);
                    setGeminiKeyEditing(true);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={clearGeminiKey}
                  disabled={geminiKeyBusy}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Clear
                </button>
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
                  placeholder="Paste the Gemini API key"
                  aria-label="Gemini API key (admin key)"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {showGeminiKey ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={saveGeminiKey}
                  disabled={geminiKeyBusy}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {geminiKeyBusy ? "Saving…" : "Save key"}
                </button>
                <a
                  href="https://aistudio.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Get a Gemini API key
                </a>
                {geminiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setGeminiKeyEditing(false);
                      setGeminiKeyInput("");
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
            {/* Gate 2 (CH-57): the "Fallback use this month" panel +
                monthly-budget control were REMOVED with the admin-key
                fallback. The cap is set to 0 in CH-56 (SQL); the usage
                table stays as a historical record. */}
            {geminiKeySeedMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The key is not set up yet. Run the whole of supabase-admin-gemini-key.sql in the Supabase dashboard
                (SQL Editor) — seed plus the key-privacy policies together — then reload this page and try again. Do
                not run the seed line on its own: until the policies run, anyone could read the key.
              </p>
            )}
            {geminiKeyMessage && <p className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${geminiKeySeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{geminiKeyMessage}</p>}
          </>)}

          {activeTab === "scripts" && (<>
            {scriptsMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The scripts table is not set up yet. Run supabase-scripts.sql in the Supabase dashboard (SQL Editor), then reload this page.
              </p>
            )}
            {sView === null ? (
              <>
                <p className="text-sm text-slate-600">Two separate collections — open one to upload scripts and manage its list. Vector and Photoshop are never shown together.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => openScriptsView("vector")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">Vector Scripts</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {vectorScripts.length} script{vectorScripts.length === 1 ? "" : "s"} — Illustrator scripts
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openScriptsView("photoshop")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">Photoshop Scripts</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {photoshopScripts.length} script{photoshopScripts.length === 1 ? "" : "s"} — Photoshop scripts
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
                >
                  ← All script collections
                </button>
                <h3 className="mt-4 text-lg font-bold text-navy">
                  {sView === "photoshop" ? "Photoshop Scripts" : "Vector Scripts"} ({viewScripts.length})
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Upload a {sView === "photoshop" ? "Photoshop" : "Vector"} script here — it appears in the Script Collection for all contributors, under {sView === "photoshop" ? "Photoshop" : "Vector"} Scripts.
                </p>
            <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
              <label className="block text-sm font-semibold text-navy" htmlFor="admin-script-title">Script title</label>
              <input
                id="admin-script-title"
                type="text"
                value={sTitle}
                onChange={(e) => setSTitle(e.target.value)}
                placeholder="Example: Export all artboards as PNG"
                disabled={sZipFiles.length > 0}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:bg-slate-100 disabled:text-slate-400"
              />

              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-script-desc">Description — what does this script do?</label>
              <textarea
                id="admin-script-desc"
                value={sDescription}
                onChange={(e) => setSDescription(e.target.value)}
                rows={3}
                placeholder="Write a short description contributors will read before they download it."
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              />

              <p className="mt-4 rounded-lg border border-slate-200 bg-bg px-3 py-2 text-sm text-slate-700">
                Category: <strong className="text-navy">{sView === "photoshop" ? "Photoshop" : "Vector"}</strong>
                {" — uploads from this page go under "}
                {sView === "photoshop" ? "Photoshop" : "Vector"} Scripts
                {sView === "photoshop" ? " (Photoshop scripts)." : " (Illustrator scripts)."}
              </p>

              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="admin-script-code">Script code</label>
              <textarea
                id="admin-script-code"
                value={sCode}
                onChange={(e) => setSCode(e.target.value)}
                rows={8}
                placeholder="Paste your ExtendScript (.jsx) code here…"
                disabled={sZipFiles.length > 0}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-700 disabled:bg-slate-100 disabled:text-slate-400"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                  Upload a .jsx file or a .zip of scripts
                  <input type="file" accept=".jsx,.js,.txt,.zip" className="hidden" onChange={(e) => onScriptFile(e.target.files?.[0])} />
                </label>
                {sFileName && <span className="text-xs text-slate-500">Loaded: {sFileName}</span>}
                <p className="w-full text-xs text-slate-500">A ZIP can hold many scripts — every .jsx, .js or .txt inside is added as its own script, all under {sView === "photoshop" ? "Photoshop" : "Vector"} Scripts, with the description above.</p>
              </div>

              {sZipFiles.length > 0 && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-bg px-3 py-2">
                  <p className="text-sm font-semibold text-navy">Found {sZipFiles.length} script{sZipFiles.length > 1 ? "s" : ""} in “{sZipName}” — each will be added as its own script (title from its filename):</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                    {sZipFiles.map((f) => (
                      <li key={f.name}>{f.title} <span className="text-xs text-slate-500">({f.name})</span></li>
                    ))}
                  </ul>
                  {sZipSkipped.length > 0 && (
                    <p className="mt-2 text-xs text-slate-500">Skipped: {sZipSkipped.join("; ")}.</p>
                  )}
                </div>
              )}

              {sError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{sError}</p>}
              {sSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{sSaved}</p>}

              <button type="button" onClick={uploadScript} disabled={sBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {sBusy ? "Uploading…" : sZipFiles.length > 0 ? `Upload ${sZipFiles.length} script${sZipFiles.length > 1 ? "s" : ""}` : "Upload script"}
              </button>
            </div>

              {viewScripts.length === 0 ? (
                <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{sView === "photoshop" ? "No Photoshop scripts yet." : "No Vector scripts yet."}</p>
              ) : (
                <div className="mt-8 space-y-3">
                  {viewScripts.map((s) => (
                    <article key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div>
                        <p className="font-semibold text-navy">{s.title}</p>
                        <p className="mt-1 text-sm text-slate-600">{new Date(s.created_at).toLocaleDateString("en-GB")}</p>
                      </div>
                      <button type="button" disabled={deletingId === s.id} onClick={() => deleteScript(s.id, s.title)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        {deletingId === s.id ? "Deleting…" : "Delete"}
                      </button>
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
                The Master Prompt / niche PDF tables are not set up yet. Run supabase-master-prompt-pdfs.sql (Master Prompt) and supabase-master-prompts-niches.sql (All Niche) in the Supabase dashboard (SQL Editor), then reload this page.
              </p>
            )}
            {pnView === null ? (
              <>
                <p className="text-sm text-slate-600">Two boxes under the Prompt Engineering box — open one to add content students see there. Both hold PDF files students can download.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => openPnView("master")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">Master Prompt</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {masterPromptPdfs.length} PDF{masterPromptPdfs.length === 1 ? "" : "s"} — master prompt PDF files students can download
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPnView("niche")}
                    className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
                  >
                    <span className="block text-base font-bold text-navy">All Niche</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {nichePdfs.length} PDF{nichePdfs.length === 1 ? "" : "s"} — niche PDF files students can download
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
                >
                  ← All prompt boxes
                </button>
                <h3 className="mt-4 text-lg font-bold text-navy">Master Prompt ({masterPromptPdfs.length})</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Upload a master prompt PDF here — it appears under the Prompt Engineering box for all students, with a Download button.
                </p>
                <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
                  <label className="block text-sm font-semibold text-navy" htmlFor="admin-prompt-title">PDF title</label>
                  <input
                    id="admin-prompt-title"
                    type="text"
                    value={pnTitle}
                    onChange={(e) => setPnTitle(e.target.value)}
                    placeholder="Example: Christmas master prompt guide"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                  <label className="mt-4 block text-sm font-semibold text-navy">PDF file</label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                      Choose a PDF file
                      <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => onPnFile(e.target.files?.[0])} />
                    </label>
                    {pnFileName && <span className="text-xs text-slate-500">Loaded: {pnFileName}</span>}
                  </div>
                  {pnError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{pnError}</p>}
                  {pnSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{pnSaved}</p>}
                  <button type="button" onClick={uploadMasterPromptPdf} disabled={pnBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {pnBusy ? "Uploading…" : "Upload master prompt PDF"}
                  </button>
                </div>
                {masterPromptPdfs.length === 0 ? (
                  <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No master prompt PDFs yet.</p>
                ) : (
                  <div className="mt-8 space-y-3">
                    {masterPromptPdfs.map((pdf) => (
                      <article key={pdf.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div>
                          <p className="font-semibold text-navy">{pdf.title}</p>
                          <p className="mt-1 text-sm text-slate-600">{pdf.file_size !== null ? `${(pdf.file_size / 1024).toFixed(0)} KB · ` : ""}{new Date(pdf.created_at).toLocaleDateString("en-GB")}</p>
                        </div>
                        <button type="button" disabled={deletingPnId === pdf.id} onClick={() => deleteMasterPromptPdf(pdf)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deletingPnId === pdf.id ? "Deleting…" : "Delete"}
                        </button>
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
                >
                  ← All prompt boxes
                </button>
                <h3 className="mt-4 text-lg font-bold text-navy">All Niche ({nichePdfs.length})</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Upload a niche PDF here — it appears under the Prompt Engineering box for all students, with a Download button.
                </p>
                <div className="mt-4 rounded-xl border-2 border-navy bg-white p-6">
                  <label className="block text-sm font-semibold text-navy" htmlFor="admin-niche-title">PDF title</label>
                  <input
                    id="admin-niche-title"
                    type="text"
                    value={pnTitle}
                    onChange={(e) => setPnTitle(e.target.value)}
                    placeholder="Example: Christmas niche guide"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
                  />
                  <label className="mt-4 block text-sm font-semibold text-navy">PDF file</label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
                      Choose a PDF file
                      <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => onPnFile(e.target.files?.[0])} />
                    </label>
                    {pnFileName && <span className="text-xs text-slate-500">Loaded: {pnFileName}</span>}
                  </div>
                  {pnError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{pnError}</p>}
                  {pnSaved && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{pnSaved}</p>}
                  <button type="button" onClick={uploadNichePdf} disabled={pnBusy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                    {pnBusy ? "Uploading…" : "Upload niche PDF"}
                  </button>
                </div>
                {nichePdfs.length === 0 ? (
                  <p className="mt-8 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No niche PDFs yet.</p>
                ) : (
                  <div className="mt-8 space-y-3">
                    {nichePdfs.map((pdf) => (
                      <article key={pdf.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div>
                          <p className="font-semibold text-navy">{pdf.title}</p>
                          <p className="mt-1 text-sm text-slate-600">{pdf.file_size !== null ? `${(pdf.file_size / 1024).toFixed(0)} KB · ` : ""}{new Date(pdf.created_at).toLocaleDateString("en-GB")}</p>
                        </div>
                        <button type="button" disabled={deletingPnId === pdf.id} onClick={() => deleteNichePdf(pdf)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                          {deletingPnId === pdf.id ? "Deleting…" : "Delete"}
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </>)}

          {activeTab === "contact" && (<>
            <p className="text-sm text-slate-600">Messages sent through the Contact and Support forms — newest first. Reply to the sender directly by email or phone; there is no reply feature here.</p>
            {contactMessagesMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The contact_messages table is not set up yet. Run supabase-contact-messages.sql in the Supabase dashboard (SQL Editor), then reload this page.
              </p>
            )}
            {contactMessages.length === 0 && !contactMessagesMissing ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No messages yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {contactMessages.map((m) => (
                  <article key={m.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                      {m.name}
                      <a href={`mailto:${m.email}`} className="text-sm font-semibold text-cyan-dark hover:underline">{m.email}</a>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(m.created_at).toLocaleString("en-GB")}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{m.message}</p>
                  </article>
                ))}
              </div>
            )}
          </>)}
        </div>)}
      </div>
    </section>
  );
}
