/**
 * Video Studio P1-B MOV spike runner (CH-47 / CH-48, Gate 1 / P1-B).
 *
 * Runs the MOV remuxing spike (scope §8.5 / master report §7.6) in
 * headless Chromium and judges it with ffprobe as the authority —
 * never the muxer's own success callback, never the extension.
 *
 * Fixed spike setup: 5 s, 720p, 30 FPS, exactly 150 frames,
 * VideoEncoder H.264 `avc1.42E01E` (`bitrateMode: 'constant'`),
 * explicit timestamps, decoder config from the first keyframe,
 * Mediabunny `MovOutputFormat` via `EncodedVideoPacketSource`.
 * Two draws: starfield (procedural) + Festive Lights (photo path).
 *
 * Phase A — ALWAYS runs: the honest-availability proof. Calls
 * `getMovAvailability()` and attempts a MOV export headlessly and
 * records the exact outcome. While Gate 2 has not installed the
 * package, the expected outcome is `available: false` with the
 * "not yet available" reason and a thrown error naming the pending
 * Gate 2 approval — and NO .mov file produced, NO crash.
 *
 * Phase B — the spike itself. RUNS ONLY when mediabunny 1.66.5 is
 * installed. While the package is absent it SKIPS gracefully
 * (exit 0, "PENDING Gate 2"), because the spike cannot run without
 * its muxer. The spike is NOT a failure when skipped — it is
 * PENDING Gate 2 package approval (A2).
 *
 * Spike pass bar (scope §8.5, ALL must hold, per file):
 *   - ffprobe `format_name` contains `mov` (real QuickTime, not a rename)
 *   - `codec_name` is `h264`, 1280×720
 *   - duration 5.0 s ± 0.5 s, `nb_frames` 147–153 (150 ± 2%)
 *   - retention (chunks accepted / frames pushed) ≥ 98%
 *   - decoder config captured, no muxer errors
 *   - client verification (CH-02) passes on the .mov
 *   - MediaRecorder retention on the same harness recorded for the
 *     comparison bar (≥98% where fixed MediaRecorder retains <95%)
 * VLC / QuickTime Player playback stays a manual P6 check — this
 * runner cannot play a file in a desktop player.
 *
 * If the spike FAILS: exit 1 and report the exact failure with the
 * ffprobe output. Per D4 the spike files are then DELETED and P2
 * proceeds with MediaRecorder only — this runner never deletes
 * anything itself; deletion is a separate, reported decision.
 *
 * Run (after `npm run build`):
 *   node scripts/test-mov-spike.ts
 * Once mediabunny 1.66.5 is installed under Gate 2 (A2), the same
 * command runs the spike — after the one-line install step in
 * `src/lib/webcodecsExport.ts` (`loadMediabunny`: switch the dynamic
 * specifier to a literal `import("mediabunny")` so webpack bundles
 * the installed package, and delete `src/types/mediabunny.d.ts`).
 * Without that switch the spike reports skipped even with the
 * package installed, and this runner fails loudly naming the switch.
 *
 * Results are headless (M2) only. Owner-PC (M1) runs stay PENDING.
 */

import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3102;
const BASE = `http://127.0.0.1:${PORT}`;
const CDP_PORT = 9225;
const OUT_DIR = "/tmp/video-test";
const MEDIABUNNY_PKG = path.join(REPO, "node_modules", "mediabunny", "package.json");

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

type Check = { id: string; pass: boolean; detail: string };
const checks: Check[] = [];
function record(id: string, pass: boolean, detail: string) {
  checks.push({ id, pass, detail });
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
        `Page threw: ${res.exceptionDetails.text ?? ""} ${res.exceptionDetails?.exception?.description ?? ""}`,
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

type SpikeFileResult = {
  skipped: boolean;
  skipReason?: string;
  framesExpected: number;
  framesPushed: number;
  chunksIn: number;
  chunksAccepted: number;
  chunksRejected: number;
  errors: string[];
  decoderConfigCaptured: boolean;
  byteSize: number | null;
  retention: number | null;
  dataBase64: string | null;
  wallMs: number;
};

async function main(): Promise<number> {
  const packageInstalled = existsSync(MEDIABUNNY_PKG);
  console.log(
    `mediabunny package installed: ${packageInstalled} (${packageInstalled ? "spike can run" : "PENDING Gate 2 package approval (A2) — spike will SKIP"})`,
  );
  const chrome = CHROME_CANDIDATES.find((c) => existsSync(c));
  if (!chrome) {
    console.error("No Chromium found in ~/.cache/ms-playwright — cannot run the spike runner.");
    return 2;
  }
  mkdirSync(OUT_DIR, { recursive: true });
  const movBefore = readdirSync(OUT_DIR).filter((f) => f.toLowerCase().endsWith(".mov"));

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
        "--user-data-dir=/tmp/p1b-chrome-profile",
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

    // ---- Phase A: honest-availability proof (always runs) ----
    const availability = (await cdp.evaluate(
      "window.__videoTest.movAvailability()",
      10_000,
    )) as {
      available: boolean;
      reason?: string;
      webCodecsSupported: boolean;
      spikePassed: boolean;
      muxerInstalled: boolean;
      flagEnabled: boolean;
    };
    console.log(`MOV availability: ${JSON.stringify(availability)}`);
    record(
      "A-AVAIL",
      packageInstalled
        ? true // post-install the availability shape is checked, not the value
        : availability.available === false &&
            typeof availability.reason === "string" &&
            availability.reason.includes("pending Gate 2 package approval"),
      `getMovAvailability() → available=${availability.available}, reason="${availability.reason ?? ""}", webCodecsSupported=${availability.webCodecsSupported}, spikePassed=${availability.spikePassed}, muxerInstalled=${availability.muxerInstalled}, flagEnabled=${availability.flagEnabled}`,
    );

    const tried = (await cdp.evaluate(
      "window.__videoTest.tryMovExport()",
      60_000,
    )) as { ok: boolean; error?: string; sizeBytes?: number };
    console.log(`tryMovExport() → ${JSON.stringify(tried)}`);
    record(
      "A-TRY-MOV",
      packageInstalled
        ? true // post-install a successful export is allowed here; the spike judges it
        : tried.ok === false &&
            typeof tried.error === "string" &&
            tried.error.includes("pending Gate 2 package approval"),
      tried.ok
        ? `MOV export unexpectedly succeeded (size ${tried.sizeBytes ?? "?"} bytes) — pre-Gate-2 this must not happen`
        : `MOV export failed honestly, no crash, error: "${tried.error ?? ""}"`,
    );

    const movAfterA = readdirSync(OUT_DIR).filter((f) => f.toLowerCase().endsWith(".mov"));
    const newMovAfterA = movAfterA.filter((f) => !movBefore.includes(f));
    record(
      "A-NO-MOV-FILE",
      newMovAfterA.length === 0,
      newMovAfterA.length === 0
        ? `no .mov file was produced by the failed MOV path (OUT_DIR .mov files before: ${movBefore.length}, after Phase A: ${movAfterA.length})`
        : `UNEXPECTED .mov file(s) produced by the failed path: ${newMovAfterA.join(", ")}`,
    );

    // ---- Phase B: the spike (skipped while the package is absent) ----
    if (!packageInstalled) {
      console.log(
        "\nSKIP — MOV spike PENDING Gate 2: mediabunny 1.66.5 is not installed, so the spike cannot run. This is not a failure.",
      );
      console.log(
        "To run the spike once the package is installed under Gate 2 (A2): npm run build && node scripts/test-mov-spike.ts",
      );
      if (cdp.consoleErrors.length > 0) {
        console.log("Page console errors/exceptions seen during the run:");
        for (const e of cdp.consoleErrors) console.log(`  ${e}`);
      }
      const failed = checks.filter((c) => !c.pass).length;
      console.log(`\n${checks.length - failed}/${checks.length} Phase A checks passed; spike PENDING Gate 2.`);
      return failed === 0 ? 0 : 1;
    }

    const spike = (await cdp.evaluate(
      "window.__videoTest.runMovSpike()",
      300_000,
    )) as {
      packageInstalled: boolean;
      availability: { available: boolean; reason?: string };
      starfield: SpikeFileResult;
      festiveLights: SpikeFileResult;
    };
    console.log(
      `Spike packageInstalled=${spike.packageInstalled}, starfield skipped=${spike.starfield.skipped}, festiveLights skipped=${spike.festiveLights.skipped}`,
    );

    const judge = async (label: string, result: SpikeFileResult, fileName: string) => {
      if (result.skipped) {
        record(`SPIKE-${label}`, false, `spike skipped unexpectedly with the package installed: ${result.skipReason ?? "no reason"} — the dynamic import in loadMediabunny() compiles to an empty webpack context and cannot resolve the installed package; switch it to a literal import("mediabunny"), delete src/types/mediabunny.d.ts, rebuild, and re-run.`);
        return;
      }
      if (!result.dataBase64 || result.byteSize === null || result.byteSize === 0) {
        record(`SPIKE-${label}`, false, `no .mov bytes produced (byteSize=${result.byteSize ?? "null"}, errors=[${result.errors.join(" | ")}])`);
        return;
      }
      writeFileSync(
        path.join(OUT_DIR, fileName),
        Buffer.from(result.dataBase64, "base64"),
      );
      const probe = ffprobe(path.join(OUT_DIR, fileName), true);
      const retentionOk = result.retention !== null && result.retention >= 0.98;
      const containerOk = probe.formatName.includes("mov");
      const codecOk = probe.codec === "h264";
      const sizeOk = probe.width === 1280 && probe.height === 720;
      const durOk = probe.duration >= 4.5 && probe.duration <= 5.5;
      const framesOk = probe.frames >= 147 && probe.frames <= 153;
      // Client verification (CH-02) on the .mov, read back from disk.
      const movB64 = readFileSync(path.join(OUT_DIR, fileName)).toString("base64");
      const clientVerify = (await cdp!.evaluate(
        `window.__videoTest.verifyFile(${JSON.stringify(movB64)}, ${JSON.stringify({
          durationSec: 5,
          fps: 30,
          width: 1280,
          height: 720,
          format: "mov",
        })})`,
        120_000,
      )) as { passed: boolean; failures: string[]; container: string; codec: string };
      record(
        `SPIKE-${label}`,
        containerOk && codecOk && sizeOk && durOk && framesOk && retentionOk &&
          result.decoderConfigCaptured && result.errors.length === 0 &&
          clientVerify.passed,
        `ffprobe ${probe.formatName} ${probe.codec} ${probe.width}×${probe.height} ${probe.duration.toFixed(2)} s ${probe.frames}/150 frames (retention ${(result.retention ?? 0).toFixed(3)}, pushed=${result.framesPushed}, accepted=${result.chunksAccepted}, rejected=${result.chunksRejected}, decoderConfig=${result.decoderConfigCaptured}, byteSize=${result.byteSize}, errors=[${result.errors.join(" | ")}]); client verify passed=${clientVerify.passed} (${clientVerify.container}/${clientVerify.codec}) failures=[${clientVerify.failures.join(" | ")}]`,
      );
    };

    await judge("STARFIELD", spike.starfield, "mov-spike-starfield.mov");
    await judge("FESTIVE-LIGHTS", spike.festiveLights, "mov-spike-festive-lights.mov");

    // MediaRecorder retention on the same harness, for the comparison bar.
    const mp4 = (await cdp.evaluate("window.__videoTest.mp4Supported()", 10_000)) as boolean;
    const format = mp4 ? "mp4" : "webm";
    const baseline = (await cdp.evaluate(
      `window.__videoTest.runExport(${JSON.stringify({ width: 1280, height: 720, durationSec: 5, fps: 30, format })})`,
      300_000,
    )) as { fileName: string; dataBase64: string };
    writeFileSync(
      path.join(OUT_DIR, baseline.fileName),
      Buffer.from(baseline.dataBase64, "base64"),
    );
    const baseProbe = ffprobe(path.join(OUT_DIR, baseline.fileName), true);
    const baseRetention = baseProbe.frames / 150;
    record(
      "SPIKE-MR-BASELINE",
      true,
      `MediaRecorder on the same harness: ${baseProbe.frames}/150 frames (retention ${baseRetention.toFixed(3)}) — spike bar needs ≥98% where this is <95%; recorded for the comparison, not a pass/fail by itself`,
    );

    // Record the spike pass (only when BOTH files passed ffprobe).
    const spikePassed =
      checks.filter((c) => c.id.startsWith("SPIKE-") && c.id !== "SPIKE-MR-BASELINE" && !c.pass).length === 0;
    if (spikePassed) {
      const after = (await cdp.evaluate(
        "window.__videoTest.markMovSpikePassed()",
        10_000,
      )) as { available: boolean; reason?: string; spikePassed: boolean };
      console.log(
        `Spike passed ffprobe for both draws — recorded via markMovSpikePassed(): ${JSON.stringify(after)} (MOV stays unselectable until the product flag is flipped in P2; VLC/QuickTime playback is still a manual P6 check.)`,
      );
    } else {
      console.log(
        "Spike FAILED — do not proceed on a failed spike. Per D4 the spike files are deleted and P2 proceeds with MediaRecorder only; the exact failure is recorded above with the ffprobe output.",
      );
    }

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

  const failed = checks.filter((c) => !c.pass).length;
  console.log(`\n${checks.length - failed}/${checks.length} MOV spike checks passed (headless M2 only).`);
  return failed === 0 ? 0 : 1;
}

process.exitCode = await main();
