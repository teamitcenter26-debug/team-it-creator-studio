/**
 * Unit tests for the Video Studio photo-path fallback (owner,
 * 2026-12-03): a photo reference must NEVER render as a static video.
 *
 * - Reference Match with no usable observed scene + a photo falls
 *   back to Zoom+Pan camera motion (the bug that shipped the second
 *   Christmas test as a still photo in a 10s video).
 * - Reference Match with a usable scene keeps the reference engine.
 * - Reference Match with no photo keeps the navy frame.
 * - Every other style passes through unchanged.
 *
 * No network, no browser: resolveFrameStyle is a pure function.
 *
 * Run:
 *   npx tsc src/components/referenceMotion.ts --module commonjs \
 *     --target es2022 --moduleResolution node --lib es2022,dom \
 *     --skipLibCheck --outDir /tmp/video-photo-fallback-test
 *   node /tmp/video-photo-fallback-test/test-video-photo-fallback.js
 * (compile the test file the same way; it imports the compiled
 * referenceMotion module relatively — see the import below.)
 *
 * Expected: all tests PASS.
 */
import { resolveFrameStyle, sceneIsUsable, parseObservedScene } from "../src/components/referenceMotion";

let passed = 0;
let failed = 0;

function check(name: string, actual: unknown, expected: unknown) {
  if (actual === expected) {
    passed++;
    console.log(`PASS: ${name}`);
  } else {
    failed++;
    console.log(`FAIL: ${name} — got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  }
}

// 1. The bug: Reference Match + photo + no usable scene must move.
check(
  "reference + photo + no scene -> zoom-pan",
  resolveFrameStyle("reference", false, true),
  "zoom-pan"
);
// 2. A usable scene keeps the reference engine.
check(
  "reference + photo + usable scene -> reference",
  resolveFrameStyle("reference", true, true),
  "reference"
);
// 3. No photo and no scene: plain navy frame, unchanged.
check(
  "reference + no photo + no scene -> reference",
  resolveFrameStyle("reference", false, false),
  "reference"
);
// 4. Every other style passes through unchanged.
for (const style of ["zoom-in", "zoom-out", "pan-left", "pan-right", "zoom-pan", "drift", "festive", "starfield", "finchart", "sale", "eid", "newyear"]) {
  check(`${style} passes through`, resolveFrameStyle(style, false, true), style);
}

// 5. A photo description with no drawable elements is not usable —
//    this is what Gemini returns for photos, and it must not leave
//    the studio on the reference engine.
check(
  "photo scene (empty elements) is not usable",
  sceneIsUsable(parseObservedScene(JSON.stringify({ background: { type: "dark", colors: [] }, duration: 10, elements: [] }))),
  false
);

console.log(`\n${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
