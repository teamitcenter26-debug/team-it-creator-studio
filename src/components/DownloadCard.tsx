"use client";

/**
 * DownloadCard — the Windows download section of /image-upscaler.
 * LIVE (owner, 2026-12-02): v1.0.5 is verified and published — the
 * installer is hosted on the owner's Google Drive (the GitHub Releases
 * asset can only be uploaded from his PC, so Drive is the live source
 * for now). Version 1.0.5, Windows 10/11 64-bit, about 146 MB.
 * Rendered only inside ToolGate (active plan required).
 */
export const DESKTOP_APP_DOWNLOAD_URL =
  "https://drive.google.com/file/d/1PJQ0mAzWF5nfT4BLabFyfOFYcnt4560d/view?usp=drivesdk";

export default function DownloadCard() {
  return (
    <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy">Download the desktop app</h2>
          <p className="mt-2 max-w-2xl text-slate-600">
            Version 1.0.5 for Windows 10 and 11 (64-bit). About 146 MB. Once the download opens, install it, then log in
            with the same email and password you use on this website — an active plan is required.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            System: Windows 10 or 11, 8 GB RAM or more, SSD recommended.
          </p>
        </div>
        <a
          href={DESKTOP_APP_DOWNLOAD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-cyan px-8 py-4 text-lg font-bold text-white shadow-sm transition hover:bg-navy"
        >
          Download for Windows
        </a>
      </div>
      <ol className="mt-8 grid gap-4 text-slate-600 md:grid-cols-3">
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">1. Download &amp; install</strong><br />When the download opens, run the installer and follow the steps. It adds a Start menu and desktop shortcut.</li>
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">2. Log in</strong><br />Sign in inside the app with your website email and password. Only accounts with an active plan can use it — buy a plan first if you have not.</li>
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">3. Upscale</strong><br />Drop in your images, pick a scale up to 16×, press Start Enhancement. Finished files save automatically into your output folder.</li>
      </ol>
    </div>
  );
}
