"use client";

import { useLanguage } from "@/lib/language";

/**
 * DownloadCard — the Windows download section of /image-upscaler.
 * LIVE (owner, 2026-12-03): v1.0.6 is verified and published — the
 * installer is hosted on the owner's Google Drive (the GitHub Releases
 * asset can only be uploaded from his PC, so Drive is the live source
 * for now). Version 1.1.0, Windows 10/11 64-bit, about 146 MB.
 * Rendered only inside ToolGate (active plan required).
 */
export const DESKTOP_APP_DOWNLOAD_URL =
  "https://drive.google.com/uc?export=download&id=1HiLDaeoyzCE8ty5b6LJMV5YW45r-yAQI";

export default function DownloadCard() {
  const { t } = useLanguage();
  return (
    <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy">{t("dash.downloadAppTitle")}</h2>
          <p className="mt-2 max-w-2xl text-slate-600">
            {t("dash.downloadAppDesc")}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {t("dash.downloadAppSystem")}
          </p>
        </div>
        <a
          href={DESKTOP_APP_DOWNLOAD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-cyan px-8 py-4 text-lg font-bold text-white shadow-sm transition hover:bg-navy"
        >
          {t("dash.downloadWindows")}
        </a>
      </div>
      <ol className="mt-8 grid gap-4 text-slate-600 md:grid-cols-3">
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">{t("dash.stepDownloadInstall")}</strong><br />{t("dash.stepDownloadInstallDesc")}</li>
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">{t("dash.stepLogin")}</strong><br />{t("dash.stepLoginDesc")}</li>
        <li className="rounded-xl bg-bg p-4"><strong className="text-navy">{t("dash.stepUpscale")}</strong><br />{t("dash.stepUpscaleDesc")}</li>
      </ol>
    </div>
  );
}
