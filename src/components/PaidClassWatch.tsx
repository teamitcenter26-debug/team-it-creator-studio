"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase, isSupabaseConfigured, type ClassPayment, type PaidClass, type PaidClassVideo } from "@/lib/supabase/client";
import { BKASH_PERSONAL_NUMBER } from "@/lib/site";
import { youTubeEmbedUrl } from "@/lib/paidClasses";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

type VideoWithUrl = PaidClassVideo & { signedUrl?: string };

/**
 * Paid class watch page — /paid-classes/[id].
 *
 * Manual bKash flow (owner, 2026-12-06 — same as plan payments, no
 * gateway, no webhook, no automatic verification):
 * 1. A signed-in student opens a class. It is LOCKED until approved.
 * 2. They send the class price via bKash Send Money to our personal
 *    bKash number and submit their own bKash number + TrxID.
 * 3. The owner checks the payment in the admin panel and Approves.
 * 4. Only then — for THAT student — the class unlocks and its videos
 *    play here (uploaded files via short-lived signed URLs from the
 *    private Storage bucket; YouTube links as a nocookie embed).
 *
 * Unapproved students never see a video player or a video URL: the
 * videos table itself only returns rows to the owner and to students
 * with an approved grant (RLS in supabase-paid-classes.sql), and this
 * page renders no video markup at all while locked.
 */
export default function PaidClassWatch() {
  const params = useParams();
  const classId = typeof params?.id === "string" ? params.id : "";
  const [cls, setCls] = useState<PaidClass | null | undefined>(undefined);
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [granted, setGranted] = useState(false);
  const [videos, setVideos] = useState<VideoWithUrl[] | null>(null);
  const [setupMissing, setSetupMissing] = useState(false);
  const [pendingPayment, setPendingPayment] = useState<ClassPayment | null>(null);
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<ClassPayment | null>(null);
  const [showPayForm, setShowPayForm] = useState(false);

  const loadVideos = useCallback(async (supabase: NonNullable<ReturnType<typeof getSupabase>>) => {
    const { data, error } = await supabase
      .from("paid_class_videos")
      .select("id, class_id, kind, title, storage_path, youtube_video_id, description, sort_order, created_at")
      .eq("class_id", classId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error || !data) {
      setVideos([]);
      return;
    }
    const rows = data as PaidClassVideo[];
    // Uploaded files play from short-lived signed URLs (1 hour).
    const withUrls: VideoWithUrl[] = await Promise.all(
      rows.map(async (v) => {
        if (v.kind !== "upload" || !v.storage_path) return v;
        const { data: signed } = await supabase.storage
          .from("paid-class-videos")
          .createSignedUrl(v.storage_path, 3600);
        return { ...v, signedUrl: signed?.signedUrl };
      }),
    );
    setVideos(withUrls);
  }, [classId]);

  useEffect(() => {
    if (!classId) return;
    const supabase = getSupabase();
    if (!supabase) {
      setAuthChecked(true);
      return;
    }
    supabase
      .from("paid_classes")
      .select("id, title, description, price_bdt, video_count, created_at")
      .eq("id", classId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          if (isMissingTableError(error.message)) setSetupMissing(true);
          setCls(null);
          return;
        }
        setCls((data as PaidClass | null) || null);
      });
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user;
      if (!u) {
        setAuthChecked(true);
        return;
      }
      setUser({ id: u.id, email: u.email || "" });
      // Approved grant for this student + this class?
      const { data: grant } = await supabase
        .from("class_access")
        .select("id")
        .eq("user_id", u.id)
        .eq("class_id", classId)
        .maybeSingle();
      if (grant) {
        setGranted(true);
        await loadVideos(supabase);
      } else {
        // Already submitted a payment for this class?
        const { data: rows } = await supabase
          .from("class_payments")
          .select("id, user_id, class_id, email, amount_bdt, sender_bkash_number, trx_id, status, created_at, reviewed_at")
          .eq("user_id", u.id)
          .eq("class_id", classId)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1);
        if (rows && rows.length > 0) setPendingPayment(rows[0] as ClassPayment);
      }
      setAuthChecked(true);
    });
  }, [classId, loadVideos]);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(BKASH_PERSONAL_NUMBER);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = BKASH_PERSONAL_NUMBER;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const supabase = getSupabase();
    if (!supabase || !user || !cls) return;
    const sender = senderNumber.replace(/[\s-]/g, "");
    if (!/^01[3-9]\d{8}$/.test(sender)) {
      setError("Enter your 11-digit bKash number, for example 017XXXXXXXX.");
      return;
    }
    const trx = trxId.trim();
    if (trx.length < 6) {
      setError("Enter your bKash Transaction ID (TrxID) from the payment message.");
      return;
    }
    setBusy(true);
    const { data, error: insertError } = await supabase
      .from("class_payments")
      .insert({
        user_id: user.id,
        class_id: cls.id,
        email: user.email,
        amount_bdt: cls.price_bdt,
        sender_bkash_number: sender,
        trx_id: trx,
        status: "pending",
      })
      .select("id, user_id, class_id, email, amount_bdt, sender_bkash_number, trx_id, status, created_at, reviewed_at")
      .single();
    setBusy(false);
    if (insertError) {
      if (isMissingTableError(insertError.message)) {
        setSetupMissing(true);
        return;
      }
      setError(insertError.message);
      return;
    }
    setSubmitted(data as ClassPayment);
    setPendingPayment(data as ClassPayment);
    setShowPayForm(false);
  };

  if (cls === undefined || !authChecked) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">Loading…</p>
      </section>
    );
  }

  if (cls === null) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow="Paid Class" title="Class not found" description="This class does not exist, or paid classes are not set up yet." />
          <Link href="/paid-classes" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">See all paid classes →</Link>
        </div>
      </section>
    );
  }

  if (setupMissing) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <SectionHeading align="left" eyebrow="Paid Class" title={cls.title} description="Paid classes are not set up yet — please check back soon." />
        </div>
      </section>
    );
  }

  const returnUrl = `/paid-classes/${cls.id}`;

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <SectionHeading
          align="left"
          eyebrow="Paid Class"
          title={cls.title}
          description={cls.description || "Video classes from Team IT Center — watch online from home."}
        />
        <p className="mt-4 text-sm text-slate-600">
          Price: <strong className="text-navy">৳{cls.price_bdt.toLocaleString("en-US")}</strong> · {cls.video_count} video{cls.video_count === 1 ? "" : "s"} ·{" "}
          {granted ? (
            <span className="font-semibold text-green-700">Unlocked ✓</span>
          ) : (
            <span className="font-semibold text-slate-700">🔒 Locked</span>
          )}
        </p>

        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Paid classes are still being set up — please try again very soon.</p>
        )}

        {granted ? (
          <div className="mt-8 space-y-8">
            {videos === null ? (
              <p className="text-sm text-slate-600">Loading videos…</p>
            ) : videos.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No videos in this class yet — the owner is still adding them.</p>
            ) : (
              videos.map((v) => (
                <article key={v.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="aspect-video w-full bg-slate-900">
                    {v.kind === "youtube" && v.youtube_video_id ? (
                      <iframe
                        src={youTubeEmbedUrl(v.youtube_video_id)}
                        title={v.title || "Class video"}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : v.signedUrl ? (
                      <video controls preload="metadata" src={v.signedUrl} className="h-full w-full" />
                    ) : (
                      <p className="flex h-full items-center justify-center px-4 text-center text-sm text-white/80">
                        This video could not be loaded right now — please reload the page.
                      </p>
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="font-semibold text-navy">{v.title || "Class video"}</h3>
                    {v.description ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{v.description}</p> : null}
                  </div>
                </article>
              ))
            )}
          </div>
        ) : !user ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">This class is locked 🔒</p>
            <p className="mt-2 text-sm text-slate-600">
              Pay ৳{cls.price_bdt.toLocaleString("en-US")} with bKash and the owner will unlock it for you after approval.
              You need an account first so the payment links to you.
            </p>
            <Link href={`/signup?next=${encodeURIComponent(returnUrl)}`} className="mt-4 block rounded-lg bg-navy px-5 py-3 text-center text-sm font-semibold text-white hover:bg-navyDark">Create an account →</Link>
            <Link href={`/login?next=${encodeURIComponent(returnUrl)}`} className="mt-3 block rounded-lg border border-navy px-5 py-3 text-center text-sm font-semibold text-navy hover:bg-bg">Log in →</Link>
          </div>
        ) : pendingPayment && !showPayForm ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">Payment already submitted</p>
            <p className="mt-2 text-sm text-slate-600">
              You already have a pending payment for this class (৳{pendingPayment.amount_bdt.toLocaleString("en-US")},
              TrxID {pendingPayment.trx_id}, sent from {pendingPayment.sender_bkash_number}).
              The owner is checking it — the class will unlock here after approval.
            </p>
            <button type="button" onClick={() => setShowPayForm(true)} className="mt-4 text-sm font-semibold text-cyan-dark hover:underline">
              I sent a different payment — submit again
            </button>
          </div>
        ) : submitted && !showPayForm ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-navy">Payment submitted ✓</p>
            <p className="mt-2 text-sm text-slate-600">
              We received your payment for {cls.title} (৳{submitted.amount_bdt.toLocaleString("en-US")}, TrxID {submitted.trx_id}).
              The owner will check it — the class unlocks here after approval.
            </p>
            <Link href="/paid-classes" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Back to paid classes →</Link>
          </div>
        ) : (
          <>
            <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm font-semibold text-navy">This class is locked 🔒</p>
              <p className="mt-2 text-sm text-slate-600">Send this amount via bKash <strong className="text-navy">Send Money</strong> to:</p>
              <p className="mt-2 text-2xl font-bold tracking-wide text-navy">{BKASH_PERSONAL_NUMBER}</p>
              <button type="button" onClick={copyNumber} className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">
                {copied ? "Copied ✓" : "Copy number"}
              </button>
              <p className="mt-4 text-sm text-slate-600">
                Amount: <strong className="text-navy">৳{cls.price_bdt.toLocaleString("en-US")}</strong> · Class: <strong className="text-navy">{cls.title}</strong>
              </p>
              <p className="mt-2 text-sm text-slate-600">Signed in as <strong className="text-navy">{user.email}</strong> — the payment will be linked to this account.</p>
            </div>
            <form onSubmit={submitPayment} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <label className="block text-sm font-semibold text-navy" htmlFor="class-pay-sender">Your bKash number</label>
              <input id="class-pay-sender" type="tel" required value={senderNumber} onChange={(e) => setSenderNumber(e.target.value)} placeholder="01XXXXXXXXX — the number you sent from" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
              <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="class-pay-trxid">bKash Transaction ID (TrxID)</label>
              <input id="class-pay-trxid" type="text" required value={trxId} onChange={(e) => setTrxId(e.target.value)} placeholder="From your bKash payment message" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" />
              {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
              {setupMissing && (
                <p className="mt-4 rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">
                  Class payments are not set up yet. Please try again soon — your money is safe, nothing was recorded.
                </p>
              )}
              <button type="submit" disabled={busy} className="mt-6 w-full rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
                {busy ? "Submitting…" : "Submit payment"}
              </button>
              <p className="mt-3 text-center text-xs text-slate-500">The owner checks every payment by hand. The class unlocks after approval.</p>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
