/**
 * Sync admission Google Form responses into public.admission_applications.
 *
 * Owner (2026-12-06 ~12:42): when a student submits the Microstock
 * Contributor Training admission Google Form, ALL their information must
 * appear in the admin panel's "ভর্তি / Admission" section, where the owner
 * approves or rejects it. This script is the bridge between the form and
 * the table — it does NOT send email or notifications and changes nothing
 * on the form itself.
 *
 * How it runs (no cron is set up — run it by hand when the owner asks, or
 * schedule it only with his separate approval):
 *   npx tsc scripts/sync-admission-responses.ts --module commonjs --target es2022 \
 *     --moduleResolution node --esModuleInterop --lib es2022,dom --skipLibCheck \
 *     --outDir /tmp/admission-sync
 *   SUPABASE_URL=https://zytrenbezdmaexwvnnzp.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY='<service-role key>' \
 *     node /tmp/admission-sync/sync-admission-responses.js [--dry-run]
 *
 * What it needs (report these for the owner's separate approval):
 *   1. supabase-admission-applications.sql RUN in the Supabase dashboard
 *      (SQL Editor) — the table must exist first; without it the script
 *      refuses to insert anything.
 *   2. The Google Forms connection (teamitcenter26@gmail.com) — the script
 *      reads responses through Muse's connected Google Forms CLI
 *      (`hatch_gws_cli forms ...`), the same connection used to verify the
 *      form on 2026-12-06. No Google credential is stored in this script.
 *   3. SUPABASE_SERVICE_ROLE_KEY — the Supabase service-role key, passed
 *      as an environment variable at run time. It is never written to a
 *      file and never committed. Only the service role may INSERT rows
 *      (there is deliberately no insert policy for anon/authenticated).
 *
 * Behaviour: lists every response (following nextPageToken), maps answers
 * by question ID, and inserts only the responses not already in the table
 * (matched on google_response_id — re-runs are safe, already-synced rows
 * are never touched, so an Approve/Reject decision is never overwritten).
 * --dry-run prints what would be inserted and writes nothing.
 */
import { execFileSync } from "child_process";
import { createClient } from "@supabase/supabase-js";

const FORM_ID = "1PIePZJDh4NwI555_KS_JdIoqP7q2fSxwdObqMBlRwXs";
const GWS_CLI = "/opt/hatch/bin/hatch_gws_cli";

/**
 * Question IDs from the live form (read 2026-12-06, revision 00000005).
 * Titles are matched as a fallback if Google ever re-issues an ID.
 */
const QUESTION_BY_ID: Record<string, "name" | "mobile" | "email" | "district" | "device" | "payment_method" | "sender_number" | "trx_id" | "confirmed"> = {
  "54d87eac": "name", // আপনার পূর্ণ নাম
  "7370e37f": "mobile", // মোবাইল নম্বর
  "41137793": "email", // ইমেইল ঠিকানা (ঐচ্ছিক)
  "196ea21a": "district", // আপনার জেলা
  "72561f61": "device", // আপনার কি কম্পিউটার অথবা ল্যাপটপ আছে?
  "2e030c99": "payment_method", // পেমেন্ট মাধ্যম
  "53be7c14": "sender_number", // যে নম্বর থেকে টাকা পাঠিয়েছেন
  "144695da": "trx_id", // Transaction ID (TrxID)
  "31fc3280": "confirmed", // ৩. ভর্তি নিশ্চিতকরণ (checkbox)
};

type FormAnswer = { textAnswers?: { answers?: { value?: string }[] } };
type FormResponse = {
  responseId?: string;
  createTime?: string;
  answers?: Record<string, FormAnswer>;
};

function gwsJson(args: string[]): unknown {
  const out = execFileSync(GWS_CLI, args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
  return JSON.parse(out);
}

function answerText(answer: FormAnswer | undefined): string {
  const values = (answer?.textAnswers?.answers ?? [])
    .map((a) => (a.value ?? "").trim())
    .filter((v) => v.length > 0);
  return values.join(", ");
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const supabaseUrl = process.env.SUPABASE_URL ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!dryRun && (!supabaseUrl || !serviceRoleKey)) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (see the header of this script).");
  }

  // 1. Read the form structure first — maps question IDs to titles, so an
  //    answer can still be placed if a question ID ever changes.
  const form = gwsJson(["forms", "forms", "get", "--params", JSON.stringify({ formId: FORM_ID })]) as {
    items?: { title?: string; questionItem?: { question?: { questionId?: string } } }[];
  };
  const titleById: Record<string, string> = {};
  for (const item of form.items ?? []) {
    const qid = item.questionItem?.question?.questionId;
    if (qid && item.title) titleById[qid] = item.title;
  }
  const fieldByTitle = (title: string): keyof typeof QUESTION_BY_ID | null => {
    if (/পূর্ণ নাম|full name/i.test(title)) return "name";
    if (/মোবাইল|mobile|phone/i.test(title)) return "mobile";
    if (/ইমেইল|email/i.test(title)) return "email";
    if (/জেলা|district/i.test(title)) return "district";
    if (/কম্পিউটার|ল্যাপটপ|device/i.test(title)) return "device";
    if (/পেমেন্ট মাধ্যম|payment method/i.test(title)) return "payment_method";
    if (/যে নম্বর থেকে টাকা পাঠিয়েছেন|sender/i.test(title)) return "sender_number";
    if (/trx|transaction id/i.test(title)) return "trx_id";
    if (/নিশ্চিতকরণ|confirm/i.test(title)) return "confirmed";
    return null;
  };

  // 2. List every response, following pagination.
  const responses: FormResponse[] = [];
  let pageToken: string | undefined;
  do {
    const params: Record<string, unknown> = { formId: FORM_ID, pageSize: 100 };
    if (pageToken) params.pageToken = pageToken;
    const page = gwsJson(["forms", "forms", "responses", "list", "--params", JSON.stringify(params)]) as {
      responses?: FormResponse[];
      nextPageToken?: string;
    };
    responses.push(...(page.responses ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);

  // 3. Map each response to a table row. A response missing a required
  //    field is skipped and reported, never inserted half-filled.
  const required = ["name", "mobile", "district", "device", "payment_method", "sender_number", "trx_id"] as const;
  const rows: Record<string, unknown>[] = [];
  const skipped: string[] = [];
  for (const r of responses) {
    if (!r.responseId) {
      skipped.push("(no responseId)");
      continue;
    }
    const values: Record<string, string> = {};
    let confirmed = false;
    for (const [qid, answer] of Object.entries(r.answers ?? {})) {
      const field = QUESTION_BY_ID[qid] ?? (titleById[qid] ? fieldByTitle(titleById[qid]) : null);
      if (!field) continue;
      if (field === "confirmed") {
        confirmed = answerText(answer).length > 0;
      } else {
        values[field] = answerText(answer);
      }
    }
    const missing = required.filter((f) => !values[f]);
    if (missing.length > 0) {
      skipped.push(`${r.responseId} (missing: ${missing.join(", ")})`);
      continue;
    }
    rows.push({
      google_response_id: r.responseId,
      name: values.name,
      mobile: values.mobile,
      email: values.email || null,
      district: values.district,
      device: values.device,
      payment_method: values.payment_method,
      sender_number: values.sender_number,
      trx_id: values.trx_id,
      confirmed,
      submitted_at: r.createTime ?? new Date().toISOString(),
    });
  }

  console.log(`Form responses: ${responses.length} listed, ${rows.length} mappable, ${skipped.length} skipped.`);
  for (const s of skipped) console.log(`  skipped: ${s}`);

  if (dryRun) {
    console.log(`Dry run — would insert ${rows.length} row(s) (minus any already synced):`);
    for (const row of rows) console.log(`  ${String(row.google_response_id)} — ${String(row.name)} (${String(row.mobile)})`);
    return;
  }

  // 4. Insert only the responses not already in the table.
  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { data: existing, error: existingError } = await supabase
    .from("admission_applications")
    .select("google_response_id");
  if (existingError) {
    throw new Error(
      `Could not read admission_applications (${existingError.message}). ` +
        `Run supabase-admission-applications.sql in the Supabase dashboard (SQL Editor) first.`,
    );
  }
  const seen = new Set((existing ?? []).map((r) => r.google_response_id as string));
  const fresh = rows.filter((row) => !seen.has(String(row.google_response_id)));
  console.log(`Already synced: ${rows.length - fresh.length}. New to insert: ${fresh.length}.`);
  if (fresh.length === 0) return;
  const { error: insertError } = await supabase.from("admission_applications").insert(fresh);
  if (insertError) throw new Error(`Insert failed: ${insertError.message}`);
  console.log(`Inserted ${fresh.length} application(s). They now appear in /admin → ভর্তি / Admission.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
