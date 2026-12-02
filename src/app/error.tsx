"use client";

import Link from "next/link";

/** App Router error boundary — shown when a route fails to render. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-4xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-navy">Something went wrong</h1>
      <p className="mt-3 max-w-xl text-slate-600">
        This page could not be loaded. Please try again — if the problem keeps happening, contact Support.
      </p>
      {error?.digest && (
        <p className="mt-3 text-xs text-slate-400">Error reference: {error.digest}</p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navyDark"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-navy hover:bg-slate-50"
        >
          Go to homepage
        </Link>
      </div>
    </section>
  );
}
