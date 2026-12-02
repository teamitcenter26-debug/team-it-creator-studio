"use client";

/**
 * DownloadCard — the Windows download section of /image-upscaler.
 * G5 SAFE DEFAULT (owner, 2026-12-02): the v1.0.0 installer is built
 * and verified locally but not yet published, so the download button
 * is hidden and no download link is exposed anywhere. Re-enable only
 * when the release exists and is separately approved (Gate G9).
 * Rendered only inside ToolGate (active plan required).
 */
export default function DownloadCard() {
  return (
    <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy">Download the desktop app</h2>
          <p className="mt-2 max-w-2xl text-slate-600">
            Version 1.0.0 for Windows 11 (64-bit). About 143 MB. Once the download opens, install it, then log in
            with the same email and password you use on this website — an active plan is required.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            System: Windows 11, 8 GB RAM or more, SSD recommended.
          </p>
        </div>
        <span
          aria-disabled="true"
          className="inline-flex shrink-0 cursor-not-allowed items-center gap-2 rounded-full bg-slate-300 px-8 py-4 text-lg font-bold text-slate-600"
        >
          Download coming soon
        </span>
      </div>
      <ol className="mt-8 grid gap-4 text-slate-600 md:grid-cols-3">
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">1. Download &amp; install</strong><br />When the download opens, run the installer and follow the steps. It adds a Start menu and desktop shortcut.</li>
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">2. Log in</strong><br />Sign in inside the app with your website email and password. Only accounts with an active plan can use it — buy a plan first if you have not.</li>
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">3. Upscale</strong><br />Drop in your images, pick a scale up to 16×, press Start Enhancement. Finished files save automatically into your output folder.</li>
      </ol>
    </div>
  );
}
