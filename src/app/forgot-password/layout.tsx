import type { Metadata } from "next";

// Private page — never indexed. This is a server layout because the
// page itself is a "use client" component, and Next.js forbids
// `export const metadata` in client components. robots.txt also
// disallows this path, and it is not in the sitemap.
export const metadata: Metadata = {
  title: "Forgot Password",
  robots: { index: false, follow: false },
};

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
