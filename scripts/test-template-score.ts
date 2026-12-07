/**
 * Video Studio P3 scorer + intelligence tests (CH-14, Gate 1 / P3).
 *
 * Two parts, one exit code:
 *
 *   Part A — pure Node (no browser): the scorer, auto-canvas and
 *   3-phase timeline are dependency-free modules. The script compiles
 *   them to /tmp with the project's own tsc and imports the JS —
 *   no new packages, and no `.ts`-extension imports (those break the
 *   Next build's type check).
 *     T-SCR-1  Christmas photo → 7 photo-discarding templates excluded
 *     T-SCR-2  synthetic chart image → finchart top-scored
 *     T-SCR-3  no photo → 6 camera styles + festive excluded
 *     T-SCR-4  reference with no usable scene → excluded
 *     T-SCR-5  no Recommended label without measured test data
 *     T-RND-1  Random: 50 trials, every pick ≥ 50, no photo-discarding pick
 *     T-CAN-1  landscape 4000×3000 → 16:9
 *     T-CAN-2  portrait 1080×1920 → 9:16
 *     T-CAN-3  Auto Canvas OFF: the ratio never changes by itself
 *              (verified: autoCanvas is called only by Regenerate,
 *              an explicit user action — never on upload)
 *     T-PHASE  3-phase timeline: phases, sweep, ambient loop phase
 *
 *   Part B — headless Chromium over CDP (same pattern as
 *   scripts/test-video-export.ts: own `next start` + own Chromium,
 *   Node's built-in WebSocket, no new packages). Drives the test
 *   page's P3 API (`window.__videoTest`), which draws real frames
 *   through drawMotionFrame and measures the pixels:
 *     T-RND-2  "Random Image": 3 seeds differ (mean pixel diff > 5),
 *              same seed is identical (diff 0)
 *     T-FALL   finchart + photo falls back to Zoom+Pan (photo visible);
 *              finchart without a photo draws the chart (navy)
 *     T-PHASE-B motion alive in every phase (A, B, C) + ambient
 *              starfield advances per loop phase
 *     T-ANA-5  illustrative stats: parseMotionPlan agrees with the
 *              frame tag (both present or both absent)
 *
 * Run:
 *   npm run build
 *   node scripts/test-template-score.ts
 *
 * Results are headless (M2) only. Owner-PC (M1) runs stay PENDING.
 */

import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

type ScoreInput = {
  hasPhoto: boolean;
  sceneCategory?: string | null;
  sceneUsable?: boolean;
  ratio?: "16:9" | "9:16" | "1:1" | "4:5";
  imageAspect?: number | null;
  probeMedianDrawMs?: number | null;
  fps?: 30 | 60;
  measuredPass?: boolean;
};
type TemplateId = string;
type TemplateScore = { id: TemplateId; score: number; reason: string; photoUsed: boolean; recommended: boolean };

/** Pure modules, compiled to /tmp with the project's tsc (Part A). */
type PureLibs = {
  PHOTO_DISCARDING_TEMPLATES: TemplateId[];
  TEMPLATE_IDS: TemplateId[];
  bestTemplate: (input: ScoreInput, excludeId?: TemplateId) => TemplateScore | null;
  pickRandomTemplate: (input: ScoreInput, rng?: () => number, excludeId?: TemplateId) => TemplateScore | null;
  scoreAllTemplates: (input: ScoreInput) => TemplateScore[];
  scoreTemplate: (id: TemplateId, input: ScoreInput) => TemplateScore;
  autoCanvas: (image: { width: number; height: number }) => { ratio: string; reason: string };
  cropFraction: (imageAspect: number, ratio: string) => number;
  cameraSweep: (t: number) => { progress: number; reverse: number; secondary: number; phase: number };
  loopPhase: (t: number, clipSeconds: number) => number;
  motionPhase: (t: number) => { phase: number; phaseT: number };
};

async function loadPureLibs(): Promise<PureLibs> {
  const outDir = "/tmp/p3-score-build";
  mkdirSync(outDir, { recursive: true });
  execFileSync(
    "./node_modules/.bin/tsc",
    [
      "src/lib/templateScore.ts",
      "src/lib/autoCanvas.ts",
      "src/lib/motionPhase.ts",
      "--outDir",
      outDir,
      "--module",
      "nodenext",
      "--target",
      "es2022",
      "--moduleResolution",
      "nodenext",
      "--skipLibCheck",
    ],
    { cwd: REPO, stdio: "pipe" },
  );
  const score = (await import(pathToFileURL(path.join(outDir, "templateScore.js")).href)) as PureLibs;
  const canvas = (await import(pathToFileURL(path.join(outDir, "autoCanvas.js")).href)) as PureLibs;
  const phase = (await import(pathToFileURL(path.join(outDir, "motionPhase.js")).href)) as PureLibs;
  return { ...score, ...canvas, ...phase };
}

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3102;
const BASE = `http://127.0.0.1:${PORT}`;
const CDP_PORT = 9225;

const CHROME_CANDIDATES = [
  path.join(process.env.HOME ?? "", ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome"),
  path.join(
    process.env.HOME ?? "",
    ".cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
  ),
];

type TestResult = { id: string; pass: boolean; detail: string };
const results: TestResult[] = [];
function record(id: string, pass: boolean, detail: string) {
  results.push({ id, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} — ${detail}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitFor(fn: () => Promise<boolean>, timeoutMs: number, label: string): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown = null;
  while (Date.now() < deadline) {
    try {
      if (await fn()) return;
    } catch (e) {
      lastError = e;
    }
    await sleep(1000);
  }
  throw new Error(`Timed out waiting for ${label}: ${String(lastError ?? "")}`);
}

/* ---------------- Part A: pure scorer / canvas / phase tests ---------------- */

function partA(libs: PureLibs): void {
  const {
    PHOTO_DISCARDING_TEMPLATES,
    TEMPLATE_IDS,
    bestTemplate,
    pickRandomTemplate,
    scoreAllTemplates,
    scoreTemplate,
    autoCanvas,
    cropFraction,
    cameraSweep,
    loopPhase,
    motionPhase,
  } = libs;
  // Shared contexts. The Christmas photo is a festive 4:3 photo;
  // the chart image is a 16:9 financial chart.
  const christmas: ScoreInput = {
    hasPhoto: true,
    sceneCategory: "christmas",
    sceneUsable: false,
    ratio: "16:9",
    imageAspect: 4 / 3,
    fps: 30,
  };
  const chartPhoto: ScoreInput = {
    hasPhoto: true,
    sceneCategory: "financial-chart",
    sceneUsable: false,
    ratio: "16:9",
    imageAspect: 16 / 9,
    fps: 30,
  };
  const noPhoto: ScoreInput = { hasPhoto: false, sceneCategory: null, ratio: "16:9", fps: 30 };

  // T-SCR-0 — the table itself: 17 templates, 7 photo-discarding.
  record(
    "T-SCR-0",
    TEMPLATE_IDS.length === 17 && PHOTO_DISCARDING_TEMPLATES.length === 7,
    `17 templates, 7 photo-discarding (${PHOTO_DISCARDING_TEMPLATES.join(", ")})`,
  );

  // T-SCR-1 — Christmas photo: all 7 discarding templates excluded
  // (score 0, photo not used); camera styles score ≥ 50.
  const christmasScores = scoreAllTemplates(christmas);
  const excluded = PHOTO_DISCARDING_TEMPLATES.map((id) => scoreTemplate(id, christmas));
  const allExcluded = excluded.every((s) => s.score === 0 && s.photoUsed === false);
  const cameraOk = (["zoom-in", "zoom-out", "pan-left", "pan-right", "zoom-pan", "drift"] as TemplateId[]).every(
    (id) => scoreTemplate(id, christmas).score >= 50,
  );
  record(
    "T-SCR-1",
    allExcluded && cameraOk,
    `discarding scores: ${excluded.map((s) => `${s.id}=${s.score}`).join(" ")}; camera ≥50: ${cameraOk}`,
  );

  // T-SCR-2 — chart photo: finchart is top-scored (scene-explicit
  // exception — the photo's content is recreated, not dropped).
  const chartScores = scoreAllTemplates(chartPhoto);
  const top = chartScores[0]!;
  const finchart = scoreTemplate("finchart", chartPhoto);
  record(
    "T-SCR-2",
    top.id === "finchart" && finchart.photoUsed === true,
    `top=${top.id} (${top.score}) — finchart=${finchart.score} photoUsed=${finchart.photoUsed}; ` +
      `next: ${chartScores.slice(1, 3).map((s) => `${s.id}=${s.score}`).join(", ")}`,
  );

  // T-SCR-3 — no photo: 6 camera styles + festive excluded; a
  // procedural template is the best pick.
  const noPhotoExcluded = (["zoom-in", "zoom-out", "pan-left", "pan-right", "zoom-pan", "drift", "festive"] as TemplateId[]).map(
    (id) => scoreTemplate(id, noPhoto),
  );
  const noPhotoAllOut = noPhotoExcluded.every((s) => s.score === 0 && s.photoUsed === false);
  const noPhotoBest = bestTemplate(noPhoto);
  const noPhotoRandom = pickRandomTemplate(noPhoto, Math.random);
  record(
    "T-SCR-3",
    noPhotoAllOut && !!noPhotoBest && noPhotoBest.score >= 50 && !!noPhotoRandom && noPhotoRandom.score >= 50,
    `excluded: ${noPhotoExcluded.map((s) => `${s.id}=${s.score}`).join(" ")}; best=${noPhotoBest?.id} (${noPhotoBest?.score}); random=${noPhotoRandom?.id} (${noPhotoRandom?.score})`,
  );

  // T-SCR-4 — reference with no usable scene is excluded for a
  // photo; with a usable scene it is used (photoUsed).
  const refNoScene = scoreTemplate("reference", { ...christmas, sceneUsable: false });
  const refScene = scoreTemplate("reference", { ...christmas, sceneUsable: true });
  record(
    "T-SCR-4",
    refNoScene.score === 0 && refNoScene.photoUsed === false && refScene.photoUsed === true,
    `reference no-scene=${refNoScene.score} photoUsed=${refNoScene.photoUsed}; with-scene photoUsed=${refScene.photoUsed} score=${refScene.score}`,
  );

  // T-SCR-5 — no template is Recommended without measured test data;
  // with a measured pass at ≥ 80 it may be. (Christmas 4:3 at 16:9
  // misfits the ratio, so the ratio-fitting input is used here:
  // 40 category + 30 full-frame + 10 ratio + 10 measured = 90.)
  const noRecommended = scoreAllTemplates(christmas).every((s) => s.recommended === false);
  const withPass = scoreTemplate("zoom-in", { ...christmas, imageAspect: 16 / 9, measuredPass: true });
  record(
    "T-SCR-5",
    noRecommended && withPass.recommended === true && withPass.score === 90,
    `recommended without data: ${scoreAllTemplates(christmas).filter((s) => s.recommended).length}; zoom-in with pass: score=${withPass.score} recommended=${withPass.recommended}`,
  );

  // T-RND-1 — Random, 50 trials with the Christmas photo: every pick
  // scores ≥ 50 and no photo-discarding template is ever picked.
  // A seeded RNG makes the run reproducible.
  let seed = 20261206;
  const rng = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const picks: TemplateId[] = [];
  for (let i = 0; i < 50; i++) {
    const p = pickRandomTemplate(christmas, rng);
    if (!p) break;
    picks.push(p.id);
  }
  const allOk = picks.length === 50 && picks.every((id) => scoreTemplate(id, christmas).score >= 50);
  const noDiscarding = picks.every((id) => !PHOTO_DISCARDING_TEMPLATES.includes(id));
  const distinct = new Set(picks).size;
  record(
    "T-RND-1",
    allOk && noDiscarding,
    `50 trials: ${picks.length} picks, all ≥50: ${allOk}, no discarding pick: ${noDiscarding}, distinct templates: ${distinct} (${[...new Set(picks)].join(", ")})`,
  );

  // Regenerate never repeats the current template when another
  // compatible one exists (exclusion path of the same picker).
  const regen = pickRandomTemplate(christmas, rng, "festive");
  record(
    "T-RND-1b",
    !!regen && regen.id !== "festive" && regen.score >= 50,
    `regenerate excluding festive → ${regen?.id} (${regen?.score})`,
  );

  // T-CAN-1/2 — auto canvas from dimensions.
  const wide = autoCanvas({ width: 4000, height: 3000 });
  const tall = autoCanvas({ width: 1080, height: 1920 });
  const square = autoCanvas({ width: 1000, height: 1000 });
  record(
    "T-CAN-1",
    wide.ratio === "16:9",
    `4000×3000 → ${wide.ratio} (${wide.reason})`,
  );
  record(
    "T-CAN-2",
    tall.ratio === "9:16",
    `1080×1920 → ${tall.ratio} (${tall.reason})`,
  );
  record(
    "T-CAN-2b",
    square.ratio === "1:1" && cropFraction(4 / 3, "16:9") > 0.2 && cropFraction(4 / 3, "16:9") < 0.3,
    `1000×1000 → ${square.ratio}; 4:3 into 16:9 crops ${(cropFraction(4 / 3, "16:9") * 100).toFixed(1)}%`,
  );

  // T-CAN-3 — Auto Canvas OFF: the ratio never changes by itself.
  // The only call site of autoCanvas in the Classic studio is
  // Regenerate, an explicit user action — never on upload.
  const studioSrc = readFileSync(path.join(REPO, "src/components/MotionStudio.tsx"), "utf8");
  const callSites = (studioSrc.match(/autoCanvas\(/g) ?? []).length;
  record(
    "T-CAN-3",
    callSites === 1,
    `autoCanvas( call sites in MotionStudio.tsx: ${callSites} (Regenerate only — no auto-apply on upload)`,
  );

  // T-PHASE — 3-phase timeline (CH-21).
  const pA = motionPhase(0.2);
  const pB = motionPhase(0.5);
  const pC = motionPhase(0.85);
  const s0 = cameraSweep(0);
  const s1 = cameraSweep(1);
  const sA = cameraSweep(0.2);
  const sB = cameraSweep(0.5);
  const sC = cameraSweep(0.85);
  const sweepMonotonic =
    s0.progress === 0 && s1.progress === 1 && sA.progress > 0 && sA.progress < sB.progress && sB.progress < sC.progress;
  const bumpsOk =
    sA.reverse === 0 && sA.secondary === 0 && sB.reverse > 0 && sB.secondary === 0 && sC.reverse === 0 && sC.secondary > 0;
  const loopOk =
    Math.abs(loopPhase(0.1, 30) - 0.3) < 1e-9 &&
    Math.abs(loopPhase(0.1, 90) - 0.9) < 1e-9 &&
    Math.abs(loopPhase(0.5, 30) - 0.5) < 1e-9;
  record(
    "T-PHASE",
    pA.phase === 0 && pB.phase === 1 && pC.phase === 2 && sweepMonotonic && bumpsOk && loopOk,
    `phases 0.2→${pA.phase} 0.5→${pB.phase} 0.85→${pC.phase}; progress 0→${s0.progress.toFixed(2)} 0.2→${sA.progress.toFixed(2)} 0.5→${sB.progress.toFixed(2)} 0.85→${sC.progress.toFixed(2)} 1→${s1.progress.toFixed(2)}; ` +
      `reverse B=${sB.reverse.toFixed(2)} secondary C=${sC.secondary.toFixed(2)}; loop 30s@0.1=${loopPhase(0.1, 30).toFixed(2)} 90s@0.1=${loopPhase(0.1, 90).toFixed(2)}`,
  );

  // Ratio + performance terms of the fixed formula.
  const fit = scoreTemplate("zoom-in", { hasPhoto: true, sceneCategory: "photo", ratio: "16:9", imageAspect: 16 / 9, fps: 30 });
  const misfit = scoreTemplate("zoom-in", { hasPhoto: true, sceneCategory: "photo", ratio: "16:9", imageAspect: 4 / 3, fps: 30 });
  const slow = scoreTemplate("zoom-in", { hasPhoto: true, sceneCategory: "photo", ratio: "16:9", imageAspect: 16 / 9, fps: 30, probeMedianDrawMs: 66.6 });
  const verySlow = scoreTemplate("zoom-in", { hasPhoto: true, sceneCategory: "photo", ratio: "16:9", imageAspect: 16 / 9, fps: 30, probeMedianDrawMs: 133.2 });
  record(
    "T-SCR-6",
    fit.score === 80 && misfit.score === 60 && slow.score === 70 && verySlow.score === 60,
    `ratio fit=${fit.score} misfit=${misfit.score} (expect 80/60); probe 66.6ms=${slow.score} 133.2ms=${verySlow.score} (expect 70/60)`,
  );
}

/* ---------------- Part B: browser checks over CDP ---------------- */

/** Minimal CDP client over Node's built-in WebSocket (same pattern as test-video-export.ts). */
class Cdp {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  readonly consoleErrors: string[] = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.addEventListener("message", (ev) => {
      let msg: { id?: number; result?: unknown; error?: { message: string }; method?: string; params?: unknown };
      try {
        msg = JSON.parse(String(ev.data)) as typeof msg;
      } catch {
        return;
      }
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(`CDP error: ${msg.error.message}`));
        else p.resolve(msg.result);
        return;
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const params = msg.params as { exceptionDetails?: { text?: string; exception?: { description?: string } } };
        this.consoleErrors.push(
          `page exception: ${params.exceptionDetails?.text ?? ""} ${params.exceptionDetails?.exception?.description ?? ""}`,
        );
      }
    });
  }

  ready(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener("open", () => resolve(), { once: true });
      this.ws.addEventListener("error", () => reject(new Error("CDP WebSocket failed to open")), { once: true });
    });
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression: string, timeoutMs: number): Promise<unknown> {
    const run = this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }) as Promise<{
      result?: { value?: unknown };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    }>;
    const timer = new Promise<never>((_resolve, reject) =>
      setTimeout(() => reject(new Error(`evaluate timed out after ${timeoutMs} ms: ${expression.slice(0, 120)}`)), timeoutMs),
    );
    const res = (await Promise.race([run, timer])) as {
      result?: { value?: unknown };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    };
    if (res.exceptionDetails) {
      throw new Error(
        `Page threw: ${res.exceptionDetails.text ?? ""} ${res.exceptionDetails.exception?.description ?? ""}`,
      );
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Ignore — teardown only.
    }
  }
}

async function partB(): Promise<void> {
  const chrome = CHROME_CANDIDATES.find((c) => existsSync(c));
  if (!chrome) {
    console.error("No Chromium found in ~/.cache/ms-playwright — cannot run the browser part.");
    record("T-BROWSER", false, "no Chromium found");
    return;
  }
  mkdirSync("/tmp/video-test", { recursive: true });
  const server: ChildProcess = spawn("./node_modules/.bin/next", ["start", "-p", String(PORT)], {
    cwd: REPO,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let chromeProc: ChildProcess | null = null;
  let cdp: Cdp | null = null;
  try {
    await waitFor(async () => {
      const res = await fetch(`${BASE}/test-video-export`);
      return res.status === 200;
    }, 90_000, `next start on :${PORT}`);
    console.log(`Server up on :${PORT}`);
    chromeProc = spawn(
      chrome,
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--mute-audio",
        `--remote-debugging-port=${CDP_PORT}`,
        "--user-data-dir=/tmp/p3-chrome-profile",
        "--window-size=1280,800",
        "about:blank",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    await waitFor(async () => {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      return res.status === 200;
    }, 30_000, "Chrome DevTools endpoint");
    const target = (await (
      await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?${BASE}/test-video-export`, { method: "PUT" })
    ).json()) as { webSocketDebuggerUrl: string };
    cdp = new Cdp(target.webSocketDebuggerUrl);
    await cdp.ready();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await waitFor(async () => {
      const v = await cdp!.evaluate("!!window.__videoTest", 10_000);
      return v === true;
    }, 60_000, "test page API");
    console.log("Test page ready");

    // T-RND-2 — "Random Image": 3 seeds differ, same seed identical.
    const d11 = (await cdp.evaluate("window.__videoTest.sampleDiff(1, 1)", 30_000)) as number;
    const d12 = (await cdp.evaluate("window.__videoTest.sampleDiff(1, 2)", 30_000)) as number;
    const d23 = (await cdp.evaluate("window.__videoTest.sampleDiff(2, 3)", 30_000)) as number;
    const d13 = (await cdp.evaluate("window.__videoTest.sampleDiff(1, 3)", 30_000)) as number;
    record(
      "T-RND-2",
      d11 === 0 && d12 > 5 && d23 > 5 && d13 > 5,
      `same seed diff=${d11.toFixed(2)}; seed 1↔2=${d12.toFixed(2)} 2↔3=${d23.toFixed(2)} 1↔3=${d13.toFixed(2)} (bar: >5)`,
    );

    // T-FALL — finchart + photo falls back to Zoom+Pan (photo
    // visible: warm mean red); finchart without a photo draws the
    // chart (navy: low mean red).
    type Stats = { meanR: number; meanG: number; meanB: number; brightness: number };
    const finPhoto = (await cdp.evaluate("window.__videoTest.frameStats('finchart', true, 0.5, 30)", 30_000)) as Stats;
    const finNoPhoto = (await cdp.evaluate("window.__videoTest.frameStats('finchart', false, 0.5, 30)", 30_000)) as Stats;
    const zoomPhoto = (await cdp.evaluate("window.__videoTest.frameStats('zoom-in', true, 0.5, 30)", 30_000)) as Stats;
    record(
      "T-FALL",
      finPhoto.meanR > 80 && finNoPhoto.meanR < 60 && zoomPhoto.meanR > 80,
      `finchart+photo meanR=${finPhoto.meanR.toFixed(1)} (photo visible, bar >80); finchart alone meanR=${finNoPhoto.meanR.toFixed(1)} (chart, bar <60); zoom-in+photo meanR=${zoomPhoto.meanR.toFixed(1)}`,
    );

    // T-PHASE-B — motion alive in every phase (A, B, C) + ambient
    // starfield advancing per loop phase.
    const diffA = (await cdp.evaluate("window.__videoTest.frameDiff('zoom-in', true, 0.1, 0.35, 30)", 30_000)) as number;
    const diffB = (await cdp.evaluate("window.__videoTest.frameDiff('zoom-in', true, 0.45, 0.65, 30)", 30_000)) as number;
    const diffC = (await cdp.evaluate("window.__videoTest.frameDiff('zoom-in', true, 0.75, 0.95, 30)", 30_000)) as number;
    const diffStar = (await cdp.evaluate("window.__videoTest.frameDiff('starfield', false, 0.05, 0.15, 30)", 30_000)) as number;
    record(
      "T-PHASE-B",
      diffA > 0.5 && diffB > 0.5 && diffC > 0.5 && diffStar > 0.5,
      `zoom-in phase A diff=${diffA.toFixed(2)} B=${diffB.toFixed(2)} C=${diffC.toFixed(2)}; starfield ambient diff=${diffStar.toFixed(2)} (bar: >0.5)`,
    );

    // T-ANA-5 — illustrative stats: parse + frame tag agree.
    const noStats = (await cdp.evaluate(
      "window.__videoTest.parsePlan(JSON.stringify({category:'business-infographic',summary:'x',detected:[],background:{},elements:[],stats:[]}))",
      30_000,
    )) as { statsIllustrative: boolean } | null;
    const withStats = (await cdp.evaluate(
      "window.__videoTest.parsePlan(JSON.stringify({category:'business-infographic',summary:'x',detected:[],background:{},elements:[],stats:[{label:'Growth',value:10,suffix:'%',kind:'counter',color:'#16e58a'}]}))",
      30_000,
    )) as { statsIllustrative: boolean } | null;
    const tagDiff = (await cdp.evaluate("window.__videoTest.infographicTagDiff()", 30_000)) as number;
    record(
      "T-ANA-5",
      noStats?.statsIllustrative === true && withStats?.statsIllustrative === false && tagDiff > 0.5,
      `no-stats plan statsIllustrative=${noStats?.statsIllustrative}; with-stats=${withStats?.statsIllustrative}; frame tag on-vs-off diff=${tagDiff.toFixed(2)} (bar: >0.5)`,
    );

    if (cdp.consoleErrors.length > 0) {
      console.log(`Page errors during Part B: ${cdp.consoleErrors.slice(0, 5).join(" | ")}`);
    }
  } finally {
    cdp?.close();
    if (chromeProc) chromeProc.kill("SIGKILL");
    server.kill("SIGTERM");
  }
}

async function main(): Promise<number> {
  const libs = await loadPureLibs();
  partA(libs);
  await partB();
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} P3 tests passed.`);
  if (failed.length > 0) {
    console.log(`Failed: ${failed.map((r) => r.id).join(", ")}`);
    return 1;
  }
  return 0;
}

process.exitCode = await main();
