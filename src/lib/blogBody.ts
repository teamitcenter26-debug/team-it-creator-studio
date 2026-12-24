import type { ArticleBlock } from "@/lib/blog";

/**
 * Blog body text format (owner, 2026-12-13 — Admin Blog tab):
 * the owner writes plain text in the Admin panel and it becomes
 * the structured ArticleBlock[] the article page renders.
 *
 * Format (shown as help text in the Admin form):
 *  - blank line = new paragraph
 *  - "## Heading" = section heading
 *  - "**Bold lead.** rest of the paragraph" = lead paragraph
 *  - "- line" lines = plain line list (code/CSV lines)
 *  - "| A | B |" lines = table (first row = header)
 *  - "Q: question" / "A: answer" pairs = FAQ section
 *  - "[Label](https://…)" lines = link list
 *  - "![alt](image-url)" = image
 *  - "[![alt](image-url)](https://…)" = clickable image that
 *    opens the link (owner, 2026-12-19 — product mockups that
 *    click through to the owner's store)
 *
 * serializeBody is the reverse, so editing a built-in post in
 * Admin shows its current text in the same format.
 */

const LINK_LINE = /^\[(.+)\]\((\S+)\)$/;
const IMAGE_LINE = /^!\[([^\]]*)\]\((\S+)\)$/;
const LINKED_IMAGE_LINE = /^\[!\[([^\]]*)\]\((\S+)\)\]\((\S+)\)$/;
const DESIGN_LINE = /^Design:\s*([a-z0-9-]+)\s*$/i;

/** Scheme allowlists (audit 2026-12-17, L2): only same-site paths,
 *  https URLs, and plain mailto links may render from blog text. */
function isSafeHref(href: string): boolean {
  if (href.startsWith("/") && !href.startsWith("//")) return true;
  if (/^https:\/\//i.test(href)) return true;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(href)) return true;
  return false;
}

function isSafeImageSrc(src: string): boolean {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  if (/^https:\/\//i.test(src)) return true;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(src)) return true;
  return false;
}

function isSpecialLine(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.startsWith("## ") ||
    trimmed.startsWith("### ") ||
    trimmed.startsWith("|") ||
    trimmed.startsWith("Q:") ||
    trimmed.startsWith("A:") ||
    trimmed.startsWith("- ") ||
    LINK_LINE.test(trimmed) ||
    IMAGE_LINE.test(trimmed) ||
    LINKED_IMAGE_LINE.test(trimmed) ||
    DESIGN_LINE.test(trimmed)
  );
}

function parseTable(lines: string[]): ArticleBlock {
  const cells = (line: string) =>
    line
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((c) => c.trim());
  const headers = cells(lines[0]);
  const rest = lines.slice(1).filter((l) => !/^[\s|:-]+$/.test(l));
  return { type: "table", headers, rows: rest.map(cells) };
}

export function parseBodyText(text: string): ArticleBlock[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ArticleBlock[] = [];
  let i = 0;
  const skipBlank = () => {
    while (i < lines.length && lines[i].trim() === "") i += 1;
  };
  while (i < lines.length) {
    skipBlank();
    if (i >= lines.length) break;
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("### ")) {
      blocks.push({ type: "h3", text: trimmed.slice(4).trim() });
      i += 1;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push({ type: "h2", text: trimmed.slice(3).trim() });
      i += 1;
      continue;
    }
    const designMatch = trimmed.match(DESIGN_LINE);
    if (designMatch) {
      blocks.push({ type: "design", slug: designMatch[1].toLowerCase() });
      i += 1;
      continue;
    }
    const imageMatch = trimmed.match(IMAGE_LINE);
    if (imageMatch) {
      // Scheme allowlist (audit 2026-12-17, L2): blog bodies are
      // admin/AI-authored; never let a javascript:/data:text/html
      // URL reach an <img src> or <a href>.
      if (!isSafeImageSrc(imageMatch[2])) { i += 1; continue; }
      blocks.push({ type: "image", src: imageMatch[2], alt: imageMatch[1] });
      i += 1;
      continue;
    }
    const linkedImageMatch = trimmed.match(LINKED_IMAGE_LINE);
    if (linkedImageMatch) {
      // Clickable image (owner, 2026-12-19): [![alt](src)](href)
      // renders the image wrapped in a link (e.g. a product
      // mockup that clicks through to the owner's store). Same
      // scheme allowlists as plain images/links; an unsafe href
      // degrades to a plain image instead of dropping the line.
      // Checked before LINK_LINE, whose greedy label group would
      // otherwise swallow the whole "![alt](src)" as a label.
      if (!isSafeImageSrc(linkedImageMatch[2])) { i += 1; continue; }
      const href = isSafeHref(linkedImageMatch[3]) ? linkedImageMatch[3] : undefined;
      blocks.push({ type: "image", src: linkedImageMatch[2], alt: linkedImageMatch[1], href });
      i += 1;
      continue;
    }
    if (trimmed.startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i += 1;
      }
      blocks.push(parseTable(tableLines));
      continue;
    }
    if (trimmed.startsWith("Q:")) {
      const items: { q: string; a: string }[] = [];
      while (i < lines.length) {
        const l = lines[i].trim();
        if (l.startsWith("Q:")) {
          items.push({ q: l.slice(2).trim(), a: "" });
          i += 1;
        } else if (l.startsWith("A:") && items.length > 0) {
          items[items.length - 1].a = l.slice(2).trim();
          i += 1;
          // Answer continuation lines (plain, non-blank, not special).
          while (i < lines.length && lines[i].trim() !== "" && !isSpecialLine(lines[i])) {
            items[items.length - 1].a += ` ${lines[i].trim()}`;
            i += 1;
          }
        } else if (l === "") {
          // A blank line may separate FAQ items; keep going only
          // when the next content line is another Q:.
          let j = i + 1;
          while (j < lines.length && lines[j].trim() === "") j += 1;
          if (j < lines.length && lines[j].trim().startsWith("Q:")) {
            i = j;
          } else {
            break;
          }
        } else {
          break;
        }
      }
      if (items.length > 0) blocks.push({ type: "faq", items });
      continue;
    }
    if (LINK_LINE.test(trimmed) && !LINKED_IMAGE_LINE.test(trimmed)) {
      const links: { label: string; href: string }[] = [];
      while (i < lines.length) {
        if (LINKED_IMAGE_LINE.test(lines[i].trim())) break;
        const m = lines[i].trim().match(LINK_LINE);
        if (!m) break;
        if (isSafeHref(m[2])) links.push({ label: m[1], href: m[2] });
        i += 1;
      }
      blocks.push({ type: "links", links });
      continue;
    }
    if (trimmed.startsWith("- ")) {
      const listLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("- ")) {
        listLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push({ type: "lines", lines: listLines });
      continue;
    }
    // Paragraph: collect until a blank or special line.
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !isSpecialLine(lines[i])) {
      para.push(lines[i].trim());
      i += 1;
    }
    const joined = para.join(" ").trim();
    if (!joined) continue;
    const paraLinked = joined.match(LINKED_IMAGE_LINE);
    if (paraLinked && isSafeImageSrc(paraLinked[2])) {
      const href = isSafeHref(paraLinked[3]) ? paraLinked[3] : undefined;
      blocks.push({ type: "image", src: paraLinked[2], alt: paraLinked[1], href });
      continue;
    }
    const paraImage = joined.match(IMAGE_LINE);
    if (paraImage && isSafeImageSrc(paraImage[2])) {
      blocks.push({ type: "image", src: paraImage[2], alt: paraImage[1] });
      continue;
    }
    const leadMatch = joined.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    if (leadMatch) {
      blocks.push({ type: "lead", lead: leadMatch[1], text: leadMatch[2] });
    } else {
      blocks.push({ type: "p", text: joined });
    }
  }
  return blocks;
}

export function serializeBody(blocks: ArticleBlock[] | undefined): string {
  if (!blocks || blocks.length === 0) return "";
  const parts: string[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case "p":
        parts.push(block.text);
        break;
      case "h2":
        parts.push(`## ${block.text}`);
        break;
      case "h3":
        parts.push(`### ${block.text}`);
        break;
      case "lead":
        parts.push(`**${block.lead}** ${block.text}`.trim());
        break;
      case "lines":
        parts.push(block.lines.map((l) => `- ${l}`).join("\n"));
        break;
      case "links":
        parts.push(block.links.map((l) => `[${l.label}](${l.href})`).join("\n"));
        break;
      case "table": {
        const header = `| ${block.headers.join(" | ")} |`;
        const sep = `| ${block.headers.map(() => "---").join(" | ")} |`;
        const rows = block.rows.map((r) => `| ${r.join(" | ")} |`);
        parts.push([header, sep, ...rows].join("\n"));
        break;
      }
      case "faq":
        parts.push(block.items.map((item) => `Q: ${item.q}\nA: ${item.a}`).join("\n"));
        break;
      case "design":
        parts.push(`Design: ${block.slug}`);
        break;
      case "image":
        parts.push(
          block.href
            ? `[![${block.alt}](${block.src})](${block.href})`
            : `![${block.alt}](${block.src})`,
        );
        break;
    }
  }
  return parts.join("\n\n");
}

export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

function truncateAtWord(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trim();
}

/** Auto SEO title: the post title, trimmed to ~60 chars. The
 *  owner can override it in the Admin form. */
export function autoSeoTitle(title: string): string {
  return truncateAtWord(title, 60);
}

/** Auto SEO description: the card description (or first body
 *  paragraph), trimmed to 155 chars. Owner can override. */
export function autoSeoDescription(description: string, bodyText: string): string {
  const source = description.trim() || bodyText.replace(/^#+\s.*$/m, "").trim();
  return truncateAtWord(source, 155);
}

/** Auto read time from the body word count (~200 wpm). */
export function autoReadTime(bodyText: string): string {
  const words = bodyText.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return `${minutes} min read`;
}
