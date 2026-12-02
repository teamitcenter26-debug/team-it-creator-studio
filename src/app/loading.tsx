/** App Router loading boundary — shown while a route is loading. */
export default function Loading() {
  return (
    <section
      className="mx-auto flex min-h-[60vh] max-w-4xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6 lg:px-8"
      aria-busy="true"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-cyan" aria-hidden="true" />
      <p className="mt-4 text-sm font-medium text-navy">Loading…</p>
    </section>
  );
}
