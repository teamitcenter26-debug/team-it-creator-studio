/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Vercel free-tier Image Optimization allowance (audit 2026-12-22):
    // design previews are already 900px WebP and served unoptimized;
    // remaining optimized images (blog covers etc.) cache 31 days so
    // they are not re-transformed after a short cache life.
    minimumCacheTTL: 2678400,
  },
  experimental: {
    // Free Design Download clean originals live in
    // private/designs/downloads (outside public/, so they
    // have no direct URL) and are streamed only by
    // /api/design-download after the ad steps + license.
    // The route builds the file path dynamically, so trace
    // the private files into that route's deployment bundle
    // explicitly — without this the deployed function would
    // not have the files on disk.
    outputFileTracingIncludes: {
      "/api/design-download": ["./private/designs/downloads/*.jpg", "./private/designs/downloads-png/*.png"],
    },
  },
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
        // Static public assets (cache fix, owner-approved prep
        // 2026-12-22): design previews, blog covers, store/logo
        // images and mp4 previously served max-age=0, so every
        // view/crawl re-fetched them from origin (Fast Origin
        // Transfer). 30 days + stale-while-revalidate: a file
        // replaced under the same name refreshes within a day
        // after expiry instead of being pinned for a year.
        // Extension-matched only — HTML, /api/* and the download
        // route (no extension) are never cached by this rule.
        source: "/:path(.*\\.(?:jpg|jpeg|png|webp|gif|svg|ico|mp4|webm|woff|woff2))",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // Blog + Free Design HTML edge cache (heavy fix 2026-12-22):
        // searchParams (page/q/category) make these routes dynamic,
        // so Next served private,no-store and every view re-rendered
        // in iad1 (TTFB 0.6-1.4s). The HTML is identical for every
        // visitor (auth/ads/gate are client-side; data behind it is
        // unstable_cache 60-300s), so the CDN may cache it briefly.
        // Country lock is NOT weakened: middleware runs at the edge
        // BEFORE the cache lookup and still redirects BD visitors;
        // the download API keeps its own 403. New blog posts appear
        // within the s-maxage window (60s blog / 300s designs).
        source: "/blog/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        source: "/free-design-downloads/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
          },
        ],
      },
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
