/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Canonical-domain redirect (owner, voice call 2026-12-09 ~21:35):
  // any request to the exact Vercel production host
  // team-it-creator-studio.vercel.app permanently redirects (308)
  // to https://teamitcenter.com, keeping the same path + query.
  // ONLY that exact host matches the `has` host condition — preview
  // hosts (team-it-creator-studio-git-*.vercel.app) and
  // teamitcenter.com / www.teamitcenter.com never redirect.
  // next.config.js redirects fire for "/" and every path, so the
  // paid-tools middleware (matcher: only the four tool pages) is
  // left untouched.
  // Security headers (audit 2026-12-11): no framing by other sites
  // (clickjacking), no MIME sniffing, referrer trimmed so ?code= /
  // ?ref= values do not leak to third parties. A full CSP is NOT
  // set yet — it must allow Supabase, Google sign-in and Adsterra,
  // and needs report-only testing first (owner decision, report).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  async redirects() {    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "team-it-creator-studio.vercel.app" }],
        destination: "https://teamitcenter.com/:path*",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
