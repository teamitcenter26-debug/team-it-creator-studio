/**
 * Per-design "how to use this design" guide (AdSense low-value
 * fix, 2026-12-23).
 *
 * Every design detail page used to carry only its one-paragraph
 * description, a facts table and a templated FAQ — thin for a
 * visitor deciding whether the file fits their job, and thin for
 * a reviewer reading the page. This generator builds a practical
 * guide from the design's OWN data only:
 *  - what it is for, by category, subtype (poster / background /
 *    frame / diagram / infographic …) and subject detected in the
 *    design's title and keywords (the product on a sale poster,
 *    the body system on an anatomy chart, the motif on a
 *    Christmas design …);
 *  - print and screen size from the real pixel dimensions:
 *    inches + centimetres at 300 DPI, the largest standard sheet
 *    it covers without upscaling, and honest small-file guidance
 *    when the original is small (many sale posters are ~500px —
 *    those are screen/social files, not wall posters, and the
 *    page now says so);
 *  - the license in plain words, matching the license page,
 *    with a category-specific example of what the downloader may
 *    add (shop name and prices, organisation and event date,
 *    their own labels …).
 *
 * Nothing here invents facts about the artwork: subject and
 * subtype come from the catalogued title/keywords, sizes from
 * the measured file, license terms from the license page.
 * English is the text a crawler reads; Bengali mirrors it for
 * visitors, like the rest of the design SEO layer.
 */

import { designPrintSize, formatFileSize, type Design } from "./designs";
import type { BiText } from "./designSeo";

export type DesignGuideSection = {
  heading: BiText;
  paragraphs: BiText[];
  bullets?: BiText[];
};

export type DesignGuide = {
  heading: BiText;
  sections: DesignGuideSection[];
};

/** Title + keywords as one searchable string. */
function haystack(design: Design): string {
  return `${design.title} ${design.keywords.join(" ")}`.toLowerCase();
}

function has(hay: string, ...terms: string[]): boolean {
  return terms.some((t) => hay.includes(t));
}

/** First matching topic label (EN/BN) from a term table. */
function topicOf(
  hay: string,
  table: [string[], BiText][],
): BiText | null {
  for (const [terms, label] of table) {
    if (has(hay, ...terms)) return label;
  }
  return null;
}

type Subtype = "background" | "frame" | "card" | "diagram" | "infographic" | "poster" | "artwork";

function subtypeOf(design: Design, hay: string): Subtype {
  // The title is the catalogue's own name for the piece, so it
  // wins over keywords (a poster whose keywords mention
  // "greeting card" is still a poster). Keywords only decide
  // when the title names no subtype at all.
  const title = design.title.toLowerCase();
  for (const text of [title, hay]) {
    if (has(text, "background", "backdrop")) return "background";
    if (has(text, "frame", "border", "corner", "wreath")) return "frame";
    if (has(text, "greeting card")) return "card";
    if (has(text, "infographic")) return "infographic";
    if (has(text, "diagram", "chart", "labeled", "labelled")) return "diagram";
    if (has(text, "poster")) return "poster";
  }
  return "artwork";
}

/**
 * The design's own subject phrases (its multi-word keywords),
 * cleaned for prose: generic format words and phrases ending in
 * a dangling adjective ("person wooden") are dropped. Used for
 * a truthful catalogue sentence — these are the searches the
 * design is grouped under — which also keeps each page's guide
 * specific to that design.
 */
function subjectPhrases(design: Design): string[] {
  const badWord = /(poster|design|free|download|card|background|image|illustration|artwork|template|banner|greeting)/;
  const dangling = /(wooden|hexagonal|colorful|colourful|beautiful|elegant|golden|glowing|festive|holiday|medical|human|digital|online|seasonal)$/;
  const out: string[] = [];
  for (const raw of design.keywords) {
    const phrase = raw.toLowerCase().trim();
    if (!phrase.includes(" ") || phrase.length < 7) continue;
    if (badWord.test(phrase) || dangling.test(phrase)) continue;
    if (out.some((p) => p.includes(phrase) || phrase.includes(p))) continue;
    out.push(phrase);
    if (out.length >= 3) break;
  }
  return out;
}

function subjectSentence(design: Design): BiText | null {
  const phrases = subjectPhrases(design);
  if (phrases.length < 2) return null;
  const list = phrases.map((p) => `“${p}”`).join(", ");
  return {
    en: `In our catalogue this design is grouped under subject searches such as ${list}, which is a quick way to judge whether it matches the topic you are working on — and to find neighbouring designs on the same subject in the ${design.category} category.`,
    bn: `আমাদের ক্যাটালগে এই ডিজাইনটি ${list} জাতীয় বিষয়ভিত্তিক খোঁজের অধীনে রাখা হয়েছে — আপনি যে বিষয়ে কাজ করছেন তার সাথে এটি মেলে কিনা বোঝার, আর ${design.category} ক্যাটাগরিতে একই বিষয়ের পাশের ডিজাইন খুঁজে পাওয়ার এটি সহজ উপায়।`,
  };
}

const MEDICAL_TOPICS: [string[], BiText][] = [
  [["spine", "spinal", "vertebra", "scoliosis", "back pain"], { en: "the spine and back", bn: "মেরুদণ্ড ও পিঠ" }],
  [["skeleton", "skeletal", "bone", "skull", "ribcage", "joint"], { en: "the skeleton and joints", bn: "কঙ্কাল ও জয়েন্ট" }],
  [["heart", "cardiac", "cardiovascular", "artery", "arteries", "blood vessel"], { en: "the heart and blood vessels", bn: "হৃদপিণ্ড ও রক্তনালি" }],
  [["brain", "neuron", "neural", "nervous", "nerve"], { en: "the brain and nervous system", bn: "মস্তিষ্ক ও স্নায়ুতন্ত্র" }],
  [["skin", "dermatology", "acne", "epidermis"], { en: "the skin", bn: "ত্বক" }],
  [["digestive", "stomach", "intestine", "gastric", "esophagus", "liver", "abdomen", "abdominal"], { en: "the digestive system", bn: "পরিপাকতন্ত্র" }],
  [["lung", "respiratory", "breathing", "diaphragm"], { en: "the respiratory system", bn: "শ্বসনতন্ত্র" }],
  [["kidney", "renal", "urinary", "bladder"], { en: "the kidneys and urinary system", bn: "কিডনি ও মূত্রতন্ত্র" }],
  [["eye", "ocular", "retina", "vision"], { en: "the eye", bn: "চোখ" }],
  [["tooth", "teeth", "dental"], { en: "teeth and dental care", bn: "দাঁত ও ডেন্টাল যত্ন" }],
  [["muscle", "muscular", "tendon"], { en: "muscles and movement", bn: "পেশি ও নড়াচড়া" }],
  [["cancer", "tumor", "tumour", "breast"], { en: "cancer awareness and education", bn: "ক্যান্সার সচেতনতা ও শিক্ষা" }],
  [["diabetes", "diabetic", "blood sugar"], { en: "diabetes education", bn: "ডায়াবেটিস শিক্ষা" }],
  [["ear", "hearing"], { en: "the ear and hearing", bn: "কান ও শ্রবণ" }],
  [["blood", "cell", "virus", "viral", "bacteria", "pathogen", "infection"], { en: "blood, cells and infection", bn: "রক্ত, কোষ ও সংক্রমণ" }],
];

const SALE_PRODUCTS: [string[], BiText][] = [
  [["skincare", "serum", "cream", "beauty"], { en: "skincare and beauty products", bn: "স্কিনকেয়ার ও সৌন্দর্য পণ্য" }],
  [["sneaker", "shoe", "running"], { en: "sneakers and footwear", bn: "স্নিকার ও জুতা" }],
  [["watch", "wristwatch", "chronograph"], { en: "watches", bn: "ঘড়ি" }],
  [["perfume", "fragrance"], { en: "perfume and fragrance", bn: "পারফিউম" }],
  [["headphone", "earbud"], { en: "headphones and audio gear", bn: "হেডফোন ও অডিও পণ্য" }],
  [["smartphone", "phone"], { en: "smartphones and gadgets", bn: "স্মার্টফোন ও গ্যাজেট" }],
  [["lamp", "candle", "home decor"], { en: "lamps and home decor", bn: "ল্যাম্প ও ঘর সাজানোর পণ্য" }],
  [["handbag", "bag", "purse"], { en: "handbags and fashion accessories", bn: "হ্যান্ডব্যাগ ও ফ্যাশন আনুষঙ্গিক" }],
  [["espresso", "coffee"], { en: "coffee machines and kitchen offers", bn: "কফি মেশিন ও রান্নাঘরের অফার" }],
  [["gift box", "gift boxes", "shopping bag"], { en: "general gift and holiday shopping", bn: "সাধারণ উপহার ও ছুটির কেনাকাটা" }],
];

const CHRISTMAS_MOTIFS: [string[], BiText][] = [
  [["santa"], { en: "Santa Claus", bn: "সান্তা ক্লজ" }],
  [["snowman", "snowmen"], { en: "snowmen", bn: "স্নোম্যান" }],
  [["reindeer"], { en: "reindeer", bn: "হরিণ" }],
  [["gingerbread"], { en: "a gingerbread scene", bn: "জিঞ্জারব্রেড দৃশ্য" }],
  [["fireplace", "stocking"], { en: "a cozy fireplace scene", bn: "আরামদায়ক ফায়ারপ্লেসের দৃশ্য" }],
  [["bell"], { en: "Christmas bells", bn: "ক্রিসমাস ঘণ্টা" }],
  [["wreath"], { en: "a Christmas wreath", bn: "ক্রিসমাস পুষ্পস্তবক" }],
  [["bauble", "ornament"], { en: "baubles and ornaments", bn: "বল ও অলংকার" }],
  [["tree"], { en: "a Christmas tree", bn: "ক্রিসমাস গাছ" }],
  [["candle"], { en: "Christmas candles", bn: "ক্রিসমাস মোমবাতি" }],
  [["village", "cabin", "cottage"], { en: "a snowy village scene", bn: "তুষারঢাকা গ্রামের দৃশ্য" }],
  [["lettering", "typography"], { en: "festive lettering", bn: "উৎসবের লেটারিং" }],
  [["gift"], { en: "wrapped gifts", bn: "মোড়ানো উপহার" }],
];

const NEW_YEAR_MOTIFS: [string[], BiText][] = [
  [["firework"], { en: "fireworks", bn: "আতশবাজি" }],
  [["balloon"], { en: "party balloons", bn: "পার্টির বেলুন" }],
  [["champagne"], { en: "a champagne toast", bn: "শ্যাম্পেন টোস্ট" }],
  [["clock", "countdown", "midnight"], { en: "a midnight countdown clock", bn: "মধ্যরাতের কাউন্টডাউন ঘড়ি" }],
  [["floral", "flower", "rose"], { en: "floral decoration", bn: "ফুলের সাজ" }],
  [["skyline", "city"], { en: "a city skyline at night", bn: "রাতের শহরের আকাশরেখা" }],
  [["confetti", "party"], { en: "a party celebration", bn: "পার্টির উদযাপন" }],
];

const CYBER_TOPICS: [string[], BiText][] = [
  [["padlock", "lock", "encryption", "security", "secure", "breach", "attack"], { en: "data security and encryption", bn: "ডেটা সিকিউরিটি ও এনক্রিপশন" }],
  [["server", "data center", "data centre"], { en: "data centres and cloud infrastructure", bn: "ডেটা সেন্টার ও ক্লাউড অবকাঠামো" }],
  [["circuit", "microchip", "chip", "hardware"], { en: "computer hardware and circuits", bn: "কম্পিউটার হার্ডওয়্যার ও সার্কিট" }],
  [["binary", "code", "data wave", "data stream"], { en: "data and programming", bn: "ডেটা ও প্রোগ্রামিং" }],
  [["neural", "artificial intelligence", " ai ", "machine learning"], { en: "artificial intelligence", bn: "কৃত্রিম বুদ্ধিমত্তা" }],
  [["network"], { en: "computer networks", bn: "কম্পিউটার নেটওয়ার্ক" }],
];

const AWARENESS_TOPICS: [string[], BiText][] = [
  [["human rights"], { en: "Human Rights Day and dignity for all", bn: "মানবাধিকার দিবস ও সবার মর্যাদা" }],
  [["education"], { en: "education and learning", bn: "শিক্ষা ও জ্ঞানার্জন" }],
  [["volunteer"], { en: "volunteering and community service", bn: "স্বেচ্ছাসেবা ও কমিউনিটি সেবা" }],
  [["planet", "earth day", "environment", "climate"], { en: "protecting the planet and the environment", bn: "পৃথিবী ও পরিবেশ রক্ষা" }],
  [["healthcare", "health"], { en: "healthcare for everyone", bn: "সবার জন্য স্বাস্থ্যসেবা" }],
  [["solidarity", "unity"], { en: "solidarity and global unity", bn: "সংহতি ও বৈশ্বিক ঐক্য" }],
  [["kindness", "hope"], { en: "kindness and hope", bn: "দয়া ও আশা" }],
  [["winter", "community celebration", "festival"], { en: "a community celebration", bn: "কমিউনিটি উৎসব" }],
];

/** Style/audience note from words the catalogue itself uses. */
function styleNote(hay: string): BiText | null {
  if (has(hay, "cute", "cartoon", "kids", "children")) {
    return {
      en: "The style is friendly and playful, which suits family greetings, classrooms and children's content.",
      bn: "স্টাইলটি বন্ধুসুলভ ও খেলাধুলাপূর্ণ — পরিবারের শুভেচ্ছা, শ্রেণিকক্ষ ও শিশুদের কনটেন্টের জন্য মানানসই।",
    };
  }
  if (has(hay, "elegant", "luxury", "golden", "gold", "premium", "velvet")) {
    return {
      en: "The gold, elegant styling suits premium greeting cards, brand posts and more formal invitations.",
      bn: "সোনালি, মার্জিত স্টাইলটি প্রিমিয়াম শুভেচ্ছা কার্ড, ব্র্যান্ড পোস্ট ও আনুষ্ঠানিক আমন্ত্রণের জন্য মানানসই।",
    };
  }
  if (has(hay, "minimal", "minimalist", "simple")) {
    return {
      en: "The minimal layout leaves the message room to breathe, so it works well where your own text matters most.",
      bn: "মিনিমাল সাজে বার্তাটি জায়গা পায়, তাই নিজের লেখা যেখানে সবচেয়ে গুরুত্বপূর্ণ সেখানে এটি ভালো কাজ করে।",
    };
  }
  if (has(hay, "vintage", "antique", "engraving")) {
    return {
      en: "The vintage plate style suits textbooks, study notes and classic educational displays.",
      bn: "ভিনটেজ প্লেট স্টাইলটি পাঠ্যবই, পড়ার নোট ও ক্লাসিক শিক্ষামূলক প্রদর্শনীর জন্য মানানসই।",
    };
  }
  if (has(hay, "watercolor", "watercolour")) {
    return {
      en: "The soft watercolor look suits gentle greetings, invitations and calm social media posts.",
      bn: "নরম জলরঙের ভাবটি কোমল শুভেচ্ছা, আমন্ত্রণ ও শান্ত সোশ্যাল মিডিয়া পোস্টের জন্য মানানসই।",
    };
  }
  return null;
}

/** "What it is for" — category first, then subtype and subject. */
function purposeSection(design: Design, hay: string, subtype: Subtype): DesignGuideSection {
  const title = design.title;
  const bullets: BiText[] = [];
  let lead: BiText;
  let extra: BiText | null = null;

  switch (design.category) {
    case "Christmas": {
      const motif = topicOf(hay, CHRISTMAS_MOTIFS);
      if (subtype === "background" || subtype === "frame") {
        lead = {
          en: `“${title}” is a Christmas ${subtype} made to sit behind your own words${motif ? `, decorated with ${motif.en}` : ""}. Put a greeting, an invitation or a shop offer on top of it instead of starting from a blank page.`,
          bn: `“${title}” একটি ক্রিসমাস ${subtype === "frame" ? "ফ্রেম" : "ব্যাকগ্রাউন্ড"} — নিজের লেখার পেছনে বসানোর জন্য তৈরি${motif ? `, ${motif.bn} দিয়ে সাজানো` : ""}। খালি পৃষ্ঠা থেকে শুরু না করে এর ওপরে শুভেচ্ছা, আমন্ত্রণ বা দোকানের অফার বসান।`,
        };
        bullets.push(
          { en: "Background for your own Christmas greeting or invitation text", bn: "নিজের ক্রিসমাস শুভেচ্ছা বা আমন্ত্রণের লেখার ব্যাকগ্রাউন্ড" },
          { en: "Card, flyer and social media post template base", bn: "কার্ড, ফ্লায়ার ও সোশ্যাল মিডিয়া পোস্টের টেমপ্লেট ভিত্তি" },
          { en: "Holiday offer backdrop for a shop or online store", bn: "দোকান বা অনলাইন স্টোরের ছুটির অফারের পেছনের সাজ" },
        );
      } else {
        lead = {
          en: `“${title}” is a ready-made Christmas ${subtype === "card" ? "greeting card design" : "poster"}${motif ? ` featuring ${motif.en}` : ""}. It is made for the December greeting season: send it as it is, or add your family, school or business name before printing or posting.`,
          bn: `“${title}” একটি তৈরি ক্রিসমাস ${subtype === "card" ? "শুভেচ্ছা কার্ড ডিজাইন" : "পোস্টার"}${motif ? ` — এতে আছে ${motif.bn}` : ""}। ডিসেম্বরের শুভেচ্ছা মৌসুমের জন্য তৈরি: যেমন আছে তেমনই পাঠান, অথবা ছাপানো বা পোস্টের আগে পরিবার, স্কুল বা ব্যবসার নাম যোগ করুন।`,
        };
        bullets.push(
          { en: "Christmas greeting cards and wishes posts", bn: "ক্রিসমাস শুভেচ্ছা কার্ড ও শুভেচ্ছা পোস্ট" },
          { en: "Shop window, counter and office displays", bn: "দোকানের জানালা, কাউন্টার ও অফিসের ডিসপ্লে" },
          { en: "Classroom, church and community notice boards", bn: "শ্রেণিকক্ষ, গির্জা ও কমিউনিটি নোটিশ বোর্ড" },
          { en: "Facebook, Instagram and Pinterest holiday posts", bn: "Facebook, Instagram ও Pinterest-এর ছুটির পোস্ট" },
        );
      }
      extra = styleNote(hay);
      break;
    }
    case "New Year 2027": {
      const motif = topicOf(hay, NEW_YEAR_MOTIFS);
      lead = {
        en: `“${title}” is a Happy New Year 2027 ${subtype === "background" ? "background" : "poster"}${motif ? ` built around ${motif.en}` : ""}, made for the turn of the year: New Year's Eve parties, countdown moments and January wishes. Add your event name, date and venue, or your business greeting, before you print or post it.`,
        bn: `“${title}” একটি হ্যাপি নিউ ইয়ার ২০২৭ ${subtype === "background" ? "ব্যাকগ্রাউন্ড" : "পোস্টার"}${motif ? ` — ${motif.bn} ঘিরে তৈরি` : ""}, বছরের মোড়ের জন্য: নববর্ষের আগের রাতের পার্টি, কাউন্টডাউনের মুহূর্ত ও জানুয়ারির শুভেচ্ছা। ছাপানো বা পোস্টের আগে অনুষ্ঠানের নাম, তারিখ ও জায়গা, অথবা ব্যবসার শুভেচ্ছা যোগ করুন।`,
      };
      bullets.push(
        { en: "New Year party and countdown posters and invitations", bn: "নিউ ইয়ার পার্টি ও কাউন্টডাউনের পোস্টার ও আমন্ত্রণ" },
        { en: "Wishes posts and greeting cards for family and clients", bn: "পরিবার ও গ্রাহকদের জন্য শুভেচ্ছা পোস্ট ও কার্ড" },
        { en: "Restaurant, hotel and shop New Year promotions", bn: "রেস্তোরাঁ, হোটেল ও দোকানের নিউ ইয়ার প্রচারণা" },
        { en: "Social media banners for the first days of 2027", bn: "২০২৭-এর প্রথম দিনগুলোর সোশ্যাল মিডিয়া ব্যানার" },
      );
      extra = styleNote(hay);
      break;
    }
    case "Awareness & Events": {
      const topic = topicOf(hay, AWARENESS_TOPICS);
      lead = {
        en: `“${title}” is an awareness poster${topic ? ` about ${topic.en}` : ""}, made for schools, NGOs, clinics and community groups marking the day. Print it for a notice board or campaign wall, share it as a social media post, and add your organisation's name, the event date and the venue so people know where to come.`,
        bn: `“${title}” একটি সচেতনতা পোস্টার${topic ? ` — বিষয় ${topic.bn}` : ""}, দিনটি পালন করা স্কুল, এনজিও, ক্লিনিক ও কমিউনিটি গ্রুপের জন্য তৈরি। নোটিশ বোর্ড বা প্রচারণার দেয়ালের জন্য ছাপান, সোশ্যাল মিডিয়া পোস্ট হিসেবে শেয়ার করুন, আর সংগঠনের নাম, অনুষ্ঠানের তারিখ ও জায়গা যোগ করুন যাতে মানুষ জানে কোথায় আসতে হবে।`,
      };
      bullets.push(
        { en: "School, NGO and clinic notice boards", bn: "স্কুল, এনজিও ও ক্লিনিকের নোটিশ বোর্ড" },
        { en: "Campaign and event walls, marches and assemblies", bn: "প্রচারণা ও অনুষ্ঠানের দেয়াল, মিছিল ও সমাবেশ" },
        { en: "Social media awareness posts for the day", bn: "দিনটির জন্য সোশ্যাল মিডিয়া সচেতনতা পোস্ট" },
        { en: "Classroom discussion and values-week displays", bn: "শ্রেণিকক্ষের আলোচনা ও মূল্যবোধ সপ্তাহের প্রদর্শনী" },
      );
      break;
    }
    case "Sale Posters": {
      const product = topicOf(hay, SALE_PRODUCTS);
      const pct = title.match(/(\d+)\s*(?:%|percent)/i)?.[1];
      lead = {
        en: `“${title}” is a retail sale poster${product ? ` showing ${product.en}` : ""}${pct ? `, with ${pct}% off written into the artwork itself` : ""}. It is made to sell: put it in the shop window and on your Facebook and Instagram pages, then add your shop name, prices and offer dates around the design.`,
        bn: `“${title}” একটি রিটেইল সেল পোস্টার${product ? ` — এতে দেখানো হয়েছে ${product.bn}` : ""}${pct ? `, আর্টওয়ার্কেই ${pct}% ছাড় লেখা আছে` : ""}। এটি বিক্রির জন্যই তৈরি: দোকানের জানালায় ও Facebook-Instagram পেজে বসান, তারপর ডিজাইনের চারপাশে দোকানের নাম, দাম ও অফারের তারিখ যোগ করুন।`,
      };
      if (pct) {
        extra = {
          en: `Because the ${pct}% figure is part of the artwork, check it matches the discount you are really offering before you print — if your offer is different, pick the poster whose percentage matches instead of covering the number up.`,
          bn: `${pct}% সংখ্যাটি আর্টওয়ার্কের অংশ, তাই ছাপানোর আগে মিলিয়ে নিন এটি আপনার আসল ছাড়ের সাথে মেলে কিনা — অফার আলাদা হলে সংখ্যা ঢেকে না দিয়ে মিলে যাওয়া শতাংশের পোস্টারটি বেছে নিন।`,
        };
      }
      bullets.push(
        { en: "Shop window and in-store offer displays", bn: "দোকানের জানালা ও দোকানের ভেতরের অফার ডিসপ্লে" },
        { en: "Facebook and Instagram sale posts and stories", bn: "Facebook ও Instagram-এর সেল পোস্ট ও স্টোরি" },
        { en: "Online store and marketplace promotion banners", bn: "অনলাইন স্টোর ও মার্কেটপ্লেসের প্রচারণা ব্যানার" },
        { en: "Printed flyers for a seasonal or clearance offer", bn: "মৌসুমি বা ক্লিয়ারেন্স অফারের ছাপানো ফ্লায়ার" },
      );
      break;
    }
    case "Calendar": {
      lead = {
        en: `“${title}” puts the whole of 2027 on one page — all twelve months at a glance — so it works as a planning poster rather than a decoration. Print it for a wall, desk or planner, or add your business name and contact details and give it to customers as a New Year gift they keep all year.`,
        bn: `“${title}” এক পৃষ্ঠায় পুরো ২০২৭ তুলে ধরে — বারো মাস এক নজরে — তাই এটি সাজের চেয়ে পরিকল্পনার পোস্টার হিসেবে কাজ করে। দেয়াল, ডেস্ক বা প্ল্যানারের জন্য ছাপান, অথবা ব্যবসার নাম ও যোগাযোগের তথ্য যোগ করে গ্রাহকদের নববর্ষের উপহার হিসেবে দিন, যা সারা বছর থাকে।`,
      };
      bullets.push(
        { en: "Wall and desk calendar for home, office or classroom", bn: "বাড়ি, অফিস বা শ্রেণিকক্ষের দেয়াল ও ডেস্ক ক্যালেন্ডার" },
        { en: "Planner and diary year-at-a-glance page", bn: "প্ল্যানার ও ডায়েরির বছর-এক-নজরে পৃষ্ঠা" },
        { en: "Customer gift calendar with your business details added", bn: "ব্যবসার তথ্য যোগ করা গ্রাহক উপহার ক্যালেন্ডার" },
      );
      break;
    }
    case "Cybersecurity & Technology": {
      const topic = topicOf(hay, CYBER_TOPICS);
      lead = {
        en: `“${title}” is technology artwork${topic ? ` about ${topic.en}` : ""}, made to illustrate a point rather than decorate a wall. Use it where a plain slide or article needs a clear visual: a lesson, a presentation, a blog header or a video thumbnail, with your own headline added over or beside it.`,
        bn: `“${title}” প্রযুক্তি আর্টওয়ার্ক${topic ? ` — বিষয় ${topic.bn}` : ""}, দেয়াল সাজানোর চেয়ে একটি বিষয় বোঝানোর জন্য তৈরি। যেখানে সাধারণ স্লাইড বা আর্টিকেলে স্পষ্ট ছবি দরকার সেখানে ব্যবহার করুন: পাঠ, প্রেজেন্টেশন, ব্লগ হেডার বা ভিডিও থাম্বনেইল, ওপরে বা পাশে নিজের শিরোনাম যোগ করে।`,
      };
      bullets.push(
        { en: "Presentation and training slides on the topic", bn: "বিষয়টির ওপর প্রেজেন্টেশন ও প্রশিক্ষণের স্লাইড" },
        { en: "Blog, article and course header images", bn: "ব্লগ, আর্টিকেল ও কোর্সের হেডার ছবি" },
        { en: "YouTube and tutorial thumbnails", bn: "YouTube ও টিউটোরিয়াল থাম্বনেইল" },
        { en: "Website and social media technology posts", bn: "ওয়েবসাইট ও সোশ্যাল মিডিয়ার প্রযুক্তি পোস্ট" },
      );
      break;
    }
    case "Medical & Anatomy": {
      const topic = topicOf(hay, MEDICAL_TOPICS);
      // Only claim labels when the design's own title says so —
      // keywords alone do not prove the artwork is labelled.
      const labelled = has(design.title.toLowerCase(), "labeled", "labelled");
      lead = {
        en: `“${title}” is a medical illustration${topic ? ` of ${topic.en}` : ""}${labelled ? ", with labels and structure you can teach from directly" : ""}. It is made for learning and explanation: biology and medical lessons, clinic and classroom walls, and health articles that need a clear picture of the subject.`,
        bn: `“${title}” একটি মেডিকেল ইলাস্ট্রেশন${topic ? ` — বিষয় ${topic.bn}` : ""}${labelled ? ", লেবেল ও গঠনসহ যা থেকে সরাসরি শেখানো যায়" : ""}। এটি শেখা ও বোঝানোর জন্য তৈরি: জীববিজ্ঞান ও মেডিকেল পাঠ, ক্লিনিক ও শ্রেণিকক্ষের দেয়াল, আর বিষয়টির স্পষ্ট ছবি দরকার এমন স্বাস্থ্য আর্টিকেল।`,
      };
      extra = {
        en: "This is educational artwork, not medical advice. It can help explain a topic in a lesson, handout or article, but diagnosis and treatment decisions belong to a qualified professional.",
        bn: "এটি শিক্ষামূলক আর্টওয়ার্ক, চিকিৎসা পরামর্শ নয়। পাঠ, হ্যান্ডআউট বা আর্টিকেলে বিষয় বোঝাতে সাহায্য করতে পারে, কিন্তু রোগ নির্ণয় ও চিকিৎসার সিদ্ধান্ত যোগ্য পেশাদারের কাজ।",
      };
      bullets.push(
        { en: "Biology, nursing and medical lesson slides", bn: "জীববিজ্ঞান, নার্সিং ও মেডিকেল পাঠের স্লাইড" },
        { en: "Classroom, clinic and waiting-room wall charts", bn: "শ্রেণিকক্ষ, ক্লিনিক ও অপেক্ষার ঘরের দেয়াল চার্ট" },
        { en: "Health articles, awareness posts and handouts", bn: "স্বাস্থ্য আর্টিকেল, সচেতনতা পোস্ট ও হ্যান্ডআউট" },
        { en: "Study notes and exam revision pages", bn: "পড়ার নোট ও পরীক্ষার রিভিশন পৃষ্ঠা" },
      );
      break;
    }
    case "Business & Infographics": {
      const esg = has(hay, "esg", "sustainability", "governance", "wooden block");
      if (esg) {
        lead = {
          en: `“${title}” is an ESG concept design — environmental, social and governance — made for sustainability and responsible-business content. Use it to open a report section, illustrate an article or back a CSR campaign, with your own heading and figures added beside it.`,
          bn: `“${title}” একটি ESG কনসেপ্ট ডিজাইন — পরিবেশগত, সামাজিক ও গভর্ন্যান্স — টেকসইতা ও দায়িত্বশীল ব্যবসার কনটেন্টের জন্য তৈরি। রিপোর্টের অংশ শুরু করতে, আর্টিকেল সাজাতে বা CSR প্রচারণার পেছনে ব্যবহার করুন, পাশে নিজের শিরোনাম ও তথ্য যোগ করে।`,
        };
        bullets.push(
          { en: "Sustainability and annual report pages", bn: "টেকসইতা ও বার্ষিক রিপোর্টের পৃষ্ঠা" },
          { en: "ESG investing and green-business articles", bn: "ESG বিনিয়োগ ও সবুজ ব্যবসার আর্টিকেল" },
          { en: "CSR campaign and presentation slides", bn: "CSR প্রচারণা ও প্রেজেন্টেশনের স্লাইড" },
        );
      } else {
        lead = {
          en: `“${title}” is a business process infographic template: the numbered sections give your workflow, plan or strategy a ready-made structure. Download it, place it in your slides or report, and add your own step headings and text beside or over each section.`,
          bn: `“${title}” একটি বিজনেস প্রসেস ইনফোগ্রাফিক টেমপ্লেট: সংখ্যাযুক্ত অংশগুলো আপনার ওয়ার্কফ্লো, পরিকল্পনা বা কৌশলকে তৈরি কাঠামো দেয়। ডাউনলোড করে স্লাইড বা রিপোর্টে বসান, প্রতিটি অংশের পাশে বা ওপরে নিজের ধাপের শিরোনাম ও লেখা যোগ করুন।`,
        };
        bullets.push(
          { en: "Workflow and process presentation slides", bn: "ওয়ার্কফ্লো ও প্রসেস প্রেজেন্টেশনের স্লাইড" },
          { en: "Pitch decks, business plans and reports", bn: "পিচ ডেক, ব্যবসায়িক পরিকল্পনা ও রিপোর্ট" },
          { en: "Training and onboarding materials", bn: "প্রশিক্ষণ ও অনবোর্ডিং উপকরণ" },
        );
      }
      break;
    }
    default: {
      lead = {
        en: `“${title}” is a free ${design.category} design from the Team IT Center library, ready to print or post as it is, or to edit with your own text added.`,
        bn: `“${title}” টিম আইটি সেন্টার লাইব্রেরির একটি ফ্রি ${design.category} ডিজাইন — যেমন আছে তেমনই ছাপানো বা পোস্ট করার, অথবা নিজের লেখা যোগ করে সম্পাদনার উপযোগী।`,
      };
    }
  }

  const subject = subjectSentence(design);
  return {
    heading: { en: "What this design is for", bn: "এই ডিজাইনটি কোন কাজে লাগবে" },
    paragraphs: [lead, ...(extra ? [extra] : []), ...(subject ? [subject] : [])],
    bullets,
  };
}

/** Standard sheets (inches, portrait) a print can be compared to. */
const SHEETS: { name: string; w: number; h: number }[] = [
  { name: "4 × 6 in photo", w: 4, h: 6 },
  { name: "5 × 7 in", w: 5, h: 7 },
  { name: "A5", w: 5.8, h: 8.3 },
  { name: "8 × 10 in", w: 8, h: 10 },
  { name: "US Letter", w: 8.5, h: 11 },
  { name: "A4", w: 8.3, h: 11.7 },
  { name: "11 × 17 in", w: 11, h: 17 },
  { name: "A3", w: 11.7, h: 16.5 },
  { name: "12 × 18 in poster", w: 12, h: 18 },
  { name: "16 × 20 in poster", w: 16, h: 20 },
  { name: "18 × 24 in poster", w: 18, h: 24 },
  { name: "24 × 36 in poster", w: 24, h: 36 },
];

function largestSheet(pw: number, ph: number): (typeof SHEETS)[number] | null {
  let best: (typeof SHEETS)[number] | null = null;
  for (const s of SHEETS) {
    const fits = (pw >= s.w && ph >= s.h) || (pw >= s.h && ph >= s.w);
    if (fits && (!best || s.w * s.h > best.w * best.h)) best = s;
  }
  return best;
}

const fmt1 = (v: number) => (Math.round(v * 10) / 10).toString();

/** Print + screen guidance from the real measured dimensions. */
function sizeSection(design: Design): DesignGuideSection {
  const heading: BiText = { en: "Print and screen size", bn: "ছাপা ও স্ক্রিনের সাইজ" };
  const format: BiText = design.transparentPng
    ? {
        en: "At download you choose the format: a transparent-background PNG for placing over your own designs, or a white-background JPG. Both are the clean file with no watermark — only the preview on this page is watermarked.",
        bn: "ডাউনলোডের সময় ফরম্যাট বেছে নিন: নিজের ডিজাইনের ওপরে বসানোর জন্য ট্রান্সপারেন্ট ব্যাকগ্রাউন্ডের PNG, অথবা সাদা ব্যাকগ্রাউন্ডের JPG। দুটোই ওয়াটারমার্ক ছাড়া পরিষ্কার ফাইল — শুধু এই পেজের প্রিভিউতে ওয়াটারমার্ক আছে।",
      }
    : {
        en: "The download is a clean JPG with no watermark — only the preview on this page is watermarked, so what you print or post is the full design.",
        bn: "ডাউনলোডটি ওয়াটারমার্ক ছাড়া পরিষ্কার JPG — শুধু এই পেজের প্রিভিউতে ওয়াটারমার্ক আছে, তাই যা ছাপাবেন বা পোস্ট করবেন তা পূর্ণ ডিজাইন।",
      };

  const print = designPrintSize(design);
  if (!design.widthPx || !design.heightPx || !print) {
    return {
      heading,
      paragraphs: [
        {
          en: "The exact pixel size of this file is shown in the design details above when it is known. As a rule, print at 300 DPI for close-up sharpness: divide the pixel width and height by 300 to get the largest sharp print size in inches, and avoid enlarging beyond that, which softens the image.",
          bn: "এই ফাইলের সঠিক পিক্সেল সাইজ জানা থাকলে ওপরের ডিজাইনের বিবরণে দেখানো হয়। নিয়ম হিসেবে, কাছ থেকে স্পষ্ট ছাপার জন্য ৩০০ DPI ধরুন: পিক্সেল প্রস্থ ও উচ্চতাকে ৩০০ দিয়ে ভাগ করলেই ইঞ্চিতে সবচেয়ে বড় স্পষ্ট ছাপার সাইজ পাবেন, এর বড় করলে ছবি নরম হয়ে যায়।",
        },
        format,
      ],
    };
  }

  const w = design.widthPx;
  const h = design.heightPx;
  const pw = w / 300;
  const ph = h / 300;
  const cmW = fmt1(pw * 2.54);
  const cmH = fmt1(ph * 2.54);
  const orientation = w > h * 1.05 ? "landscape" : h > w * 1.05 ? "portrait" : "square";
  const orientationBn = orientation === "landscape" ? "ল্যান্ডস্কেপ (চওড়া)" : orientation === "portrait" ? "পোর্ট্রেট (লম্বা)" : "বর্গাকার";
  const sheet = largestSheet(pw, ph);
  const fileSize = formatFileSize(design.fileSize);

  const paragraphs: BiText[] = [
    {
      en: `The original file is ${w.toLocaleString("en-US")} × ${h.toLocaleString("en-US")} pixels (${orientation}${fileSize ? `, ${fileSize}` : ""}). At print quality, 300 DPI, that is ${print.wIn} × ${print.hIn} inches (${cmW} × ${cmH} cm) — the largest size that stays fully sharp when viewed up close.`,
      bn: `অরিজিনাল ফাইলটি ${w.toLocaleString("en-US")} × ${h.toLocaleString("en-US")} পিক্সেল (${orientationBn}${fileSize ? `, ${fileSize}` : ""})। ছাপার মানে, ৩০০ DPI-তে, এটি ${print.wIn} × ${print.hIn} ইঞ্চি (${cmW} × ${cmH} সেমি) — কাছ থেকে দেখলেও পুরোপুরি স্পষ্ট থাকা সবচেয়ে বড় সাইজ।`,
    },
  ];

  if (sheet) {
    const shapeDiffers = Math.abs(w / h - sheet.w / sheet.h) / (sheet.w / sheet.h) > 0.06 &&
      Math.abs(w / h - sheet.h / sheet.w) / (sheet.h / sheet.w) > 0.06;
    const article = /^(a|8|11|18)/i.test(sheet.name) ? "an" : "a";
    paragraphs.push({
      en: `In practice that covers ${article} ${sheet.name} sheet at 300 DPI without upscaling${shapeDiffers ? " — the shapes differ slightly, so expect small margins or a slight crop to fill the sheet" : ""}. Printing larger than ${print.wIn} × ${print.hIn} inches stretches the same pixels over more paper and gradually softens edges and text.`,
      bn: `বাস্তবে এটি আপস্কেল ছাড়াই ৩০০ DPI-তে ${sheet.name} শিট জুড়ে ছাপা যায়${shapeDiffers ? " — আকৃতি সামান্য আলাদা, তাই শিট ভরতে ছোট মার্জিন বা হালকা ক্রপ লাগতে পারে" : ""}। ${print.wIn} × ${print.hIn} ইঞ্চির বড় ছাপালে একই পিক্সেল বেশি কাগজে ছড়িয়ে যায় এবং ধার ও লেখা ধীরে ধীরে নরম হয়।`,
    });
  } else {
    paragraphs.push({
      en: `Be aware this is a small original: ${print.wIn} × ${print.hIn} inches at 300 DPI is a small print, so the file is best used on screen — social media posts, stories, marketplace and online-store graphics — or printed small, such as a counter card or flyer element. Enlarging it to a wall poster will look soft, however it is printed.`,
      bn: `খেয়াল রাখুন, এটি ছোট অরিজিনাল: ৩০০ DPI-তে ${print.wIn} × ${print.hIn} ইঞ্চি মানে ছোট ছাপা, তাই ফাইলটি স্ক্রিনেই সবচেয়ে ভালো — সোশ্যাল মিডিয়া পোস্ট, স্টোরি, মার্কেটপ্লেস ও অনলাইন স্টোরের গ্রাফিক্স — অথবা ছোট করে ছাপানো, যেমন কাউন্টার কার্ড বা ফ্লায়ারের অংশ। দেয়াল পোস্টারের আকারে বড় করলে যেভাবেই ছাপান, নরম দেখাবে।`,
    });
  }

  // Wall-poster distance printing, only when the file is big
  // enough for the claim to be useful.
  const wallW = w / 150;
  const wallH = h / 150;
  if (Math.max(wallW, wallH) >= 17 && Math.min(wallW, wallH) >= 11) {
    paragraphs.push({
      en: `For a wall poster viewed from a few feet away, many printers accept around 150 DPI, which would take this file to about ${fmt1(wallW)} × ${fmt1(wallH)} inches. That is a distance print, not a close-up one — ask your print shop to proof it at the size you want before a large run.`,
      bn: `কয়েক ফুট দূর থেকে দেখা দেয়াল পোস্টারের জন্য অনেক প্রিন্টার প্রায় ১৫০ DPI মেনে নেয়, তাতে এই ফাইল প্রায় ${fmt1(wallW)} × ${fmt1(wallH)} ইঞ্চি পর্যন্ত যাবে। এটি দূর থেকে দেখার ছাপা, কাছের নয় — বড় পরিমাণে ছাপানোর আগে প্রিন্টের দোকানকে আপনার চাওয়া সাইজে প্রুফ দেখাতে বলুন।`,
    });
  }

  const screen: BiText =
    orientation === "portrait"
      ? {
          en: "On screen the portrait shape suits Pinterest pins, phone wallpapers, stories and card fronts without cropping.",
          bn: "স্ক্রিনে পোর্ট্রেট আকৃতিটি ক্রপ ছাড়াই Pinterest পিন, ফোন ওয়ালপেপার, স্টোরি ও কার্ডের সামনের দিকে মানায়।",
        }
      : orientation === "landscape"
        ? {
            en: `On screen the landscape shape suits presentation slides, blog and article headers${Math.abs(w / h - 16 / 9) < 0.08 ? " and 16:9 video thumbnails" : ""} without cropping.`,
            bn: `স্ক্রিনে ল্যান্ডস্কেপ আকৃতিটি ক্রপ ছাড়াই প্রেজেন্টেশন স্লাইড, ব্লগ ও আর্টিকেল হেডার${Math.abs(w / h - 16 / 9) < 0.08 ? " এবং 16:9 ভিডিও থাম্বনেইলে" : ""} মানায়।`,
          }
        : {
            en: "On screen the square shape suits Instagram and Facebook feed posts without cropping.",
            bn: "স্ক্রিনে বর্গাকার আকৃতিটি ক্রপ ছাড়াই Instagram ও Facebook ফিড পোস্টে মানায়।",
          };
  paragraphs.push(screen, format);
  return { heading, paragraphs };
}

/** Plain-words license, with a category-specific editing example. */
function licenseSection(design: Design): DesignGuideSection {
  const addExample: Record<string, BiText> = {
    Christmas: { en: "your family, school or business greeting", bn: "পরিবার, স্কুল বা ব্যবসার শুভেচ্ছা" },
    "New Year 2027": { en: "your event name, date and venue, or your business greeting", bn: "অনুষ্ঠানের নাম, তারিখ ও জায়গা, অথবা ব্যবসার শুভেচ্ছা" },
    "Awareness & Events": { en: "your organisation's name, the event date and the venue", bn: "সংগঠনের নাম, অনুষ্ঠানের তারিখ ও জায়গা" },
    "Sale Posters": { en: "your shop name, prices and offer dates", bn: "দোকানের নাম, দাম ও অফারের তারিখ" },
    Calendar: { en: "your business name and contact details", bn: "ব্যবসার নাম ও যোগাযোগের তথ্য" },
    "Cybersecurity & Technology": { en: "your own headline and branding", bn: "নিজের শিরোনাম ও ব্র্যান্ডিং" },
    "Medical & Anatomy": { en: "your own labels, explanations and school or clinic name", bn: "নিজের লেবেল, ব্যাখ্যা এবং স্কুল বা ক্লিনিকের নাম" },
    "Business & Infographics": { en: "your own headings, figures and branding", bn: "নিজের শিরোনাম, তথ্য ও ব্র্যান্ডিং" },
  };
  const example = addExample[design.category] ?? { en: "your own text", bn: "নিজের লেখা" };
  return {
    heading: { en: "The license, in plain words", bn: "লাইসেন্স, সহজ কথায়" },
    paragraphs: [
      {
        en: `You may use this design free for personal and commercial purposes: print it, post it, put it in your own projects and marketing, resize or crop it, and add ${example.en}. You may also sell an end product that includes it as part of a larger work — a printed card, poster or social media post, for example.`,
        bn: `এই ডিজাইনটি ব্যক্তিগত ও বাণিজ্যিক কাজে ফ্রি ব্যবহার করতে পারবেন: ছাপান, পোস্ট করুন, নিজের প্রজেক্ট ও মার্কেটিংয়ে বসান, আকার বদলান বা কাটুন, আর ${example.bn} যোগ করুন। বড় কাজের অংশ হিসেবে এটি থাকা পণ্যও বিক্রি করতে পারবেন — যেমন ছাপানো কার্ড, পোস্টার বা সোশ্যাল মিডিয়া পোস্ট।`,
      },
      {
        en: "What you may not do is pass the file itself on: no reselling, sharing or giving away the design file in original or modified form, no claiming the artwork as your own, and no registering it as a trademark or logo. Team IT Center keeps the copyright; a credit line such as “Design by Team IT Center” is appreciated but not required.",
        bn: "যা পারবেন না তা হলো ফাইলটি নিজে এগিয়ে দেওয়া: মূল বা সম্পাদিত আকারে ডিজাইন ফাইল বিক্রি, শেয়ার বা বিনামূল্যে দেওয়া যাবে না, আর্টওয়ার্কটিকে নিজের কাজ বলে দাবি করা যাবে না, ট্রেডমার্ক বা লোগো হিসেবে নিবন্ধনও করা যাবে না। কপিরাইট টিম আইটি সেন্টারেরই থাকবে; “Design by Team IT Center” জাতীয় কৃতিত্ব দিলে খুশি হব, তবে বাধ্যতামূলক নয়।",
      },
    ],
  };
}

/** The full per-design guide for the detail page. */
export function designGuide(design: Design): DesignGuide {
  const hay = haystack(design);
  return {
    heading: { en: "How to use this design", bn: "এই ডিজাইনটি কীভাবে ব্যবহার করবেন" },
    sections: [
      purposeSection(design, hay, subtypeOf(design, hay)),
      sizeSection(design),
      licenseSection(design),
    ],
  };
}
