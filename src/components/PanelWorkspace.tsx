"use client";

import { Children, useEffect, useState, type ReactNode } from "react";
import { useLanguage } from "@/lib/language";

/**
 * PanelWorkspace — the contributor panel's full-screen, rearrangeable
 * panel layout (owner, 2026-11-30: both options).
 *
 * 1. Full screen: the panels fill the full width of the page, side by
 *    side (two columns on desktop, one column on small screens) — no
 *    cramped fixed-width column. The `columns` prop keeps each tool's
 *    own column widths (e.g. a 360px controls column beside the preview).
 * 2. Draggable panels: every panel has a drag handle (the ⋮⋮ grip in its
 *    header). Drag a panel by its handle onto another panel to swap
 *    them, or use the ← / → buttons in the header (touch + keyboard).
 *    The order is saved in localStorage, per workspace id, so the
 *    contributor's layout survives a reload. A Reset button restores
 *    the original order.
 *
 * File-upload drag-and-drop is NOT touched: only the panel header
 * handle is draggable, and the workspace drag handlers ignore any
 * drag that carries files (dataTransfer.types includes "Files"), so a
 * file dragged onto a dropzone inside a panel still reaches that
 * dropzone. Internal panel drags call stopPropagation so a nested
 * workspace (e.g. the studio inside a page-level workspace) never
 * reorders its parent.
 */
export default function PanelWorkspace({
  id,
  titles,
  columns = "lg:grid-cols-2",
  tone = "light",
  wide = [],
  // Owner (2026-11-30): bleed mode — the panels stretch edge to edge,
  // left to right, full screen width (no outer padding, no rounded
  // outer corners), used by the Metadata Generator studio panel.
  bleed = false,
  // Owner (2026-11-30): the top "Drag a panel..." hint bar and its
  // Reset layout button were removed completely from the contributor
  // panel — not needed. Drag handles and arrow buttons in the panel
  // headers still work.
  // Owner (2026-11-30): hide the header line (⋮⋮ grip, title, ←/→)
  // for the named panels only — the panel content below stays.
  hideHeaderFor = [],
  // Owner (2026-12-02, Prompt Engineering): this page's panel title
  // is big and bold like the page title ("Stock Image Prompt
  // Generator"), not the usual small header text. Other pages keep
  // the default.
  titleClassName = "text-sm font-semibold",
  children,
}: {
  id: string;
  titles: string[];
  columns?: string;
  tone?: "light" | "dark";
  wide?: boolean[];
  bleed?: boolean;
  hideHeaderFor?: string[];
  titleClassName?: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  // Visible panel titles are translated via lookup (integration pass,
  // owner 2026-12-08): the titles/hideHeaderFor props keep matching
  // on the English string, so callers stay unchanged and only the
  // displayed header text switches language.
  const PANEL_TITLE_KEYS: Record<string, string> = {
    "Script Library": "dash.panelTitle.scriptLibrary",
    "How to use a script": "dash.panelTitle.howToUseScript",
    "Prompt Engineering": "dash.panelTitle.promptEngineering",
  };
  const displayTitle = (title: string) =>
    PANEL_TITLE_KEYS[title] ? t(PANEL_TITLE_KEYS[title]) : title;
  const items = Children.toArray(children);
  const count = items.length;
  const [order, setOrder] = useState<number[]>(() => items.map((_, i) => i));
  const [dragged, setDragged] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);

  // Restore the contributor's saved layout (client only, after mount,
  // so the server render never mismatches).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`panel-order:${id}`);
      if (!raw) return;
      const saved = JSON.parse(raw) as number[];
      if (
        Array.isArray(saved) &&
        saved.length === count &&
        [...saved].sort((a, b) => a - b).every((v, i) => v === i)
      ) {
        setOrder(saved);
      }
    } catch {
      // Corrupt saved order — keep the default order.
    }
    // Only the workspace identity and panel count decide the layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, count]);

  const save = (next: number[]) => {
    setOrder(next);
    try {
      window.localStorage.setItem(`panel-order:${id}`, JSON.stringify(next));
    } catch {
      // Storage unavailable — the layout still works for this visit.
    }
  };

  const move = (fromPos: number, toPos: number) => {
    if (toPos < 0 || toPos >= count || fromPos === toPos) return;
    const next = [...order];
    const [moved] = next.splice(fromPos, 1);
    next.splice(toPos, 0, moved);
    save(next);
  };

  const isFileDrag = (e: React.DragEvent) =>
    Array.from(e.dataTransfer.types || []).includes("Files");

  const dark = tone === "dark";

  return (
    <div>

      <div className={`grid items-start gap-4 ${bleed ? "p-0" : "p-4 sm:p-6"} ${columns}`}>
        {order.map((panelIndex, pos) => {
          const title = titles[panelIndex] ?? t("dash.panelFallback", { n: panelIndex + 1 });
          const shownTitle = displayTitle(title);
          const isWide = wide[panelIndex] === true;
          const isDropTarget = dropTarget === pos && dragged !== null && dragged !== pos;
          return (
            <section
              key={panelIndex}
              aria-label={shownTitle}
              onDragOver={(e) => {
                // Owner (2026-11-30): files dropped anywhere in a panel must
                // NEVER reorder panels and NEVER let the browser open the
                // file on top — they belong to the dropzone inside the
                // panel, where they land in the list BELOW it.
                if (isFileDrag(e)) {
                  e.preventDefault();
                  e.stopPropagation();
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "move";
                if (dropTarget !== pos) setDropTarget(pos);
              }}
              onDragLeave={() => {
                if (dropTarget === pos) setDropTarget(null);
              }}
              onDrop={(e) => {
                // Owner (2026-11-30): same as above — a file drop must not
                // reorder panels and must not let the browser navigate to
                // the file. The panel's own dropzone/container handles it.
                if (isFileDrag(e)) {
                  e.preventDefault();
                  e.stopPropagation();
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                if (dragged !== null) move(dragged, pos);
                setDragged(null);
                setDropTarget(null);
              }}
              className={`overflow-hidden shadow-sm ${
                bleed ? "rounded-none border-y border-x-0" : "rounded-xl border"
              } ${
                isWide ? "lg:col-span-2" : ""
              } ${
                isDropTarget
                  ? "border-cyan ring-2 ring-cyan"
                  : dark
                    ? "border-slate-800 bg-slate"
                    : "border-slate-200 bg-white"
              } ${dragged === pos ? "opacity-60" : ""}`}
            >
              {!hideHeaderFor.includes(title) && (
              <div
                className={`flex items-center gap-2 border-b px-3 py-2 ${
                  dark ? "border-slate-800 bg-slate" : "border-slate-200 bg-bg"
                }`}
              >
                <span
                  draggable
                  role="button"
                  tabIndex={0}
                  aria-label={t("dash.dragPanel", { title: shownTitle })}
                  title={t("dash.dragPanelTitle")}
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData("text/plain", String(pos));
                    e.dataTransfer.effectAllowed = "move";
                    setDragged(pos);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setDropTarget(null);
                  }}
                  className={`cursor-grab touch-none select-none rounded px-1 text-base font-bold leading-none active:cursor-grabbing ${
                    dark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-navy"
                  }`}
                >
                  ⋮⋮
                </span>
                <span className={`min-w-0 flex-1 truncate ${titleClassName} ${dark ? "text-white" : "text-navy"}`}>
                  {shownTitle}
                </span>
                <span className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => move(pos, pos - 1)}
                    disabled={pos === 0}
                    aria-label={t("dash.moveLeft", { title: shownTitle })}
                    title={t("dash.movePanelLeft")}
                    className={`rounded-md border px-2 py-1 text-xs font-bold disabled:opacity-30 ${
                      dark
                        ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                        : "border-slate-300 text-navy hover:bg-white"
                    }`}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => move(pos, pos + 1)}
                    disabled={pos === count - 1}
                    aria-label={t("dash.moveRight", { title: shownTitle })}
                    title={t("dash.movePanelRight")}
                    className={`rounded-md border px-2 py-1 text-xs font-bold disabled:opacity-30 ${
                      dark
                        ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                        : "border-slate-300 text-navy hover:bg-white"
                    }`}
                  >
                    →
                  </button>
                </span>
              </div>
              )}
              <div className={dark ? "text-slate-100" : ""}>{items[panelIndex]}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
