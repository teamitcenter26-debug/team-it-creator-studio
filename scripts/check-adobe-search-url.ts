/**
 * Small check script for src/lib/adobeSearchUrl.ts — no test
 * framework in this repo, so this runs as a plain node script:
 *
 *   npx tsc scripts/check-adobe-search-url.ts --module commonjs \
 *     --target es2020 --esModuleInterop --skipLibCheck \
 *     --outDir /tmp/adobe-url-check
 *   node /tmp/adobe-url-check/scripts/check-adobe-search-url.js
 * (tsc keeps the repo's directory layout, so the compiled script
 * lands under /tmp/adobe-url-check/scripts/.)
 *
 * Exits 1 on the first failure, 0 when every case passes.
 *
 * Expected URLs are Adobe's own website format, verified live
 * 2026-12-03 by direct reload (keyword "business"): Photos
 * 42,874,932, Illustrations 21,322,065, Vectors 35,236,639.
 * The three filtered URLs differ only in which of photo /
 * illustration / zip_vector is 1 (written literally per case
 * below); the rest of the chain is identical.
 */
import { buildAdobeSearchUrl } from "../src/lib/adobeSearchUrl";

type Case = { keyword: string; type: "all" | "photo" | "illustration" | "vector" | "video"; expected: string };

const FILTER_REST =
  "&filters%5Bcontent_type%3Avideo%5D=0" +
  "&filters%5Bcontent_type%3Atemplate%5D=0" +
  "&filters%5Bcontent_type%3A3d%5D=0" +
  "&filters%5Bcontent_type%3Aaudio%5D=0" +
  "&filters%5Binclude_stock_enterprise%5D=0" +
  "&filters%5Bis_editorial%5D=0" +
  "&filters%5Bcontent_type%3Aimage%5D=1" +
  "&filters%5Bfree_collection%5D=0" +
  "&k=business&order=relevance&limit=100&search_type=filter-select&search_page=1&get_facets=1";

const cases: Case[] = [
  // The four type mappings for keyword "business" (plan §3.2).
  { keyword: "business", type: "all", expected: "https://stock.adobe.com/search?k=business" },
  {
    keyword: "business",
    type: "photo",
    expected:
      "https://stock.adobe.com/search?filters%5Bcontent_type%3Aphoto%5D=1" +
      "&filters%5Bcontent_type%3Aillustration%5D=0" +
      "&filters%5Bcontent_type%3Azip_vector%5D=0" +
      FILTER_REST,
  },
  {
    keyword: "business",
    type: "illustration",
    expected:
      "https://stock.adobe.com/search?filters%5Bcontent_type%3Aphoto%5D=0" +
      "&filters%5Bcontent_type%3Aillustration%5D=1" +
      "&filters%5Bcontent_type%3Azip_vector%5D=0" +
      FILTER_REST,
  },
  {
    keyword: "business",
    type: "vector",
    expected:
      "https://stock.adobe.com/search?filters%5Bcontent_type%3Aphoto%5D=0" +
      "&filters%5Bcontent_type%3Aillustration%5D=0" +
      "&filters%5Bcontent_type%3Azip_vector%5D=1" +
      FILTER_REST,
  },
  // Video is out of scope: falls back to the keyword-only URL.
  { keyword: "business", type: "video", expected: "https://stock.adobe.com/search?k=business" },
  // Empty keyword returns "" (button stays disabled).
  { keyword: "", type: "all", expected: "" },
  { keyword: "   ", type: "photo", expected: "" },
  // Trimming + encoding.
  {
    keyword: "  festive decor  ",
    type: "photo",
    expected:
      "https://stock.adobe.com/search?filters%5Bcontent_type%3Aphoto%5D=1" +
      "&filters%5Bcontent_type%3Aillustration%5D=0" +
      "&filters%5Bcontent_type%3Azip_vector%5D=0" +
      "&filters%5Bcontent_type%3Avideo%5D=0" +
      "&filters%5Bcontent_type%3Atemplate%5D=0" +
      "&filters%5Bcontent_type%3A3d%5D=0" +
      "&filters%5Bcontent_type%3Aaudio%5D=0" +
      "&filters%5Binclude_stock_enterprise%5D=0" +
      "&filters%5Bis_editorial%5D=0" +
      "&filters%5Bcontent_type%3Aimage%5D=1" +
      "&filters%5Bfree_collection%5D=0" +
      "&k=festive%20decor&order=relevance&limit=100&search_type=filter-select&search_page=1&get_facets=1",
  },
  { keyword: "café", type: "all", expected: "https://stock.adobe.com/search?k=caf%C3%A9" },
];

let failed = 0;
for (const c of cases) {
  const got = buildAdobeSearchUrl(c.keyword, c.type);
  if (got === c.expected) {
    console.log(`PASS ${JSON.stringify(c.keyword)} / ${c.type} -> ${got}`);
  } else {
    failed += 1;
    console.error(`FAIL ${JSON.stringify(c.keyword)} / ${c.type}`);
    console.error(`  expected: ${c.expected}`);
    console.error(`  got:      ${got}`);
  }
}
if (failed > 0) {
  console.error(`${failed} case(s) failed.`);
  process.exit(1);
}
console.log(`All ${cases.length} cases passed.`);
