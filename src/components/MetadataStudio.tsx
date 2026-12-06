"use client";

import { useRef, useState } from "react";
import {
  ACCEPTED_TYPES,
  csvEscape,
  downloadBlob,
  GeminiQuotaError,
  makeSampleImage,
  prepareForApi,
  sleepWithSignal,
  truncateAtWord,
  type ApiImage,
} from "@/lib/gemini";
import { callWithProvider, MistralQuotaError, type AiProvider } from "@/lib/mistral";
import { callAdminGeminiFallback } from "@/lib/geminiFallback";
import { getSupabase } from "@/lib/supabase/client";
import {
  cleanKeywordList,
  parseMetadata,
  validateMetadata,
  PRIMARY_KEYWORD_COUNT,
} from "@/lib/metadataParse";
import { embedMetadataFile } from "@/lib/embedMetadata";
import { useDailyQuota } from "@/lib/dailyLimit";
import PanelWorkspace from "@/components/PanelWorkspace";
import { getPlatform, type PlatformId } from "@/lib/platforms";
import {
  PlatformSelector,
  PlatformSettings,
  StudioTabs,
  Toggle,
  type GeminiKeyState,
  type MistralKeyState,
} from "@/components/StudioControls";

type MediaType = "None / Auto-detect" | "Photo" | "Video" | "Vector" | "Illustration" | "Transparent PNG";
const MEDIA_TYPES: MediaType[] = ["None / Auto-detect", "Photo", "Video", "Vector", "Illustration", "Transparent PNG"];

type MetaFile = {
  id: string;
  name: string;
  mime: string;
  dataUrl: string;
  apiImage: ApiImage | null;
  status: "ready" | "generating" | "done" | "error";
  title: string;
  description: string;
  keywords: string[];
  negativeKeywords: string[];
  dropped: string[];
  /** Words dropped while cleaning the keywords — shown on the card, never silently discarded. */
  removedKeywords: string[];
  /** Non-fatal notes from parsing/validation (e.g. fewer keywords than requested, no description). */
  warning: string;
  /** True when this file's metadata came from the owner's admin key
   * (fallback) instead of the contributor's own key — shown on the
   * card itself, not as a global banner (2026-12-06 batch failure:
   * the global note stayed visible after later files failed). */
  usedFallback: boolean;
  error: string;
};

type MetaControls = {
  singleWord: boolean;
  mediaType: MediaType;
  prefixOn: boolean;
  prefixText: string;
  suffixOn: boolean;
  suffixText: string;
  negativeTitleOn: boolean;
  negativeTitleWords: string;
  negativeKeywords: boolean;
  customInstruction: string;
};

const DEFAULT_META_CONTROLS: MetaControls = {
  // Phrases preserved by default (Phase 1 fix, owner 2026-11-30):
  // single-word mode splits real phrases ("golden hour" → "golden"+"hour"),
  // so it is OFF unless the contributor turns it on.
  singleWord: false,
  mediaType: "None / Auto-detect",
  prefixOn: false,
  prefixText: "",
  suffixOn: false,
  suffixText: "",
  negativeTitleOn: false,
  negativeTitleWords: "",
  negativeKeywords: false,
  customInstruction: "",
};

/** Shapes the Gemini instruction from the Generation Controls + platform mode. */
function buildMetaInstruction(
  c: MetaControls,
  platform: PlatformId,
  titleLength: number,
  keywordsCount: number,
  aiGenerated: boolean
): string {
  const p = getPlatform(platform);
  const lines: string[] = [
    `Look at this image carefully and write stock metadata for it, for ${p.name}.`,
    `Title: a short SEO title, at most ${titleLength} characters, describing exactly what is in the image.`,
  ];
  if (platform === "freepik" && aiGenerated) {
    lines.push('The image is AI-generated — the title must start with the words "AI Generated".');
  }
  lines.push("Description: one or two sentences describing the image for a stock buyer.");
  // Phase 1 fix (owner 2026-11-30): ask for AT LEAST the requested count,
  // not "up to" — the old wording let the model return 8 keywords for a
  // 30-keyword request with no warning. Filler is explicitly banned so
  // the model does not pad the list with irrelevant words to hit the count.
  lines.push(
    `Keywords: at least ${keywordsCount} relevant keywords, ${
      c.singleWord ? "each a single word" : "single words or short two-word phrases"
    }, separated by commas, no duplicates, all lower case. Only include keywords that really describe this image — do not add filler words just to reach the count.`
  );
  if (c.negativeTitleOn && c.negativeTitleWords.trim()) {
    lines.push(`Do not use these words in the title: ${c.negativeTitleWords.trim()}.`);
  }
  if (c.negativeKeywords) {
    lines.push(
      'After the keywords, on its own line write exactly "Negative keywords:" followed by a short comma-separated list of keywords to avoid for this image.'
    );
  } else {
    lines.push("Do not add negative keywords.");
  }
  if (c.mediaType !== "None / Auto-detect") {
    lines.push(`The stock asset type is ${c.mediaType.toLowerCase()} — write the metadata for that kind of asset.`);
  }
  if (c.mediaType === "Transparent PNG") {
    lines.push(
      "The asset is a transparent-background PNG — an isolated subject with no background, made for cut-out use. Write the title, description and keywords for a transparent PNG stock asset."
    );
  }
  if (c.customInstruction.trim()) {
    lines.push(`Extra instruction from the contributor: ${c.customInstruction.trim()}`);
  }
  lines.push(
    'Return exactly these labeled lines and nothing else: "Title: ..." on one line, "Description: ..." on one line, "Keywords: ..." on one line' +
      (c.negativeKeywords ? ', and "Negative keywords: ..." on one line.' : ".")
  );
  return lines.join(" ");
}

/**
 * Metadata Generator — a real, working tool.
 * Sends each image to your selected AI provider (Google Gemini or
 * Mistral AI) using YOUR OWN API key, straight from your browser,
 * and shapes the title, description and keywords for the selected
 * platform. The key is stored in this browser only (localStorage) —
 * it is never sent to our server and never stored in the site's code.
 * The site has no AI service of its own.
 */
export default function MetadataStudio({
  gemini,
  mistral,
  provider,
  onProviderChange,
  platform,
  setPlatform,
  titleLength,
  setTitleLength,
  keywordsCount,
  setKeywordsCount,
  aiGenerated,
  setAiGenerated,
  onShowPrompts,
}: {
  gemini: GeminiKeyState;
  mistral: MistralKeyState;
  provider: AiProvider;
  onProviderChange: (p: AiProvider) => void;
  platform: PlatformId;
  setPlatform: (id: PlatformId) => void;
  titleLength: number;
  setTitleLength: (n: number) => void;
  keywordsCount: number;
  setKeywordsCount: (n: number) => void;
  aiGenerated: boolean;
  setAiGenerated: (v: boolean) => void;
  onShowPrompts: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stopRef = useRef(false);
  /** Sync double-click guard: setBusy(true) alone is not enough, a
      second click can land before React re-renders and disables the
      button. This ref blocks a second generateAll() outright. */
  const busyRef = useRef(false);
  /** Phase 5 daily limit (Free plan only; paid users are unlimited).
      The gate reads through the server-side check_quota RPC (N3) —
      when the check cannot be read, a Free user is BLOCKED (fail
      closed), never let through on a guess. */
  const quota = useDailyQuota();

  const [controls, setControls] = useState<MetaControls>(DEFAULT_META_CONTROLS);
  const [files, setFiles] = useState<MetaFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [poolNote, setPoolNote] = useState("");
  const [embedNote, setEmbedNote] = useState("");
  const [copied, setCopied] = useState("");
  const [dragging, setDragging] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [editing, setEditing] = useState<{ id: string; field: "title" | "keywords" } | null>(null);
  const [editDraft, setEditDraft] = useState("");
  // CSV EXPORT AS dropdown: only "Original" is known (from the CSVGen demo).
  // More options can be added only when the owner supplies them — never invent.
  const [csvExportAs, setCsvExportAs] = useState("");

  const p = getPlatform(platform);
  const setControl = <K extends keyof MetaControls>(key: K, value: MetaControls[K]) =>
    setControls((c) => ({ ...c, [key]: value }));

  const resetControls = () => {
    setTitleLength(p.titleDefault);
    setKeywordsCount(p.kwDefault);
    setAiGenerated(false);
    setControls(DEFAULT_META_CONTROLS);
  };

  const updateFile = (id: string, patch: Partial<MetaFile>) =>
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const addDataUrl = (dataUrl: string, name: string, mime: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setFiles((prev) => [
      ...prev,
      { id, name, mime, dataUrl, apiImage: null, status: "ready", title: "", description: "", keywords: [], negativeKeywords: [], dropped: [], removedKeywords: [], warning: "", usedFallback: false, error: "" },
    ]);
    void prepareForApi(dataUrl)
      .then((prepared) => updateFile(id, { apiImage: prepared }))
      .catch(() => updateFile(id, { status: "error", error: "That image could not be read. Please try a JPG, PNG or WebP file." }));
  };

  const addFiles = (list: FileList | File[] | null | undefined) => {
    if (!list) return;
    const incoming = Array.from(list);
    if (incoming.length === 0) return;
    const rejected = incoming.filter((f) => !ACCEPTED_TYPES.includes(f.type)).map((f) => f.name);
    if (rejected.length > 0) {
      setError(
        `Only JPG, PNG and WebP images can be used for metadata generation right now — EPS, AI and video files are not supported here and were not added. Skipped: ${rejected.join(", ")}`
      );
    } else {
      setError("");
    }
    incoming
      .filter((f) => ACCEPTED_TYPES.includes(f.type))
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result ?? "");
          if (dataUrl) addDataUrl(dataUrl, file.name, file.type);
        };
        reader.onerror = () => setError("An image could not be read. Please try another file.");
        reader.readAsDataURL(file);
      });
  };

  const useSample = () => {
    const sample = makeSampleImage();
    if (!sample.dataUrl) {
      setError("Could not create the sample image in this browser.");
      return;
    }
    setError("");
    addDataUrl(sample.dataUrl, "sample-image.png", sample.mime);
  };

  const removeFile = (id: string) => setFiles((prev) => prev.filter((f) => f.id !== id));
  const clearAll = () => {
    if (busy) return;
    setFiles([]);
    setError("");
    setEmbedNote("");
  };

  const generateOne = async (file: MetaFile, instruction: string, signal: AbortSignal) => {
    if (!file.apiImage) throw new Error("That image could not be read. Please try a JPG, PNG or WebP file.");
    // Admin-key fallback (owner decision 2026-12-03 ~18:06): on the
    // Gemini path only, the owner's paid admin key is tried once —
    // after the contributor's own key pool has failed entirely. The
    // Mistral path has no fallback (the admin key is a Gemini key).
    const fallback =
      provider === "gemini"
        ? () => callAdminGeminiFallback(getSupabase(), instruction, file.apiImage, signal)
        : undefined;
    const result = await callWithProvider(provider, gemini, mistral, instruction, file.apiImage, signal, fallback);
    // Phase 1 fix (owner 2026-11-30): parse with the tolerant parser and
    // VALIDATE before anything is shown as a success. A reply with no
    // title or no keywords is an error, never a "Done" card.
    const parsed = parseMetadata(result.text);
    // Phase 1.1 fix (F6): clean FIRST, then validate against the FINAL
    // keyword count (after cleaning, dedup and the platform cap) — a
    // reply of 30 duplicate keywords that cleans down to 1 must warn
    // "Only 1 of 30", not stay silent because the raw count was 30.
    const { keywords: cleaned, removed } = cleanKeywordList(parsed.keywords, controls.singleWord);
    const cap = Math.min(keywordsCount, p.keywordCap);
    const finalKeywords = cleaned.slice(0, cap);
    const validation = validateMetadata(parsed, keywordsCount, finalKeywords.length);
    if (!validation.valid) {
      throw new Error(
        `${provider === "mistral" ? "Mistral" : "Gemini"} returned an incomplete result — ${validation.errors.join(" ")} Try the image again.`
      );
    }
    // Title: AI Generated prefix + affixes, then cut to the platform's title length.
    const aiPrefix = platform === "freepik" && aiGenerated ? "AI Generated " : "";
    const pre = controls.prefixOn && controls.prefixText.trim() ? `${controls.prefixText.trim()} ` : "";
    const suf = controls.suffixOn && controls.suffixText.trim() ? ` ${controls.suffixText.trim()}` : "";
    const maxCore = Math.max(10, titleLength - aiPrefix.length - pre.length - suf.length);
    const core = truncateAtWord(parsed.title || "Untitled image", maxCore);
    let title = `${aiPrefix}${pre}${core}${suf}`;
    if (title.length > titleLength) title = truncateAtWord(title, titleLength);
    // Phase 1 fix: cleaning now reports what it dropped (removed) instead
    // of silently discarding words, and phrases survive unless the
    // contributor explicitly chose single-word mode.
    const { keywords: negative } = cleanKeywordList(parsed.negativeKeywords, true);
    return {
      title,
      // Phase 1 fix: never fabricate a description from the title —
      // a missing description stays missing and is flagged as a warning.
      description: parsed.description,
      keywords: finalKeywords,
      dropped: cleaned.slice(cap),
      removedKeywords: removed,
      warning: validation.warnings.join(" "),
      negativeKeywords: negative.slice(0, 20),
      usedKeyMasked: result.usedKeyMasked,
      rotated: result.rotated,
      rotatedFromMasked: result.rotatedFromMasked,
      retried: result.retried,
      usedFallback: result.usedFallback,
      provider: result.provider,
    };
  };

  const generateAll = async (onlyFailed = false) => {
    // Double-click guard (see busyRef above): a second Generate click
    // while a run is in progress must not start a second run — and
    // must not bypass the daily-limit check below.
    if (busyRef.current) return;
    setError("");
    setPoolNote("");
    setEmbedNote("");
    setCopied("");
    if (files.length === 0) {
      setError("Upload at least one image first — or try the sample image.");
      return;
    }
    const activeKeys = provider === "mistral" ? mistral.keys : gemini.keys;
    if (activeKeys.length === 0) {
      setError(
        provider === "mistral"
          ? "Add your own Mistral API key first — click “Set Mistral key” in the controls panel to open the key setup."
          : "Add your own Gemini API key first — click “Set Gemini key” in the controls panel to open the key setup.",
      );
      return;
    }
    // A re-run targets only files that still need metadata — done
    // files are skipped, so Generate never spends quota regenerating
    // finished cards (2026-12-06 batch failure: re-running the 25
    // would have regenerated the 4 done ones too). "Retry failed"
    // targets only the error cards.
    const readable = files.filter((f) => f.apiImage);
    if (readable.length === 0) {
      setError("The uploaded images could not be read. Please try JPG, PNG or WebP files.");
      return;
    }
    const targets = onlyFailed
      ? readable.filter((f) => f.status === "error")
      : readable.filter((f) => f.status !== "done");
    if (targets.length === 0) {
      setError(onlyFailed ? "No failed files to retry." : "All images already have metadata.");
      return;
    }
    // Free-plan daily limit (N3, server-side): check today's usage
    // through the check_quota RPC before any Gemini call. Paid users
    // skip the gate entirely. When the server check cannot be read,
    // the gate CLOSES (fail closed) — never open on a guess.
    // The remaining allowance is kept for the parallel run below, so
    // a batch never starts more files than the Free plan has left.
    let batchAllowance: number | null = null;
    if (quota.isFree && quota.userId) {
      const check = await quota.checkLimit();
      if (!check.allowed) {
        setError(`You have reached today's limit of ${check.limit} metadata generations. It resets tomorrow.`);
        return;
      }
      batchAllowance = check.used === null ? null : Math.max(0, check.limit - check.used);
    }
    const instruction = buildMetaInstruction(controls, platform, titleLength, keywordsCount, aiGenerated);
    const controller = new AbortController();
    abortRef.current = controller;
    stopRef.current = false;
    busyRef.current = true;
    setBusy(true);
    try {
      // Parallel generation (bounded + adaptive): images are independent,
      // so up to 3 generate at once instead of one-by-one — a batch of
      // 10 finishes in roughly a third of the time. Concurrency stays
      // capped at 3 so a burst does not hit the contributor's Gemini
      // rate limit sooner. The Free-plan allowance was capped up front
      // (batchAllowance); the server-side record is still the atomic
      // backstop, so the daily count can never pass the limit however
      // many calls race. Only a daily-quota failure stops new files
      // starting; a transient failure only fails its own file (see
      // `halted` below).
      // ADAPTIVE PACING: a healthy batch runs at full speed. The moment
      // a file only succeeds after a backoff retry (result.retried),
      // the key has shown it is near its per-minute limit — the batch
      // drops to one file at a time with ~10s between starts, so the
      // per-minute bucket refills while the batch keeps moving instead
      // of failing at file ~6. A daily-quota failure still stops the
      // batch (no pacing can help until tomorrow).
      let runTargets = targets;
      if (batchAllowance !== null && runTargets.length > batchAllowance) {
        runTargets = runTargets.slice(0, batchAllowance);
      }
      let next = 0;
      // The batch halts ONLY on a daily-quota failure (no retry or
      // pacing can help until tomorrow) or a user Stop. A transient
      // failure (timeout, rate limit, overload, network) marks its
      // file failed and the batch keeps going — one slow file used to
      // strand the other 19 as Pending (2026-12-06 batch failure).
      let halted = false;
      let failedCount = 0;
      let slowMode = false;
      let paceGapMs = 0;
      let activeCount = 0;
      let nextStartAt = 0;
      // Waits until a file may start: honours the start gap, and in
      // slow mode waits until no other file is generating. Cancel
      // (Stop) interrupts the wait via the controller signal.
      const waitForStartSlot = async () => {
        for (;;) {
          if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
          const gateWait = nextStartAt - Date.now();
          if (gateWait > 0) {
            await sleepWithSignal(Math.min(gateWait, 1000), controller.signal);
            continue;
          }
          if (slowMode && activeCount > 0) {
            await sleepWithSignal(500, controller.signal);
            continue;
          }
          break;
        }
        nextStartAt = Date.now() + paceGapMs;
      };
      const runOneFile = async (file: MetaFile) => {
        updateFile(file.id, { status: "generating", title: "", description: "", keywords: [], negativeKeywords: [], dropped: [], removedKeywords: [], warning: "", error: "" });
        try {
          const result = await generateOne(file, instruction, controller.signal);
          // A file saved by the owner's admin key is noted on its own
          // card (f.usedFallback) — the old global banner stayed
          // visible after later files failed, so it is not set here
          // any more. Rotation to another own key is still a global
          // note: it describes the whole batch's key situation.
          if (result.rotated) {
            setPoolNote(
              `The Active key (${result.rotatedFromMasked ?? "…"}) hit its ${result.provider === "mistral" ? "Mistral" : "Google"} quota, so generation continued with your next saved key (${result.usedKeyMasked}).`
            );
          }
          if (result.retried) {
            // This file only succeeded after a backoff retry — the key
            // is near its per-minute limit, so the rest of the batch
            // slows down (one at a time, ~10s apart) instead of
            // hitting the same limit on the next file.
            slowMode = true;
            paceGapMs = 10000;
            if (!result.rotated) {
              setPoolNote(
                "Google slowed this key down for a moment (per-minute rate limit) — the batch is continuing more slowly so it finishes instead of stopping."
              );
            }
          }
          updateFile(file.id, { status: "done", ...result });
          // Count this generation exactly once, right after it
          // succeeded — never on render, so re-renders cannot
          // double-count. A failed count never fails the result.
          if (quota.isFree && quota.userId) await quota.recordOne();
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") {
            updateFile(file.id, { status: "ready" });
            return;
          }
          const message =
            e instanceof TypeError
              ? provider === "mistral"
                ? "Could not reach Mistral — check your internet connection and try again."
                : "Could not reach Google — check your internet connection and try again."
              : e instanceof Error
                ? e.message
                : "Something went wrong. Please try again.";
          updateFile(file.id, { status: "error", error: message });
          failedCount += 1;
          // A daily-quota failure halts the batch: no retry or pacing
          // can help until tomorrow, and every later file would fail
          // the same way. Anything else is transient — the file fails,
          // the batch continues, and the global banner shows the first
          // failure until the end-of-run summary replaces it.
          const isDailyQuota =
            (e instanceof GeminiQuotaError && e.kind === "daily-quota") ||
            (e instanceof MistralQuotaError && e.kind === "daily-quota");
          if (isDailyQuota) {
            halted = true;
            setError(message);
          } else if (failedCount === 1) {
            setError(message);
          }
        }
      };
      const workers = Array.from({ length: Math.min(3, runTargets.length) }, async () => {
        while (!stopRef.current && !halted) {
          try {
            await waitForStartSlot();
          } catch {
            return; // cancelled while waiting to start — stop quietly.
          }
          // Re-check after the wait: a halt may have landed while
          // this worker was parked in waitForStartSlot (the old race
          // let a second file start after the first failure).
          if (stopRef.current || halted) return;
          const file = runTargets[next++];
          if (!file) return;
          activeCount += 1;
          try {
            await runOneFile(file);
          } finally {
            activeCount -= 1;
          }
        }
      });
      await Promise.all(workers);
      // End-of-run summary: the first failure's message stays visible
      // while the batch runs, but once it finishes the banner must say
      // what actually happened — a transient failure no longer means
      // the batch stopped.
      if (!stopRef.current && !halted && failedCount > 0) {
        setError(
          `${failedCount} file${failedCount > 1 ? "s" : ""} failed — the rest finished. Press "Retry failed" to try the failed ones again.`,
        );
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      abortRef.current = null;
    }
  };

  const stopGeneration = () => {
    stopRef.current = true;
    abortRef.current?.abort();
    setError("Stopped — the remaining images were not processed.");
  };

  // Per-file Regenerate (demo card button): re-runs Gemini for one file
  // only, with the same quota check and counting as generateAll.
  const regenerateOne = async (file: MetaFile) => {
    if (busyRef.current) return;
    setError("");
    setPoolNote("");
    const activeKeys = provider === "mistral" ? mistral.keys : gemini.keys;
    if (activeKeys.length === 0) {
      setError(
        provider === "mistral"
          ? "Add your own Mistral API key first — click “Set Mistral key” in the controls panel to open the key setup."
          : "Add your own Gemini API key first — click “Set Gemini key” in the controls panel to open the key setup.",
      );
      return;
    }
    if (quota.isFree && quota.userId) {
      const check = await quota.checkLimit();
      if (!check.allowed) {
        setError(`You have reached today's limit of ${check.limit} metadata generations. It resets tomorrow.`);
        return;
      }
    }
    const instruction = buildMetaInstruction(controls, platform, titleLength, keywordsCount, aiGenerated);
    const controller = new AbortController();
    abortRef.current = controller;
    stopRef.current = false;
    busyRef.current = true;
    setBusy(true);
    updateFile(file.id, { status: "generating", title: "", description: "", keywords: [], negativeKeywords: [], dropped: [], removedKeywords: [], warning: "", error: "" });
    try {
      const result = await generateOne(file, instruction, controller.signal);
      // A file saved by the owner's admin key is noted on its own card
      // (f.usedFallback) — no global banner here any more (see
      // runOneFile in generateAll).
      if (result.rotated) {
        setPoolNote(
          `The Active key (${result.rotatedFromMasked ?? "…"}) hit its ${result.provider === "mistral" ? "Mistral" : "Google"} quota, so generation continued with your next saved key (${result.usedKeyMasked}).`
        );
      }
      updateFile(file.id, { status: "done", ...result });
      if (quota.isFree && quota.userId) await quota.recordOne();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        updateFile(file.id, { status: "ready" });
      } else {
        const message =
          e instanceof TypeError
            ? provider === "mistral"
              ? "Could not reach Mistral — check your internet connection and try again."
              : "Could not reach Google — check your internet connection and try again."
            : e instanceof Error
              ? e.message
              : "Something went wrong. Please try again.";
        updateFile(file.id, { status: "error", error: message });
        setError(message);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      abortRef.current = null;
    }
  };

  // Inline edit (demo card pencil): edit a generated title or the
  // keyword list, then Save writes it back to the file.
  const startEdit = (f: MetaFile, field: "title" | "keywords") => {
    setEditing({ id: f.id, field });
    setEditDraft(field === "title" ? f.title : f.keywords.join(", "));
  };
  const saveEdit = (f: MetaFile) => {
    if (!editing || editing.id !== f.id) return;
    if (editing.field === "title") {
      updateFile(f.id, { title: truncateAtWord(editDraft.trim() || "Untitled image", titleLength) });
    } else {
      const { keywords: cleaned, removed } = cleanKeywordList(editDraft.split(","), controls.singleWord);
      const cap = Math.min(keywordsCount, p.keywordCap);
      updateFile(f.id, { keywords: cleaned.slice(0, cap), dropped: cleaned.slice(cap), removedKeywords: removed });
    }
    setEditing(null);
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  };

  const doneFiles = files.filter((f) => f.title);
  const generatedCount = doneFiles.length;
  const doneTotal = files.filter((f) => f.status === "done").length;
  const errorCount = files.filter((f) => f.status === "error").length;
  const pendingCount = files.length - doneTotal - errorCount;
  const allDone = files.length > 0 && doneTotal === files.length;

  const exportCsv = () => {
    if (doneFiles.length === 0) return;
    const header = ["filename", "title", "description", "keywords", "negative_keywords", "marketplace"].join(",");
    const rows = doneFiles.map((f) =>
      [
        csvEscape(f.name),
        csvEscape(f.title),
        csvEscape(f.description),
        csvEscape(f.keywords.join("; ")),
        csvEscape(f.negativeKeywords.join("; ")),
        csvEscape(p.name),
      ].join(",")
    );
    downloadBlob(new Blob([[header, ...rows].join("\n")], { type: "text/csv" }), "metadata.csv");
  };

  const downloadEmbedded = async (targets: MetaFile[]) => {
    if (targets.length === 0) return;
    setEmbedNote("");
    const notes: string[] = [];
    for (const file of targets) {
      try {
        const outcome = await embedMetadataFile({
          name: file.name,
          mime: file.mime,
          dataUrl: file.dataUrl,
          meta: { title: file.title, description: file.description, keywords: file.keywords },
        });
        for (const d of outcome.downloads) downloadBlob(d.blob, d.filename);
        if (outcome.note) notes.push(outcome.note);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not embed metadata into that file.");
        return;
      }
    }
    if (notes.length > 0) setEmbedNote(notes.join(" "));
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate text-slate-100 shadow-sm">
      <PanelWorkspace
        id="metadata-studio"
        tone="dark"
        columns="lg:grid-cols-[380px_minmax(0,1fr)]"
        titles={["Generation Controls", "Upload Files & Results"]}
        hideHeaderFor={["Generation Controls", "Upload Files & Results"]}
      >
        {/* LEFT — Generation Controls */}
        <div className="border-b border-slate-800 bg-slate p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-2">
            <p className="text-base font-semibold text-white">Generation Controls</p>
            <button
              type="button"
              onClick={resetControls}
              className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
            >
              Reset Controls
            </button>
          </div>

          <StudioTabs active="metadata" onSelect={(t) => t === "prompt" && onShowPrompts()} gemini={gemini} mistral={mistral} provider={provider} onProviderChange={onProviderChange} />
          <PlatformSelector platform={platform} onSelect={setPlatform} />
          <PlatformSettings platform={platform} aiGenerated={aiGenerated} onAiGeneratedChange={setAiGenerated} />

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate p-4">
            <div className="py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base text-slate-200">Title Length (max)</span>
                <span className="text-sm text-slate-400">
                  {titleLength} chars (Max {p.titleMax})
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={p.titleMax}
                step={1}
                value={titleLength}
                onChange={(e) => setTitleLength(Number(e.target.value))}
                aria-label="Title Length"
                className="mt-2 w-full accent-cyan"
              />
            </div>

            <div className="py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base text-slate-200">Keywords Count</span>
                <span className="text-sm text-slate-400">
                  {keywordsCount} keywords ({p.kwMin}–{p.kwMax})
                </span>
              </div>
              <input
                type="range"
                min={p.kwMin}
                max={p.kwMax}
                step={1}
                value={keywordsCount}
                onChange={(e) => setKeywordsCount(Number(e.target.value))}
                aria-label="Keywords Count"
                className="mt-2 w-full accent-cyan"
              />
            </div>

            <Toggle label="Single-word keywords" checked={controls.singleWord} onChange={(v) => setControl("singleWord", v)} />

            <div className="py-2">
              <label htmlFor="meta-media-type" className="text-base text-slate-200">
                Media Type Hint
              </label>
              <select
                id="meta-media-type"
                value={controls.mediaType}
                onChange={(e) => setControl("mediaType", e.target.value as MediaType)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100"
              >
                {MEDIA_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <Toggle label="Prefix" checked={controls.prefixOn} onChange={(v) => setControl("prefixOn", v)} />
            {controls.prefixOn && (
              <input
                type="text"
                value={controls.prefixText}
                onChange={(e) => setControl("prefixText", e.target.value)}
                placeholder="Text added before every title"
                aria-label="Prefix text"
                className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
              />
            )}
            <Toggle label="Suffix" checked={controls.suffixOn} onChange={(v) => setControl("suffixOn", v)} />
            {controls.suffixOn && (
              <input
                type="text"
                value={controls.suffixText}
                onChange={(e) => setControl("suffixText", e.target.value)}
                placeholder="Text added after every title"
                aria-label="Suffix text"
                className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
              />
            )}
            <Toggle label="Negative Words for Title" checked={controls.negativeTitleOn} onChange={(v) => setControl("negativeTitleOn", v)} />
            {controls.negativeTitleOn && (
              <input
                type="text"
                value={controls.negativeTitleWords}
                onChange={(e) => setControl("negativeTitleWords", e.target.value)}
                placeholder="Words to keep out of the title, comma separated"
                aria-label="Negative words for title"
                className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
              />
            )}
            <Toggle label="Negative Keywords" checked={controls.negativeKeywords} onChange={(v) => setControl("negativeKeywords", v)} />

            <div className="py-2">
              <label htmlFor="custom-meta-instruction" className="text-base text-slate-200">
                Custom Metadata Instruction
              </label>
              <textarea
                id="custom-meta-instruction"
                value={controls.customInstruction}
                onChange={(e) => setControl("customInstruction", e.target.value)}
                rows={3}
                placeholder="Example: Titles must start with 'AI Generated'. Use short SEO keywords."
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* RIGHT — Upload Files + results.
            Owner (2026-11-30): the WHOLE panel is the drop target, not
            just the dashed box — files dropped anywhere here land in the
            "Uploaded images" list BELOW the dropzone, never on top. */}
        <div
          className="p-4 sm:p-6"
          onDragOver={(e) => {
            if (Array.from(e.dataTransfer.types || []).includes("Files")) {
              e.preventDefault();
              e.stopPropagation();
              setDragging(true);
            }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <h2 className="text-xl font-bold text-white">Upload Files</h2>
          <p className="mt-1 text-base text-slate-400">
            Upload preview images from your stock batch. The Metadata tool will generate a long SEO title, keywords and a description for
            each image.
          </p>

          <div
            role="button"
            tabIndex={0}
            aria-label="Upload image files"
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`mt-4 flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-4 py-12 text-center transition-colors ${
              dragging ? "border-cyan bg-cyan/10" : "border-slate-700 hover:border-slate-500"
            }`}
          >
            <svg className="h-10 w-10 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v1.5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-1.5M7 10l5-5 5 5M12 5v11" />
            </svg>
            <p className="mt-3 text-base font-semibold text-slate-200">Drag &amp; drop files here, or click to select</p>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
              JPG, PNG and WebP only. Only image files are supported for metadata generation right now — EPS, AI and video files are not
              converted.
            </p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button type="button" onClick={useSample} className="mt-3 rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800">
            Or try a sample image
          </button>


          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate px-4 py-3">
            <p className="mr-auto text-base text-slate-400">
              {busy
                ? `Generating metadata… ${doneTotal} of ${files.length} done`
                : files.length === 0
                  ? "No files uploaded yet."
                  : `${files.length} file${files.length > 1 ? "s" : ""} uploaded${generatedCount > 0 ? ` · ${generatedCount} metadata set${generatedCount > 1 ? "s" : ""} generated` : ""}.`}
            </p>
            {/* Phase 5 — Free-plan daily usage (from the DB row; "—" while
                the user_daily_usage table is missing). Paid plans are
                unlimited, so no counter is shown for them. */}
            {quota.isFree && (
              <p className="text-base font-semibold text-slate-300">
                Today: {quota.used === null ? "—" : quota.used} / {quota.limit}
              </p>
            )}
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-300">
              CSV EXPORT AS:
              <select
                value={csvExportAs}
                disabled={generatedCount === 0}
                onChange={(e) => {
                  if (e.target.value === "Original") {
                    exportCsv();
                    setCsvExportAs("");
                  }
                }}
                className="rounded-lg border border-slate-700 bg-slate px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                title="CSV EXPORT AS"
              >
                <option value="" disabled>
                  Select…
                </option>
                <option value="Original">Original</option>
              </select>
            </label>
            <button
              type="button"
              onClick={clearAll}
              disabled={busy || files.length === 0}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              Clear All
            </button>
            {busy && (
              <button
                type="button"
                onClick={stopGeneration}
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
              >
                Stop
              </button>
            )}
            <button
              type="button"
              onClick={() => void generateAll()}
              disabled={busy || files.length === 0 || allDone}
              className={
                allDone
                  ? "rounded-lg bg-emerald-500 px-5 py-2 text-base font-semibold text-white"
                  : "rounded-lg bg-cyan px-5 py-2 text-base font-semibold text-white hover:bg-cyan-dark disabled:opacity-40"
              }
            >
              {busy ? "Generating…" : allDone ? "Metadata generated" : "Generate Metadata"}
            </button>
            {errorCount > 0 && (
              <button
                type="button"
                onClick={() => void generateAll(true)}
                disabled={busy}
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-40"
              >
                Retry failed ({errorCount})
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              disabled={generatedCount === 0}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              Download CSV
            </button>
            <button
              type="button"
              onClick={() => void downloadEmbedded(doneFiles)}
              disabled={generatedCount === 0}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              Download Embedded File
            </button>
          </div>
          {files.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-slate-800 bg-slate px-4 py-3 text-base">
              <p className="font-semibold text-white">Summary:</p>
              <p className="font-medium text-emerald-400">✓ {doneTotal} done</p>
              <p className="font-medium text-amber-300">⏳ {pendingCount} pending</p>
              <p className="font-medium text-red-400">✗ {errorCount} error</p>
            </div>
          )}
          <p className="mt-2 text-sm text-slate-500">
            The images and your keys go straight from your browser to {provider === "mistral" ? "Mistral AI" : "Google Gemini"}. No call is made until you press Generate Metadata.
          </p>

          {error && <p className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-base font-medium text-red-300">{error}</p>}
          {poolNote && <p className="mt-4 rounded-md bg-cyan/10 px-3 py-2 text-base font-medium text-cyan-200">{poolNote}</p>}
          {embedNote && <p className="mt-4 rounded-md bg-amber-500/10 px-3 py-2 text-base font-medium text-amber-300">{embedNote}</p>}

          {files.length === 0 ? (
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate px-4 py-12 text-center">
              <p className="text-base font-medium text-slate-300">Your generated results will appear here.</p>
              <p className="mt-1 text-sm text-slate-500">Upload some images and click &ldquo;Generate Metadata&rdquo;.</p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-semibold text-white">
                  {files.length} file{files.length > 1 ? "s" : ""} — {p.name}
                </p>
                {doneFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      "all-results",
                      doneFiles
                        .map((f) => `File: ${f.name}\nTitle: ${f.title}\nDescription: ${f.description}\nKeywords: ${f.keywords.join(", ")}`)
                        .join("\n\n")
                    )
                  }
                  className={`rounded-lg border px-3 py-1 text-sm font-semibold ${
                    copied === "all-results"
                      ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                      : "border-slate-700 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {copied === "all-results" ? "Copied all ✓" : "Copy all results"}
                </button>
                )}
              </div>
              {files.map((f, i) => (
                f.title ? (
                <article key={f.id} className="rounded-xl border border-slate-800 bg-slate p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-base font-semibold text-slate-200">
                      {i + 1}
                    </span>
                    <p className="min-w-0 flex-1 truncate text-base font-semibold text-white" title={f.name}>
                      {f.name}
                    </p>
                    <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-sm font-semibold text-emerald-300">
                      Done
                    </span>
                    <button
                      type="button"
                      onClick={() => void regenerateOne(f)}
                      disabled={busy}
                      className="shrink-0 rounded-lg border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                    >
                      Regenerate
                    </button>
                  </div>
                  <div className="mt-3 flex gap-4">
                    <div className="relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.dataUrl} alt={f.name} className="h-[110px] w-[140px] rounded-md border border-slate-700 bg-white object-contain p-1" />
                      {!busy && (
                        <button
                          type="button"
                          onClick={() => removeFile(f.id)}
                          aria-label={`Remove ${f.name}`}
                          title="Remove this file"
                          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 shadow-md hover:border-red-500 hover:bg-red-500 hover:text-white"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                        Title ({f.title.length}/{titleLength})
                      </p>
                      <button
                        type="button"
                        onClick={() => void copyText(`title-${f.id}`, f.title)}
                        className={`rounded-lg border px-3 py-1 text-sm font-semibold ${
                          copied === "title-" + f.id
                            ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                            : "border-slate-700 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        {copied === `title-${f.id}` ? "Copied ✓" : "Copy title"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(f, "title")}
                        aria-label="Edit title"
                        className="rounded-lg border border-slate-700 px-2 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                      >
                        ✎
                      </button>
                    </div>
                    {editing?.id === f.id && editing.field === "title" ? (
                      <div className="mt-2">
                        <textarea
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          rows={2}
                          className="w-full rounded-lg border border-cyan/60 bg-slate px-3 py-2 text-base text-slate-200"
                        />
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(f)}
                            className="rounded-lg bg-cyan px-3 py-1 text-sm font-semibold text-white hover:bg-cyan-dark"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 rounded-lg bg-slate px-3 py-2 text-base text-slate-200">{f.title}</p>
                    )}
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Description</p>
                      <button
                        type="button"
                        onClick={() => void copyText(`desc-${f.id}`, f.description)}
                        className={`rounded-lg border px-3 py-1 text-sm font-semibold ${
                          copied === "desc-" + f.id
                            ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                            : "border-slate-700 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        {copied === `desc-${f.id}` ? "Copied ✓" : "Copy description"}
                      </button>
                    </div>
                    <p className="mt-2 rounded-lg bg-slate px-3 py-2 text-base text-slate-200">
                      {f.description || "No description was returned — regenerate to try again."}
                    </p>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                        Keywords ({f.keywords.length}/{p.keywordCap})
                      </p>
                      <button
                        type="button"
                        onClick={() => void copyText(`kw-${f.id}`, f.keywords.join(", "))}
                        className={`rounded-lg border px-3 py-1 text-sm font-semibold ${
                          copied === "kw-" + f.id
                            ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                            : "border-slate-700 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        {copied === `kw-${f.id}` ? "Copied ✓" : "Copy keywords"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(f, "keywords")}
                        aria-label="Edit keywords"
                        className="rounded-lg border border-slate-700 px-2 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                      >
                        ✎
                      </button>
                    </div>
                    {editing?.id === f.id && editing.field === "keywords" ? (
                      <div className="mt-2">
                        <textarea
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          rows={3}
                          className="w-full rounded-lg border border-cyan/60 bg-slate px-3 py-2 text-base text-slate-200"
                        />
                        <p className="mt-1 text-sm text-slate-500">Separate keywords with commas.</p>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(f)}
                            className="rounded-lg bg-cyan px-3 py-1 text-sm font-semibold text-white hover:bg-cyan-dark"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2">
                        {/* Primary keywords first (the ones marketplaces
                            weigh most), then the secondary keywords. */}
                        <p className="text-sm font-semibold text-slate-400">
                          Primary keywords (first {Math.min(PRIMARY_KEYWORD_COUNT, f.keywords.length)})
                        </p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {f.keywords.slice(0, PRIMARY_KEYWORD_COUNT).map((k) => (
                            <span key={k} className="rounded-md border border-cyan/50 bg-cyan/10 px-3 py-1 text-sm text-cyan-100">
                              {k}
                            </span>
                          ))}
                        </div>
                        {f.keywords.length > PRIMARY_KEYWORD_COUNT && (
                          <>
                            <p className="mt-2 text-sm font-semibold text-slate-400">Secondary keywords</p>
                            <div className="mt-1 flex flex-wrap gap-2">
                              {f.keywords.slice(PRIMARY_KEYWORD_COUNT).map((k) => (
                                <span key={k} className="rounded-md bg-slate-800 px-3 py-1 text-sm text-slate-200">
                                  {k}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                    {f.warning && (
                      <p className="mt-2 rounded-md bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-300">⚠ {f.warning}</p>
                    )}
                    {f.removedKeywords.length > 0 && (
                      <p className="mt-2 text-sm text-slate-400">
                        Removed while cleaning: {f.removedKeywords.join(", ")}
                      </p>
                    )}
                    {f.dropped.length > 0 && (
                      <p className="mt-2 text-sm text-amber-300">
                        {f.dropped.length} keyword(s) left out — {p.name} allows {p.keywordCap}. Dropped: {f.dropped.join(", ")}
                      </p>
                    )}
                    {f.usedFallback && (
                      <p className="mt-2 rounded-md bg-cyan/10 px-3 py-2 text-sm font-medium text-cyan-200">
                        This file used the owner&apos;s admin key — it only lifts Google&apos;s limit for this generation, it does not unlock features.
                      </p>
                    )}
                  </div>

                  {f.negativeKeywords.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Negative keywords</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {f.negativeKeywords.map((k) => (
                          <span key={k} className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-1 text-sm text-red-300">
                            {k}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(`all-${f.id}`, `Title: ${f.title}\nDescription: ${f.description}\nKeywords: ${f.keywords.join(", ")}`)
                      }
                      className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
                        copied === "all-" + f.id ? "bg-emerald-500 hover:bg-emerald-600" : "bg-cyan hover:bg-cyan-dark"
                      }`}
                    >
                      {copied === `all-${f.id}` ? "Copied all ✓" : "Copy all"}
                    </button>
                  </div>
                    </div>
                  </div>
                </article>
                ) : (
                <article key={f.id} className="rounded-xl border border-slate-800 bg-slate p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-base font-semibold text-slate-200">
                      {i + 1}
                    </span>
                    <p className="min-w-0 flex-1 truncate text-base font-semibold text-white" title={f.name}>
                      {f.name}
                    </p>
                    <span className="shrink-0 rounded-full border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300">
                      {f.status === "generating" ? "Generating…" : f.status === "error" ? "Failed" : "Pending"}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-4">
                    <div className="relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.dataUrl} alt={f.name} className="h-[110px] w-[140px] rounded-md border border-slate-700 bg-white object-contain p-1" />
                      {!busy && (
                        <button
                          type="button"
                          onClick={() => removeFile(f.id)}
                          aria-label={`Remove ${f.name}`}
                          title="Remove this file"
                          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 shadow-md hover:border-red-500 hover:bg-red-500 hover:text-white"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Title</p>
                      <p className="mt-2 rounded-lg bg-slate px-3 py-2 text-base text-slate-500">
                        {f.status === "error" ? f.error : "—"}
                      </p>
                      <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-slate-400">Keywords</p>
                      <p className="mt-1 text-sm text-slate-500">0 keywords</p>
                      <p className="mt-2 rounded-lg bg-slate px-3 py-2 text-base text-slate-500">—</p>
                    </div>
                  </div>
                </article>
                )
              ))}
              <p className="text-sm text-slate-500">
                Review every word before you submit — you are responsible for the rights to your work, and each marketplace makes its own
                decision.
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4">
            <p className="text-sm text-slate-500">No API keys are stored on any server.</p>
            <button
              type="button"
              onClick={() => setShowHowTo((v) => !v)}
              className="rounded-full border border-cyan/60 px-3 py-1 text-sm font-semibold text-cyan hover:bg-cyan/10"
            >
              How to use
            </button>
          </div>
          {showHowTo && (
            <ol className="mt-3 list-decimal space-y-1 rounded-lg bg-slate px-6 py-3 text-sm leading-relaxed text-slate-400">
              <li>Pick a platform — General, Adobe Stock, Shutterstock, Freepik or Dreamstime — to switch the whole mode.</li>
              <li>Upload one or more JPG, PNG or WebP images (drag &amp; drop, click, or try the sample).</li>
              <li>Add one or more of your own free {provider === "mistral" ? "Mistral" : "Gemini"} API keys — click “Set {provider === "mistral" ? "Mistral" : "Gemini"} key” in the controls panel, paste a key from {provider === "mistral" ? "Mistral Console" : "Google AI Studio"} and save it.</li>
              <li>Adjust the Generation Controls — title length, keywords count, media type, prefix/suffix and your own instruction.</li>
              <li>Press Generate Metadata. Each image is sent to Gemini from your browser, one at a time.</li>
              <li>Copy a title, description or keywords, download all results as CSV, or download the image with its metadata embedded.</li>
            </ol>
          )}
        </div>
      </PanelWorkspace>
    </div>
  );
}
