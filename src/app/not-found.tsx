import Link from "next/link";

/** App Router 404 page — shown for routes that do not exist. */
export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-4xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-navy">Page not found</h1>
      <p className="mt-3 max-w-xl text-slate-600">
        This page does not exist or was moved. Check the address, or go back to the homepage.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navyDark"
      >
        Go to homepage
      </Link>
    </section>
  );
}
