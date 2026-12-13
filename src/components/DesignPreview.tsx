"use client";

import { useState } from "react";
import Image from "next/image";
import { T } from "@/lib/language";

/**
 * Design detail preview. For transparent-background designs
 * (owner, 2026-12-13) the preview itself is transparent:
 * shown on a checkerboard first, with a White mode toggle —
 * the same transparent-first / JPG-white rule as the
 * downloads. Other designs render exactly as before.
 */
export default function DesignPreview({
  src,
  alt,
  transparent = false,
}: {
  src: string;
  alt: string;
  transparent?: boolean;
}) {
  const [mode, setMode] = useState<"checker" | "white">("checker");
  const checkerboard = {
    backgroundColor: "#ffffff",
    backgroundImage:
      "linear-gradient(45deg, #d8dee9 25%, transparent 25%), linear-gradient(-45deg, #d8dee9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d8dee9 75%), linear-gradient(-45deg, transparent 75%, #d8dee9 75%)",
    backgroundSize: "20px 20px",
    backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
  } as const;
  return (
    <div>
      <div
        className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
        style={transparent ? (mode === "checker" ? checkerboard : { backgroundColor: "#ffffff" }) : undefined}
      >
        <Image
          src={src}
          alt={alt}
          width={0}
          height={0}
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="h-auto max-h-[80vh] w-full object-contain"
          priority
          unoptimized={src.startsWith("http")}
        />
      </div>
      {transparent ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("checker")}
            aria-pressed={mode === "checker"}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${mode === "checker" ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}
          >
            <T k="designs.previewTransparent" />
          </button>
          <button
            type="button"
            onClick={() => setMode("white")}
            aria-pressed={mode === "white"}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${mode === "white" ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}
          >
            <T k="designs.previewWhite" />
          </button>
          <span className="text-xs text-slate-500">
            <T k="designs.transparentNote" />
          </span>
        </div>
      ) : null}
    </div>
  );
}
