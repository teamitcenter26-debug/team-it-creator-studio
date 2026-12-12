"use client";

import { useLanguage } from "@/lib/language";
import type { BiText as BiTextValue } from "@/lib/designSeo";

/**
 * Renders a bilingual {en, bn} text pair from the design SEO
 * content layer (src/lib/designSeo.ts). Server render and first
 * paint are English — the text Google reads — and the visitor's
 * saved Bengali choice swaps in after mount, exactly like <T>.
 */
export default function BiText({ text }: { text: BiTextValue }) {
  const { lang } = useLanguage();
  return <>{lang === "bn" ? text.bn : text.en}</>;
}
