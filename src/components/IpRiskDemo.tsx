"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import IpRiskBadge, { type IpRiskLevel } from "./IpRiskBadge";
import { GeminiKeyModal, useActiveProvider, useGeminiKey, useMistralKey } from "./StudioControls";
import { callGeminiWithPool, prepareForApi, ACCEPTED_TYPES } from "@/lib/gemini";
import { maskKeyLast4, readKeyPool } from "@/lib/apiKeyStore";
import { callOpenAiWithRetry, clearOpenAiKey, readOpenAiKey, saveOpenAiKey } from "@/lib/openai";
import { reconcileIpResults, scanIpText, type GeminiIpCheck, type IpScanResult } from "@/lib/ipScan";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";

/**
 * IP Risk Checker — two ways to check, both in your browser:
 * 1. A local scan against a built-in list of well-known brands, logos
 *    and protected characters — works with no key at all.
 * 2. "Check with Gemini" / "Check with ChatGPT" — sends your pasted
 *    title/keywords to Gemini 3.8 Flash or ChatGPT (gpt-4o-mini) with
 *    YOUR OWN key (the same shared Gemini key pool the Metadata studio
 *    and Video Studio use, or your own OpenAI key saved in this
 *    browser) and asks it to flag trademarked brands, organisation
 *    emblems, flags, protected characters and other IP risks. No image
 *    is sent, only your words. The contributor uses whichever key
 *    they have — Gemini (free) or ChatGPT (needs OpenAI API credits).
 * 3. Image upload — the file name is scanned locally at once, and
 *    with a saved key the AI looks at the image itself (vision) and
 *    flags visible brands, logos, emblems, flags, characters and
 *    people. The image is sent to the AI only for that check, from
 *    your browser, with your own key.
 *
 * The local scan is word-boundary-aware (see src/lib/ipScan.ts): it no
 * longer flags "pineapple" for "apple" or "flagship" for "flag", and a
 * brand word used only as a style hint ("nike style") is YELLOW, not
 * RED. Each check surface (pasted words / uploaded image) shows ONE
 * unified verdict — the local scan and the Gemini check are reconciled,
 * and when they disagree the verdict is YELLOW with a manual-review
 * note, never two conflicting badges.
 *
 * PAID ONLY (owner, 2026-11-30): this checker is on paid plans only.
 * Free-plan users see a locked notice instead of the checker UI
 * (the "Important" disclaimer below it stays visible). The owner
 * account is exempt — his own profile plan is 'Free', but he must
 * be able to use his own checker. The Metadata Generator itself
 * stays free (10/day); only this section is gated.
 */
const GEMINI_IP_PROMPT = (text: string) =>
  `You check stock-photo titles and keywords for intellectual-property risk. Flag anything that could be a trademarked brand, a famous logo, an international-organisation emblem (WHO, United Nations, Red Cross, Red Crescent), a government or national emblem, a national flag, a protected fictional character, a celebrity, or another protected work. Also flag words that only hint at a brand or character (for example "nike style").

Title and keywords to check:
"${text}"

Reply in exactly this format, nothing else:
LEVEL: GREEN or YELLOW or RED
TERMS: comma-separated risky words, or "none"
REASON: one short sentence explaining the level

Use RED when a clear protected brand, logo, emblem, flag, character or celebrity is present. Use YELLOW when something is only unclear or a hint. Use GREEN when nothing risky is present.`;

const GEMINI_IMAGE_IP_PROMPT = `Look at this image and check it for intellectual-property risk for Adobe Stock. List anything you can actually see: trademarked brand names or logos, organisation emblems (WHO, United Nations, Red Cross, Red Crescent), government or national emblems, national flags, protected fictional characters, celebrities or recognisable people, and any other protected work. Also flag anything that only hints at a brand or character.

Reply in exactly this format, nothing else:
LEVEL: GREEN or YELLOW or RED
TERMS: comma-separated risky things you saw, or "none"
REASON: one short sentence explaining the level

Use RED when a clear protected brand, logo, emblem, flag, character or celebrity is visible. Use YELLOW when something is only unclear or a hint. Use GREEN when nothing risky is visible.`;

/** Reads LEVEL / TERMS / REASON out of an AI reply (Gemini or ChatGPT — the format is the same for both). Returns null when the reply does not follow the format. */
function parseAiIpReply(reply: string): { level: IpRiskLevel; terms: string[]; reason: string } | null {
  const levelMatch = reply.match(/LEVEL\s*:\s*(GREEN|YELLOW|RED)/i);
  if (!levelMatch) return null;
  const level = levelMatch[1]!.toLowerCase() as IpRiskLevel;
  const termsMatch = reply.match(/TERMS\s*:\s*([^\n]*)/i);
  const terms = (termsMatch?.[1] ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t && t.toLowerCase() !== "none");
  const reasonMatch = reply.match(/REASON\s*:\s*([\s\S]*)/i);
  const reason = (reasonMatch?.[1] ?? "")
    .trim()
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)[0] ?? "";
  return { level, terms, reason };
}

export default function IpRiskDemo() {
  const gemini = useGeminiKey();
  // The key modal is shared with the studios: it needs the Mistral
  // pool and the provider selector too. The checker itself stays
  // Gemini-only (its button says 'Check with Gemini') — no Mistral
  // change here.
  const mistral = useMistralKey();
  const { provider, setProvider } = useActiveProvider();
  const [text, setText] = useState("");
  /** Local scan of the pasted words (word-boundary-aware — see ipScan.ts). */
  const [textScan, setTextScan] = useState<IpScanResult | null>(null);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  // Two AI keys (owner, voice call 2026-12-06): the contributor uses
  // whichever key they have — their Gemini key (their Google/Gmail
  // account key, free, in the shared pool) or their ChatGPT key
  // (OpenAI, saved in this browser only). The local scan works with
  // no key at all.
  const [openAiKey, setOpenAiKey] = useState<string | null>(null);
  const [openAiDialogOpen, setOpenAiDialogOpen] = useState(false);
  const [openAiKeyInput, setOpenAiKeyInput] = useState("");
  const [openAiKeyError, setOpenAiKeyError] = useState("");
  useEffect(() => {
    setOpenAiKey(readOpenAiKey());
  }, []);
  /** Which AI answered the last check — "Gemini" or "ChatGPT". */
  const [aiProvider, setAiProvider] = useState<"Gemini" | "ChatGPT" | null>(null);
  const [checkingAi, setCheckingAi] = useState(false);
  const [aiLevel, setAiLevel] = useState<IpRiskLevel | null>(null);
  const [aiTerms, setAiTerms] = useState<string[]>([]);
  const [aiReason, setAiReason] = useState("");
  const [aiUsed, setAiUsed] = useState("");
  const [aiError, setAiError] = useState("");
  // ---- Image upload (owner, 2026-11-30): upload an image and its IP
  // risks appear automatically — local filename scan at once, plus an
  // AI vision look at the image itself when a key is saved. ----
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [imageName, setImageName] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  /** Local scan of the uploaded file name. */
  const [imageScan, setImageScan] = useState<IpScanResult | null>(null);
  const [imageChecking, setImageChecking] = useState(false);
  const [imageAiProvider, setImageAiProvider] = useState<"Gemini" | "ChatGPT" | null>(null);
  const [imageAiLevel, setImageAiLevel] = useState<IpRiskLevel | null>(null);
  const [imageAiTerms, setImageAiTerms] = useState<string[]>([]);
  const [imageAiReason, setImageAiReason] = useState("");
  const [imageAiError, setImageAiError] = useState("");

  /** The image check follows the provider the contributor last used
      for a text check; otherwise Gemini when a Gemini key is saved,
      else ChatGPT when a ChatGPT key is saved, else none. */
  const pickImageProvider = (): "gemini" | "openai" | null => {
    if (aiProvider === "Gemini" && gemini.keySaved) return "gemini";
    if (aiProvider === "ChatGPT" && openAiKey) return "openai";
    if (gemini.keySaved) return "gemini";
    if (openAiKey) return "openai";
    return null;
  };

  // Paid-only gate (owner, 2026-11-30): null = plan still loading,
  // true = paid plan (or the owner), false = Free plan. While the
  // plan is loading nothing interactive renders; Free users get the
  // locked notice below instead of the checker UI.
  const [paid, setPaid] = useState<boolean | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setPaid(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user ?? null;
      if (!user) {
        if (!cancelled) setPaid(false);
        return;
      }
      const owner =
        !!user.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
      // Effective plan (owner, 2026-11-30): a paid plan past its
      // plan_expires_at reads as 'Free' — the checker locks for it.
      const profile = await readPlanColumns(supabase, user.id);
      if (cancelled) return;
      const effective = profile ? getEffectivePlan(profile) : "";
      setPaid(owner || (profile?.plan_active === true && effective !== "" && effective !== "Free"));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Runs automatically right after an image is picked: local scan of
      the file name, then an AI vision scan of the image itself. */
  const onImageFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type as (typeof ACCEPTED_TYPES)[number])) {
      setImageAiError("Please upload a JPG, PNG or WebP image.");
      return;
    }
    setImageAiError("");
    setImageAiProvider(null);
    setImageAiLevel(null);
    setImageAiTerms([]);
    setImageAiReason("");
    setImageName(file.name);
    // Local scan: the file name itself often carries the brand/character.
    setImageScan(scanIpText(file.name));
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Could not read this image."));
      reader.readAsDataURL(file);
    }).catch(() => "");
    if (!dataUrl) {
      setImageAiError("Could not read this image. Try a JPG, PNG or WebP file.");
      return;
    }
    setImageDataUrl(dataUrl);
    // AI vision look — uses whichever key the contributor last used
    // (Gemini or ChatGPT); without a key, only the local file-name
    // scan above applies.
    const provider = pickImageProvider();
    if (!provider) return;
    setImageChecking(true);
    try {
      const apiImage = await prepareForApi(dataUrl);
      let reply: string;
      if (provider === "gemini") {
        const pool = readKeyPool("gemini");
        const result = await callGeminiWithPool(pool.keys, pool.activeId, GEMINI_IMAGE_IP_PROMPT, apiImage);
        reply = result.text;
      } else {
        const result = await callOpenAiWithRetry(readOpenAiKey()!, GEMINI_IMAGE_IP_PROMPT, apiImage);
        reply = result.text;
      }
      const parsed = parseAiIpReply(reply);
      if (!parsed) {
        setImageAiError(`${provider === "gemini" ? "Gemini" : "ChatGPT"}'s reply could not be read. Try the image again.`);
        return;
      }
      setImageAiProvider(provider === "gemini" ? "Gemini" : "ChatGPT");
      setImageAiLevel(parsed.level);
      setImageAiTerms(parsed.terms);
      setImageAiReason(parsed.reason);
    } catch (e) {
      setImageAiError(e instanceof Error ? e.message : "The AI check could not be reached. Try again.");
    } finally {
      setImageChecking(false);
    }
  };

  /** Delete the uploaded image and its results, so another image can be uploaded (owner, 2026-11-30). */
  const clearImage = () => {
    setImageName("");
    setImageDataUrl("");
    setImageScan(null);
    setImageChecking(false);
    setImageAiProvider(null);
    setImageAiLevel(null);
    setImageAiTerms([]);
    setImageAiReason("");
    setImageAiError("");
  };

  const check = () => {
    setTextScan(scanIpText(text));
  };

  /** One text check with the chosen AI. The prompt and the reply
      format are the same for both — only the key and the API differ. */
  const checkWithAi = async (provider: "gemini" | "openai") => {
    if (provider === "gemini") {
      // Read the pool fresh through apiKeyStore (single source of
      // truth) — the contributor may have added a key in the
      // Dashboard API Key Settings without this checker re-mounting.
      const pool = readKeyPool("gemini");
      if (pool.keys.length === 0) {
        setKeyModalOpen(true);
        return;
      }
      setCheckingAi(true);
      setAiError("");
      setAiLevel(null);
      setAiProvider("Gemini");
      try {
        const result = await callGeminiWithPool(pool.keys, pool.activeId, GEMINI_IP_PROMPT(text), null);
        const parsed = parseAiIpReply(result.text);
        if (!parsed) {
          setAiError("Gemini's reply could not be read. Try again.");
          return;
        }
        setAiLevel(parsed.level);
        setAiTerms(parsed.terms);
        setAiReason(parsed.reason);
        setAiUsed(`Checked with Gemini · key ${result.usedKeyMasked}${result.rotated ? " (switched key after quota)" : ""}`);
      } catch (e) {
        setAiError(e instanceof Error ? e.message : "Gemini could not be reached. Try again.");
      } finally {
        setCheckingAi(false);
      }
      return;
    }
    // ChatGPT (OpenAI) path.
    if (!openAiKey) {
      setOpenAiDialogOpen(true);
      return;
    }
    setCheckingAi(true);
    setAiError("");
    setAiLevel(null);
    setAiProvider("ChatGPT");
    try {
      const result = await callOpenAiWithRetry(openAiKey, GEMINI_IP_PROMPT(text), null);
      const parsed = parseAiIpReply(result.text);
      if (!parsed) {
        setAiError("ChatGPT's reply could not be read. Try again.");
        return;
      }
      setAiLevel(parsed.level);
      setAiTerms(parsed.terms);
      setAiReason(parsed.reason);
      setAiUsed(`Checked with ChatGPT · key ${result.usedKeyMasked}`);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "ChatGPT could not be reached. Try again.");
    } finally {
      setCheckingAi(false);
    }
  };

  // Phase 1 fix (owner 2026-11-30): ONE unified verdict per check surface.
  // The local scan and the AI result are reconciled into a single
  // GREEN/YELLOW/RED; when they disagree the verdict is YELLOW with a
  // manual-review note — never two conflicting badges.
  const textAiCheck: GeminiIpCheck | null = aiLevel
    ? { level: aiLevel, terms: aiTerms, reason: aiReason }
    : null;
  const textVerdict = textScan ? reconcileIpResults(textScan, textAiCheck) : null;
  const imageAiCheck: GeminiIpCheck | null = imageAiLevel
    ? { level: imageAiLevel, terms: imageAiTerms, reason: imageAiReason }
    : null;
  const imageVerdict = imageScan ? reconcileIpResults(imageScan, imageAiCheck) : null;

  // Locked state for Free-plan users: the interactive checker
  // (upload/scan, Check with Gemini, results) is hidden; the
  // "Important" disclaimer stays visible. The Metadata Generator
  // itself is unaffected — only this section is gated.
  if (paid === false) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-navy">IP Risk Checker — paste your title and keywords</p>
        <p className="mt-1 text-xs text-slate-500">Scans your words against a built-in list of well-known brands, logos and protected characters — in your browser, nothing uploaded. Or check with AI using your own key — Gemini (free) or ChatGPT — for a deeper scan.</p>
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm font-semibold text-navy">IP Risk Checker is on paid plans</p>
          <p className="mt-1 text-sm text-slate-600">This checker is available on paid plans only. Upgrade to a paid plan to use it.</p>
          <Link href="/pricing" className="mt-2 inline-block text-sm font-semibold text-cyan-dark hover:underline">
            See pricing →
          </Link>
        </div>
        <p className="mt-4 text-sm text-slate-600"><strong>Important:</strong> This checker is a warning aid only. It does not clear intellectual property rights and does not guarantee that Adobe Stock or any other marketplace will accept a file. Always review rights yourself before submitting.</p>
      </div>
    );
  }

  if (paid === null) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-navy">IP Risk Checker — paste your title and keywords</p>
        <p className="mt-3 text-sm text-slate-500">Checking your plan…</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-semibold text-navy">IP Risk Checker — paste your title and keywords</p>
      <p className="mt-1 text-xs text-slate-500">Scans your words against a built-in list of well-known brands, logos and protected characters — in your browser, nothing uploaded. Or check with AI using your own key — Gemini (free) or ChatGPT — for a deeper scan.</p>

      {/* Two API-key buttons (owner, voice call 2026-12-06): the
          contributor uses whichever key they have — their Gemini key
          (their Google/Gmail account key, free) or their ChatGPT key
          (OpenAI, needs API credits). Both keys stay in this browser
          only and are never uploaded. */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setKeyModalOpen(true)}
          className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
        >
          {gemini.keySaved ? `Gemini API key ✓ (${gemini.keys.length} saved)` : "Gemini API key"}
        </button>
        <button
          type="button"
          onClick={() => { setOpenAiKeyError(""); setOpenAiKeyInput(""); setOpenAiDialogOpen(true); }}
          className="rounded-lg bg-slate px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          {openAiKey ? `ChatGPT API key ✓ (${maskKeyLast4(openAiKey)})` : "ChatGPT API key"}
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Your keys stay in this browser only — they are never uploaded or shared. Manage them in{" "}
        <Link href="/dashboard#api-key-settings" className="font-semibold text-cyan-dark hover:underline">
          Dashboard → API Key Settings
        </Link>
        . A Gemini key is free from Google AI Studio; a ChatGPT key needs an OpenAI account with API credits (a free ChatGPT account alone does not include API access).
      </p>

      {/* Image upload — IP risks appear automatically after upload. */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-bg p-4">
        <p className="text-sm font-semibold text-navy">Or upload an image — IP risks appear automatically</p>
        <p className="mt-1 text-xs text-slate-500">The file name is scanned at once. With your own Gemini or ChatGPT key saved, the AI also looks at the image itself and flags visible brands, logos, emblems, flags, characters and people.</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            void onImageFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark"
          >
            Upload an image
          </button>
          {imageDataUrl && (
            <button
              type="button"
              onClick={clearImage}
              className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              Delete image
            </button>
          )}
        </div>
        {imageDataUrl && (
          <div className="mt-3 flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageDataUrl} alt={imageName} className="h-20 w-20 shrink-0 rounded-lg border border-slate-300 object-cover" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-700" title={imageName}>{imageName}</p>
              <p className="mt-1 text-xs text-slate-500">{imageChecking ? "The AI is looking at the image…" : "Upload another image to check it instead."}</p>
            </div>
          </div>
        )}
        {imageVerdict && (
          <div className="mt-3">
            <IpRiskBadge level={imageVerdict.level} />
            <p className="mt-2 text-sm text-slate-600">{imageVerdict.explanation}</p>
            {imageScan && imageScan.red.length > 0 && (
              <p className="mt-2 text-sm text-red-700"><strong>Flagged in the file name:</strong> {imageScan.red.map((m) => m.term).join(", ")}</p>
            )}
            {imageScan && imageScan.red.length === 0 && imageScan.yellow.length > 0 && (
              <p className="mt-2 text-sm text-amber-700">
                <strong>Unclear in the file name:</strong>{" "}
                {imageScan.yellow.map((m) => (m.hint ? `${m.term} (style hint)` : m.term)).join(", ")} — review these by hand before submitting.
              </p>
            )}
            {imageScan && imageScan.red.length === 0 && imageScan.yellow.length === 0 && (
              <p className="mt-2 text-sm text-slate-600">
                {gemini.keySaved || openAiKey
                  ? "No obvious IP indicators in the file name — the image itself is checked below."
                  : "No obvious IP indicators in the file name. The image itself has not been checked — add a Gemini or ChatGPT key above to check it."}
              </p>
            )}
            {imageAiCheck && imageAiCheck.terms.length > 0 && (
              <p className="mt-2 text-sm text-red-700"><strong>Flagged by {imageAiProvider ?? "the AI"} in the image:</strong> {imageAiCheck.terms.join(", ")}</p>
            )}
            {imageAiCheck && imageAiCheck.level === "green" && imageAiCheck.terms.length === 0 && (
              <p className="mt-2 text-sm text-slate-600">{imageAiProvider ?? "The AI"} saw no obvious IP risk in this image. This is not a clearance — review the rights yourself.</p>
            )}
          </div>
        )}
        {!gemini.keySaved && !openAiKey && imageDataUrl && (
          <p className="mt-3 text-sm text-slate-600">
            For the automatic image look, add a key above — a free Gemini key, or your ChatGPT key.{" "}
            <button type="button" onClick={() => setKeyModalOpen(true)} className="font-semibold text-cyan-dark hover:underline">
              Add a Gemini key
            </button>
          </p>
        )}
        {imageAiError && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{imageAiError}</p>
        )}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Example: red sports shoes on a white background, nike style running shoes"
        className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={check} disabled={!text.trim()} className="rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
          Check IP risk
        </button>
        <button
          type="button"
          onClick={() => void checkWithAi("gemini")}
          disabled={!text.trim() || checkingAi}
          className="rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark disabled:opacity-50"
        >
          {checkingAi && aiProvider === "Gemini" ? "Checking with Gemini…" : "Check with Gemini"}
        </button>
        <button
          type="button"
          onClick={() => void checkWithAi("openai")}
          disabled={!text.trim() || checkingAi}
          className="rounded-lg bg-slate px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {checkingAi && aiProvider === "ChatGPT" ? "Checking with ChatGPT…" : "Check with ChatGPT"}
        </button>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        {gemini.keySaved
          ? `Gemini check uses your saved key (${gemini.keys.length} ${gemini.keys.length === 1 ? "key" : "keys"} in this browser) — the Active key is tried first.`
          : "The Gemini check uses your own free Gemini key (stored in this browser only)."}
        {!gemini.keySaved && (
          <>
            {" "}
            <button type="button" onClick={() => setKeyModalOpen(true)} className="font-semibold text-cyan-dark hover:underline">
              Add a Gemini key
            </button>
          </>
        )}
        {openAiKey
          ? " ChatGPT check uses your saved ChatGPT key."
          : " The ChatGPT check uses your own OpenAI key (stored in this browser only)."}
        {!openAiKey && (
          <>
            {" "}
            <button type="button" onClick={() => { setOpenAiKeyError(""); setOpenAiKeyInput(""); setOpenAiDialogOpen(true); }} className="font-semibold text-cyan-dark hover:underline">
              Add a ChatGPT key
            </button>
          </>
        )}
      </p>
      <GeminiKeyModal gemini={gemini} mistral={mistral} provider={provider} onProviderChange={setProvider} open={keyModalOpen} onClose={() => setKeyModalOpen(false)} />

      {/* ChatGPT (OpenAI) key dialog — same dark modal style as the
          Gemini key modal. One key, browser-side only, masked display,
          delete any time. */}
      {openAiDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpenAiDialogOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="ChatGPT API key"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate p-5 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">ChatGPT API key</h2>
              <button type="button" onClick={() => setOpenAiDialogOpen(false)} aria-label="Close" className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:bg-slate-800">
                ✕
              </button>
            </div>
            {openAiKey ? (
              <>
                <p className="mt-3 text-sm text-slate-300">
                  Saved in this browser only: <span className="font-mono">{maskKeyLast4(openAiKey)}</span>
                </p>
                <p className="mt-1 text-xs text-slate-400">The key is used only for IP checks from your browser, and is never uploaded or logged.</p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => { clearOpenAiKey(); setOpenAiKey(null); setOpenAiDialogOpen(false); }}
                    className="rounded-lg border border-red-400 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-950"
                  >
                    Delete key
                  </button>
                  <button type="button" onClick={() => setOpenAiDialogOpen(false)} className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark">
                    Done
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm text-slate-300">Paste your own OpenAI API key (starts with “sk-”). Get one at platform.openai.com → API keys.</p>
                <p className="mt-1 text-xs text-slate-400">A ChatGPT key is not free — your OpenAI account needs API credits. A free ChatGPT account alone does not include API access.</p>
                <input
                  type="password"
                  value={openAiKeyInput}
                  onChange={(e) => setOpenAiKeyInput(e.target.value)}
                  placeholder="sk-… — paste your OpenAI API key"
                  aria-label="Add a ChatGPT API key"
                  className="mt-3 w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
                {openAiKeyError && <p className="mt-2 text-sm text-red-300">{openAiKeyError}</p>}
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const err = saveOpenAiKey(openAiKeyInput);
                      if (err) {
                        setOpenAiKeyError(err);
                        return;
                      }
                      setOpenAiKey(openAiKeyInput.trim());
                      setOpenAiKeyInput("");
                      setOpenAiKeyError("");
                      setOpenAiDialogOpen(false);
                    }}
                    className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                  >
                    Save key
                  </button>
                  <button type="button" onClick={() => setOpenAiDialogOpen(false)} className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800">
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {textVerdict && (
        <div className="mt-4">
          <IpRiskBadge level={textVerdict.level} />
          <p className="mt-2 text-sm text-slate-600">{textVerdict.explanation}</p>
          {textScan && textScan.red.length > 0 && (
            <p className="mt-3 text-sm text-red-700"><strong>Flagged:</strong> {textScan.red.map((m) => m.term).join(", ")} — these look like protected brands or characters. Remove them or do not submit work containing them.</p>
          )}
          {textScan && textScan.red.length === 0 && textScan.yellow.length > 0 && (
            <p className="mt-3 text-sm text-amber-700">
              <strong>Unclear words:</strong>{" "}
              {textScan.yellow.map((m) => (m.hint ? `${m.term} (style hint)` : m.term)).join(", ")} — review these by hand before submitting.
            </p>
          )}
          {textScan && textScan.red.length === 0 && textScan.yellow.length === 0 && (
            <p className="mt-3 text-sm text-slate-600">No obvious IP indicators were found in the words you pasted. This is not a clearance — check the image itself too.</p>
          )}
          {textAiCheck && textAiCheck.terms.length > 0 && (
            <p className="mt-3 text-sm text-red-700"><strong>Flagged by {aiProvider ?? "the AI"}:</strong> {textAiCheck.terms.join(", ")}</p>
          )}
          {textAiCheck && textAiCheck.level === "green" && textAiCheck.terms.length === 0 && (
            <p className="mt-2 text-sm text-slate-600">{aiProvider ?? "The AI"} found no obvious IP risk in these words. This is not a clearance — check the image itself too.</p>
          )}
          {aiUsed && <p className="mt-2 text-xs text-slate-500">{aiUsed}</p>}
        </div>
      )}

      {aiError && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{aiError}</p>
      )}

      <p className="mt-4 text-sm text-slate-600"><strong>Important:</strong> This checker is a warning aid only. It does not clear intellectual property rights and does not guarantee that Adobe Stock or any other marketplace will accept a file. Always review rights yourself before submitting.</p>
    </div>
  );
}
