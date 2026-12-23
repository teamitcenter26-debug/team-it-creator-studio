/**
 * Free Design Download — SEO content layer (owner, 2026-12-12;
 * tactics from the coloring-book-edit analysis): category landing
 * pages named like searches, each with its own intro + FAQ (the
 * analysis flagged thin category pages as the analysed site's
 * weakness), "Best …" collection pages that double as Pinterest
 * board landing pages, and per-design FAQs generated from the
 * design's own data. English is the SEO text Google reads;
 * Bengali mirrors it for visitors.
 */

import { designPrintSize, type Design, type DesignCategory } from "./designs";

export type BiText = { en: string; bn: string };
export type FaqItem = { q: BiText; a: BiText };

export const CATEGORY_SLUGS: Record<DesignCategory, string> = {
  "Awareness & Events": "awareness-events",
  Christmas: "christmas",
  "New Year 2027": "new-year-2027",
  "Sale Posters": "sale-posters",
  Calendar: "calendar",
  "Cybersecurity & Technology": "cybersecurity-technology",
  "Medical & Anatomy": "medical-anatomy",
  "Business & Infographics": "business-infographics",
};

export function categorySlug(category: DesignCategory): string {
  return CATEGORY_SLUGS[category];
}

export function categoryFromSlug(slug: string): DesignCategory | undefined {
  return (Object.keys(CATEGORY_SLUGS) as DesignCategory[]).find((c) => CATEGORY_SLUGS[c] === slug);
}

export type CategorySeo = {
  /** Search-phrase metadata title. */
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  h1: BiText;
  intro: BiText;
  faq: FaqItem[];
};

export const CATEGORY_SEO: Record<DesignCategory, CategorySeo> = {
  Christmas: {
    metaTitle: "Free Christmas Poster Downloads | Free Design Download | Team IT Center",
    metaDescription:
      "Download free Merry Christmas posters — Santa, snowmen, reindeer, gingerbread and elegant greeting designs. Free for personal and commercial use with our license, ready to print or post.",
    keywords: [
      "free Christmas poster",
      "Merry Christmas poster download",
      "free Christmas greeting design",
      "Santa Claus poster free",
      "Christmas card design free download",
      "Christmas poster for shops",
      "Team IT Center",
    ],
    h1: {
      en: "Free Christmas Posters — Download with Commercial License",
      bn: "ফ্রি ক্রিসমাস পোস্টার — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Warm Merry Christmas posters to download free — a cheerful Santa in a snowy village, cute snowmen, golden reindeer, a gingerbread village, cozy fireplace scenes and elegant gold greeting designs. Every poster is free for personal and commercial use under our license: use them in greeting cards, shop displays, social media posts and holiday promotions.",
      bn: "ফ্রি ডাউনলোডের জন্য উষ্ণ মেরি ক্রিসমাস পোস্টার — তুষারঢাকা গ্রামে হাসিখুশি সান্তা, মিষ্টি স্নোম্যান, সোনালি হরিণ, জিঞ্জারব্রেড গ্রাম, আরামদায়ক ফায়ারপ্লেস আর মার্জিত সোনালি শুভেচ্ছা ডিজাইন। প্রতিটি পোস্টার আমাদের লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি: শুভেচ্ছা কার্ড, দোকানের ডিসপ্লে, সোশ্যাল মিডিয়া পোস্ট ও ছুটির প্রচারণায় ব্যবহার করুন।",
    },
    faq: [
      {
        q: { en: "Are these Christmas posters really free?", bn: "এই ক্রিসমাস পোস্টারগুলো কি সত্যিই ফ্রি?" },
        a: {
          en: "Yes. Every Christmas design here is free to download. You view a few short ads, accept our license, and the clean, full-quality file downloads — no payment and no account needed. Decoration designs also offer a transparent-background PNG.",
          bn: "হ্যাঁ। এখানকার প্রতিটি ক্রিসমাস ডিজাইন ফ্রি ডাউনলোড করা যায়। কয়েকটি ছোট বিজ্ঞাপন দেখুন, লাইসেন্স মেনে নিন — পরিষ্কার, পূর্ণ মানের ফাইল ডাউনলোড হয়ে যাবে। কোনো পেমেন্ট বা অ্যাকাউন্ট লাগবে না। সাজসজ্জার ডিজাইনগুলোতে ট্রান্সপারেন্ট ব্যাকগ্রাউন্ডের PNG-ও পাবেন।",
        },
      },
      {
        q: { en: "Can I use a Christmas poster in my shop or business?", bn: "আমি কি আমার দোকান বা ব্যবসায় ক্রিসমাস পোস্টার ব্যবহার করতে পারি?" },
        a: {
          en: "Yes — commercial use is included. You may print the poster for your shop window, use it in holiday promotions and social media, and add your own text or prices. You may not resell or share the design file itself, or register it as a trademark or logo.",
          bn: "হ্যাঁ — বাণিজ্যিক ব্যবহার অন্তর্ভুক্ত। পোস্টারটি দোকানের জানালায় ছাপাতে, ছুটির প্রচারণা ও সোশ্যাল মিডিয়ায় ব্যবহার করতে এবং নিজের লেখা বা দাম যোগ করতে পারবেন। ডিজাইন ফাইলটি নিজে বিক্রি বা শেয়ার করা, কিংবা ট্রেডমার্ক/লোগো হিসেবে নিবন্ধন করা যাবে না।",
        },
      },
      {
        q: { en: "What file do I get, and can I print it?", bn: "আমি কী ফাইল পাব, ছাপাতে পারব কি?" },
        a: {
          en: "You get a clean, full-quality file without the watermark you see in the preview. Posters download as JPG; decoration designs let you choose a transparent-background PNG or a white-background JPG. Both print well and work for Facebook, Instagram and Pinterest posts.",
          bn: "প্রিভিউতে দেখা ওয়াটারমার্ক ছাড়া পরিষ্কার, পূর্ণ মানের ফাইল পাবেন। পোস্টার JPG হিসেবে ডাউনলোড হয়; সাজসজ্জার ডিজাইনে ট্রান্সপারেন্ট ব্যাকগ্রাউন্ডের PNG বা সাদা ব্যাকগ্রাউন্ডের JPG বেছে নিতে পারবেন। দুটোই ভালো ছাপা হবে এবং Facebook, Instagram ও Pinterest পোস্টে চলবে।",
        },
      },
    ],
  },
  "New Year 2027": {
    metaTitle: "Free Happy New Year 2027 Poster Downloads | Free Design Download | Team IT Center",
    metaDescription:
      "Download free Happy New Year 2027 posters — gold fireworks, balloons, champagne toasts, midnight clocks and elegant greetings. Free for personal and commercial use with our license.",
    keywords: [
      "free New Year poster 2027",
      "Happy New Year 2027 poster download",
      "New Year greeting design free",
      "2027 fireworks poster",
      "New Year party poster free",
      "2027 greeting card download",
      "Team IT Center",
    ],
    h1: {
      en: "Free Happy New Year 2027 Posters — Download with Commercial License",
      bn: "ফ্রি হ্যাপি নিউ ইয়ার ২০২৭ পোস্টার — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Ring in 2027 with free Happy New Year posters: golden fireworks over the city, foil balloons, a champagne toast, midnight countdown clocks and graceful floral greetings. Each design is free for personal and commercial use — party posters, event banners, greeting cards and New Year wishes posts, ready to print or share.",
      bn: "ফ্রি হ্যাপি নিউ ইয়ার পোস্টার দিয়ে ২০২৭-কে স্বাগত জানান: শহরের ওপরে সোনালি আতশবাজি, ফয়েল বেলুন, শ্যাম্পেন টোস্ট, মধ্যরাতের কাউন্টডাউন ঘড়ি আর মনোরম ফুলের শুভেচ্ছা। প্রতিটি ডিজাইন ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি — পার্টির পোস্টার, অনুষ্ঠানের ব্যানার, শুভেচ্ছা কার্ড ও নববর্ষের শুভেচ্ছা পোস্ট, ছাপানো বা শেয়ারের জন্য তৈরি।",
    },
    faq: [
      {
        q: { en: "Are the New Year 2027 posters free to download?", bn: "নিউ ইয়ার ২০২৭ পোস্টারগুলো কি ফ্রি ডাউনলোড করা যায়?" },
        a: {
          en: "Yes, every 2027 poster is free. View the short ads on the design page, accept the license, and the clean JPG file downloads right away — no payment, no sign-up.",
          bn: "হ্যাঁ, প্রতিটি ২০২৭ পোস্টার ফ্রি। ডিজাইন পেজে ছোট বিজ্ঞাপনগুলো দেখুন, লাইসেন্স মেনে নিন — পরিষ্কার JPG ফাইল সঙ্গে সঙ্গে ডাউনলোড হবে। পেমেন্ট বা সাইন-আপ লাগবে না।",
        },
      },
      {
        q: { en: "Can I use these posters for a New Year party or event promotion?", bn: "নিউ ইয়ার পার্টি বা অনুষ্ঠানের প্রচারণায় কি এই পোস্টার ব্যবহার করতে পারি?" },
        a: {
          en: "Yes, commercial use is included, so event posters, party invitations, shop banners and social media promotions are all covered. You may add your event name, date and venue text. The file itself may not be resold or redistributed.",
          bn: "হ্যাঁ, বাণিজ্যিক ব্যবহার অন্তর্ভুক্ত — অনুষ্ঠানের পোস্টার, পার্টির আমন্ত্রণ, দোকানের ব্যানার ও সোশ্যাল মিডিয়া প্রচারণা সবই চলবে। অনুষ্ঠানের নাম, তারিখ ও জায়গার লেখা যোগ করতে পারবেন। ফাইলটি নিজে বিক্রি বা বিতরণ করা যাবে না।",
        },
      },
      {
        q: { en: "Which 2027 poster suits a greeting card, and which suits a party?", bn: "কোন ২০২৭ পোস্টার শুভেচ্ছা কার্ডে, আর কোনটা পার্টিতে ভালো?" },
        a: {
          en: "The minimal gold and floral designs suit greeting cards and wishes posts. The fireworks, balloons and champagne designs are made for parties and events. The midnight clocks work for countdown banners and New Year's Eve promotions.",
          bn: "মিনিমাল গোল্ড ও ফুলের ডিজাইন শুভেচ্ছা কার্ড ও শুভেচ্ছা পোস্টের জন্য ভালো। আতশবাজি, বেলুন ও শ্যাম্পেনের ডিজাইন পার্টি ও অনুষ্ঠানের জন্য তৈরি। মধ্যরাতের ঘড়ির ডিজাইন কাউন্টডাউন ব্যানার ও নববর্ষের আগের রাতের প্রচারণায় চলবে।",
        },
      },
    ],
  },
  "Awareness & Events": {
    metaTitle: "Free Awareness Day Poster Downloads | Free Design Download | Team IT Center",
    metaDescription:
      "Download free awareness posters — Human Rights Day, Education Day, Volunteer Day, Earth Day, healthcare and solidarity designs. Free for schools, NGOs and events, with commercial license.",
    keywords: [
      "free awareness poster",
      "Human Rights Day poster download",
      "Education Day poster free",
      "Volunteer Day poster",
      "Earth Day poster free download",
      "awareness campaign poster",
      "Team IT Center",
    ],
    h1: {
      en: "Free Awareness & Event Posters — Download with Commercial License",
      bn: "ফ্রি সচেতনতা ও অনুষ্ঠান পোস্টার — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Free posters for the days that matter: Human Rights Day, International Education Day, Volunteer Day, Earth Day, healthcare for everyone, kindness and global solidarity. Made for schools, NGOs, community groups and event organisers — every design is free for personal and commercial use, ready to print for classrooms, notice boards and campaign walls.",
      bn: "গুরুত্বপূর্ণ দিনগুলোর জন্য ফ্রি পোস্টার: মানবাধিকার দিবস, আন্তর্জাতিক শিক্ষা দিবস, স্বেচ্ছাসেবক দিবস, ধরিত্রী দিবস, সবার জন্য স্বাস্থ্যসেবা, দয়া ও বৈশ্বিক সংহতি। স্কুল, এনজিও, কমিউনিটি গ্রুপ ও অনুষ্ঠান আয়োজকদের জন্য তৈরি — প্রতিটি ডিজাইন ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি, শ্রেণিকক্ষ, নোটিশ বোর্ড ও প্রচারণার দেয়ালের জন্য ছাপানোর উপযোগী।",
    },
    faq: [
      {
        q: { en: "Can schools and NGOs use these awareness posters free?", bn: "স্কুল ও এনজিও কি এই সচেতনতা পোস্টার ফ্রি ব্যবহার করতে পারে?" },
        a: {
          en: "Yes. The license covers personal and commercial use, so schools, NGOs, clinics and community groups may print and display these posters for campaigns and events at no cost. Attribution to Team IT Center is appreciated but not required.",
          bn: "হ্যাঁ। লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহার দুটোই আছে, তাই স্কুল, এনজিও, ক্লিনিক ও কমিউনিটি গ্রুপ প্রচারণা ও অনুষ্ঠানের জন্য বিনা খরচে এই পোস্টার ছাপাতে ও প্রদর্শন করতে পারে। টিম আইটি সেন্টারের কৃতিত্ব দিলে খুশি হব, তবে বাধ্যতামূলক নয়।",
        },
      },
      {
        q: { en: "Which awareness days are covered?", bn: "কোন কোন সচেতনতা দিবসের পোস্টার আছে?" },
        a: {
          en: "Human Rights Day (10 December), International Volunteer Day (5 December), International Solidarity Day (20 December), International Education Day (24 January), Earth Day and World Environment Day themes, healthcare awareness, kindness and community volunteering — plus a winter community celebration invitation poster.",
          bn: "মানবাধিকার দিবস (১০ ডিসেম্বর), আন্তর্জাতিক স্বেচ্ছাসেবক দিবস (৫ ডিসেম্বর), আন্তর্জাতিক সংহতি দিবস (২০ ডিসেম্বর), আন্তর্জাতিক শিক্ষা দিবস (২৪ জানুয়ারি), ধরিত্রী দিবস ও বিশ্ব পরিবেশ দিবসের থিম, স্বাস্থ্যসেবা সচেতনতা, দয়া ও কমিউনিটি স্বেচ্ছাসেবা — সঙ্গে শীতকালীন কমিউনিটি উৎসবের আমন্ত্রণ পোস্টারও আছে।",
        },
      },
      {
        q: { en: "Can I add my organisation's name and event date?", bn: "আমি কি আমার সংগঠনের নাম ও অনুষ্ঠানের তারিখ যোগ করতে পারি?" },
        a: {
          en: "Yes. You may edit the downloaded JPG to add your organisation name, event date, venue and contact details. You may not resell or share the design file itself, or claim the artwork as your own.",
          bn: "হ্যাঁ। ডাউনলোড করা JPG সম্পাদনা করে সংগঠনের নাম, অনুষ্ঠানের তারিখ, জায়গা ও যোগাযোগের তথ্য যোগ করতে পারবেন। ডিজাইন ফাইলটি নিজে বিক্রি বা শেয়ার করা, কিংবা আর্টওয়ার্কটিকে নিজের বলে দাবি করা যাবে না।",
        },
      },
    ],
  },
  "Sale Posters": {
    metaTitle: "Free Sale Poster Downloads — Christmas, Boxing Week & Holiday Sales | Team IT Center",
    metaDescription:
      "Download free sale posters for shops and online stores — Christmas Sale, Boxing Week, Winter Sale, Year-End and New Year Sale 2026, Holiday Deals and Festive Offer designs with handbags, headphones, watches, perfume and more. Free for commercial use with our license.",
    keywords: [
      "free sale poster download",
      "free Christmas sale poster",
      "Boxing Week poster",
      "Winter Sale poster",
      "Year-End Sale poster",
      "New Year Sale 2026 poster",
      "holiday deals poster",
      "retail promotion poster",
      "shop sale poster design",
      "Team IT Center",
    ],
    h1: {
      en: "Free Sale Posters — Download with Commercial License",
      bn: "ফ্রি সেল পোস্টার — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Retail sale posters for shops and online stores across the whole festive season: Christmas Sale up to 50% and 70% off, Boxing Week special offers, Holiday Sale save 40%, Winter Sale, Year-End Sale 2026, New Year Sale 2026 fresh deals, Festive Offer 2026 and 2026 Holiday Deals — featuring handbags, espresso machines, gift boxes, headphones, lamps, perfume, skincare, sneakers, wristwatches and smartphones. Every poster is free for commercial use — print it for your shop window, post it on Facebook and Instagram, and add your own prices and dates.",
      bn: "দোকান ও অনলাইন স্টোরের জন্য পুরো উৎসব মৌসুমের রিটেইল সেল পোস্টার: ক্রিসমাস সেলে ৫০% ও ৭০% পর্যন্ত ছাড়, বক্সিং উইক স্পেশাল অফার, হলিডে সেলে ৪০% সাশ্রয়, উইন্টার সেল, ইয়ার-এন্ড সেল ২০২৬, নিউ ইয়ার সেল ২০২৬, ফেস্টিভ অফার ২০২৬ ও ২০২৬ হলিডে ডিলস — হ্যান্ডব্যাগ, এসপ্রেসো মেশিন, গিফট বক্স, হেডফোন, ল্যাম্প, পারফিউম, স্কিনকেয়ার, স্নিকার, হাতঘড়ি ও স্মার্টফোনসহ। প্রতিটি পোস্টার বাণিজ্যিক ব্যবহারের জন্য ফ্রি — দোকানের জানালায় ছাপান, Facebook ও Instagram-এ পোস্ট করুন, নিজের দাম ও তারিখ যোগ করুন।",
    },
    faq: [
      {
        q: { en: "Can I use these sale posters in my shop's promotion?", bn: "আমার দোকানের প্রচারণায় কি এই সেল পোস্টার ব্যবহার করতে পারি?" },
        a: {
          en: "Yes — that is exactly what they are for. Commercial use is included in the free license: print posters for your store, use them in Facebook and Instagram ads and posts, and add your shop name, prices and offer dates.",
          bn: "হ্যাঁ — ঠিক এই কাজের জন্যই এগুলো তৈরি। ফ্রি লাইসেন্সে বাণিজ্যিক ব্যবহার অন্তর্ভুক্ত: দোকানের জন্য পোস্টার ছাপান, Facebook ও Instagram-এর বিজ্ঞাপন ও পোস্টে ব্যবহার করুন, দোকানের নাম, দাম ও অফারের তারিখ যোগ করুন।",
        },
      },
      {
        q: { en: "Can I change the discount percentage on the poster?", bn: "পোস্টারের ছাড়ের শতাংশ কি বদলাতে পারি?" },
        a: {
          en: "The percentage is part of the artwork, so pick the poster that matches your offer — save 40%, up to 50% or 70% off, Boxing Week special offers, fresh deals or extra savings. You can add your own text, prices and dates around the design after downloading.",
          bn: "শতাংশটি আর্টওয়ার্কের অংশ, তাই আপনার অফারের সাথে মেলে এমন পোস্টার বেছে নিন — ৪০% সাশ্রয়, ৫০% বা ৭০% পর্যন্ত ছাড়, বক্সিং উইক স্পেশাল অফার, ফ্রেশ ডিলস বা এক্সট্রা সেভিংস। ডাউনলোডের পর ডিজাইনের চারপাশে নিজের লেখা, দাম ও তারিখ যোগ করতে পারবেন।",
        },
      },
      {
        q: { en: "Are the sale posters really free, with no hidden cost?", bn: "সেল পোস্টারগুলো কি সত্যিই ফ্রি, কোনো লুকানো খরচ নেই তো?" },
        a: {
          en: "Really free. The download is supported by a few short ads on the design page — that is how the library stays free. After the ads and a license tick, the clean JPG file is yours to use commercially.",
          bn: "সত্যিই ফ্রি। ডিজাইন পেজের কয়েকটি ছোট বিজ্ঞাপনই এই লাইব্রেরিকে ফ্রি রাখে। বিজ্ঞাপন দেখে লাইসেন্সে টিক দিলেই পরিষ্কার JPG ফাইলটি বাণিজ্যিক ব্যবহারের জন্য আপনার।",
        },
      },
    ],
  },
  Calendar: {
    metaTitle: "Free 2027 Calendar Poster Download | Free Design Download | Team IT Center",
    metaDescription:
      "Download a free printable 2027 calendar poster — all twelve months at a glance in an elegant gold and cream design. Free for personal and commercial use with our license.",
    keywords: [
      "free 2027 calendar",
      "2027 calendar printable",
      "calendar poster download",
      "twelve months calendar 2027",
      "free calendar design",
      "2027 wall calendar free",
      "Team IT Center",
    ],
    h1: {
      en: "Free 2027 Calendar Poster — Download with Commercial License",
      bn: "ফ্রি ২০২৭ ক্যালেন্ডার পোস্টার — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Plan the whole year on one page: our free 2027 calendar poster shows all twelve months at a glance in an elegant gold and cream layout with botanical accents. Print it for your wall, desk or planner, or use it in office and school materials — free for personal and commercial use under our license.",
      bn: "এক পৃষ্ঠায় পুরো বছরের পরিকল্পনা করুন: আমাদের ফ্রি ২০২৭ ক্যালেন্ডার পোস্টারে মার্জিত সোনালি ও ক্রিম সাজে বারো মাস এক নজরে দেখা যায়, সঙ্গে উদ্ভিদের ছোঁয়া। দেয়াল, ডেস্ক বা প্ল্যানারের জন্য ছাপান, কিংবা অফিস ও স্কুলের উপকরণে ব্যবহার করুন — আমাদের লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি।",
    },
    faq: [
      {
        q: { en: "Is the 2027 calendar poster free to print?", bn: "২০২৭ ক্যালেন্ডার পোস্টারটি কি ফ্রি ছাপানো যায়?" },
        a: {
          en: "Yes. Download the JPG free after the short ads and license step, then print it at home, at a print shop, or use it digitally in planners and documents.",
          bn: "হ্যাঁ। ছোট বিজ্ঞাপন ও লাইসেন্সের ধাপের পর JPG ফ্রি ডাউনলোড করুন, তারপর বাড়িতে, প্রিন্টের দোকানে ছাপান, কিংবা প্ল্যানার ও নথিতে ডিজিটালভাবে ব্যবহার করুন।",
        },
      },
      {
        q: { en: "Can a business give this calendar to customers?", bn: "কোনো ব্যবসা কি এই ক্যালেন্ডার গ্রাহকদের দিতে পারে?" },
        a: {
          en: "Yes — commercial use is included, so a shop or office may print the calendar as a customer gift or wall calendar and add its own name and contact details. The design file itself may not be resold or redistributed as a digital product.",
          bn: "হ্যাঁ — বাণিজ্যিক ব্যবহার অন্তর্ভুক্ত, তাই দোকান বা অফিস গ্রাহক উপহার বা দেয়াল ক্যালেন্ডার হিসেবে ছাপাতে পারে এবং নিজের নাম ও যোগাযোগের তথ্য যোগ করতে পারে। ডিজাইন ফাইলটি নিজে ডিজিটাল পণ্য হিসেবে বিক্রি বা বিতরণ করা যাবে না।",
        },
      },
      {
        q: { en: "Does the calendar show all twelve months on one page?", bn: "ক্যালেন্ডারে কি এক পৃষ্ঠায় বারো মাসই আছে?" },
        a: {
          en: "Yes — January to December 2027 on a single poster page, so the whole year is visible at a glance for planning holidays, events and deadlines.",
          bn: "হ্যাঁ — এক পোস্টার পৃষ্ঠায় জানুয়ারি থেকে ডিসেম্বর ২০২৭, তাই ছুটি, অনুষ্ঠান ও সময়সীমার পরিকল্পনার জন্য পুরো বছর এক নজরে দেখা যায়।",
        },
      },
    ],
  },
  "Cybersecurity & Technology": {
    metaTitle: "Free Cybersecurity & Technology Design Downloads | Free Design Download | Team IT Center",
    metaDescription:
      "Download free cybersecurity and technology designs — padlock security backgrounds, data networks, server rooms, binary code and AI neural network artwork. Free for personal and commercial use with our license.",
    keywords: [
      "free cybersecurity poster",
      "data security background download",
      "padlock security design free",
      "technology background free download",
      "data center server poster",
      "AI neural network infographic free",
      "Team IT Center",
    ],
    h1: {
      en: "Free Cybersecurity & Technology Designs — Download with Commercial License",
      bn: "ফ্রি সাইবার সিকিউরিটি ও প্রযুক্তি ডিজাইন — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Free cybersecurity and technology artwork for presentations, articles and websites: glowing padlock security icons, encrypted data networks, binary code streams, blue server-room aisles, circuit boards and an AI neural network brain infographic. Every design is free for personal and commercial use under our license — slides, blog headers, course materials and tech marketing, ready to download as a clean JPG.",
      bn: "প্রেজেন্টেশন, আর্টিকেল ও ওয়েবসাইটের জন্য ফ্রি সাইবার সিকিউরিটি ও প্রযুক্তি আর্টওয়ার্ক: ঝলমলে প্যাডলক সিকিউরিটি আইকন, এনক্রিপ্টেড ডেটা নেটওয়ার্ক, বাইনারি কোড স্ট্রিম, নীল সার্ভার-রুম আইল, সার্কিট বোর্ড আর AI নিউরাল নেটওয়ার্ক ব্রেইন ইনফোগ্রাফিক। প্রতিটি ডিজাইন আমাদের লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি — স্লাইড, ব্লগ হেডার, কোর্স উপকরণ ও প্রযুক্তি মার্কেটিংয়ের জন্য পরিষ্কার JPG ডাউনলোডের উপযোগী।",
    },
    faq: [
      {
        q: { en: "Are these cybersecurity designs really free?", bn: "এই সাইবার সিকিউরিটি ডিজাইনগুলো কি সত্যিই ফ্রি?" },
        a: {
          en: "Yes. Every cybersecurity and technology design here is free to download. View the short ads on the design page, accept our license, and the clean, full-quality JPG downloads — no payment and no account needed.",
          bn: "হ্যাঁ। এখানকার প্রতিটি সাইবার সিকিউরিটি ও প্রযুক্তি ডিজাইন ফ্রি ডাউনলোড করা যায়। ডিজাইন পেজে ছোট বিজ্ঞাপনগুলো দেখুন, লাইসেন্স মেনে নিন — পরিষ্কার, পূর্ণ মানের JPG ডাউনলোড হয়ে যাবে। কোনো পেমেন্ট বা অ্যাকাউন্ট লাগবে না।",
        },
      },
      {
        q: { en: "Can I use a padlock or data-network design in my presentation or course?", bn: "আমার প্রেজেন্টেশন বা কোর্সে কি প্যাডলক বা ডেটা-নেটওয়ার্ক ডিজাইন ব্যবহার করতে পারি?" },
        a: {
          en: "Yes — commercial use is included, so presentations, training slides, blog headers, YouTube thumbnails and marketing materials are all covered. You may add your own text and branding. You may not resell or share the design file itself, or register it as a trademark or logo.",
          bn: "হ্যাঁ — বাণিজ্যিক ব্যবহার অন্তর্ভুক্ত, তাই প্রেজেন্টেশন, প্রশিক্ষণের স্লাইড, ব্লগ হেডার, YouTube থাম্বনেইল ও মার্কেটিং উপকরণ সবই চলবে। নিজের লেখা ও ব্র্যান্ডিং যোগ করতে পারবেন। ডিজাইন ফাইলটি নিজে বিক্রি বা শেয়ার করা, কিংবা ট্রেডমার্ক/লোগো হিসেবে নিবন্ধন করা যাবে না।",
        },
      },
      {
        q: { en: "Which design suits a security topic, and which suits general technology?", bn: "কোন ডিজাইন সিকিউরিটি বিষয়ে, আর কোনটা সাধারণ প্রযুক্তিতে ভালো?" },
        a: {
          en: "The padlock, shield and broken-lock designs explain data security, encryption and cyber attacks. The binary code, data wave, circuit board and server-room backgrounds suit general technology, big data and cloud topics. The AI neural network brain is made for machine-learning lessons.",
          bn: "প্যাডলক, শিল্ড ও ভাঙা লকের ডিজাইন ডেটা সিকিউরিটি, এনক্রিপশন ও সাইবার আক্রমণ বোঝাতে ভালো। বাইনারি কোড, ডেটা ওয়েভ, সার্কিট বোর্ড ও সার্ভার-রুম ব্যাকগ্রাউন্ড সাধারণ প্রযুক্তি, বিগ ডেটা ও ক্লাউড বিষয়ের জন্য উপযোগী। AI নিউরাল নেটওয়ার্ক ব্রেইন মেশিন-লার্নিং পাঠের জন্য তৈরি।",
        },
      },
    ],
  },
  "Medical & Anatomy": {
    metaTitle: "Free Medical & Anatomy Poster Downloads | Free Design Download | Team IT Center",
    metaDescription:
      "Download free medical and anatomy posters — digestive system, stomach, intestines, respiratory system and labeled human torso illustrations. Free for personal and commercial use with our license.",
    keywords: [
      "free anatomy poster",
      "human anatomy illustration download",
      "digestive system poster free",
      "medical illustration free download",
      "respiratory system diagram",
      "stomach anatomy poster",
      "Team IT Center",
    ],
    h1: {
      en: "Free Medical & Anatomy Posters — Download with Commercial License",
      bn: "ফ্রি মেডিকেল ও অ্যানাটমি পোস্টার — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Free medical and human anatomy posters for classrooms, clinics and health content: the digestive system, highlighted stomach and esophagus, labeled intestines, acid reflux and gastric activity, parasitic infection diagrams, vital organs and a labeled respiratory system. Every illustration is free for personal and commercial use under our license — biology lessons, health presentations and awareness posts, ready to print or share.",
      bn: "শ্রেণিকক্ষ, ক্লিনিক ও স্বাস্থ্য কনটেন্টের জন্য ফ্রি মেডিকেল ও মানব অ্যানাটমি পোস্টার: পরিপাকতন্ত্র, হাইলাইট করা পাকস্থলী ও খাদ্যনালি, লেবেলযুক্ত অন্ত্র, অ্যাসিড রিফ্লাক্স ও গ্যাস্ট্রিক কার্যকলাপ, পরজীবী সংক্রমণের ডায়াগ্রাম, গুরুত্বপূর্ণ অঙ্গপ্রত্যঙ্গ আর লেবেলযুক্ত শ্বসনতন্ত্র। প্রতিটি ইলাস্ট্রেশন আমাদের লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি — জীববিজ্ঞান পাঠ, স্বাস্থ্য প্রেজেন্টেশন ও সচেতনতা পোস্ট, ছাপানো বা শেয়ারের উপযোগী।",
    },
    faq: [
      {
        q: { en: "Can teachers and clinics use these anatomy posters free?", bn: "শিক্ষক ও ক্লিনিক কি এই অ্যানাটমি পোস্টার ফ্রি ব্যবহার করতে পারে?" },
        a: {
          en: "Yes. The license covers personal and commercial use, so teachers, clinics, hospitals and health-content creators may print and display these posters for lessons, waiting rooms and awareness campaigns at no cost. Attribution to Team IT Center is appreciated but not required.",
          bn: "হ্যাঁ। লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহার দুটোই আছে, তাই শিক্ষক, ক্লিনিক, হাসপাতাল ও স্বাস্থ্য কনটেন্ট নির্মাতারা পাঠ, অপেক্ষার ঘর ও সচেতনতা প্রচারণার জন্য বিনা খরচে এই পোস্টার ছাপাতে ও প্রদর্শন করতে পারে। টিম আইটি সেন্টারের কৃতিত্ব দিলে খুশি হব, তবে বাধ্যতামূলক নয়।",
        },
      },
      {
        q: { en: "Which body systems do the posters cover?", bn: "পোস্টারগুলোতে কোন কোন দেহতন্ত্র আছে?" },
        a: {
          en: "Mostly the digestive system — stomach, esophagus, intestines, gastric acid activity, acid reflux and parasitic infection — plus a labeled respiratory system and a vital-organs torso showing the heart, lungs, liver, stomach and intestines. The illustrations are educational artwork, not medical advice; for diagnosis or treatment, consult a qualified professional.",
          bn: "মূলত পরিপাকতন্ত্র — পাকস্থলী, খাদ্যনালি, অন্ত্র, গ্যাস্ট্রিক অ্যাসিডের কার্যকলাপ, অ্যাসিড রিফ্লাক্স ও পরজীবী সংক্রমণ — সঙ্গে লেবেলযুক্ত শ্বসনতন্ত্র আর হৃদপিণ্ড, ফুসফুস, যকৃত, পাকস্থলী ও অন্ত্র দেখানো গুরুত্বপূর্ণ অঙ্গের টর্সো। ইলাস্ট্রেশনগুলো শিক্ষামূলক আর্টওয়ার্ক, চিকিৎসা পরামর্শ নয়; রোগ নির্ণয় বা চিকিৎসার জন্য যোগ্য পেশাদারের পরামর্শ নিন।",
        },
      },
      {
        q: { en: "Can I add my own labels or text to an anatomy poster?", bn: "অ্যানাটমি পোস্টারে কি নিজের লেবেল বা লেখা যোগ করতে পারি?" },
        a: {
          en: "Yes. You may edit the downloaded JPG to add your own labels, explanations, school or clinic name. You may not resell or share the design file itself, or claim the artwork as your own.",
          bn: "হ্যাঁ। ডাউনলোড করা JPG সম্পাদনা করে নিজের লেবেল, ব্যাখ্যা, স্কুল বা ক্লিনিকের নাম যোগ করতে পারবেন। ডিজাইন ফাইলটি নিজে বিক্রি বা শেয়ার করা, কিংবা আর্টওয়ার্কটিকে নিজের বলে দাবি করা যাবে না।",
        },
      },
    ],
  },
  "Business & Infographics": {
    metaTitle: "Free Business Infographic & ESG Design Downloads | Free Design Download | Team IT Center",
    metaDescription:
      "Download free business infographics and ESG designs — hexagonal process templates, workflow diagrams and wooden ESG block concepts. Free for presentations and reports, with commercial license.",
    keywords: [
      "free business infographic template",
      "hexagonal infographic free download",
      "business process diagram template",
      "ESG concept design free",
      "workflow presentation template",
      "corporate infographic free",
      "Team IT Center",
    ],
    h1: {
      en: "Free Business Infographics & ESG Designs — Download with Commercial License",
      bn: "ফ্রি বিজনেস ইনফোগ্রাফিক ও ESG ডিজাইন — বাণিজ্যিক লাইসেন্সসহ ডাউনলোড",
    },
    intro: {
      en: "Free business infographics and corporate concept designs for presentations, reports and marketing: colorful six-step hexagonal process templates for planning and workflow diagrams, and wooden ESG block concepts for sustainability and governance content. Every design is free for personal and commercial use under our license — slide decks, pitch presentations, annual reports and social media, ready to download as a clean JPG.",
      bn: "প্রেজেন্টেশন, রিপোর্ট ও মার্কেটিংয়ের জন্য ফ্রি বিজনেস ইনফোগ্রাফিক ও কর্পোরেট কনসেপ্ট ডিজাইন: পরিকল্পনা ও ওয়ার্কফ্লো ডায়াগ্রামের জন্য রঙিন ছয়-ধাপের ষড়ভুজ প্রসেস টেমপ্লেট, আর টেকসইতা ও গভর্ন্যান্স কনটেন্টের জন্য কাঠের ESG ব্লক কনসেপ্ট। প্রতিটি ডিজাইন আমাদের লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি — স্লাইড ডেক, পিচ প্রেজেন্টেশন, বার্ষিক রিপোর্ট ও সোশ্যাল মিডিয়ার জন্য পরিষ্কার JPG ডাউনলোডের উপযোগী।",
    },
    faq: [
      {
        q: { en: "Can I use these infographic templates in my presentation?", bn: "আমার প্রেজেন্টেশনে কি এই ইনফোগ্রাফিক টেমপ্লেট ব্যবহার করতে পারি?" },
        a: {
          en: "Yes — commercial use is included, so business presentations, pitch decks, reports and training materials are all covered. Download the clean JPG, place it in your slides, and add your own headings and text beside or over it. The design file itself may not be resold or redistributed.",
          bn: "হ্যাঁ — বাণিজ্যিক ব্যবহার অন্তর্ভুক্ত, তাই ব্যবসায়িক প্রেজেন্টেশন, পিচ ডেক, রিপোর্ট ও প্রশিক্ষণ উপকরণ সবই চলবে। পরিষ্কার JPG ডাউনলোড করে স্লাইডে বসান, পাশে বা ওপরে নিজের শিরোনাম ও লেখা যোগ করুন। ডিজাইন ফাইলটি নিজে বিক্রি বা বিতরণ করা যাবে না।",
        },
      },
      {
        q: { en: "What do the ESG designs show?", bn: "ESG ডিজাইনগুলোতে কী দেখানো হয়েছে?" },
        a: {
          en: "The ESG designs show a hand arranging wooden letter blocks spelling E, S and G — environmental, social and governance — with a small tree, globe and leaves. They suit sustainability reports, ESG investing articles, CSR campaigns and green-business presentations.",
          bn: "ESG ডিজাইনগুলোতে একটি হাত কাঠের অক্ষর ব্লক সাজাচ্ছে — E, S ও G, অর্থাৎ পরিবেশগত, সামাজিক ও গভর্ন্যান্স — সঙ্গে ছোট গাছ, গ্লোব ও পাতা। টেকসইতা রিপোর্ট, ESG বিনিয়োগ আর্টিকেল, CSR প্রচারণা ও সবুজ ব্যবসার প্রেজেন্টেশনের জন্য উপযোগী।",
        },
      },
      {
        q: { en: "Are the hexagonal templates editable?", bn: "ষড়ভুজ টেমপ্লেটগুলো কি সম্পাদনা করা যায়?" },
        a: {
          en: "The download is a clean, full-quality JPG image. You can add your own text, numbers and branding over or beside it in any design or presentation tool. The six numbered hexagons cover a full process from market analysis to goal setting and optimization.",
          bn: "ডাউনলোডটি পরিষ্কার, পূর্ণ মানের JPG ছবি। যেকোনো ডিজাইন বা প্রেজেন্টেশন টুলে এর ওপরে বা পাশে নিজের লেখা, সংখ্যা ও ব্র্যান্ডিং যোগ করতে পারবেন। সংখ্যাযুক্ত ছয়টি ষড়ভুজ বাজার বিশ্লেষণ থেকে লক্ষ্য নির্ধারণ ও অপ্টিমাইজেশন পর্যন্ত পুরো প্রসেস জুড়ে আছে।",
        },
      },
    ],
  },
};

/** FAQPage structured data from the English Q&A (the text Google
 *  reads; the visible block shows EN or BN by visitor language). */
export function faqJsonLd(faq: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q.en,
      acceptedAnswer: { "@type": "Answer", text: item.a.en },
    })),
  };
}

/** Per-design FAQ generated from the design's own data — the
 *  three questions downloaders actually ask. The size answer is
 *  honest about small originals (AdSense low-value fix,
 *  2026-12-23): a ~500px file is a screen/social file and a
 *  small print, not a sharp wall poster, and the answer says
 *  so instead of promising poster sharpness for every design. */
export function designFaq(design: Design): FaqItem[] {
  const cat = design.category;
  const print = designPrintSize(design);
  const smallOriginal =
    design.widthPx && design.heightPx
      ? Math.max(design.widthPx, design.heightPx) / 300 < 6
      : false;
  return [
    ...(design.widthPx && design.heightPx && print
      ? [
          {
            q: {
              en: "What size is this design? Can I print it large?",
              bn: "এই ডিজাইনটির সাইজ কত? বড় করে ছাপা যাবে কি?",
            },
            a: smallOriginal
              ? {
                  en: `The original file is ${design.widthPx.toLocaleString("en-US")} × ${design.heightPx.toLocaleString("en-US")} pixels — a small original. At print quality (300 DPI) that is ${print.wIn} × ${print.hIn} inches, so it is best on screen (social media, stories, online-store graphics) or printed small; enlarging it to a wall poster will look soft. The preview on this page is a smaller watermarked copy — the download is the full original.`,
                  bn: `অরিজিনাল ফাইলটি ${design.widthPx.toLocaleString("en-US")} × ${design.heightPx.toLocaleString("en-US")} পিক্সেল — ছোট অরিজিনাল। ছাপার মানে (৩০০ DPI) এটি ${print.wIn} × ${print.hIn} ইঞ্চি, তাই স্ক্রিনে (সোশ্যাল মিডিয়া, স্টোরি, অনলাইন স্টোরের গ্রাফিক্স) বা ছোট করে ছাপালেই সবচেয়ে ভালো; দেয়াল পোস্টারের আকারে বড় করলে নরম দেখাবে। এই পেজের প্রিভিউটি ছোট ওয়াটারমার্কযুক্ত কপি; ডাউনলোডে পূর্ণ অরিজিনাল ফাইল পাবেন।`,
                }
              : {
                  en: `The original file is ${design.widthPx.toLocaleString("en-US")} × ${design.heightPx.toLocaleString("en-US")} pixels. At print quality (300 DPI) that covers up to ${print.wIn} × ${print.hIn} inches fully sharp; printing larger than that gradually softens edges and text. The preview on this page is a smaller watermarked copy — the download is the full original.`,
                  bn: `অরিজিনাল ফাইলটি ${design.widthPx.toLocaleString("en-US")} × ${design.heightPx.toLocaleString("en-US")} পিক্সেল। ছাপার মানে (৩০০ DPI) এটি ${print.wIn} × ${print.hIn} ইঞ্চি পর্যন্ত পুরোপুরি স্পষ্ট থাকবে; এর বড় ছাপালে ধার ও লেখা ধীরে ধীরে নরম হয়। এই পেজের প্রিভিউটি ছোট ওয়াটারমার্কযুক্ত কপি; ডাউনলোডে পূর্ণ অরিজিনাল ফাইল পাবেন।`,
                },
          },
        ]
      : []),
    {
      q: {
        en: `Is the ${design.title} free to download?`,
        bn: `${design.title} — এই ডিজাইনটি কি ফ্রি ডাউনলোড করা যায়?`,
      },
      a: design.transparentPng
        ? {
            en: `Yes. The ${design.title} is free to download from this page. View the short ads, accept the Team IT Center license, choose PNG (transparent background) or JPG (white background), and the clean, full-quality file downloads — no payment and no account needed.`,
            bn: "হ্যাঁ। এই ডিজাইনটি এই পেজ থেকে ফ্রি ডাউনলোড করা যায়। ছোট বিজ্ঞাপনগুলো দেখুন, টিম আইটি সেন্টারের লাইসেন্স মেনে নিন, PNG (ট্রান্সপারেন্ট ব্যাকগ্রাউন্ড) বা JPG (সাদা ব্যাকগ্রাউন্ড) বেছে নিন — পরিষ্কার, পূর্ণ মানের ফাইল ডাউনলোড হবে। কোনো পেমেন্ট বা অ্যাকাউন্ট লাগবে না।",
          }
        : {
            en: `Yes. The ${design.title} is free to download from this page. View the short ads, accept the Team IT Center license, and the clean, full-quality JPG file downloads — no payment and no account needed.`,
            bn: "হ্যাঁ। এই ডিজাইনটি এই পেজ থেকে ফ্রি ডাউনলোড করা যায়। ছোট বিজ্ঞাপনগুলো দেখুন, টিম আইটি সেন্টারের লাইসেন্স মেনে নিন — পরিষ্কার, পূর্ণ মানের JPG ফাইল ডাউনলোড হবে। কোনো পেমেন্ট বা অ্যাকাউন্ট লাগবে না।",
          },
    },
    {
      q: {
        en: `Can I use this ${cat} design commercially?`,
        bn: "এই ডিজাইনটি কি বাণিজ্যিকভাবে ব্যবহার করতে পারি?",
      },
      a: {
        en: "Yes. The license includes personal and commercial use: use it in your own projects, products, prints, social media and marketing, and add your own text. You may not resell, redistribute or share the file itself, claim authorship, or register it as a trademark or logo.",
        bn: "হ্যাঁ। লাইসেন্সে ব্যক্তিগত ও বাণিজ্যিক ব্যবহার দুটোই আছে: নিজের প্রজেক্ট, পণ্য, প্রিন্ট, সোশ্যাল মিডিয়া ও মার্কেটিংয়ে ব্যবহার করুন, নিজের লেখা যোগ করুন। ফাইলটি নিজে বিক্রি, বিতরণ বা শেয়ার করা, নিজের কাজ বলে দাবি করা, কিংবা ট্রেডমার্ক/লোগো হিসেবে নিবন্ধন করা যাবে না।",
      },
    },
    {
      q: {
        en: "What file do I get — is it watermarked?",
        bn: "আমি কী ফাইল পাব — এতে কি ওয়াটারমার্ক থাকবে?",
      },
      a: design.transparentPng
        ? {
            en: "You choose at download: a transparent-background PNG for cards, posters and social media designs, or a white-background JPG. Both are clean and full-quality with no watermark; only the preview on this page is watermarked.",
            bn: "ডাউনলোডের সময় বেছে নিন: কার্ড, পোস্টার ও সোশ্যাল মিডিয়া ডিজাইনের জন্য ট্রান্সপারেন্ট ব্যাকগ্রাউন্ডের PNG, অথবা সাদা ব্যাকগ্রাউন্ডের JPG। দুটোই ওয়াটারমার্ক ছাড়া পরিষ্কার ও পূর্ণ মানের; শুধু এই পেজের প্রিভিউতে ওয়াটারমার্ক আছে।",
          }
        : {
            en: "You get a clean, full-quality JPG with no watermark. The preview on this page is watermarked to protect the design; the downloaded file is ready to print or post as-is.",
            bn: "ওয়াটারমার্ক ছাড়া পরিষ্কার, পূর্ণ মানের JPG পাবেন। এই পেজের প্রিভিউতে ডিজাইন সুরক্ষার জন্য ওয়াটারমার্ক আছে; ডাউনলোড করা ফাইলটি যেমন আছে তেমনই ছাপানো বা পোস্ট করার উপযোগী।",
          },
    },
  ];
}

export type CollectionPick = { slug: string; why: BiText };

export type DesignCollection = {
  slug: string;
  category: DesignCategory;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  h1: BiText;
  intro: BiText;
  howToChoose: BiText;
  faq: FaqItem[];
  picks: CollectionPick[];
};

export const COLLECTIONS: DesignCollection[] = [
  {
    slug: "best-free-christmas-posters",
    category: "Christmas",
    metaTitle: "Best Free Christmas Posters | Free Design Download | Team IT Center",
    metaDescription:
      "Our best free Christmas posters to download — Santa village, golden reindeer, elegant tree, gingerbread village and more, free with commercial license for cards, shops and social media.",
    keywords: [
      "best free Christmas posters",
      "free Christmas poster download",
      "Merry Christmas poster free",
      "Christmas greeting poster",
      "Santa poster free download",
      "Team IT Center",
    ],
    h1: { en: "Best Free Christmas Posters", bn: "সেরা ফ্রি ক্রিসমাস পোস্টার" },
    intro: {
      en: "Not sure which Christmas poster to pick? These are our best free Christmas posters — chosen for warm greetings, premium cards and festive promotions. Every design downloads free with a commercial license: view the short ads, accept the license, and the clean JPG is yours to print or post.",
      bn: "কোন ক্রিসমাস পোস্টারটি বেছে নেবেন বুঝতে পারছেন না? এগুলো আমাদের সেরা ফ্রি ক্রিসমাস পোস্টার — উষ্ণ শুভেচ্ছা, প্রিমিয়াম কার্ড ও উৎসবের প্রচারণার জন্য বাছাই করা। প্রতিটি ডিজাইন বাণিজ্যিক লাইসেন্সসহ ফ্রি ডাউনলোড হয়: ছোট বিজ্ঞাপন দেখুন, লাইসেন্স মেনে নিন — পরিষ্কার JPG ছাপানো বা পোস্ট করার জন্য আপনার।",
    },
    howToChoose: {
      en: "For family greetings and classrooms, pick the Santa village or the snowmen. For premium cards and brand posts, the golden reindeer, red velvet lettering and elegant tree carry a luxurious feel. Running a shop promotion? Pair one of these greetings with a Christmas sale poster from our Sale Posters category.",
      bn: "পরিবারের শুভেচ্ছা ও শ্রেণিকক্ষের জন্য সান্তা গ্রাম বা স্নোম্যান বেছে নিন। প্রিমিয়াম কার্ড ও ব্র্যান্ড পোস্টের জন্য সোনালি হরিণ, লাল ভেলভেট লেটারিং ও মার্জিত গাছ বিলাসী ভাব আনে। দোকানের প্রচারণা চালাচ্ছেন? এই শুভেচ্ছাগুলোর একটির সাথে আমাদের সেল পোস্টার ক্যাটাগরির ক্রিসমাস সেল পোস্টার জুড়ে দিন।",
    },
    faq: [
      {
        q: { en: "What makes these the best free Christmas posters?", bn: "এগুলোকে সেরা ফ্রি ক্রিসমাস পোস্টার বলা হচ্ছে কেন?" },
        a: {
          en: "We picked the designs with the strongest mix of warmth, clarity and versatility: scenes that read well at poster size, greetings that suit cards, and premium styles that suit brands. All ten Christmas designs remain available in the Christmas category — this page is the shortlist.",
          bn: "উষ্ণতা, স্পষ্টতা ও বহুমুখিতার সবচেয়ে ভালো মিশেল থাকা ডিজাইনগুলো বেছেছি: পোস্টার আকারে ভালো পড়া যায় এমন দৃশ্য, কার্ডের উপযোগী শুভেচ্ছা, আর ব্র্যান্ডের উপযোগী প্রিমিয়াম স্টাইল। দশটি ক্রিসমাস ডিজাইনই ক্রিসমাস ক্যাটাগরিতে আছে — এই পেজটি সংক্ষিপ্ত তালিকা।",
        },
      },
      {
        q: { en: "Can I use the best Christmas posters for my business?", bn: "সেরা ক্রিসমাস পোস্টারগুলো কি ব্যবসায় ব্যবহার করতে পারি?" },
        a: {
          en: "Yes. Every poster here carries our free commercial license — use them in shop displays, holiday promotions, greeting cards you sell as part of a larger work, and social media. The file itself may not be resold or redistributed.",
          bn: "হ্যাঁ। এখানকার প্রতিটি পোস্টারে আমাদের ফ্রি বাণিজ্যিক লাইসেন্স আছে — দোকানের ডিসপ্লে, ছুটির প্রচারণা, বড় কাজের অংশ হিসেবে বিক্রির শুভেচ্ছা কার্ড ও সোশ্যাল মিডিয়ায় ব্যবহার করুন। ফাইলটি নিজে বিক্রি বা বিতরণ করা যাবে না।",
        },
      },
      {
        q: { en: "How do I download a poster from this collection?", bn: "এই কালেকশন থেকে পোস্টার ডাউনলোড করব কীভাবে?" },
        a: {
          en: "Open the design, click Download free, view the short ads (they keep the library free), tick the license box, and the clean JPG downloads. Each design page also has a Pin-it button to save it on Pinterest.",
          bn: "ডিজাইনটি খুলুন, ফ্রি ডাউনলোডে ক্লিক করুন, ছোট বিজ্ঞাপনগুলো দেখুন (এগুলোই লাইব্রেরিকে ফ্রি রাখে), লাইসেন্স বাক্সে টিক দিন — পরিষ্কার JPG ডাউনলোড হবে। প্রতিটি ডিজাইন পেজে Pinterest-এ সংরক্ষণের জন্য পিন বোতামও আছে।",
        },
      },
    ],
    picks: [
      { slug: "merry-christmas-santa-claus-village-poster", why: { en: "The warmest all-rounder — Santa, snowy village and glowing cottages suit cards, posters and posts alike.", bn: "সবচেয়ে উষ্ণ সর্বজনীন পছন্দ — সান্তা, তুষারঢাকা গ্রাম ও ঝলমলে কুটির কার্ড, পোস্টার ও পোস্ট সবকিছুতেই মানায়।" } },
      { slug: "merry-christmas-golden-reindeer-forest-poster", why: { en: "Our most elegant pick — golden reindeer and calm winter light for premium cards and wall art.", bn: "আমাদের সবচেয়ে মার্জিত পছন্দ — প্রিমিয়াম কার্ড ও ওয়াল আর্টের জন্য সোনালি হরিণ ও শান্ত শীতের আলো।" } },
      { slug: "merry-christmas-elegant-tree-gifts-poster", why: { en: "Luxury in one frame: a richly decorated tree and gifts on deep red, made for festive promotions.", bn: "এক ফ্রেমে বিলাসিতা: গাঢ় লালের ওপর সাজানো গাছ ও উপহার, উৎসবের প্রচারণার জন্য তৈরি।" } },
      { slug: "merry-christmas-cute-snowmen-family-poster", why: { en: "The family favourite — three smiling snowmen that children and classrooms love.", bn: "পরিবারের প্রিয় — তিনটি হাসিমুখ স্নোম্যান, শিশু ও শ্রেণিকক্ষের পছন্দ।" } },
      { slug: "merry-christmas-gingerbread-village-poster", why: { en: "Sweet and playful — a candy gingerbread village that bakeries and kids' brands adore.", bn: "মিষ্টি ও খেলাধুলাপূর্ণ — ক্যান্ডি জিঞ্জারব্রেড গ্রাম, বেকারি ও শিশু ব্র্যান্ডের প্রিয়।" } },
      { slug: "merry-christmas-cozy-fireplace-stockings-poster", why: { en: "The cosiest scene — stockings, lanterns and a glowing fireplace for warm home greetings.", bn: "সবচেয়ে আরামদায়ক দৃশ্য — মোজা, লণ্ঠন ও জ্বলন্ত ফায়ারপ্লেস, উষ্ণ ঘরোয়া শুভেচ্ছার জন্য।" } },
      { slug: "merry-christmas-gold-lettering-red-velvet-poster", why: { en: "Bold and premium — ornate gold lettering on red velvet for banners and luxury cards.", bn: "জমকালো ও প্রিমিয়াম — লাল ভেলভেটে অলংকৃত সোনালি লেটারিং, ব্যানার ও বিলাসী কার্ডের জন্য।" } },
      { slug: "merry-christmas-golden-bells-greeting-card", why: { en: "A timeless classic — golden bells and a red bow for traditional Christmas cards.", bn: "চিরায়ত ক্লাসিক — সোনালি ঘণ্টা ও লাল ফিতা, ঐতিহ্যবাহী ক্রিসমাস কার্ডের জন্য।" } },
    ],
  },
  {
    slug: "best-free-new-year-2027-posters",
    category: "New Year 2027",
    metaTitle: "Best Free New Year 2027 Posters | Free Design Download | Team IT Center",
    metaDescription:
      "Our best free Happy New Year 2027 posters — gold fireworks, balloons, champagne toast, midnight clocks and elegant greetings, free to download with commercial license.",
    keywords: [
      "best free New Year posters",
      "Happy New Year 2027 poster free",
      "2027 poster download",
      "New Year greeting poster",
      "2027 fireworks poster free",
      "Team IT Center",
    ],
    h1: { en: "Best Free New Year 2027 Posters", bn: "সেরা ফ্রি নিউ ইয়ার ২০২৭ পোস্টার" },
    intro: {
      en: "Our best free Happy New Year 2027 posters in one place — fireworks for party energy, balloons and champagne for celebrations, midnight clocks for countdowns, and minimal gold and floral designs for elegant wishes. Every poster is free with a commercial license: view the short ads, accept the license, and download the clean JPG.",
      bn: "আমাদের সেরা ফ্রি হ্যাপি নিউ ইয়ার ২০২৭ পোস্টার এক জায়গায় — পার্টির উচ্ছ্বাসের জন্য আতশবাজি, উদযাপনের জন্য বেলুন ও শ্যাম্পেন, কাউন্টডাউনের জন্য মধ্যরাতের ঘড়ি, আর মার্জিত শুভেচ্ছার জন্য মিনিমাল গোল্ড ও ফুলের ডিজাইন। প্রতিটি পোস্টার বাণিজ্যিক লাইসেন্সসহ ফ্রি: ছোট বিজ্ঞাপন দেখুন, লাইসেন্স মেনে নিন, পরিষ্কার JPG ডাউনলোড করুন।",
    },
    howToChoose: {
      en: "Choose fireworks or balloons for parties and public events, the champagne toast for invitations and restaurant promotions, a midnight clock for countdown banners, and the minimal gold or floral poster for greeting cards and wishes posts to family and clients.",
      bn: "পার্টি ও জনসমাগমের জন্য আতশবাজি বা বেলুন, আমন্ত্রণ ও রেস্তোরাঁর প্রচারণার জন্য শ্যাম্পেন টোস্ট, কাউন্টডাউন ব্যানারের জন্য মধ্যরাতের ঘড়ি, আর পরিবার ও গ্রাহকদের শুভেচ্ছা কার্ড ও পোস্টের জন্য মিনিমাল গোল্ড বা ফুলের পোস্টার বেছে নিন।",
    },
    faq: [
      {
        q: { en: "Which 2027 poster is best for a New Year party?", bn: "নিউ ইয়ার পার্টির জন্য কোন ২০২৭ পোস্টারটি সেরা?" },
        a: {
          en: "The golden fireworks and gold balloons posters carry the most party energy and read well from a distance. For a restaurant or hotel event, the champagne toast looks premium on invitations and table cards.",
          bn: "সোনালি আতশবাজি ও সোনালি বেলুনের পোস্টারে পার্টির উচ্ছ্বাস সবচেয়ে বেশি এবং দূর থেকে ভালো পড়া যায়। রেস্তোরাঁ বা হোটেলের অনুষ্ঠানের জন্য শ্যাম্পেন টোস্ট আমন্ত্রণ ও টেবিল কার্ডে প্রিমিয়াম দেখায়।",
        },
      },
      {
        q: { en: "Can businesses use these New Year posters commercially?", bn: "ব্যবসা প্রতিষ্ঠান কি এই নিউ ইয়ার পোস্টার বাণিজ্যিকভাবে ব্যবহার করতে পারে?" },
        a: {
          en: "Yes. The free license includes commercial use — event promotion, shop banners, greeting cards and social media wishes are all covered. Add your business name and event details freely; just do not resell or redistribute the file itself.",
          bn: "হ্যাঁ। ফ্রি লাইসেন্সে বাণিজ্যিক ব্যবহার অন্তর্ভুক্ত — অনুষ্ঠানের প্রচারণা, দোকানের ব্যানার, শুভেচ্ছা কার্ড ও সোশ্যাল মিডিয়া শুভেচ্ছা সবই চলবে। ব্যবসার নাম ও অনুষ্ঠানের বিবরণ স্বাধীনভাবে যোগ করুন; শুধু ফাইলটি নিজে বিক্রি বা বিতরণ করবেন না।",
        },
      },
      {
        q: { en: "Is there a matching 2027 calendar to download too?", bn: "মিলিয়ে নেওয়ার মতো ২০২৭ ক্যালেন্ডারও কি ডাউনলোড করা যায়?" },
        a: {
          en: "Yes — our free 2027 calendar poster shows all twelve months on one elegant page. Find it in the Calendar category; it pairs well with these greeting posters as a New Year gift or office wall calendar.",
          bn: "হ্যাঁ — আমাদের ফ্রি ২০২৭ ক্যালেন্ডার পোস্টারে এক মার্জিত পৃষ্ঠায় বারো মাসই আছে। ক্যালেন্ডার ক্যাটাগরিতে পাবেন; নববর্ষের উপহার বা অফিসের দেয়াল ক্যালেন্ডার হিসেবে এই শুভেচ্ছা পোস্টারগুলোর সাথে ভালো মানায়।",
        },
      },
    ],
    picks: [
      { slug: "happy-new-year-2027-golden-fireworks-poster", why: { en: "Maximum celebration energy — golden fireworks on black that stop the scroll and fill a wall.", bn: "সর্বোচ্চ উদযাপনের উচ্ছ্বাস — কালোর ওপর সোনালি আতশবাজি, স্ক্রল থামায় ও দেয়াল ভরিয়ে দেয়।" } },
      { slug: "happy-new-year-2027-gold-balloons-poster", why: { en: "Instant party mood — gold foil 2027 balloons with stars and confetti.", bn: "তাৎক্ষণিক পার্টির আমেজ — তারা ও কনফেত্তিসহ সোনালি ফয়েল ২০২৭ বেলুন।" } },
      { slug: "happy-new-year-2027-champagne-toast-poster", why: { en: "Glamorous and premium — a champagne toast made for invitations and venue promotions.", bn: "আকর্ষণীয় ও প্রিমিয়াম — আমন্ত্রণ ও ভেন্যু প্রচারণার জন্য তৈরি শ্যাম্পেন টোস্ট।" } },
      { slug: "happy-new-year-2027-city-skyline-fireworks-poster", why: { en: "Cinematic city fireworks reflected in water — ideal for urban events and banners.", bn: "পানিতে প্রতিফলিত সিনেমাটিক শহরের আতশবাজি — শহুরে অনুষ্ঠান ও ব্যানারের জন্য আদর্শ।" } },
      { slug: "happy-new-year-2027-midnight-clock-navy-poster", why: { en: "The countdown classic — a golden midnight clock on deep navy for New Year's Eve.", bn: "কাউন্টডাউনের ক্লাসিক — নববর্ষের আগের রাতের জন্য গাঢ় নেভিতে সোনালি মধ্যরাতের ঘড়ি।" } },
      { slug: "happy-new-year-2027-minimal-gold-poster", why: { en: "Calm and elegant — minimal gold numerals for cards and refined wishes.", bn: "শান্ত ও মার্জিত — কার্ড ও পরিশীলিত শুভেচ্ছার জন্য মিনিমাল সোনালি সংখ্যা।" } },
      { slug: "happy-new-year-2027-floral-gold-poster", why: { en: "Graceful watercolor roses around gold numerals — lovely for feminine greetings.", bn: "সোনালি সংখ্যার চারপাশে মনোরম জলরঙের গোলাপ — নারীসুলভ শুভেচ্ছার জন্য সুন্দর।" } },
      { slug: "happy-new-year-2027-ornate-golden-clock-poster", why: { en: "Luxury baroque clock with glowing gears — our most premium countdown design.", bn: "ঝলমলে গিয়ারসহ বিলাসী বারোক ঘড়ি — আমাদের সবচেয়ে প্রিমিয়াম কাউন্টডাউন ডিজাইন।" } },
    ],
  },
  {
    slug: "best-free-awareness-posters",
    category: "Awareness & Events",
    metaTitle: "Best Free Awareness Posters | Free Design Download | Team IT Center",
    metaDescription:
      "Our best free awareness posters to download — Human Rights Day, Education Day, Volunteer Day, Earth Day and healthcare designs, free for schools, NGOs and events with commercial license.",
    keywords: [
      "best free awareness posters",
      "awareness poster free download",
      "Human Rights Day poster",
      "Education Day poster free",
      "Earth Day poster download",
      "Team IT Center",
    ],
    h1: { en: "Best Free Awareness Posters", bn: "সেরা ফ্রি সচেতনতা পোস্টার" },
    intro: {
      en: "Our best free awareness posters for schools, NGOs and community campaigns — human rights, education, volunteering, environment, healthcare and kindness. Each design is free for personal and commercial use, ready to print for classrooms, clinics, notice boards and event walls, and to share on social media.",
      bn: "স্কুল, এনজিও ও কমিউনিটি প্রচারণার জন্য আমাদের সেরা ফ্রি সচেতনতা পোস্টার — মানবাধিকার, শিক্ষা, স্বেচ্ছাসেবা, পরিবেশ, স্বাস্থ্যসেবা ও দয়া। প্রতিটি ডিজাইন ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি, শ্রেণিকক্ষ, ক্লিনিক, নোটিশ বোর্ড ও অনুষ্ঠানের দেয়ালের জন্য ছাপানো এবং সোশ্যাল মিডিয়ায় শেয়ারের উপযোগী।",
    },
    howToChoose: {
      en: "Match the poster to your day: Human Rights Day and Solidarity Day for rights and unity events, Education Day for schools, Volunteer Day for recruitment drives, Protect Our Planet for Earth Day and environment weeks, and the healthcare heart for clinics and health camps.",
      bn: "আপনার দিনের সাথে পোস্টার মেলান: অধিকার ও ঐক্যের অনুষ্ঠানের জন্য মানবাধিকার দিবস ও সংহতি দিবস, স্কুলের জন্য শিক্ষা দিবস, নিয়োগ অভিযানের জন্য স্বেচ্ছাসেবক দিবস, ধরিত্রী দিবস ও পরিবেশ সপ্তাহের জন্য প্রোটেক্ট আওয়ার প্ল্যানেট, আর ক্লিনিক ও স্বাস্থ্য শিবিরের জন্য স্বাস্থ্যসেবার হৃদয়।",
    },
    faq: [
      {
        q: { en: "Can NGOs and schools really use these posters free?", bn: "এনজিও ও স্কুল কি সত্যিই এই পোস্টার ফ্রি ব্যবহার করতে পারে?" },
        a: {
          en: "Yes — the license is free for personal and commercial use, so nonprofits, schools, clinics and community groups may print and display them for campaigns and events without paying anything. The short ads on the download page are what keep the library free.",
          bn: "হ্যাঁ — লাইসেন্স ব্যক্তিগত ও বাণিজ্যিক ব্যবহারের জন্য ফ্রি, তাই অলাভজনক সংগঠন, স্কুল, ক্লিনিক ও কমিউনিটি গ্রুপ প্রচারণা ও অনুষ্ঠানের জন্য বিনা খরচে ছাপাতে ও প্রদর্শন করতে পারে। ডাউনলোড পেজের ছোট বিজ্ঞাপনগুলোই লাইব্রেরিকে ফ্রি রাখে।",
        },
      },
      {
        q: { en: "Can I add our logo, date and venue to a poster?", bn: "পোস্টারে কি আমাদের লোগো, তারিখ ও জায়গা যোগ করতে পারি?" },
        a: {
          en: "Yes. After downloading the clean JPG you may add your organisation's name, logo, event date and venue. Please do not claim the artwork as your own or share the design file itself with others — send them to this page to download it free instead.",
          bn: "হ্যাঁ। পরিষ্কার JPG ডাউনলোডের পর সংগঠনের নাম, লোগো, অনুষ্ঠানের তারিখ ও জায়গা যোগ করতে পারবেন। অনুগ্রহ করে আর্টওয়ার্কটিকে নিজের বলে দাবি করবেন না বা ডিজাইন ফাইলটি অন্যদের শেয়ার করবেন না — বরং ফ্রি ডাউনলোডের জন্য তাদের এই পেজে পাঠান।",
        },
      },
      {
        q: { en: "Which poster fits a school notice board best?", bn: "স্কুলের নোটিশ বোর্ডের জন্য কোন পোস্টারটি সবচেয়ে ভালো?" },
        a: {
          en: "The International Education Day poster was designed for schools and reads well at a distance. For values weeks, Spread Kindness Share Hope and Together We Make a Difference carry positive messages students respond to.",
          bn: "আন্তর্জাতিক শিক্ষা দিবসের পোস্টারটি স্কুলের জন্যই তৈরি এবং দূর থেকে ভালো পড়া যায়। মূল্যবোধ সপ্তাহের জন্য স্প্রেড কাইন্ডনেস শেয়ার হোপ ও টুগেদার উই মেক আ ডিফারেন্স ইতিবাচক বার্তা বহন করে, যা শিক্ষার্থীদের ভালো লাগে।",
        },
      },
    ],
    picks: [
      { slug: "human-rights-day-stand-together-solidarity-poster", why: { en: "Our strongest rights message — diverse hands before a golden globe for dignity, freedom and justice.", bn: "আমাদের সবচেয়ে শক্তিশালী অধিকারের বার্তা — মর্যাদা, স্বাধীনতা ও ন্যায়ের জন্য সোনালি গ্লোবের সামনে বৈচিত্র্যময় হাত।" } },
      { slug: "protect-our-planet-sustainable-future-poster", why: { en: "The Earth Day essential — hands cradling a leafy Earth that suits any green campaign.", bn: "ধরিত্রী দিবসের অপরিহার্য — পাতায় মোড়া পৃথিবী ধরে থাকা হাত, যেকোনো সবুজ প্রচারণায় মানায়।" } },
      { slug: "international-education-day-january-24-poster", why: { en: "Made for schools — students and a glowing book celebrating learning on January 24.", bn: "স্কুলের জন্য তৈরি — ২৪ জানুয়ারি শিক্ষা উদযাপনে শিক্ষার্থী ও ঝলমলে বই।" } },
      { slug: "international-volunteer-day-december-5-poster", why: { en: "Warm and human — volunteers planting a tree, perfect for recruitment and thank-you posts.", bn: "উষ্ণ ও মানবিক — গাছ লাগানো স্বেচ্ছাসেবক, নিয়োগ ও ধন্যবাদ পোস্টের জন্য উপযুক্ত।" } },
      { slug: "healthcare-for-everyone-heart-awareness-poster", why: { en: "Clean and caring — a glowing heart for clinics, hospitals and health camps.", bn: "পরিষ্কার ও যত্নশীল — ক্লিনিক, হাসপাতাল ও স্বাস্থ্য শিবিরের জন্য ঝলমলে হৃদয়।" } },
      { slug: "international-solidarity-day-hands-earth-poster", why: { en: "Striking unity imagery — diverse hands circling the Earth in colorful ribbons.", bn: "আকর্ষণীয় ঐক্যের চিত্র — রঙিন ফিতায় পৃথিবী ঘিরে বৈচিত্র্যময় হাত।" } },
      { slug: "spread-kindness-share-hope-earth-hands-poster", why: { en: "Gentle watercolor hope — butterflies and flowers around a glowing Earth.", bn: "কোমল জলরঙের আশা — ঝলমলে পৃথিবীর চারপাশে প্রজাপতি ও ফুল।" } },
      { slug: "together-we-make-a-difference-community-volunteer-poster", why: { en: "Joyful community spirit — neighbours of all ages gardening and painting together.", bn: "আনন্দময় কমিউনিটি চেতনা — সব বয়সের প্রতিবেশী একসাথে বাগান ও রং করছে।" } },
    ],
  },
];

export function getCollection(slug: string): DesignCollection | undefined {
  return COLLECTIONS.find((c) => c.slug === slug);
}

export function collectionForCategory(category: DesignCategory): DesignCollection | undefined {
  return COLLECTIONS.find((c) => c.category === category);
}
