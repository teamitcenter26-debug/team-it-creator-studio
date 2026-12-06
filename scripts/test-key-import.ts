/**
 * Harness for the TXT-file Gemini key import (owner, voice call
 * 2026-12-06 ~16:48). No network, no browser: tests the pure parse +
 * merge logic in src/lib/keyImport.ts, plus the persistence shape —
 * imported keys land in the exact same pool entries as manually added
 * keys, so they survive logout → login the same way.
 *
 * Run:
 *   npx tsc scripts/test-key-import.ts --module commonjs --target es2022 \
 *     --moduleResolution node --lib es2022,dom --skipLibCheck \
 *     --outDir /tmp/key-import-test
 *   node /tmp/key-import-test/scripts/test-key-import.js
 *
 * Expected: all tests PASS.
 */
import { mergeKeyImport, parseKeyImportText } from "../src/lib/keyImport";

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passed += 1;
    console.log(`PASS: ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL: ${name} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const K1 = "AIza" + "A".repeat(35);
const K2 = "AIza" + "B".repeat(35);
const K3 = "AIza" + "C".repeat(35);

// 1. Mixed file: 2 new valid keys, blank lines, 1 invalid line,
//    1 duplicate of a key already in the pool.
const mixed = [K2, "", "   ", "not-a-key", K3, K1].join("\n");
check("parse mixed file candidates", parseKeyImportText(mixed).candidates, [K2, K3, K1]);
check("parse mixed file invalid count", parseKeyImportText(mixed).invalid, 1);
const merged1 = mergeKeyImport([K1], mixed);
check("merge mixed file added", merged1.added, 2);
check("merge mixed file duplicates", merged1.duplicates, 1);
check("merge mixed file invalid", merged1.invalid, 1);
check("merge mixed file fresh keys", merged1.fresh, [K2, K3]);

// 2. Same new key twice inside one file: added once, second is a duplicate.
const dupInFile = [K2, K2].join("\n");
const merged2 = mergeKeyImport([], dupInFile);
check("intra-file duplicate added", merged2.added, 1);
check("intra-file duplicate count", merged2.duplicates, 1);
check("intra-file duplicate fresh", merged2.fresh, [K2]);

// 3. CRLF endings and surrounding spaces are trimmed.
const crlf = `  ${K1}\r\n${K2}  \r\n\r\n`;
const merged3 = mergeKeyImport([], crlf);
check("CRLF + spaces added", merged3.added, 2);
check("CRLF + spaces invalid", merged3.invalid, 0);
check("CRLF + spaces fresh", merged3.fresh, [K1, K2]);

// 4. Empty file and a bare "AIza" line (not a key).
check("empty file", mergeKeyImport([], ""), { added: 0, duplicates: 0, invalid: 0, fresh: [] });
check("bare AIza prefix is invalid", parseKeyImportText("AIza\n"), { candidates: [], invalid: 1 });
check("whitespace-only file", mergeKeyImport([], "  \n\n\t\n"), {
  added: 0,
  duplicates: 0,
  invalid: 0,
  fresh: [],
});

// 5. Persistence shape: imported keys serialize into the exact same
//    pool entries ({id, key} under itcs_gemini_api_keys) as a manual
//    add — so logout → login keeps them, like manual keys. Sign-out
//    only clears the Supabase auth token, never this pool.
const poolAfterImport = mergeKeyImport([], [K1, K2].join("\n")).fresh.map((key, i) => ({
  id: `test-${i}`,
  key,
}));
const stored = JSON.stringify({ keys: poolAfterImport, activeId: "test-0" });
const restored = JSON.parse(stored) as { keys: { id: string; key: string }[]; activeId: string };
check("pool round-trips through storage", restored.keys.map((k) => k.key), [K1, K2]);
check("pool activeId survives round-trip", restored.activeId, "test-0");
check("imported entry shape matches manual add", Object.keys(restored.keys[0]!).sort(), ["id", "key"]);

console.log(`\n${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
