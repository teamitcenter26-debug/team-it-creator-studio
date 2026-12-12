import type { SupabaseClient } from "@supabase/supabase-js";
import { OWNER_EMAIL } from "@/lib/site";

/**
 * Notifications (owner, voice call 2026-12-12 ~13:32-13:36):
 *
 *  (a) Student side — paid/own students log in with email +
 *      password; when the owner Send Backs their online OR offline
 *      admission application for a mistake, a notification reaches
 *      that student's account with his correction note, so on
 *      login they understand what was wrong and can fix + resubmit.
 *  (b) Admin side — a notification/message in the admin panel as
 *      soon as a new online/offline application is submitted, so
 *      the owner knows immediately.
 *
 * Storage: public.notifications (supabase-notifications.sql).
 * A notification is addressed by recipient_user_id (the student's
 * linked login account, student_user_id on the application) and/or
 * recipient_email (the application email, lower-cased); RLS lets a
 * signed-in user read/mark-read only rows matching their own auth
 * uid or JWT email. Admin notifications are addressed to the owner
 * email and inserted by database triggers on the two application
 * tables (reliable even for signed-out submissions); student
 * Send Back notifications are inserted by the owner from the
 * admin panel (owner-only insert policy).
 *
 * Matching limits (documented for the owner): both admission forms
 * collect an email, and the online form also creates/links a login
 * account (student_user_id); the offline login link is set when
 * the student sets a password. An old application with NO email
 * and NO linked account has no account to notify — the admin
 * panel says so after Send Back, and the student can still see
 * the correction note in the public status check.
 *
 * Everything here degrades gracefully before
 * supabase-notifications.sql runs: reads return an empty list with
 * `setupMissing: true`, inserts return { ok: false } — nothing
 * crashes, Send Back itself still succeeds.
 */

export type NotificationKind =
  | "application_sent_back"
  | "new_online_application"
  | "new_offline_application"
  | "application_resubmitted";

export type AppNotification = {
  id: string;
  recipient_user_id: string | null;
  recipient_email: string | null;
  kind: NotificationKind | string;
  title_en: string;
  title_bn: string;
  message_en: string | null;
  message_bn: string | null;
  link: string | null;
  application_kind: "online" | "offline" | null;
  application_id: string | null;
  is_read: boolean;
  created_at: string;
};

const NOTIFICATION_COLUMNS =
  "id, recipient_user_id, recipient_email, kind, title_en, title_bn, message_en, message_bn, link, application_kind, application_id, is_read, created_at";

export type NotificationsResult = {
  notifications: AppNotification[];
  /** True when the table does not exist yet (SQL not run). */
  setupMissing: boolean;
};

/**
 * The signed-in user's own notifications, newest first. RLS does
 * the addressing (own uid / own email only), so this is a plain
 * select. Never throws.
 */
export async function getMyNotifications(
  supabase: SupabaseClient,
  limit = 30,
): Promise<NotificationsResult> {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select(NOTIFICATION_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) return { notifications: [], setupMissing: true };
    return { notifications: (data ?? []) as AppNotification[], setupMissing: false };
  } catch {
    return { notifications: [], setupMissing: true };
  }
}

/** Mark one notification read (own rows only, via RLS). */
export async function markNotificationRead(
  supabase: SupabaseClient,
  id: string,
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", id);
    return !error;
  } catch {
    return false;
  }
}

/** Mark all of the signed-in user's unread notifications read. */
export async function markAllNotificationsRead(
  supabase: SupabaseClient,
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("is_read", false);
    return !error;
  } catch {
    return false;
  }
}

export type SendBackNotificationInput = {
  applicationKind: "online" | "offline";
  applicationId: string;
  /** Application email (may be null on old rows). */
  email: string | null;
  /** Linked login account (student_user_id, may be null). */
  studentUserId: string | null;
  /** The owner's correction note (may be empty). */
  note: string;
};

export type SendBackNotificationResult =
  | { ok: true }
  | { ok: false; reason: "no-account" | "failed" };

/**
 * Insert the student's Send Back notification (owner-authenticated;
 * the insert policy is owner-only). Called AFTER the application
 * update succeeds — a failure here never undoes the Send Back, the
 * admin panel just warns. The message carries the correction note
 * verbatim in both languages (the note is the owner's own words)
 * and links to the page where the student fixes + resubmits:
 * online → /admission/apply status area, offline →
 * /offline-admission status area.
 */
export async function insertSendBackNotification(
  supabase: SupabaseClient,
  input: SendBackNotificationInput,
): Promise<SendBackNotificationResult> {
  const email = input.email?.trim().toLowerCase() || null;
  if (!email && !input.studentUserId) return { ok: false, reason: "no-account" };
  const note = input.note.trim();
  const courseEn =
    input.applicationKind === "online"
      ? "Microstock Contributor Training (online admission)"
      : "Computer Basics with Graphics Design + AI Course (offline admission)";
  const courseBn =
    input.applicationKind === "online"
      ? "মাইক্রোস্টক কন্ট্রিবিউটর ট্রেনিং (অনলাইন ভর্তি)"
      : "কম্পিউটার বেসিকস উইথ গ্রাফিক্স ডিজাইন + AI কোর্স (অফলাইন ভর্তি)";
  try {
    const { error } = await supabase.from("notifications").insert({
      recipient_user_id: input.studentUserId,
      recipient_email: email,
      kind: "application_sent_back",
      // Heading confirmed by the owner (2026-12-12 13:52):
      // "আপনার আবেদনে সংশোধন প্রয়োজন" / "Your application needs
      // correction", followed by his correction note + fix link.
      title_en: "Your application needs correction",
      title_bn: "আপনার আবেদনে সংশোধন প্রয়োজন",
      message_en:
        `Your ${courseEn} application needs correction.` +
        (note ? ` Note from Team IT Center: ${note}` : "") +
        " Please open the link below, correct the application and submit it again.",
      message_bn:
        `আপনার ${courseBn} আবেদনে সংশোধন প্রয়োজন।` +
        (note ? ` টিম আইটি সেন্টারের বার্তা: ${note}` : "") +
        " অনুগ্রহ করে নিচের লিংকটি খুলে আবেদনটি ঠিক করে আবার পাঠান।",
      link: input.applicationKind === "online" ? "/admission/apply" : "/offline-admission",
      application_kind: input.applicationKind,
      application_id: input.applicationId,
    });
    if (error) return { ok: false, reason: "failed" };
    return { ok: true };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/** Owner email notifications are addressed to (admin side). */
export const ADMIN_NOTIFICATION_EMAIL = OWNER_EMAIL.toLowerCase();
