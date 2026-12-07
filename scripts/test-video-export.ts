/**
 * Video Studio P1 render harness (CH-13, Gate 1 / P1).
 *
 * Committed, runnable: drives headless Chromium over CDP (Node 22+ has
 * a built-in WebSocket client — no puppeteer/playwright install), runs
 * real exports through the temporary test page, saves the files to
 * /tmp/video-test/, and verifies each one with ffprobe (the authority).
 *
 * Run:
 *   npm run build
 *   node scripts/test-video-export.ts
 *
 * The harness starts its own `next start` on port 3101 and its own
 * Chromium, and kills both when it finishes. Exit 0 only when every
 * P1 criterion passes.
 *
 * The test page (`src/app/test-video-export/page.tsx`) returns each
 * export as base64 — a Blob is not JSON-serialisable over CDP — and
 * the harness writes the bytes to /tmp/video-test/ and ffprobes
 * them there. (P1-B note, 2026-12-06: the test page was missing
 * from the working tree when P1-B started; it was rebuilt from this
 * harness's `window.__videoTest` contract, and this harness was
 * given the base64 transfer so it can run without it.)
 *
 * Tests:
 *   T-DIMS   getExportDimensions table (16:9/9:16/1:1/4:5 × 720p/1080p/1440p/4K)
 *   T1       10 s / 720p / 30 fps — baseline reproduction (was ~7.3 s short)
 *   T-M-02   30 s / 1080p / 30 fps — P1 main bar: ≥855/900 frames, 29.5–30.5 s
 *   T-FPS-60 10 s / 720p / 60 fps — 1,710–1,890 frames per 30 s scale (≥570/600)
 *   T4-4K    5 s / 4K / 30 fps — no longer collapses: ≥95% frames (≥142/150)
 *   T-VER-1  intentionally short file (30 s cut to 20 s) — verifier must fail it
 *   T-RATIO  5 s / 9:16 / 1080p — file is 1080×1920, ≥95% frames
 *
 * P2 tests (Gate 1 / P2, CH-03/CH-16/CH-17/CH-18/CH-19/CH-32/CH-34/CH-35):
 *   T-RATIO-1 30 s / 9:16 / 1080p — file is 1080×1920, 855–945 frames,
 *             29.5–30.5 s (C17 fix end-to-end through getExportDimensions)
 *   T-DUR-1  no duration < 30 s reachable: custom 20/29 rejected with the
 *             exact message, 30/45/90/120 accepted, MOTION_DURATIONS and
 *             nearestDuration all ≥ 30
 *   T-1440P  5 s / 1440p (2560×1440) / 30 fps — file is 2560×1440, ≥95% frames
 *   T-FORMAT format picker availability: MOV unavailable with the honest
 *             reason, MP4/WebM available in this browser
 *   T-PROBE  capability probe returns measured numbers + a rating at
 *             720p/30 and at 4K/60, with the 500 MB blob budget check
 *
 * Results are headless (M2) only. Owner-PC (M1) runs stay PENDING.
 */

import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3101;
const BASE = `http://127.0.0.1:${PORT}`;
const CDP_PORT = 9224;
const OUT_DIR = "/tmp/video-test";

const CHROME_CANDIDATES = [
  path.join(
    process.env.HOME ?? "",
    ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome",
  ),
  path.join(
    process.env.HOME ?? "",
    ".cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
  ),
];

type Probe = {
  formatName: string;
  duration: number;
  width: number;
  height: number;
  codec: string;
  avgFps: number | null;
  frames: number;
};

type TestResult = { id: string; pass: boolean; detail: string };

const results: TestResult[] = [];
function record(id: string, pass: boolean, detail: string) {
  results.push({ id, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} — ${detail}`);
}

function ffprobe(file: string, countFrames: boolean): Probe {
  const args = [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height,codec_name,avg_frame_rate,nb_read_frames",
    "-show_entries",
    "format=format_name,duration",
    "-of",
    "json",
  ];
  if (countFrames) args.unshift("-count_frames");
  const out = execFileSync("ffprobe", [...args, file], {
    encoding: "utf8",
    timeout: 120_000,
  });
  const json = JSON.parse(out) as {
    streams: {
      width: number;
      height: number;
      codec_name: string;
      avg_frame_rate: string;
      nb_read_frames?: string;
    }[];
    format: { format_name: string; duration: string };
  };
  const s = json.streams[0];
  if (!s) throw new Error(`ffprobe found no video stream in ${file}`);
  let avgFps: number | null = null;
  const m = /^(\d+)\/(\d+)$/.exec(s.avg_frame_rate ?? "0/0");
  if (m && Number(m[2]) > 0) avgFps = Number(m[1]) / Number(m[2]);
  const duration = Number(json.format.duration);
  const frames = s.nb_read_frames !== undefined ? Number(s.nb_read_frames) : -1;
  // WebM reports avg_frame_rate 0/0 — derive fps from frames/duration.
  if ((avgFps === null || avgFps === 0) && frames > 0 && duration > 0) {
    avgFps = frames / duration;
  }
  return {
    formatName: json.format.format_name,
    duration,
    width: s.width,
    height: s.height,
    codec: s.codec_name,
    avgFps,
    frames,
  };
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

/** Minimal CDP client over Node's built-in WebSocket. */
class Cdp {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (v: unknown) => void; reject: (e: Error) => void }
  >();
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
      if (msg.method === "Runtime.consoleAPICalled") {
        const params = msg.params as { type?: string; args?: { value?: unknown; description?: string }[] };
        if (params.type === "error") {
          this.consoleErrors.push(
            `console.error: ${(params.args ?? []).map((a) => String(a.value ?? a.description ?? "")).join(" ")}`,
          );
        }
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
    const run = this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    }) as Promise<{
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

async function main(): Promise<number> {
  const chrome = CHROME_CANDIDATES.find((c) => existsSync(c));
  if (!chrome) {
    console.error("No Chromium found in ~/.cache/ms-playwright — cannot run the harness.");
    return 2;
  }
  mkdirSync(OUT_DIR, { recursive: true });

  // 1. Production server (assumes `npm run build` already ran).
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

    // 2. Headless Chromium over CDP.
    chromeProc = spawn(
      chrome,
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--mute-audio",
        `--remote-debugging-port=${CDP_PORT}`,
        "--user-data-dir=/tmp/p1-chrome-profile",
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

    const mp4 = (await cdp.evaluate("window.__videoTest.mp4Supported()", 10_000)) as boolean;
    const format = mp4 ? "mp4" : "webm";
    console.log(`Browser MP4 recording supported: ${mp4} — harness uses ${format.toUpperCase()}`);

    type ExportOutcome = {
      fileName: string;
      sizeBytes: number;
      format: string;
      verify: {
        passed: boolean;
        failures: string[];
        durationSec: number | null;
        fpsMeasured: number | null;
        fpsMethod: string;
        framesExpected: number;
        framesEstimated: number | null;
        width: number | null;
        height: number | null;
        container: string;
        codec: string;
      };
      scheduler: {
        totalFrames: number;
        framesDrawn: number;
        slowFrames: number;
        maxDrawMs: number;
        medianDrawMs: number;
        wallClockMs: number;
      };
      wallMs: number;
      /** Base64 of the exported file — the harness writes it to
          /tmp/video-test/ before ffprobing it. */
      dataBase64: string;
    };
    const sched = (o: ExportOutcome) =>
      `sched drawn=${o.scheduler.framesDrawn}/${o.scheduler.totalFrames} slow=${o.scheduler.slowFrames} medianDraw=${o.scheduler.medianDrawMs.toFixed(1)}ms maxDraw=${o.scheduler.maxDrawMs.toFixed(1)}ms schedWall=${Math.round(o.scheduler.wallClockMs)}ms`;
    const runExport = async (opts: {
      width: number;
      height: number;
      durationSec: number;
      fps: 30 | 60;
    }): Promise<ExportOutcome> => {
      const expr = `window.__videoTest.runExport(${JSON.stringify({ ...opts, format })})`;
      const outcome = (await cdp!.evaluate(expr, 300_000)) as ExportOutcome;
      // The page returns the file as base64 (a Blob cannot cross
      // CDP as JSON); write the bytes out so ffprobe can read them.
      writeFileSync(
        path.join(OUT_DIR, outcome.fileName),
        Buffer.from(outcome.dataBase64, "base64"),
      );
      return outcome;
    };

    // T-DIMS — dimension table (CH-04).
    const dims = (await cdp.evaluate(
      `JSON.stringify({
        "720p": { "16:9": window.__videoTest.dims("720p","16:9"), "9:16": window.__videoTest.dims("720p","9:16"), "1:1": window.__videoTest.dims("720p","1:1"), "4:5": window.__videoTest.dims("720p","4:5") },
        "1080p": { "16:9": window.__videoTest.dims("1080p","16:9"), "9:16": window.__videoTest.dims("1080p","9:16"), "1:1": window.__videoTest.dims("1080p","1:1"), "4:5": window.__videoTest.dims("1080p","4:5") },
        "1440p": { "16:9": window.__videoTest.dims("1440p","16:9"), "9:16": window.__videoTest.dims("1440p","9:16"), "1:1": window.__videoTest.dims("1440p","1:1"), "4:5": window.__videoTest.dims("1440p","4:5") },
        "4k": { "16:9": window.__videoTest.dims("4k","16:9"), "9:16": window.__videoTest.dims("4k","9:16"), "1:1": window.__videoTest.dims("4k","1:1"), "4:5": window.__videoTest.dims("4k","4:5") }
      })`,
      10_000,
    )) as string;
    const expectedDims: Record<string, Record<string, { w: number; h: number }>> = {
      "720p": { "16:9": { w: 1280, h: 720 }, "9:16": { w: 720, h: 1280 }, "1:1": { w: 720, h: 720 }, "4:5": { w: 720, h: 900 } },
      "1080p": { "16:9": { w: 1920, h: 1080 }, "9:16": { w: 1080, h: 1920 }, "1:1": { w: 1080, h: 1080 }, "4:5": { w: 1080, h: 1350 } },
      "1440p": { "16:9": { w: 2560, h: 1440 }, "9:16": { w: 1440, h: 2560 }, "1:1": { w: 1440, h: 1440 }, "4:5": { w: 1440, h: 1800 } },
      "4k": { "16:9": { w: 3840, h: 2160 }, "9:16": { w: 2160, h: 3840 }, "1:1": { w: 2160, h: 2160 }, "4:5": { w: 2160, h: 2700 } },
    };
    record("T-DIMS", dims === JSON.stringify(expectedDims), `getExportDimensions table matches CH-04 spec: ${dims}`);

    // T1 — 10 s / 720p / 30 fps baseline.
    const t1 = await runExport({ width: 1280, height: 720, durationSec: 10, fps: 30 });
    const t1probe = ffprobe(path.join(OUT_DIR, t1.fileName), true);
    record(
      "T1",
      t1probe.duration >= 9.5 &&
        t1probe.duration <= 10.5 &&
        t1probe.frames >= 285 &&
        t1.verify.passed,
      `ffprobe ${t1probe.frames} frames, ${t1probe.duration.toFixed(2)} s, ${t1probe.width}×${t1probe.height}, ${t1probe.formatName}; client verify passed=${t1.verify.passed} fps=${t1.verify.fpsMeasured} (${t1.verify.fpsMethod}) framesEst=${t1.verify.framesEstimated}; ${sched(t1)}; wall ${t1.wallMs} ms`,
    );

    // T-M-02 — P1 main bar: 30 s / 1080p / 30 fps.
    const main = await runExport({ width: 1920, height: 1080, durationSec: 30, fps: 30 });
    const mainProbe = ffprobe(path.join(OUT_DIR, main.fileName), true);
    const fpsOk = mainProbe.avgFps !== null && mainProbe.avgFps >= 29 && mainProbe.avgFps <= 31;
    const durOk = mainProbe.duration >= 29.5 && mainProbe.duration <= 30.5;
    const framesOk = mainProbe.frames >= 855;
    const clientAgree =
      main.verify.durationSec !== null &&
      Math.abs(main.verify.durationSec - mainProbe.duration) / mainProbe.duration <= 0.02 &&
      main.verify.framesEstimated !== null &&
      Math.abs(main.verify.framesEstimated - mainProbe.frames) / Math.max(1, mainProbe.frames) <= 0.02;
    record(
      "T-M-02",
      framesOk && durOk && fpsOk && main.verify.passed && clientAgree,
      `ffprobe ${mainProbe.frames}/900 frames, ${mainProbe.duration.toFixed(2)} s, avg fps ${mainProbe.avgFps?.toFixed(2) ?? "?"}, ${mainProbe.width}×${mainProbe.height}, ${mainProbe.codec}, ${mainProbe.formatName}; client verify passed=${main.verify.passed} fps=${main.verify.fpsMeasured} (${main.verify.fpsMethod}) framesEst=${main.verify.framesEstimated} (agree ±2%: ${clientAgree}); ${sched(main)}; wall ${main.wallMs} ms`,
    );

    // T-FPS-60 — 10 s / 720p / 60 fps (≥570/600 frames, fps 58–62).
    const fps60 = await runExport({ width: 1280, height: 720, durationSec: 10, fps: 60 });
    const fps60probe = ffprobe(path.join(OUT_DIR, fps60.fileName), true);
    record(
      "T-FPS-60",
      fps60probe.frames >= 570 &&
        fps60probe.avgFps !== null &&
        fps60probe.avgFps >= 58 &&
        fps60probe.avgFps <= 62 &&
        fps60probe.duration >= 9.5 &&
        fps60probe.duration <= 10.5,
      `ffprobe ${fps60probe.frames}/600 frames, ${fps60probe.duration.toFixed(2)} s, avg fps ${fps60probe.avgFps?.toFixed(2) ?? "?"}; client verify passed=${fps60.verify.passed} fps=${fps60.verify.fpsMeasured} (${fps60.verify.fpsMethod}); ${sched(fps60)}; wall ${fps60.wallMs} ms`,
    );

    // T4-4K — 5 s / 4K / 30 fps must not collapse (≥142/150 frames).
    // P1 criterion is frames only: on this VM the software-canvas
    // draw at 4K is slower than the 33 ms slot, so wall-clock (and
    // the file duration) stretches — recorded here as a measured M2
    // limitation, not hidden. The verifier flags the long file
    // honestly in the product.
    const fourK = await runExport({ width: 3840, height: 2160, durationSec: 5, fps: 30 });
    const fourKprobe = ffprobe(path.join(OUT_DIR, fourK.fileName), true);
    record(
      "T4-4K",
      fourKprobe.frames >= 142 &&
        fourKprobe.width === 3840 &&
        fourKprobe.height === 2160,
      `ffprobe ${fourKprobe.frames}/150 frames, ${fourKprobe.duration.toFixed(2)} s (requested 5.00 s — stretched on M2, see report), ${fourKprobe.width}×${fourKprobe.height}; client verify passed=${fourK.verify.passed} fps=${fourK.verify.fpsMeasured} (${fourK.verify.fpsMethod}) (duration failure expected on M2); ${sched(fourK)}; wall ${fourK.wallMs} ms`,
    );

    // T-RATIO — 5 s / 9:16 / 1080p → 1080×1920 file.
    const ratio = await runExport({ width: 1080, height: 1920, durationSec: 5, fps: 30 });
    const ratioProbe = ffprobe(path.join(OUT_DIR, ratio.fileName), true);
    record(
      "T-RATIO",
      ratioProbe.width === 1080 && ratioProbe.height === 1920 && ratioProbe.frames >= 142,
      `ffprobe ${ratioProbe.frames}/150 frames, ${ratioProbe.width}×${ratioProbe.height}, ${ratioProbe.duration.toFixed(2)} s; client verify passed=${ratio.verify.passed} fps=${ratio.verify.fpsMeasured} (${ratio.verify.fpsMethod}); ${sched(ratio)}`,
    );

    // T-RATIO-1 — P2: 30 s / 9:16 / 1080p via getExportDimensions
    // (C17 fix end-to-end: the 9:16 preview must export as
    // 1080×1920, with the full 30 s / 855–945 frames).
    const dims916 = (await cdp.evaluate(
      `JSON.stringify(window.__videoTest.dims("1080p","9:16"))`,
      10_000,
    )) as string;
    const { w: ratioW, h: ratioH } = JSON.parse(dims916) as { w: number; h: number };
    const ratio1 = await runExport({ width: ratioW, height: ratioH, durationSec: 30, fps: 30 });
    const ratio1probe = ffprobe(path.join(OUT_DIR, ratio1.fileName), true);
    record(
      "T-RATIO-1",
      ratioW === 1080 &&
        ratioH === 1920 &&
        ratio1probe.width === 1080 &&
        ratio1probe.height === 1920 &&
        ratio1probe.frames >= 855 &&
        ratio1probe.frames <= 945 &&
        ratio1probe.duration >= 29.5 &&
        ratio1probe.duration <= 30.5 &&
        ratio1.verify.passed,
      `dims(1080p,9:16)=${ratioW}×${ratioH}; ffprobe ${ratio1probe.frames}/900 frames, ${ratio1probe.duration.toFixed(2)} s, ${ratio1probe.width}×${ratio1probe.height}, ${ratio1probe.formatName}; client verify passed=${ratio1.verify.passed} fps=${ratio1.verify.fpsMeasured} (${ratio1.verify.fpsMethod}); ${sched(ratio1)}; wall ${ratio1.wallMs} ms`,
    );

    // T-DUR-1 — P2: no duration < 30 s reachable (CH-53).
    const durChecks = (await cdp.evaluate(
      `JSON.stringify(window.__videoTest.durationChecks())`,
      10_000,
    )) as string;
    const dc = JSON.parse(durChecks) as {
      minDurationSec: number;
      rejection: string;
      validate: Record<string, { ok: boolean; value?: number; error?: string }>;
      motionDurations: number[];
      nearest: Record<string, number>;
      sceneDurations: number[];
    };
    const durFloorOk =
      dc.minDurationSec === 30 &&
      dc.rejection === "Minimum duration is 30 seconds" &&
      dc.validate["20"]?.ok === false &&
      dc.validate["20"]?.error === "Minimum duration is 30 seconds" &&
      dc.validate["29"]?.ok === false &&
      dc.validate["29"]?.error === "Minimum duration is 30 seconds" &&
      dc.validate["30"]?.ok === true &&
      dc.validate["30"]?.value === 30 &&
      dc.validate["45"]?.ok === true &&
      dc.validate["90"]?.ok === true &&
      dc.validate["120"]?.ok === true &&
      dc.validate["121"]?.ok === true &&
      dc.validate["121"]?.value === 120 &&
      JSON.stringify(dc.motionDurations) === JSON.stringify([30, 45, 60, 90]) &&
      Object.values(dc.nearest).every((n) => n >= 30) &&
      dc.sceneDurations.every((n) => n >= 30);
    record(
      "T-DUR-1",
      durFloorOk,
      `floor=${dc.minDurationSec}s rejection="${dc.rejection}"; validate(20)=${JSON.stringify(dc.validate["20"])} validate(29)=${JSON.stringify(dc.validate["29"])} validate(30)=${JSON.stringify(dc.validate["30"])} validate(121)=${JSON.stringify(dc.validate["121"])}; MOTION_DURATIONS=[${dc.motionDurations.join(",")}]; nearest(5..90)=${JSON.stringify(dc.nearest)}; SCENE_DURATIONS=[${dc.sceneDurations.join(",")}]`,
    );

    // T-1440P — P2: 5 s / 1440p (2560×1440) / 30 fps renders.
    // Bar mirrors T4-4K (P1): frames ≥95% + exact dimensions. On
    // M2 the software encoder stretches the wall-clock at large
    // sizes (run 1: 8.13 s, run 2: 8.47 s for a 5 s render — same
    // mechanism as 4K's 16.84–16.92 s), so the verifier honestly
    // flags the long file; the stretch is recorded here, not hidden,
    // and full duration verification at 1440p stays PENDING on M1
    // (owner PC). Closing the duration aspect by written limitation
    // is the route AC-3 allows for resolutions.
    const dims1440 = (await cdp.evaluate(
      `JSON.stringify(window.__videoTest.dims("1440p","16:9"))`,
      10_000,
    )) as string;
    const { w: w1440, h: h1440 } = JSON.parse(dims1440) as { w: number; h: number };
    const t1440 = await runExport({ width: w1440, height: h1440, durationSec: 5, fps: 30 });
    const t1440probe = ffprobe(path.join(OUT_DIR, t1440.fileName), true);
    record(
      "T-1440P",
      w1440 === 2560 &&
        h1440 === 1440 &&
        t1440probe.width === 2560 &&
        t1440probe.height === 1440 &&
        t1440probe.frames >= 142,
      `dims(1440p,16:9)=${w1440}×${h1440}; ffprobe ${t1440probe.frames}/150 frames, ${t1440probe.duration.toFixed(2)} s (requested 5.00 s — stretched on M2, see report), ${t1440probe.width}×${t1440probe.height}; client verify passed=${t1440.verify.passed} fps=${t1440.verify.fpsMeasured} (${t1440.verify.fpsMethod}) (duration failure expected on M2); ${sched(t1440)}; wall ${t1440.wallMs} ms`,
    );

    // T-FORMAT — P2: format picker availability per browser (CH-19).
    const fmtAvail = (await cdp.evaluate(
      `JSON.stringify(window.__videoTest.formatAvailability())`,
      10_000,
    )) as string;
    const fa = JSON.parse(fmtAvail) as {
      mov: { available: boolean; reason?: string };
      mp4Supported: boolean;
      webmSupported: boolean;
    };
    record(
      "T-FORMAT",
      fa.mov.available === false &&
        typeof fa.mov.reason === "string" &&
        fa.mov.reason.includes("not yet available") &&
        fa.mp4Supported === true &&
        fa.webmSupported === true,
      `MOV available=${fa.mov.available} reason="${fa.mov.reason ?? ""}"; MP4 supported=${fa.mp4Supported}; WebM supported=${fa.webmSupported}`,
    );

    // T-PROBE — P2: capability probe returns measured numbers + rating
    // (CH-03) at 720p/30 and at 4K/60, with the blob-budget check.
    type ProbeOut = {
      rating: string;
      medianDrawMs: number;
      maxDrawMs: number;
      estimatedWallSec: number;
      wallMultiple: number;
      blobBytesEstimate: number;
      blobWithinBudget: boolean;
      summary: string;
    };
    const p720 = (await cdp.evaluate(
      `window.__videoTest.probeRender({tier:"720p",width:1280,height:720,durationSec:30,fps:30,format:${JSON.stringify(format)},bitrateMbps:8})`,
      60_000,
    )) as ProbeOut;
    const p4k60 = (await cdp.evaluate(
      `window.__videoTest.probeRender({tier:"4k",width:3840,height:2160,durationSec:30,fps:60,format:${JSON.stringify(format)},bitrateMbps:8})`,
      120_000,
    )) as ProbeOut;
    // Null-safe number formatting: a missing probe field must fail
    // the test, never crash the harness (P2 run 1 crashed here
    // because JSON.stringify was applied to the probe Promise).
    const num = (n: unknown, d = 1) =>
      typeof n === "number" && Number.isFinite(n) ? n.toFixed(d) : "?";
    const probeOk =
      ["sustainable", "slow-but-possible", "not-sustainable"].includes(p720.rating) &&
      Number.isFinite(p720.medianDrawMs) &&
      p720.medianDrawMs > 0 &&
      Number.isFinite(p720.wallMultiple) &&
      p720.wallMultiple >= 1 &&
      p720.blobWithinBudget === true &&
      p720.blobBytesEstimate === 30_000_000 &&
      ["sustainable", "slow-but-possible", "not-sustainable"].includes(p4k60.rating) &&
      Number.isFinite(p4k60.medianDrawMs) &&
      p4k60.medianDrawMs > 0 &&
      Number.isFinite(p4k60.estimatedWallSec) &&
      p4k60.estimatedWallSec > 0 &&
      p4k60.blobWithinBudget === true;
    record(
      "T-PROBE",
      probeOk,
      `720p/30: rating=${p720.rating} medianDraw=${num(p720.medianDrawMs)}ms maxDraw=${num(p720.maxDrawMs)}ms wall×${num(p720.wallMultiple, 2)} estWall=${num(p720.estimatedWallSec)}s blob=${p720.blobBytesEstimate}B withinBudget=${p720.blobWithinBudget}; 4K/60: rating=${p4k60.rating} medianDraw=${num(p4k60.medianDrawMs)}ms wall×${num(p4k60.wallMultiple, 2)} estWall=${num(p4k60.estimatedWallSec)}s withinBudget=${p4k60.blobWithinBudget}`,
    );

    // T-VER-1 — intentionally short file: cut the 30 s export to 20 s.
    const shortName = `p1-short-20s.${format}`;
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-v",
        "error",
        "-i",
        path.join(OUT_DIR, main.fileName),
        "-t",
        "20",
        "-c",
        "copy",
        path.join(OUT_DIR, shortName),
      ],
      { timeout: 60_000 },
    );
    const shortProbe = ffprobe(path.join(OUT_DIR, shortName), false);
    // The page cannot read /tmp, so the harness sends the short file
    // in as base64 for the verifier to measure.
    const shortB64 = readFileSync(path.join(OUT_DIR, shortName)).toString("base64");
    const verShort = (await cdp.evaluate(
      `window.__videoTest.verifyFile(${JSON.stringify(shortB64)}, ${JSON.stringify({
        durationSec: 30,
        fps: 30,
        width: 1920,
        height: 1080,
        format,
      })})`,
      120_000,
    )) as ExportOutcome["verify"];
    record(
      "T-VER-1",
      verShort.passed === false &&
        verShort.durationSec !== null &&
        Math.abs(verShort.durationSec - shortProbe.duration) < 1 &&
        verShort.failures.some((f) => f.includes("Duration")),
      `ffprobe short file is ${shortProbe.duration.toFixed(2)} s; verifier passed=${verShort.passed}, measured=${verShort.durationSec?.toFixed(2) ?? "?"} s, failures=[${verShort.failures.join(" | ")}]`,
    );

    if (cdp.consoleErrors.length > 0) {
      console.log("Page console errors/exceptions seen during the run:");
      for (const e of cdp.consoleErrors) console.log(`  ${e}`);
    }
  } finally {
    cdp?.close();
    if (chromeProc && !chromeProc.killed) chromeProc.kill("SIGTERM");
    if (!server.killed) {
      server.kill("SIGTERM");
      await sleep(1000);
      if (!server.killed) server.kill("SIGKILL");
    }
  }

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} P1+P2 harness tests passed (headless M2 only).`);
  return failed === 0 ? 0 : 1;
}

process.exitCode = await main();
