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
  async redirects() {
    return [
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
