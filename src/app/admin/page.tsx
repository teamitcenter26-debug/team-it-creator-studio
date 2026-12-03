"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, type Payment, type Script } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { formatPaidUntil, isPaidPlanName, isPlanExpired } from "@/lib/plan";
import { getComingSoonShown, setComingSoonShown } from "@/lib/comingSoon";
import {
  getAdobeApiKey,
  setAdobeApiKey,
  getShutterstockApiToken,
  setShutterstockApiToken,
  getTrackerComingSoonShown,
  setTrackerComingSoonShown,
} from "@/lib/trackerKeys";
import {
  getAdminGeminiKey,
  setAdminGeminiKey,
  FALLBACK_CAP_DEFAULT,
  getFallbackMonthlyCap,
  setFallbackMonthlyCap,
  getFallbackMonthlyUsage,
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

type AdminSectionId = "overview" | "contributors" | "plan" | "referrals" | "codes" | "comingSoon" | "trackerComingSoon" | "adobeKey" | "shutterstockKey" | "geminiKey" | "scripts" | "contact";

/**
 * One collapsible dashboard section (owner, 2026-12-02): a clickable
 * header — title, count badge, chevron — with its content below.
 * Sections toggle independently: click the header to open the box,
 * click again to close it. Only the Overview starts open.
 */
function AdminSection({
  id,
  title,
  badge,
  open,
  onToggle,
  children,
}: {
  id: AdminSectionId;
  title: string;
  badge?: string | null;
  open: boolean;
  onToggle: (id: AdminSectionId) => void;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-bg"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-bold text-navy">{title}</span>
          {badge ? (
            <span className="rounded-full bg-navy/10 px-2.5 py-1 text-xs font-semibold text-navy">{badge}</span>
          ) : null}
        </span>
        <svg
          className={`h-5 w-5 shrink-0 text-navy transition-transform ${open ? "rotate-180" : ""}`}
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path d="M5 7.5l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? <div className="border-t border-slate-200 px-5 py-5">{children}</div> : null}
    </div>
  );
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
  // "Coming Soon" board for the Remove Background page (owner,
  // 2026-12-02): null = not loaded yet; the board defaults to shown.
  const [csShown, setCsShown] = useState<boolean | null>(null);
  const [csBusy, setCsBusy] = useState(false);
  const [csMessage, setCsMessage] = useState("");
  const [csSeedMissing, setCsSeedMissing] = useState(false);

  // Small inline "Coming Soon" notice in both contributor tracker
  // panels (owner, 2026-12-02): one switch for both trackers.
  const [trackerCsShown, setTrackerCsShown] = useState<boolean | null>(null);
  const [trackerCsBusy, setTrackerCsBusy] = useState(false);
  const [trackerCsMessage, setTrackerCsMessage] = useState("");
  const [trackerCsSeedMissing, setTrackerCsSeedMissing] = useState(false);
  // Shared tracker keys (owner, 2026-12-02 — FINAL): one Adobe API key
  // and one Shutterstock API token, set once here by the owner. Every
  // contributor's tracker search uses them; contributors never enter
  // an Adobe key or a Shutterstock token — their panel keeps only the
  // Gemini API key box. Null = no key saved yet.
  const [trackerKeysLoaded, setTrackerKeysLoaded] = useState(false);
  const [adobeKey, setAdobeKey] = useState<string | null>(null);
  const [adobeKeyInput, setAdobeKeyInput] = useState("");
  const [showAdobeKey, setShowAdobeKey] = useState(false);
  const [adobeKeyEditing, setAdobeKeyEditing] = useState(false);
  const [adobeKeyBusy, setAdobeKeyBusy] = useState(false);
  const [adobeKeyMessage, setAdobeKeyMessage] = useState("");
  const [adobeKeySeedMissing, setAdobeKeySeedMissing] = useState(false);
  const [shutterToken, setShutterToken] = useState<string | null>(null);
  const [shutterTokenInput, setShutterTokenInput] = useState("");
  const [showShutterToken, setShowShutterToken] = useState(false);
  const [shutterTokenEditing, setShutterTokenEditing] = useState(false);
  const [shutterTokenBusy, setShutterTokenBusy] = useState(false);
  const [shutterTokenMessage, setShutterTokenMessage] = useState("");
  const [shutterTokenSeedMissing, setShutterTokenSeedMissing] = useState(false);
  // The owner's Gemini key (owner, 2026-12-03 — key control correction):
  // his paid Gemini key lives ONLY here in the Admin dashboard — never
  // in a contributor dashboard. Contributors still generate with their
  // own keys first; this key steps in once, as a fallback, when a
  // contributor's own key fails (owner decision 2026-12-03 ~18:06).
  // Null = no key saved yet. The seed + owner-only policy update for
  // this key is supabase-admin-gemini-key.sql (ran live 2026-12-03
  // ~18:10). The fallback usage log + monthly cap come from
  // supabase-gemini-fallback.sql (ran live 2026-12-03 ~18:39).
  const [geminiKey, setGeminiKey] = useState<string | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiKeyEditing, setGeminiKeyEditing] = useState(false);
  const [geminiKeyBusy, setGeminiKeyBusy] = useState(false);
  const [geminiKeyMessage, setGeminiKeyMessage] = useState("");
  const [geminiKeySeedMissing, setGeminiKeySeedMissing] = useState(false);
  // Monthly fallback budget (calls/month) + use so far this month.
  // Null = the row/table is not set up yet (supabase-gemini-fallback.sql).
  const [fallbackCap, setFallbackCap] = useState<number | null>(null);
  const [fallbackCapInput, setFallbackCapInput] = useState(String(FALLBACK_CAP_DEFAULT));
  const [fallbackUsage, setFallbackUsage] = useState<number | null>(null);
  const [fallbackCapBusy, setFallbackCapBusy] = useState(false);
  const [fallbackCapMessage, setFallbackCapMessage] = useState("");
  const [fallbackCapSeedMissing, setFallbackCapSeedMissing] = useState(false);
  const [refSummary, setRefSummary] = useState<{
    paidReferrals: number;
    availableCommission: number;
    pendingWithdrawals: number;
  } | null>(null);
  // Collapsible sections (owner, 2026-12-02): each dashboard section is
  // its own box — click its header to open it, click again to close it.
  // Sections toggle independently; only the Overview starts open.
  const [openSections, setOpenSections] = useState<Partial<Record<AdminSectionId, boolean>>>({ overview: true });
  const toggleSection = (id: AdminSectionId) =>
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  const isSectionOpen = (id: AdminSectionId) => openSections[id] === true;

  /** One click shows the "Coming Soon" board on the Remove Background
   *  page, one click hides it again (owner, 2026-12-02). */
  const toggleComingSoon = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const next = !(csShown ?? true);
    setCsMessage("");
    setCsSeedMissing(false);
    setCsBusy(true);
    const result = await setComingSoonShown(supabase, next);
    setCsBusy(false);
    if (!result.ok) {
      setCsSeedMissing(result.seedMissing);
      setCsMessage(result.message);
      return;
    }
    setCsShown(next);
    setCsMessage(next ? "The Coming Soon board is now shown on the Remove Background page." : "The Coming Soon board is now hidden from the Remove Background page.");
  };

  /** One click shows the small inline "Coming Soon" notice in both
   *  contributor tracker panels, one click hides it again (owner,
   *  2026-12-02). Same pattern as the Remove Background board, but
   *  a separate key — this switch does not touch that board. */
  const toggleTrackerComingSoon = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const next = !(trackerCsShown ?? true);
    setTrackerCsMessage("");
    setTrackerCsSeedMissing(false);
    setTrackerCsBusy(true);
    const result = await setTrackerComingSoonShown(supabase, next);
    setTrackerCsBusy(false);
    if (!result.ok) {
      setTrackerCsSeedMissing(result.seedMissing);
      setTrackerCsMessage(result.message);
      return;
    }
    setTrackerCsShown(next);
    setTrackerCsMessage(next ? "The Coming Soon notice is now shown in both contributor tracker panels." : "The Coming Soon notice is now hidden from both contributor tracker panels.");
  };

  /** Save the shared Adobe API key for the Adobe Stock Tracker
   *  (owner, 2026-12-02 — FINAL): set once here, used by every
   *  contributor's search. Contributors never see or enter this key. */
  const saveAdobeKey = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const value = adobeKeyInput.trim();
    if (!value) {
      setAdobeKeyMessage("Paste the Adobe API key first.");
      return;
    }
    setAdobeKeyMessage("");
    setAdobeKeySeedMissing(false);
    setAdobeKeyBusy(true);
    const result = await setAdobeApiKey(supabase, value);
    setAdobeKeyBusy(false);
    if (!result.ok) {
      setAdobeKeySeedMissing(result.seedMissing);
      setAdobeKeyMessage(result.message);
      return;
    }
    setAdobeKey(value);
    setAdobeKeyInput("");
    setAdobeKeyEditing(false);
    setAdobeKeyMessage("Adobe API key saved — every contributor's Adobe Stock Tracker search now uses it.");
  };

  /** Clear the shared Adobe API key — tracker search stops working
   *  for everyone until a key is saved again. */
  const clearAdobeKey = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setAdobeKeyMessage("");
    setAdobeKeySeedMissing(false);
    setAdobeKeyBusy(true);
    const result = await setAdobeApiKey(supabase, "");
    setAdobeKeyBusy(false);
    if (!result.ok) {
      setAdobeKeySeedMissing(result.seedMissing);
      setAdobeKeyMessage(result.message);
      return;
    }
    setAdobeKey(null);
    setAdobeKeyInput("");
    setAdobeKeyEditing(false);
    setAdobeKeyMessage("Adobe API key cleared — the tracker cannot search until a key is saved again.");
  };

  /** Save the shared Shutterstock API token for the Shutterstock
   *  Tracker (owner, 2026-12-02 — FINAL): set once here, used by
   *  every contributor's search. Contributors never see or enter
   *  this token. */
  const saveShutterToken = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const value = shutterTokenInput.trim();
    if (!value) {
      setShutterTokenMessage("Paste the Shutterstock API token first.");
      return;
    }
    setShutterTokenMessage("");
    setShutterTokenSeedMissing(false);
    setShutterTokenBusy(true);
    const result = await setShutterstockApiToken(supabase, value);
    setShutterTokenBusy(false);
    if (!result.ok) {
      setShutterTokenSeedMissing(result.seedMissing);
      setShutterTokenMessage(result.message);
      return;
    }
    setShutterToken(value);
    setShutterTokenInput("");
    setShutterTokenEditing(false);
    setShutterTokenMessage("Shutterstock API token saved — every contributor's Shutterstock Tracker search now uses it.");
  };

  /** Clear the shared Shutterstock API token — tracker search stops
   *  working for everyone until a token is saved again. */
  const clearShutterToken = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setShutterTokenMessage("");
    setShutterTokenSeedMissing(false);
    setShutterTokenBusy(true);
    const result = await setShutterstockApiToken(supabase, "");
    setShutterTokenBusy(false);
    if (!result.ok) {
      setShutterTokenSeedMissing(result.seedMissing);
      setShutterTokenMessage(result.message);
      return;
    }
    setShutterToken(null);
    setShutterTokenInput("");
    setShutterTokenEditing(false);
    setShutterTokenMessage("Shutterstock API token cleared — the tracker cannot search until a token is saved again.");
  };

  /** Save the owner's Gemini API key (owner, 2026-12-03 — key control
   *  correction): his paid Gemini key is managed ONLY here in the
   *  Admin dashboard. Contributors generate with their own keys
   *  first; this key steps in once, as a fallback, when their own
   *  key fails (owner decision 2026-12-03 ~18:06). */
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

  /** Clear the owner's Gemini API key. Clearing also switches the
   *  fallback off — a contributor whose own key fails will no longer
   *  have the admin key to fall back on. */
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

  /** Save the monthly fallback budget (calls/month). A budget of 0
   *  switches the fallback off entirely. */
  const saveFallbackCap = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const cap = parseInt(fallbackCapInput.trim(), 10);
    if (!Number.isFinite(cap) || cap < 0) {
      setFallbackCapMessage("Enter a whole number of calls per month (0 switches the fallback off).");
      return;
    }
    setFallbackCapMessage("");
    setFallbackCapSeedMissing(false);
    setFallbackCapBusy(true);
    const result = await setFallbackMonthlyCap(supabase, cap);
    setFallbackCapBusy(false);
    if (!result.ok) {
      setFallbackCapSeedMissing(result.seedMissing);
      setFallbackCapMessage(result.message);
      return;
    }
    setFallbackCap(cap);
    setFallbackCapMessage(
      cap === 0
        ? "Monthly fallback budget saved — 0 calls, so the fallback is off."
        : `Monthly fallback budget saved — ${cap} calls per month.`,
    );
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
    // "Coming Soon" board state for the Remove Background page —
    // shown by default when the setting cannot be read.
    setCsShown(await getComingSoonShown(supabase));
    // Tracker "Coming Soon" notice state — shown by default when
    // the setting cannot be read.
    setTrackerCsShown(await getTrackerComingSoonShown(supabase));
    // Shared tracker keys — null when the owner has not set one yet.
    setAdobeKey(await getAdobeApiKey(supabase));
    setShutterToken(await getShutterstockApiToken(supabase));
    // The owner's admin Gemini key — null when it has not been set yet.
    setGeminiKey(await getAdminGeminiKey(supabase));
    // Fallback monthly budget + use so far — null until
    // supabase-gemini-fallback.sql runs.
    const cap = await getFallbackMonthlyCap(supabase);
    setFallbackCap(cap);
    if (cap !== null) setFallbackCapInput(String(cap));
    setFallbackUsage(await getFallbackMonthlyUsage(supabase));
    setTrackerKeysLoaded(true);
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

  /** Header of the Script Collection section: while a collection is
   *  open, the first click goes back to the two options (the section
   *  stays open); otherwise it opens / closes the section as usual.
   *  Opening the section always starts at the two options. */
  const toggleScriptsSection = () => {
    if (isSectionOpen("scripts")) {
      if (sView !== null) {
        setSView(null);
        clearScriptForm();
        return;
      }
      toggleSection("scripts");
      return;
    }
    setSView(null);
    clearScriptForm();
    toggleSection("scripts");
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

  const stats = [
    { label: "Total contributors", value: state === "loading" ? "…" : String(totalContributors) },
    { label: "Active plans", value: state === "loading" ? "…" : String(activePlans) },
    { label: "Free Plan", value: state === "loading" ? "…" : String(freePlanCount) },
    { label: "Paid Plans", value: state === "loading" ? "…" : String(paidPlanCount) },
    { label: "Pending payments", value: state === "loading" ? "…" : String(pendingPayments) },
    { label: "Total approved revenue (BDT)", value: state === "loading" ? "…" : `BDT ${approvedRevenue.toLocaleString("en-US")}` },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <SectionHeading align="left" eyebrow="Admin" title="Admin dashboard" description="Overview of contributors, plans and payments." />
        {(setupMissing || profilesBlocked) && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            The contributor list is not set up yet. Run supabase-admin.sql in the Supabase dashboard (SQL Editor), then reload this page.
          </p>
        )}
        {error && <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        <div className="mt-8 space-y-4">
          <AdminSection id="overview" title="Overview" open={isSectionOpen("overview")} onToggle={toggleSection}>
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
          </AdminSection>

          <AdminSection id="contributors" title="Contributors" badge={String(totalContributors)} open={isSectionOpen("contributors")} onToggle={toggleSection}>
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
          </AdminSection>

          <AdminSection id="plan" title="Plan &amp; Payment" badge={`${pendingPayments} pending`} open={isSectionOpen("plan")} onToggle={toggleSection}>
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
          </AdminSection>

          <AdminSection id="referrals" title="Referrals" badge={refSummary ? `${refSummary.paidReferrals} paid` : null} open={isSectionOpen("referrals")} onToggle={toggleSection}>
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
          </AdminSection>

          <AdminSection id="codes" title="Student discount codes" badge={String(codes.length)} open={isSectionOpen("codes")} onToggle={toggleSection}>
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
          </AdminSection>

          <AdminSection id="comingSoon" title="Coming Soon" badge={csShown === null ? null : csShown ? "Shown" : "Hidden"} open={isSectionOpen("comingSoon")} onToggle={toggleSection}>
            <p className="text-sm text-slate-600">
              The “Coming Soon” notice board at the top of the Remove Background page. One click shows it to contributors, one click hides it again — the tool underneath stays exactly as it is.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${csShown === false ? "bg-slate-100 text-slate-600" : "bg-navy/10 text-navy"}`}>
                {csShown === null ? "Loading…" : csShown ? "Board is shown" : "Board is hidden"}
              </span>
              <button type="button" onClick={toggleComingSoon} disabled={csBusy || csShown === null} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {csBusy ? "Saving…" : csShown === false ? "Show the board" : "Hide the board"}
              </button>
            </div>
            {csSeedMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The setting is not set up yet. Run this one line in the Supabase dashboard (SQL Editor), then reload this page and try again:
                <code className="mt-2 block rounded bg-white px-2 py-1 font-mono text-xs text-slate-700">insert into public.app_config (key, value) values (&apos;remove_background_coming_soon&apos;, &apos;1&apos;) on conflict (key) do nothing;</code>
              </p>
            )}
            {csMessage && <p className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${csSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{csMessage}</p>}
          </AdminSection>

          <AdminSection id="trackerComingSoon" title="Tracker Coming Soon notice" badge={trackerCsShown === null ? null : trackerCsShown ? "Shown" : "Hidden"} open={isSectionOpen("trackerComingSoon")} onToggle={toggleSection}>
            <p className="text-sm text-slate-600">
              The small inline “Coming Soon” notice inside the AI Prompt Settings area of both
              contributor tracker panels (Adobe Stock Tracker and Shutterstock Tracker), where
              the Adobe key box and the Shutterstock token box were removed. One click shows it
              to contributors, one click hides it again. This is separate from the Remove
              Background board above — it does not touch that page.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${trackerCsShown === false ? "bg-slate-100 text-slate-600" : "bg-navy/10 text-navy"}`}>
                {trackerCsShown === null ? "Loading…" : trackerCsShown ? "Notice is shown" : "Notice is hidden"}
              </span>
              <button type="button" onClick={toggleTrackerComingSoon} disabled={trackerCsBusy || trackerCsShown === null} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {trackerCsBusy ? "Saving…" : trackerCsShown === false ? "Show the notice" : "Hide the notice"}
              </button>
            </div>
            {trackerCsSeedMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The setting is not set up yet. Run this one line in the Supabase dashboard (SQL Editor), then reload this page and try again:
                <code className="mt-2 block rounded bg-white px-2 py-1 font-mono text-xs text-slate-700">insert into public.app_config (key, value) values (&apos;tracker_coming_soon&apos;, &apos;1&apos;) on conflict (key) do nothing;</code>
              </p>
            )}
            {trackerCsMessage && <p className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${trackerCsSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{trackerCsMessage}</p>}
          </AdminSection>

          {/* API keys — one separate box per key (owner, 2026-12-02):
              all tracker API key controls live here in the admin
              dashboard. The Adobe key and the Shutterstock token are
              set once here; every contributor's tracker search uses
              them. Contributors never enter these keys — their panel
              keeps only the Gemini API key box. */}
          <AdminSection id="adobeKey" title="Adobe API key (Admin key)" badge={!trackerKeysLoaded ? null : adobeKey ? "Saved" : "Not set"} open={isSectionOpen("adobeKey")} onToggle={toggleSection}>
            <p className="text-sm text-slate-600">
              Admin key — shared for all contributors&apos; tracker searches. Set it once here — every
              contributor&apos;s Adobe Stock Tracker search runs on this key, server-side. Contributors never enter
              this key; their panel keeps only their own Gemini key. Get it free from the Adobe Developer Console:
              create a project, add the Adobe Stock API, and copy the API key it gives you.
            </p>
            {adobeKey && !adobeKeyEditing ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700">
                  {maskKey(adobeKey)}
                </span>
                <span className="text-sm text-emerald-700">Saved ✓</span>
                <button
                  type="button"
                  onClick={() => {
                    setAdobeKeyInput(adobeKey);
                    setAdobeKeyEditing(true);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={clearAdobeKey}
                  disabled={adobeKeyBusy}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <input
                  type={showAdobeKey ? "text" : "password"}
                  value={adobeKeyInput}
                  onChange={(e) => setAdobeKeyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void saveAdobeKey();
                  }}
                  placeholder="Paste the Adobe API key"
                  aria-label="Adobe API key for the Adobe Stock Tracker"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAdobeKey((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {showAdobeKey ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={saveAdobeKey}
                  disabled={adobeKeyBusy}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {adobeKeyBusy ? "Saving…" : "Save key"}
                </button>
                <a
                  href="https://developer.adobe.com/console"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Get an Adobe API key
                </a>
                {adobeKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdobeKeyEditing(false);
                      setAdobeKeyInput("");
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
            {adobeKeySeedMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The key is not set up yet. Run this one line in the Supabase dashboard (SQL Editor), then reload this page and try again:
                <code className="mt-2 block rounded bg-white px-2 py-1 font-mono text-xs text-slate-700">insert into public.app_config (key, value) values (&apos;adobe_api_key&apos;, &apos;&apos;) on conflict (key) do nothing;</code>
              </p>
            )}
            {adobeKeyMessage && <p className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${adobeKeySeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{adobeKeyMessage}</p>}
          </AdminSection>

          <AdminSection id="shutterstockKey" title="Shutterstock API token (Admin token)" badge={!trackerKeysLoaded ? null : shutterToken ? "Saved" : "Not set"} open={isSectionOpen("shutterstockKey")} onToggle={toggleSection}>
            <p className="text-sm text-slate-600">
              Admin token — shared for all contributors&apos; tracker searches. Set it once here —
              every contributor&apos;s Shutterstock Tracker search runs on this token, server-side. Contributors never
              enter this token; their panel keeps only their own Gemini key. Get it free from your Shutterstock account:
              create an application at shutterstock.com/account/developers/apps, then Generate token
              on the application page and copy the token it shows you.
            </p>
            {shutterToken && !shutterTokenEditing ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700">
                  {maskKey(shutterToken)}
                </span>
                <span className="text-sm text-emerald-700">Saved ✓</span>
                <button
                  type="button"
                  onClick={() => {
                    setShutterTokenInput(shutterToken);
                    setShutterTokenEditing(true);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={clearShutterToken}
                  disabled={shutterTokenBusy}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <input
                  type={showShutterToken ? "text" : "password"}
                  value={shutterTokenInput}
                  onChange={(e) => setShutterTokenInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void saveShutterToken();
                  }}
                  placeholder="Paste the Shutterstock API token"
                  aria-label="Shutterstock API token for the Shutterstock Tracker"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowShutterToken((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {showShutterToken ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={saveShutterToken}
                  disabled={shutterTokenBusy}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {shutterTokenBusy ? "Saving…" : "Save token"}
                </button>
                <a
                  href="https://www.shutterstock.com/account/developers/apps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Get a Shutterstock API token
                </a>
                {shutterToken && (
                  <button
                    type="button"
                    onClick={() => {
                      setShutterTokenEditing(false);
                      setShutterTokenInput("");
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
            {shutterTokenSeedMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The token is not set up yet. Run this one line in the Supabase dashboard (SQL Editor), then reload this page and try again:
                <code className="mt-2 block rounded bg-white px-2 py-1 font-mono text-xs text-slate-700">insert into public.app_config (key, value) values (&apos;shutterstock_api_token&apos;, &apos;&apos;) on conflict (key) do nothing;</code>
              </p>
            )}
            {shutterTokenMessage && <p className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${shutterTokenSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{shutterTokenMessage}</p>}
          </AdminSection>

          {/* Admin Gemini key — the owner's paid Gemini key (owner,
              2026-12-03, key control correction): managed ONLY here in
              the Admin dashboard, never in a contributor dashboard.
              Contributors generate with their own keys first; this key
              steps in once, as a fallback, when a contributor's own
              key fails (owner decision 2026-12-03 ~18:06: FALLBACK).
              That use runs on this key — the owner's Google billing. */}
          <AdminSection id="geminiKey" title="Gemini API key (Admin key — owner's paid key)" badge={!trackerKeysLoaded ? null : geminiKey ? "Saved" : "Not set"} open={isSectionOpen("geminiKey")} onToggle={toggleSection}>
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
            <div className="mt-6 rounded-xl border border-slate-200 bg-bg px-4 py-3">
              <p className="text-sm font-semibold text-navy">Fallback use this month</p>
              <p className="mt-1 text-sm text-slate-600">
                Used: <strong>{fallbackUsage === null ? "—" : fallbackUsage}</strong> /{" "}
                {fallbackCap === null ? FALLBACK_CAP_DEFAULT : fallbackCap} calls
                {fallbackUsage === null && " (usage log not set up yet — run supabase-gemini-fallback.sql)"}
                {fallbackCap !== null && fallbackUsage !== null && fallbackUsage >= fallbackCap && fallbackCap > 0 && (
                  <span className="font-medium text-red-600"> — budget used up, the fallback is refusing calls until next month.</span>
                )}
                {fallbackCap === 0 && (
                  <span className="font-medium text-red-600"> — budget is 0, so the fallback is off.</span>
                )}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label htmlFor="fallback-cap" className="text-sm text-slate-700">
                  Monthly budget (calls):
                </label>
                <input
                  id="fallback-cap"
                  type="number"
                  min={0}
                  step={1}
                  value={fallbackCapInput}
                  onChange={(e) => setFallbackCapInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void saveFallbackCap();
                  }}
                  aria-label="Monthly fallback call budget"
                  className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate placeholder:text-slate-400 focus:border-cyan focus:outline-none"
                />
                <button
                  type="button"
                  onClick={saveFallbackCap}
                  disabled={fallbackCapBusy}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
                >
                  {fallbackCapBusy ? "Saving…" : "Save budget"}
                </button>
              </div>
              {fallbackCapSeedMissing && (
                <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                  The budget is not set up yet. Run supabase-gemini-fallback.sql in the Supabase dashboard (SQL
                  Editor), then reload this page and try again.
                </p>
              )}
              {fallbackCapMessage && (
                <p className={`mt-3 rounded-md px-4 py-3 text-sm font-medium ${fallbackCapSeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{fallbackCapMessage}</p>
              )}
            </div>
            {geminiKeySeedMissing && (
              <p className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
                The key is not set up yet. Run the whole of supabase-admin-gemini-key.sql in the Supabase dashboard
                (SQL Editor) — seed plus the key-privacy policies together — then reload this page and try again. Do
                not run the seed line on its own: until the policies run, anyone could read the key.
              </p>
            )}
            {geminiKeyMessage && <p className={`mt-4 rounded-md px-4 py-3 text-sm font-medium ${geminiKeySeedMissing ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{geminiKeyMessage}</p>}
          </AdminSection>

          <AdminSection id="scripts" title="Script Collection" badge={String(scripts.length)} open={isSectionOpen("scripts")} onToggle={toggleScriptsSection}>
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
          </AdminSection>

          <AdminSection id="contact" title="Contact messages" badge={String(contactMessages.length)} open={isSectionOpen("contact")} onToggle={toggleSection}>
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
          </AdminSection>
        </div>
      </div>
    </section>
  );
}
