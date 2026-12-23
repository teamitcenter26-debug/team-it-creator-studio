"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/language";

/** One offline student photo (public.student_photos). The owner
 *  fills in name + photo from the admin panel (batch removed
 *  2026-12-10 ~12:47 — photo + name only, nothing else; the batch
 *  column still exists in the database and stores ""). */
export type StudentPhoto = {
  id: string;
  /** Storage URL (speed fix, 2026-12-12) or, for rows not yet
   *  migrated, the old base64 data URL. */
  src: string;
  name: string;
  batch: string;
  /** Owner's per-student choice (2026-12-11 ~15:40): false hides
   *  the name under the photo — photo only. Absent (before the
   *  show_name SQL runs) counts as showing. */
  show_name?: boolean;
};

/** Homepage offline-student photo carousel (owner, voice call
 *  2026-12-09 ~19:25, behaviour corrected ~19:28): a CONTINUOUS
 *  right-to-left carousel — photos glide in from the right and
 *  exit to the left, looping seamlessly and never stopping, so all
 *  uploaded photos keep coming one after another (20 photos means
 *  all 20 cycle). Six cards are visible at once on desktop
 *  (2–3 on mobile, where they fit). No arrows or dots — they do
 *  not fit a continuous carousel. Hovering pauses the glide, and
 *  prefers-reduced-motion stops it entirely (a still row).
 *  Renders nothing when there are no photos yet (before the owner
 *  uploads the first one, or before supabase-student-photos.sql
 *  runs).
 *
 *  Download protection (owner, voice call 2026-12-09 ~21:21):
 *  these photos must not be easy to download from the website —
 *  right-click save, drag-out and mobile long-press save are
 *  blocked on the slider images and their containers, and the
 *  images cannot be selected or dragged. This is a DETERRENT
 *  only: a browser must download an image to display it, so
 *  view-source / devtools can still copy it — downloads cannot
 *  be made impossible. Admin panel untouched (owner still
 *  manages photos there); no watermark, no look change. */
export default function StudentPhotoSlider({ photos }: { photos: StudentPhoto[] }) {
  const { t } = useLanguage();
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (photos.length === 0) return null;

  // AdSense low-value fix, part C — no repeated faces: the same
  // photo can arrive twice (duplicate rows) and the seamless loop
  // below duplicates the whole list, so with only a few students
  // the same faces showed side by side. Dedupe by image first;
  // then loop ONLY when there are more photos than the six-card
  // desktop window, so a repeat is never visible next to itself.
  // With six or fewer, each student shows exactly once in a still,
  // centred row.
  const uniquePhotos = photos.filter(
    (photo, i) => photos.findIndex((p) => p.src === photo.src) === i,
  );
  const shouldLoop = uniquePhotos.length > 6;

  // Seamless loop: the track holds TWO copies of the list, so
  // translating it by -50% (exactly one copy) and repeating looks
  // endless. The gap lives on each card (mr-4), never on the flex
  // track itself, so -50% lands exactly on the copy boundary.
  // Duration scales with the photo count so the glide speed stays
  // constant — about one card-width every 4 seconds. The second
  // copy is aria-hidden with empty alt text: it is the same
  // students, not new content.
  const loop = shouldLoop ? [...uniquePhotos, ...uniquePhotos] : uniquePhotos;
  const durationSeconds = uniquePhotos.length * 4;

  return (
    // Window: exactly six cards on desktop (6 × 160px + 5 × 16px
    // gap = 1040px); on mobile the full width shows 2–3.
    <div
      className="mx-auto max-w-[1040px] overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onContextMenu={(e) => e.preventDefault()}
      style={{ userSelect: "none", WebkitTouchCallout: "none" }}
    >
      <div
        className={shouldLoop ? "flex w-max" : "flex flex-wrap justify-center gap-y-4"}
        style={
          shouldLoop && !reducedMotion
            ? {
                animation: `student-photo-slide ${durationSeconds}s linear infinite`,
                animationPlayState: paused ? "paused" : "running",
              }
            : undefined
        }
      >
        {loop.map((photo, i) => (
          <figure
            key={`${photo.id}-${i}`}
            aria-hidden={i >= uniquePhotos.length || undefined}
            className={`${shouldLoop ? "mr-4" : "mx-2"} w-[128px] shrink-0 sm:w-[160px]`}
          >
            {/* Bangladesh passport-photo box (owner, voice call
                2026-12-09 ~19:28): portrait 35:45 — about 160px
                wide × 205px tall on desktop, proportionally
                smaller on mobile. object-cover crops any larger
                upload into that box; the photos stay
                passport-size, never large or full-width. */}
            {/* Watermark (owner, voice call 2026-12-10 ~12:50): OS
                screenshots cannot be blocked by any website, so each
                photo carries a light diagonal "Team IT Center" mark —
                a screenshot still shows our name. Display-only CSS
                overlay; the stored photo is untouched. */}
            <div className="relative">
              <img
                src={photo.src}
                loading="lazy"
                decoding="async"
                width={160}
                height={205}
                alt={i >= uniquePhotos.length ? "" : t("home.studentsSliderPhoto", { n: i + 1 })}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onContextMenu={(e) => e.preventDefault()}
                className="aspect-[35/45] w-full rounded-xl border-2 border-navy bg-white object-cover shadow-md"
                style={{
                  userSelect: "none",
                  WebkitTouchCallout: "none",
                  // WebkitUserDrag is a real WebKit property but is not in
                  // csstype's Properties, hence the cast.
                  WebkitUserDrag: "none",
                  pointerEvents: "none",
                } as React.CSSProperties}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden rounded-xl"
                style={{ userSelect: "none" }}
              >
                <span
                  className="whitespace-nowrap text-[13px] font-bold tracking-wide text-white/60"
                  style={{
                    transform: "rotate(-24deg)",
                    textShadow: "0 1px 3px rgba(0,0,0,0.65)",
                  }}
                >
                  Team IT Center
                </span>
              </div>
            </div>
            {/* Name only (owner, voice call 2026-12-10 ~12:43):
                the batch/session text beside the name is removed —
                the batch is still recorded in admin, just not shown
                here. Per-student show/hide (owner, 2026-12-11
                ~15:40): when he hides a name in admin, the photo
                shows alone with no name under it. */}
            {photo.show_name !== false && (
              <figcaption className="mt-2 text-center">
                <p className="text-sm font-semibold text-navy">{photo.name}</p>
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    </div>
  );
}
