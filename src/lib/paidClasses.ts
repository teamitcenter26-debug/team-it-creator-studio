/**
 * Paid Classes helpers — Team IT Creator Studio.
 * YouTube links are stored as video IDs only; the raw link is never
 * shown to students (the watch page embeds youtube-nocookie).
 */

/** Extract the 11-character video ID from a YouTube URL.
 *  Accepts watch?v=, youtu.be/, /embed/ and /shorts/ forms.
 *  Returns null when the URL is not a recognisable YouTube link. */
export function extractYouTubeId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/** Privacy-enhanced embed URL for a YouTube video ID. */
export function youTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
}

/** File name safe for a Storage path: keeps letters, digits, dot,
 *  dash and underscore; anything else becomes an underscore. */
export function sanitizeFileName(name: string): string {
  const base = name.split("/").pop() || "file";
  return base.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120) || "file";
}
