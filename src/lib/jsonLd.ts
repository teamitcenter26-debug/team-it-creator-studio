/**
 * Safe JSON-LD serialization (security audit 2026-12-17, M7).
 * Plain JSON.stringify inside a <script> tag lets a value
 * containing "</script>" break out of the script element
 * (stored XSS via admin/AI-authored content). Escape the
 * characters that can terminate or confuse the script context.
 */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
