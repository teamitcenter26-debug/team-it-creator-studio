"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { loadSupabase } from "@/lib/supabase/lazy";
import { useLanguage } from "@/lib/language";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/lib/notifications";

/**
 * Notification UI (owner, voice call 2026-12-12 ~13:32-13:36):
 *  * NotificationBell — header bell with unread badge for
 *    signed-in users; the dropdown lists their notifications
 *    (e.g. "your application was sent back" with the owner's
 *    correction note) and each one links to where they fix it.
 *  * NotificationPanel — the same list as a dashboard block, so a
 *    student sees the message right on login.
 *  * AdminNotificationsPanel — presentational list for the admin
 *    Overview (new online/offline applications); the admin page
 *    owns the state so the sidebar badges stay in sync.
 *
 * Before supabase-notifications.sql runs, reads come back empty
 * with setupMissing — the bell/panel simply show nothing (the
 * admin panel shows the setup note instead). Nothing crashes.
 */

function useMyNotifications() {
  const [signedIn, setSignedIn] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [setupMissing, setSetupMissing] = useState(false);

  const refresh = useCallback(async () => {
    const supabase = await loadSupabase();
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) {
      setSignedIn(false);
      setNotifications([]);
      return;
    }
    setSignedIn(true);
    const result = await getMyNotifications(supabase);
    setNotifications(result.notifications);
    setSetupMissing(result.setupMissing);
  }, []);

  useEffect(() => {
    void refresh();
    let unsubscribe: (() => void) | undefined;
    void loadSupabase().then((supabase) => {
      if (!supabase) return;
      const { data: listener } = supabase.auth.onAuthStateChange(() => {
        void refresh();
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    });
    // A Send Back / new application can land while the page is
    // open — re-check once a minute (one small select).
    const timer = setInterval(() => void refresh(), 60000);
    return () => {
      unsubscribe?.();
      clearInterval(timer);
    };
  }, [refresh]);

  const markRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    const supabase = await loadSupabase();
    if (supabase) await markNotificationRead(supabase, id);
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const supabase = await loadSupabase();
    if (supabase) await markAllNotificationsRead(supabase);
  }, []);

  return { signedIn, notifications, setupMissing, markRead, markAllRead };
}

function NotificationItem({
  n,
  onOpen,
}: {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
}) {
  const { t, lang } = useLanguage();
  const title = lang === "bn" ? n.title_bn : n.title_en;
  const message = lang === "bn" ? n.message_bn : n.message_en;
  const when = new Date(n.created_at).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const body = (
    <>
      <span className="flex items-start gap-2">
        {!n.is_read && (
          <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-orange-500" />
        )}
        <span className={`text-sm ${n.is_read ? "font-medium text-slate-600" : "font-bold text-navy"}`}>
          {title}
        </span>
      </span>
      {message && <span className="mt-1 block text-sm leading-relaxed text-slate-600">{message}</span>}
      <span className="mt-1 block text-xs text-slate-400">
        {when}
        {n.link ? ` · ${t("notifications.open")} →` : ""}
      </span>
    </>
  );
  const className = `block w-full rounded-lg border px-4 py-3 text-left ${
    n.is_read ? "border-slate-200 bg-white" : "border-orange-200 bg-orange-50"
  }`;
  if (n.link) {
    return (
      <Link href={n.link} onClick={() => onOpen(n)} className={`${className} hover:border-cyan`}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => onOpen(n)} className={className}>
      {body}
    </button>
  );
}

function NotificationList({
  notifications,
  onOpen,
}: {
  notifications: AppNotification[];
  onOpen: (n: AppNotification) => void;
}) {
  const { t } = useLanguage();
  if (notifications.length === 0) {
    return <p className="text-sm text-slate-500">{t("notifications.empty")}</p>;
  }
  return (
    <ul className="space-y-2">
      {notifications.map((n) => (
        <li key={n.id}>
          <NotificationItem n={n} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

/** Header bell with unread badge (signed-in users only). */
export function NotificationBell() {
  const { t } = useLanguage();
  const { signedIn, notifications, markRead, markAllRead } = useMyNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const unread = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!signedIn) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t("notifications.bellLabel")}
        title={t("notifications.bellLabel")}
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700 hover:bg-bg hover:text-navy"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1 text-[11px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <p className="text-sm font-bold text-navy">
              {t("notifications.title")}
              {unread > 0 ? ` · ${t("notifications.unread", { count: unread })}` : ""}
            </p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="shrink-0 text-xs font-semibold text-cyan-dark hover:underline"
              >
                {t("notifications.markAllRead")}
              </button>
            )}
          </div>
          <NotificationList
            notifications={notifications}
            onOpen={(n) => {
              void markRead(n.id);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Dashboard notification block — shown only when the signed-in
 * user actually has notifications, so a student who was sent back
 * sees the message (with the correction note + fix link) right on
 * login, and everyone else's dashboard is unchanged.
 */
export function NotificationPanel({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  const { signedIn, notifications, markRead, markAllRead } = useMyNotifications();
  if (!signedIn || notifications.length === 0) return null;
  const unread = notifications.filter((n) => !n.is_read).length;
  return (
    <div className={`rounded-xl border border-orange-200 bg-white p-5 shadow-sm ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-navy">
          {t("notifications.title")}
          {unread > 0 ? ` · ${t("notifications.unread", { count: unread })}` : ""}
        </h2>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="text-xs font-semibold text-cyan-dark hover:underline"
          >
            {t("notifications.markAllRead")}
          </button>
        )}
      </div>
      <div className="mt-3">
        <NotificationList notifications={notifications} onOpen={(n) => void markRead(n.id)} />
      </div>
    </div>
  );
}

/**
 * Admin Overview notification block (presentational — the admin
 * page loads the owner's notifications and passes them in, so the
 * sidebar admission badges use the same state). Clicking one
 * opens the relevant admission tab.
 */
export function AdminNotificationsPanel({
  notifications,
  setupMissing,
  onOpen,
  onMarkAllRead,
}: {
  notifications: AppNotification[];
  setupMissing: boolean;
  onOpen: (n: AppNotification) => void;
  onMarkAllRead: () => void;
}) {
  const { t } = useLanguage();
  const unread = notifications.filter((n) => !n.is_read).length;
  return (
    <div className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-navy">
          {t("admin.notifications.title")}
          {unread > 0 ? ` · ${t("admin.notifications.unread", { count: unread })}` : ""}
        </h3>
        {unread > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="text-xs font-semibold text-cyan-dark hover:underline"
          >
            {t("admin.notifications.markAllRead")}
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-slate-600">{t("admin.notifications.desc")}</p>
      {setupMissing ? (
        <p className="mt-3 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
          {t("admin.notifications.setupNeeded")}
        </p>
      ) : notifications.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">{t("admin.notifications.empty")}</p>
      ) : (
        <div className="mt-3">
          <NotificationList notifications={notifications} onOpen={onOpen} />
        </div>
      )}
    </div>
  );
}
