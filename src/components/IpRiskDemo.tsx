"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import IpRiskBadge, { type IpRiskLevel } from "./IpRiskBadge";
import { GeminiKeyModal, useActiveProvider, useGeminiKey, useMistralKey } from "./StudioControls";
import { callGeminiWithPool, prepareForApi, readKeyPool, ACCEPTED_TYPES } from "@/lib/gemini";
import { getSupabase } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";

/**
 * IP Risk Checker — two ways to check, both in your browser:
 * 1. A local scan against a built-in list of well-known brands, logos
 *    and protected characters — works with no key at all.
 * 2. "Check with Gemini" — sends your pasted title/keywords to Gemini
 *    3.8 Flash with YOUR OWN free Gemini key (the same shared key pool
 *    the Metadata studio and Video Studio use) and asks it to flag
 *    trademarked brands, organisation emblems, flags, protected
 *    characters and other IP risks. No image is sent, only your words.
 * 3. Image upload — the file name is scanned locally at once, and
 *    with a saved key Gemini looks at the image itself (vision) and
 *    flags visible brands, logos, emblems, flags, characters and
 *    people. The image is sent to Gemini only for that check, from
 *    your browser, with your own key.
 *
 * Both show GREEN / YELLOW / RED. Both are a warning aid only — neither
 * clears intellectual property rights, and neither guarantees that
 * Adobe Stock or any marketplace will accept a file. Always review
 * rights yourself before submitting.
 *
 * PAID ONLY (owner, 2026-11-30): this checker is on paid plans only.
 * Free-plan users see a locked notice instead of the checker UI
 * (the "Important" disclaimer below it stays visible). The owner
 * account is exempt — his own profile plan is 'Free', but he must
 * be able to use his own checker. The Metadata Generator itself
 * stays free (10/day); only this section is gated.
 */
const RED_TERMS = [
  "nike", "adidas", "apple", "samsung", "coca-cola", "coke", "pepsi",
  "mcdonald", "disney", "mickey mouse", "marvel", "batman", "superman",
  "spider-man", "spiderman", "star wars", "lego", "ferrari", "bmw",
  "mercedes", "toyota", "google", "facebook", "instagram", "youtube",
  "netflix", "amazon", "iphone", "microsoft", "windows", "nintendo",
  "pokemon", "hello kitty", "barbie", "fifa", "olympic", "red cross",
  "red crescent", "united nations", "world health", "who logo",
  "playstation", "xbox", "harry potter", "lord of the rings",
];

const YELLOW_TERMS = [
  "logo", "brand", "celebrity", "famous", "cartoon character",
  "movie star", "singer", "footballer", "trademark", "flag",
  "emblem", "mascot", "superhero", "fictional character",
];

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

/** Reads LEVEL / TERMS / REASON out of Gemini's reply. Returns null when the reply does not follow the format. */
function parseGeminiIpReply(reply: string): { level: IpRiskLevel; terms: string[]; reason: string } | null {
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
  const [level, setLevel] = useState<IpRiskLevel | null>(null);
  const [matchedRed, setMatchedRed] = useState<string[]>([]);
  const [matchedYellow, setMatchedYellow] = useState<string[]>([]);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [checkingGemini, setCheckingGemini] = useState(false);
  const [geminiLevel, setGeminiLevel] = useState<IpRiskLevel | null>(null);
  const [geminiTerms, setGeminiTerms] = useState<string[]>([]);
  const [geminiReason, setGeminiReason] = useState("");
  const [geminiUsed, setGeminiUsed] = useState("");
  const [geminiError, setGeminiError] = useState("");
  // ---- Image upload (owner, 2026-11-30): upload an image and its IP
  // risks appear automatically — local filename scan at once, plus a
  // Gemini vision look at the image itself when a key is saved. ----
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [imageName, setImageName] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [imageLevel, setImageLevel] = useState<IpRiskLevel | null>(null);
  const [imageRed, setImageRed] = useState<string[]>([]);
  const [imageYellow, setImageYellow] = useState<string[]>([]);
  const [imageChecking, setImageChecking] = useState(false);
  const [imageGeminiLevel, setImageGeminiLevel] = useState<IpRiskLevel | null>(null);
  const [imageGeminiTerms, setImageGeminiTerms] = useState<string[]>([]);
  const [imageGeminiReason, setImageGeminiReason] = useState("");
  const [imageGeminiError, setImageGeminiError] = useState("");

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
      the file name, then a Gemini vision scan of the image itself. */
  const onImageFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type as (typeof ACCEPTED_TYPES)[number])) {
      setImageGeminiError("Please upload a JPG, PNG or WebP image.");
      return;
    }
    setImageGeminiError("");
    setImageGeminiLevel(null);
    setImageGeminiTerms([]);
    setImageGeminiReason("");
    setImageName(file.name);
    // Local scan: the file name itself often carries the brand/character.
    const lower = ` ${file.name.toLowerCase()} `;
    const red = RED_TERMS.filter((t) => lower.includes(t));
    const yellow = YELLOW_TERMS.filter((t) => lower.includes(t));
    setImageRed(red);
    setImageYellow(yellow);
    setImageLevel(red.length > 0 ? "red" : yellow.length > 0 ? "yellow" : "green");
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Could not read this image."));
      reader.readAsDataURL(file);
    }).catch(() => "");
    if (!dataUrl) {
      setImageGeminiError("Could not read this image. Try a JPG, PNG or WebP file.");
      return;
    }
    setImageDataUrl(dataUrl);
    // Gemini vision look — needs the contributor's own key; without
    // one, only the local file-name scan above applies.
    const pool = readKeyPool();
    if (pool.keys.length === 0) return;
    setImageChecking(true);
    try {
      const apiImage = await prepareForApi(dataUrl);
      const result = await callGeminiWithPool(pool.keys, pool.activeId, GEMINI_IMAGE_IP_PROMPT, apiImage);
      const parsed = parseGeminiIpReply(result.text);
      if (!parsed) {
        setImageGeminiError("Gemini's reply could not be read. Try the image again.");
        return;
      }
      setImageGeminiLevel(parsed.level);
      setImageGeminiTerms(parsed.terms);
      setImageGeminiReason(parsed.reason);
    } catch (e) {
      setImageGeminiError(e instanceof Error ? e.message : "Gemini could not be reached. Try again.");
    } finally {
      setImageChecking(false);
    }
  };

  /** Delete the uploaded image and its results, so another image can be uploaded (owner, 2026-11-30). */
  const clearImage = () => {
    setImageName("");
    setImageDataUrl("");
    setImageLevel(null);
    setImageRed([]);
    setImageYellow([]);
    setImageChecking(false);
    setImageGeminiLevel(null);
    setImageGeminiTerms([]);
    setImageGeminiReason("");
    setImageGeminiError("");
  };

  const check = () => {
    const lower = ` ${text.toLowerCase()} `;
    const red = RED_TERMS.filter((t) => lower.includes(t));
    const yellow = YELLOW_TERMS.filter((t) => lower.includes(t));
    setMatchedRed(red);
    setMatchedYellow(yellow);
    if (red.length > 0) setLevel("red");
    else if (yellow.length > 0) setLevel("yellow");
    else setLevel("green");
  };

  const checkWithGemini = async () => {
    // Read the pool fresh — the contributor may have added a key in the
    // Metadata studio above without this checker re-mounting.
    const pool = readKeyPool();
    if (pool.keys.length === 0) {
      setKeyModalOpen(true);
      return;
    }
    setCheckingGemini(true);
    setGeminiError("");
    setGeminiLevel(null);
    try {
      const result = await callGeminiWithPool(pool.keys, pool.activeId, GEMINI_IP_PROMPT(text), null);
      const parsed = parseGeminiIpReply(result.text);
      if (!parsed) {
        setGeminiError("Gemini's reply could not be read. Try again.");
        return;
      }
      setGeminiLevel(parsed.level);
      setGeminiTerms(parsed.terms);
      setGeminiReason(parsed.reason);
      setGeminiUsed(`Checked with Gemini · key ${result.usedKeyMasked}${result.rotated ? " (switched key after quota)" : ""}`);
    } catch (e) {
      setGeminiError(e instanceof Error ? e.message : "Gemini could not be reached. Try again.");
    } finally {
      setCheckingGemini(false);
    }
  };

  // Locked state for Free-plan users: the interactive checker
  // (upload/scan, Check with Gemini, results) is hidden; the
  // "Important" disclaimer stays visible. The Metadata Generator
  // itself is unaffected — only this section is gated.
  if (paid === false) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-navy">IP Risk Checker — paste your title and keywords</p>
        <p className="mt-1 text-xs text-slate-500">Scans your words against a built-in list of well-known brands, logos and protected characters — in your browser, nothing uploaded. Or check with Gemini using your own free Gemini key for a deeper scan.</p>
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
      <p className="mt-1 text-xs text-slate-500">Scans your words against a built-in list of well-known brands, logos and protected characters — in your browser, nothing uploaded. Or check with Gemini using your own free Gemini key for a deeper scan.</p>

      {/* Image upload — IP risks appear automatically after upload. */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-bg p-4">
        <p className="text-sm font-semibold text-navy">Or upload an image — IP risks appear automatically</p>
        <p className="mt-1 text-xs text-slate-500">The file name is scanned at once. With your own free Gemini key saved, Gemini also looks at the image itself and flags visible brands, logos, emblems, flags, characters and people.</p>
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
              <p className="mt-1 text-xs text-slate-500">{imageChecking ? "Gemini is looking at the image…" : "Upload another image to check it instead."}</p>
            </div>
          </div>
        )}
        {imageLevel && (
          <div className="mt-3">
            <IpRiskBadge level={imageLevel} />
            {imageRed.length > 0 && (
              <p className="mt-2 text-sm text-red-700"><strong>Flagged in the file name:</strong> {imageRed.join(", ")}</p>
            )}
            {imageRed.length === 0 && imageYellow.length > 0 && (
              <p className="mt-2 text-sm text-amber-700"><strong>Unclear in the file name:</strong> {imageYellow.join(", ")}</p>
            )}
            {imageRed.length === 0 && imageYellow.length === 0 && (
              <p className="mt-2 text-sm text-slate-600">No obvious IP indicators in the file name — the image itself is checked below.</p>
            )}
          </div>
        )}
        {!gemini.keySaved && imageDataUrl && (
          <p className="mt-3 text-sm text-slate-600">
            For the automatic image look, add your own free Gemini key.{" "}
            <button type="button" onClick={() => setKeyModalOpen(true)} className="font-semibold text-cyan-dark hover:underline">
              Add a Gemini key
            </button>
          </p>
        )}
        {imageGeminiError && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{imageGeminiError}</p>
        )}
        {imageGeminiLevel && (
          <div className="mt-3">
            <p className="text-sm font-semibold text-navy">Gemini image check</p>
            <div className="mt-2">
              <IpRiskBadge level={imageGeminiLevel} />
            </div>
            {imageGeminiTerms.length > 0 && (
              <p className="mt-2 text-sm text-red-700"><strong>Flagged in the image:</strong> {imageGeminiTerms.join(", ")}</p>
            )}
            {imageGeminiReason && <p className="mt-2 text-sm text-slate-600">{imageGeminiReason}</p>}
            {imageGeminiLevel === "green" && imageGeminiTerms.length === 0 && (
              <p className="mt-2 text-sm text-slate-600">Gemini saw no obvious IP risk in this image. This is not a clearance — review the rights yourself.</p>
            )}
          </div>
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
          onClick={checkWithGemini}
          disabled={!text.trim() || checkingGemini}
          className="rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark disabled:opacity-50"
        >
          {checkingGemini ? "Checking with Gemini…" : "Check with Gemini"}
        </button>
      </div>
      {!gemini.keySaved ? (
        <p className="mt-3 text-sm text-slate-600">
          The Gemini check uses your own free Gemini key (stored in this browser only).{" "}
          <button type="button" onClick={() => setKeyModalOpen(true)} className="font-semibold text-cyan-dark hover:underline">
            Add a Gemini key
          </button>
        </p>
      ) : (
        <p className="mt-3 text-xs text-slate-500">
          Gemini check uses your saved key ({gemini.keys.length} {gemini.keys.length === 1 ? "key" : "keys"} in this browser) — the Active key is tried first.
        </p>
      )}
      <GeminiKeyModal gemini={gemini} mistral={mistral} provider={provider} onProviderChange={setProvider} open={keyModalOpen} onClose={() => setKeyModalOpen(false)} />

      {level && (
        <div className="mt-4">
          <IpRiskBadge level={level} />
          {matchedRed.length > 0 && (
            <p className="mt-3 text-sm text-red-700"><strong>Flagged:</strong> {matchedRed.join(", ")} — these look like protected brands or characters. Remove them or do not submit work containing them.</p>
          )}
          {matchedRed.length === 0 && matchedYellow.length > 0 && (
            <p className="mt-3 text-sm text-amber-700"><strong>Unclear words:</strong> {matchedYellow.join(", ")} — review these by hand before submitting.</p>
          )}
          {matchedRed.length === 0 && matchedYellow.length === 0 && (
            <p className="mt-3 text-sm text-slate-600">No obvious IP indicators were found in the words you pasted. This is not a clearance — check the image itself too.</p>
          )}
        </div>
      )}

      {geminiError && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{geminiError}</p>
      )}
      {geminiLevel && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-navy">Gemini check</p>
          <div className="mt-2">
            <IpRiskBadge level={geminiLevel} />
          </div>
          {geminiTerms.length > 0 && (
            <p className="mt-3 text-sm text-red-700"><strong>Flagged by Gemini:</strong> {geminiTerms.join(", ")}</p>
          )}
          {geminiReason && <p className="mt-2 text-sm text-slate-600">{geminiReason}</p>}
          {geminiLevel === "green" && geminiTerms.length === 0 && (
            <p className="mt-2 text-sm text-slate-600">Gemini found no obvious IP risk in these words. This is not a clearance — check the image itself too.</p>
          )}
          {geminiUsed && <p className="mt-2 text-xs text-slate-500">{geminiUsed}</p>}
        </div>
      )}

      <p className="mt-4 text-sm text-slate-600"><strong>Important:</strong> This checker is a warning aid only. It does not clear intellectual property rights and does not guarantee that Adobe Stock or any other marketplace will accept a file. Always review rights yourself before submitting.</p>
    </div>
  );
}
