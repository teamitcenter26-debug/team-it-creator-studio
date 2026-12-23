import type { Dict } from "./types";

/**
 * Dictionary for the home area: homepage, pricing, about, features,
 * FAQ, support and contact (owner, 2026-12-08). Brand names, plan
 * names, URLs, numbers/currency and technical terms stay unchanged
 * in Bengali. Product-name-only strings (e.g. "Video Studio") are
 * not keyed — they are identical in both languages.
 */
export const home: Dict = {
  // ---- Homepage hero ----
  "home.heroTitle": { en: "Create faster. Submit smarter.", bn: "দ্রুত তৈরি করুন। স্মার্টভাবে সাবমিট করুন।" },
  "home.heroSubtitle": {
    en: "Team IT Creator Studio brings video, image upscaling, stock metadata and Vector and Photoshop scripts together for creators and stock contributors — from Team IT Center.",
    bn: "Team IT Creator Studio ভিডিও, ইমেজ আপস্কেলিং, স্টক মেটাডেটা এবং ভেক্টর ও ফটোশপ স্ক্রিপ্ট একসাথে এনেছে ক্রিয়েটর ও স্টক কন্ট্রিবিউটরদের জন্য — Team IT Center থেকে।",
  },
  "home.heroPrimary": { en: "See Pricing", bn: "প্রাইসিং দেখুন" },
  "home.heroSecondary": { en: "Explore Features", bn: "ফিচার দেখুন" },
  "home.heroFeatured": { en: "Featured products", bn: "ফিচার করা প্রোডাক্ট" },
  "home.heroPrev": { en: "Previous slide", bn: "আগের স্লাইড" },
  "home.heroNext": { en: "Next slide", bn: "পরের স্লাইড" },
  "home.heroGoTo": { en: "Go to slide {n}: {title}", bn: "{n} নম্বর স্লাইডে যান: {title}" },
  "home.heroSlideOf": { en: "{n} of {total}", bn: "{total}-এর মধ্যে {n}" },

  // ---- Homepage: student counts (owner, 2026-12-08 ~18:42-18:43) ----
  // Just the numbers — approved students only, read live from the
  // database (get_student_counts). No names, no personal details.
  "home.studentsTitle": { en: "Our students", bn: "আমাদের শিক্ষার্থী" },
  "home.studentsDesc": { en: "Students admitted so far — online and offline.", bn: "এখন পর্যন্ত ভর্তি হওয়া শিক্ষার্থী — অনলাইন ও অফলাইন।" },
  "home.studentsOnline": { en: "Online students", bn: "অনলাইন শিক্ষার্থী" },
  "home.studentsOffline": { en: "Offline students", bn: "অফলাইন শিক্ষার্থী" },
  "home.studentsTotal": { en: "Total students", bn: "মোট শিক্ষার্থী" },

  // ---- Homepage: offline student photo slider (owner, voice call
  // 2026-12-09 ~19:25, placement corrected ~19:26) ---- The slider
  // is its own section under the "আমাদের শিক্ষার্থী" count band,
  // headed "আমাদের অফলাইন ছাত্রসমূহ". The owner uploads the
  // passport-size photos from the admin panel; they auto-slide.
  "home.studentsOfflineTitle": { en: "Photos of Our Offline Students", bn: "অফলাইন ছাত্র ছাত্রীদের ছবি" },
  "home.studentsGroupPhoto": { en: "Offline students of Team IT Center holding their certificates", bn: "সার্টিফিকেট হাতে টিম আইটি সেন্টারের অফলাইন শিক্ষার্থীরা" },
  "home.studentsBannerPhoto": { en: "Group photo {n} of the offline students", bn: "অফলাইন ছাত্র ছাত্রীদের দলগত ছবি {n}" },
  "home.studentsSliderPhoto": { en: "Offline student photo {n}", bn: "অফলাইন ছাত্র ছাত্রীর ছবি {n}" },

  // ---- Homepage: notice board (owner, voice call 2026-12-11
  // ~19:38-19:42) ---- Homepage section only (no header link, no
  // separate page): the owner gives a title + PDF from the Admin
  // panel; notices always show here, newest first, public for
  // everyone; clicking one opens the PDF in a new tab.
  "home.noticeTitle": { en: "Notice Board", bn: "নোটিশ বোর্ড" },
  "home.noticeDesc": { en: "Official notices from Team IT Center. Click a notice to open its PDF.", bn: "Team IT Center-এর অফিসিয়াল নোটিশ। PDF খুলতে নোটিশে ক্লিক করুন।" },
  "home.noticeEmpty": { en: "No notices yet.", bn: "এখনো কোনো নোটিশ নেই।" },
  "home.noticeOpen": { en: "Open PDF", bn: "PDF খুলুন" },

  // ---- Team IT Center homepage (owner, 2026-12-08 ~19:29) ----
  // The homepage (/) is now the Centre page: admissions + paid
  // classes + student counts only. Framing copy only — every fact
  // (course names, fees, dates, contacts) lives on the admission
  // pages themselves.
  "centre.admissionsEyebrow": { en: "Admissions", bn: "ভর্তি" },
  "centre.admissionsTitle": { en: "Admissions at Team IT Center", bn: "Team IT Center-এ ভর্তি" },
  "centre.admissionsDesc": {
    en: "Learn online from home, or in person at the centre — choose the admission that fits you.",
    bn: "ঘরে বসে অনলাইনে শিখুন, অথবা সেন্টারে সরাসরি — আপনার জন্য মানানসই ভর্তিটি বেছে নিন।",
  },
  "home.slideVideoEyebrow": { en: "Video", bn: "ভিডিও" },
  "home.slideVideoSub": {
    en: "Make a motion video from your image — pick a motion style, preview it, and export a real video file in your browser.",
    bn: "আপনার ছবি থেকে মোশন ভিডিও বানান — মোশন স্টাইল বেছে নিন, প্রিভিউ দেখুন, এবং ব্রাউজারেই আসল ভিডিও ফাইল এক্সপোর্ট করুন।",
  },
  "home.slideVideoBtn": { en: "Open Video Studio", bn: "Video Studio খুলুন" },
  "home.slideImageEyebrow": { en: "Image", bn: "ইমেজ" },
  "home.slideImageSub": {
    en: "A separate downloadable Windows desktop application — upscale images on your own computer.",
    bn: "আলাদা ডাউনলোডযোগ্য Windows ডেস্কটপ অ্যাপ্লিকেশন — নিজের কম্পিউটারে ইমেজ আপস্কেল করুন।",
  },
  "home.slideImageBtn": { en: "Get the Image Upscaler", bn: "Image Upscaler নিন" },
  "home.slideMetaEyebrow": { en: "Metadata", bn: "মেটাডেটা" },
  "home.slideMetaSub": {
    en: "Titles, descriptions and keywords tuned for Adobe Stock, Shutterstock, Freepik and Dreamstime — plus an IP Risk Checker warning.",
    bn: "Adobe Stock, Shutterstock, Freepik ও Dreamstime-এর জন্য সাজানো টাইটেল, বিবরণ ও কীওয়ার্ড — সাথে IP Risk Checker সতর্কতা।",
  },
  "home.slideMetaBtn": { en: "Open Metadata Generator", bn: "Metadata Generator খুলুন" },
  "home.slideScriptsEyebrow": { en: "Scripts", bn: "স্ক্রিপ্ট" },
  "home.slideScriptsSub": {
    en: "Useful Vector and Photoshop scripts, each with a description. Download the ZIP, unzip it, and use the .jsx file on your computer.",
    bn: "দরকারি ভেক্টর ও ফটোশপ স্ক্রিপ্ট, প্রতিটির বিবরণসহ। ZIP ডাউনলোড করুন, আনজিপ করুন, এবং .jsx ফাইলটি আপনার কম্পিউটারে ব্যবহার করুন।",
  },
  "home.slideScriptsBtn": { en: "Browse the Script Collection", bn: "Script Collection দেখুন" },
  "home.slideCalendarEyebrow": { en: "Calendar", bn: "ক্যালেন্ডার" },
  "home.slideCalendarSub": {
    en: "A 2026–2030 master event map for stock contributors — plan uploads, spot major commercial peaks, and copy the best keyword stack for every event.",
    bn: "স্টক কন্ট্রিবিউটরদের জন্য 2026–2030 মাস্টার ইভেন্ট ম্যাপ — আপলোড পরিকল্পনা করুন, বড় বাণিজ্যিক সময়গুলো চিহ্নিত করুন, এবং প্রতিটি ইভেন্টের সেরা কীওয়ার্ড স্ট্যাক কপি করুন।",
  },
  "home.slideCalendarBtn": { en: "Open Event Calendar", bn: "Event Calendar খুলুন" },
  "home.slidePromptsEyebrow": { en: "Prompts", bn: "প্রম্পট" },
  "home.slidePromptsSub": {
    en: "Generate stock image prompts with the local prompt engine — pick a category and type, set style, lighting and camera angle, and generate ready-to-use prompts. No API key needed.",
    bn: "লোকাল প্রম্পট ইঞ্জিন দিয়ে স্টক ইমেজ প্রম্পট তৈরি করুন — ক্যাটাগরি ও টাইপ বেছে নিন, স্টাইল, লাইটিং ও ক্যামেরা অ্যাঙ্গেল ঠিক করুন, এবং ব্যবহারের জন্য প্রস্তুত প্রম্পট তৈরি করুন। কোনো API key লাগবে না।",
  },
  "home.slidePromptsBtn": { en: "Open Prompt Engineering", bn: "Prompt Engineering খুলুন" },

  // ---- Homepage: Video Studio section ----
  "home.videoDesc": {
    en: "Motion video, made approachable. Start from an image or a short prompt, preview the motion style, and export for your stock portfolio.",
    bn: "মোশন ভিডিও এখন সহজ। একটি ছবি বা ছোট প্রম্পট থেকে শুরু করুন, মোশন স্টাইল প্রিভিউ করুন, এবং আপনার স্টক পোর্টফোলিওর জন্য এক্সপোর্ট করুন।",
  },
  "home.videoBullet1": { en: "Motion styles for stock video", bn: "স্টক ভিডিওর জন্য মোশন স্টাইল" },
  "home.videoBullet2": { en: "Guided, beginner-friendly steps", bn: "ধাপে ধাপে নির্দেশনা, নতুনদের জন্য সহজ" },
  "home.videoBullet3": { en: "Preview before you commit", bn: "সিদ্ধান্ত নেওয়ার আগে প্রিভিউ দেখুন" },
  "home.videoLearnMore": { en: "Learn more about Video Studio →", bn: "Video Studio সম্পর্কে আরও জানুন →" },
  "home.videoWorkingTool": { en: "Working tool — make a motion video from your image", bn: "চলমান টুল — আপনার ছবি থেকে মোশন ভিডিও বানান" },
  "home.videoMotionCaption": {
    en: "Motion demo — made with Video Studio. Upload an image, pick a motion style, preview it and export a real video file — in your browser.",
    bn: "মোশন ডেমো — Video Studio দিয়ে তৈরি। একটি ছবি আপলোড করুন, মোশন স্টাইল বেছে নিন, প্রিভিউ দেখুন এবং ব্রাউজারেই আসল ভিডিও ফাইল এক্সপোর্ট করুন।",
  },

  // ---- Homepage: pricing + paid classes ----
  "home.pricingEyebrow": { en: "Pricing", bn: "প্রাইসিং" },
  "home.pricingTitle": { en: "Simple plans", bn: "সহজ প্ল্যান" },
  "home.pricingDesc": { en: "Pricing in Bangladeshi Taka (BDT). Payment and sign-up are open.", bn: "দাম বাংলাদেশি টাকায় (BDT)। পেমেন্ট ও সাইন-আপ খোলা আছে।" },
  "home.pricingSeeFull": { en: "See full pricing details →", bn: "সম্পূর্ণ প্রাইসিং দেখুন →" },
  "home.classesEyebrow": { en: "Paid Classes", bn: "পেইড ক্লাস" },
  "home.classesTitle": { en: "Learn with video classes", bn: "ভিডিও ক্লাস দিয়ে শিখুন" },
  "home.classesDesc": {
    en: "Video classes from Team IT Center — pay with bKash, and watch online from home once your payment is approved.",
    bn: "Team IT Center-এর ভিডিও ক্লাস — bKash-এ পেমেন্ট করুন, আর পেমেন্ট অনুমোদিত হলে ঘরে বসে অনলাইনে দেখুন।",
  },
  "home.classesSeeAll": { en: "See all paid classes →", bn: "সব পেইড ক্লাস দেখুন →" },
  // Homepage courses + founder (AdSense low-value fix, part C):
  // real institute facts only — course names given by the owner,
  // plain descriptions, no duration/certificate/job claims.
  "home.coursesEyebrow": { en: "Our courses", bn: "আমাদের কোর্সসমূহ" },
  "home.coursesTitle": { en: "Skills taught at Team IT Center", bn: "Team IT Center-এ যে দক্ষতাগুলো শেখানো হয়" },
  "home.coursesDesc": {
    en: "Team IT Center is a freelancing training center at Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj. Students learn practical digital skills they can use for freelancing and online work.",
    bn: "Team IT Center হলো সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জে অবস্থিত একটি ফ্রিল্যান্সিং ট্রেনিং সেন্টার। এখানে শিক্ষার্থীরা ফ্রিল্যান্সিং ও অনলাইন কাজে ব্যবহারের মতো ব্যবহারিক ডিজিটাল দক্ষতা শেখে।",
  },
  "home.course1Desc": {
    en: "Graphic design skills, with AI tools used as part of the learning process.",
    bn: "গ্রাফিক ডিজাইনের দক্ষতা, শেখার অংশ হিসেবে এআই টুলের ব্যবহারসহ।",
  },
  "home.course2Desc": {
    en: "How businesses reach and serve customers through online channels.",
    bn: "অনলাইন মাধ্যম ব্যবহার করে ব্যবসা কীভাবে গ্রাহকের কাছে পৌঁছায় ও সেবা দেয়।",
  },
  "home.course3Desc": {
    en: "Editing video for online content, from raw clips to a finished video.",
    bn: "কাঁচা ক্লিপ থেকে সম্পূর্ণ ভিডিও পর্যন্ত অনলাইন কনটেন্টের জন্য ভিডিও এডিটিং।",
  },
  "home.course4Desc": {
    en: "How print-on-demand products are prepared and sold online.",
    bn: "প্রিন্ট-অন-ডিমান্ড পণ্য কীভাবে তৈরি করে অনলাইনে বিক্রি করা হয়।",
  },
  "home.founderTitle": { en: "Founded by Md Abdullah Al-Amir", bn: "প্রতিষ্ঠাতা মো. আবদুল্লাহ আল-আমির" },
  "home.founderDesc": {
    en: "Team IT Center was founded by Md Abdullah Al-Amir with one goal: to create skilled designers and freelancers who can work in Bangladesh and abroad, using modern technology and AI-based skills. For admission or course questions, call +8801618422240 or +8801778742446, or email teamitcenter26@gmail.com.",
    bn: "মো. আবদুল্লাহ আল-আমির একটি লক্ষ্য নিয়ে Team IT Center প্রতিষ্ঠা করেছেন: আধুনিক প্রযুক্তি ও এআই-ভিত্তিক দক্ষতা ব্যবহার করে বাংলাদেশে ও বিদেশে কাজ করতে পারে এমন দক্ষ ডিজাইনার ও ফ্রিল্যান্সার তৈরি করা। ভর্তি বা কোর্স সম্পর্কে জানতে কল করুন +8801618422240 অথবা +8801778742446 নম্বরে, অথবা ইমেইল করুন teamitcenter26@gmail.com ঠিকানায়।",
  },
  "home.aboutCta": { en: "More about Team IT Center →", bn: "Team IT Center সম্পর্কে আরও জানুন →" },
  "home.contactCta": { en: "Contact us →", bn: "যোগাযোগ করুন →" },

  // ---- Homepage: Image Upscaler section ----
  "home.upscaleDesc": {
    en: "A separate downloadable Windows desktop application — not a web tool, not a vector tool. Upscale images on your own computer.",
    bn: "আলাদা ডাউনলোডযোগ্য Windows ডেস্কটপ অ্যাপ্লিকেশন — ওয়েব টুল নয়, ভেক্টর টুলও নয়। নিজের কম্পিউটারে ইমেজ আপস্কেল করুন।",
  },
  "home.upscaleBullet1": { en: "Runs on Windows, on your PC", bn: "আপনার PC-তে Windows-এ চলে" },
  "home.upscaleBullet2": { en: "AI upscaling for stock-ready images", bn: "স্টক-উপযোগী ছবির জন্য AI আপস্কেলিং" },
  "home.upscaleBullet3": { en: "Batch-friendly workflow (planned)", bn: "ব্যাচ-বান্ধব কাজের ধারা (পরিকল্পিত)" },
  "home.upscaleLearnMore": { en: "Learn more about Image Upscaler →", bn: "Image Upscaler সম্পর্কে আরও জানুন →" },
  "home.upscaleWorkingTool": { en: "Working tool — upscale an image in your browser", bn: "চলমান টুল — ব্রাউজারে একটি ছবি আপস্কেল করুন" },
  "home.upscaleTryCaption": {
    en: "Try 2×, 3× or 4× with a before / after preview — and download the PNG. This is not a vector tool.",
    bn: "2×, 3× বা 4× চেষ্টা করুন, আগে/পরে প্রিভিউসহ — আর PNG ডাউনলোড করুন। এটি ভেক্টর টুল নয়।",
  },

  // ---- Homepage: Metadata Generator section ----
  "home.metaDesc": {
    en: "Titles, descriptions and keywords tuned for Adobe Stock, Shutterstock, Freepik and Dreamstime — plus an IP Risk Checker warning for Adobe Stock.",
    bn: "Adobe Stock, Shutterstock, Freepik ও Dreamstime-এর জন্য সাজানো টাইটেল, বিবরণ ও কীওয়ার্ড — সাথে Adobe Stock-এর জন্য IP Risk Checker সতর্কতা।",
  },
  "home.metaAiStrong": { en: "AI disclaimer:", bn: "AI ডিসক্লেইমার:" },
  "home.metaAiRest": {
    en: "generated metadata is a suggestion only. It never guarantees IP clearance or stock acceptance — you must review every file before submitting.",
    bn: "তৈরি করা মেটাডেটা শুধুমাত্র একটি পরামর্শ। এটি কখনোই IP ক্লিয়ারেন্স বা স্টক গ্রহণের নিশ্চয়তা দেয় না — সাবমিট করার আগে প্রতিটি ফাইল অবশ্যই যাচাই করুন।",
  },
  "home.metaLearnMore": { en: "Learn more about Metadata Generator →", bn: "Metadata Generator সম্পর্কে আরও জানুন →" },
  "home.metaWorkingTool": { en: "Working tool — generate metadata and check IP risk", bn: "চলমান টুল — মেটাডেটা তৈরি করুন ও IP রিস্ক যাচাই করুন" },

  // ---- Homepage: Script Collection + Metadata Remover sections ----
  "home.scriptsDesc": {
    en: "Useful Vector and Photoshop scripts, each with a description. Download the ZIP, unzip it, and use the .jsx file on your computer.",
    bn: "দরকারি ভেক্টর ও ফটোশপ স্ক্রিপ্ট, প্রতিটির বিবরণসহ। ZIP ডাউনলোড করুন, আনজিপ করুন, এবং .jsx ফাইলটি আপনার কম্পিউটারে ব্যবহার করুন।",
  },
  "home.scriptsBrowse": { en: "Browse the Script Collection →", bn: "Script Collection দেখুন →" },
  "home.removerDesc": {
    en: "Inspect and clean private image metadata — GPS, camera and device details removed, original quality kept. Works entirely in your browser. Paid plans only.",
    bn: "ব্যক্তিগত ইমেজ মেটাডেটা পরীক্ষা ও পরিষ্কার করুন — GPS, ক্যামেরা ও ডিভাইসের তথ্য মুছে যাবে, আসল মান অপরিবর্তিত থাকবে। সম্পূর্ণ আপনার ব্রাউজারেই কাজ করে। শুধু পেইড প্ল্যানে।",
  },
  "home.removerLearnMore": { en: "Learn more about Metadata Remover →", bn: "Metadata Remover সম্পর্কে আরও জানুন →" },

  // ---- Homepage: Event Calendar section ----
  "home.calendarDesc": {
    en: "A 2026–2030 master event map for stock contributors — plan uploads, spot major commercial peaks, and copy the best keyword stack for every event.",
    bn: "স্টক কন্ট্রিবিউটরদের জন্য 2026–2030 মাস্টার ইভেন্ট ম্যাপ — আপলোড পরিকল্পনা করুন, বড় বাণিজ্যিক সময়গুলো চিহ্নিত করুন, এবং প্রতিটি ইভেন্টের সেরা কীওয়ার্ড স্ট্যাক কপি করুন।",
  },
  "home.calendarBullet1": { en: "2026–2030 master events with commercial scores", bn: "বাণিজ্যিক স্কোরসহ 2026–2030 মাস্টার ইভেন্ট" },
  "home.calendarBullet2": { en: "Filter by region, audience and category", bn: "অঞ্চল, দর্শক ও ক্যাটাগরি দিয়ে ফিল্টার করুন" },
  "home.calendarBullet3": { en: "Copy keywords and download CSV / Word", bn: "কীওয়ার্ড কপি করুন এবং CSV / Word ডাউনলোড করুন" },
  "home.calendarLearnMore": { en: "Learn more about Event Calendar →", bn: "Event Calendar সম্পর্কে আরও জানুন →" },
  "home.calendarWorkingTool": { en: "Working tool — plan seasonal stock uploads", bn: "চলমান টুল — মৌসুমি স্টক আপলোড পরিকল্পনা করুন" },
  "home.calendarStats": { en: "2026 — 58 events · Average score 84.", bn: "2026 — 58টি ইভেন্ট · গড় স্কোর 84।" },
  "home.calendarPick": {
    en: "Pick a year from 2026 to 2030, filter by region, audience and category, and copy the keyword stack for the event you want to shoot.",
    bn: "2026 থেকে 2030 সালের মধ্যে একটি বছর বেছে নিন, অঞ্চল, দর্শক ও ক্যাটাগরি দিয়ে ফিল্টার করুন, এবং যে ইভেন্টের শুট করতে চান তার কীওয়ার্ড স্ট্যাক কপি করুন।",
  },

  // ---- Homepage: Prompt Engineering section ----
  "home.promptsDesc": {
    en: "Generate stock image prompts with the local prompt engine: pick a category and type, set style, lighting and camera angle, and generate ready-to-use prompts. No API key needed.",
    bn: "লোকাল প্রম্পট ইঞ্জিন দিয়ে স্টক ইমেজ প্রম্পট তৈরি করুন: ক্যাটাগরি ও টাইপ বেছে নিন, স্টাইল, লাইটিং ও ক্যামেরা অ্যাঙ্গেল ঠিক করুন, এবং ব্যবহারের জন্য প্রস্তুত প্রম্পট তৈরি করুন। কোনো API key লাগবে না।",
  },
  "home.promptsBullet1": { en: "19 categories, 7 types and full style controls", bn: "19টি ক্যাটাগরি, 7টি টাইপ ও সম্পূর্ণ স্টাইল নিয়ন্ত্রণ" },
  "home.promptsBullet2": { en: "6 prompts at a time, ready to copy", bn: "একবারে 6টি প্রম্পট, কপি করার জন্য প্রস্তুত" },
  "home.promptsBullet3": { en: "Export CSV or TXT — no API key needed", bn: "CSV বা TXT এক্সপোর্ট — কোনো API key লাগবে না" },
  "home.promptsLearnMore": { en: "Learn more about Prompt Engineering →", bn: "Prompt Engineering সম্পর্কে আরও জানুন →" },
  "home.promptsWorkingTool": { en: "Working tool — generate stock image prompts", bn: "চলমান টুল — স্টক ইমেজ প্রম্পট তৈরি করুন" },
  "home.promptsStats": { en: "Category Business · Type Photo · 6 prompts.", bn: "ক্যাটাগরি Business · টাইপ Photo · 6টি প্রম্পট।" },
  "home.promptsPick": {
    en: "Pick a category and type, set style, lighting and camera angle, then generate ready-to-use prompts — export CSV or TXT, no API key needed.",
    bn: "একটি ক্যাটাগরি ও টাইপ বেছে নিন, স্টাইল, লাইটিং ও ক্যামেরা অ্যাঙ্গেল ঠিক করুন, তারপর ব্যবহারের জন্য প্রস্তুত প্রম্পট তৈরি করুন — CSV বা TXT এক্সপোর্ট করুন, কোনো API key লাগবে না।",
  },

  // ---- Homepage: benefits + how it works + FAQ link ----
  "home.benefitsEyebrow": { en: "Benefits", bn: "সুবিধা" },
  "home.benefitsTitle": { en: "Why creators choose the Studio", bn: "ক্রিয়েটররা কেন স্টুডিও বেছে নেন" },
  "home.benefit1Title": { en: "Built for stock", bn: "স্টকের জন্য তৈরি" },
  "home.benefit1Desc": { en: "Every product is shaped around stock contributor workflows.", bn: "প্রতিটি প্রোডাক্ট স্টক কন্ট্রিবিউটরের কাজের ধারা মাথায় রেখে তৈরি।" },
  "home.benefit2Title": { en: "Clear warnings", bn: "স্পষ্ট সতর্কতা" },
  "home.benefit2Desc": { en: "The IP Risk Checker flags concerns early — never as a guarantee.", bn: "IP Risk Checker শুরুতেই ঝুঁকি চিহ্নিত করে — কখনোই নিশ্চয়তা হিসেবে নয়।" },
  "home.benefit3Title": { en: "Simple and fast", bn: "সহজ ও দ্রুত" },
  "home.benefit3Desc": { en: "Clean, mobile-first pages that stay light on an 8 GB PC.", bn: "পরিষ্কার, মোবাইল-প্রথম পেজ যা 8 GB PC-তেও হালকা থাকে।" },
  "home.benefit4Title": { en: "From Team IT Center", bn: "Team IT Center থেকে" },
  "home.benefit4Desc": { en: "Made by a training center that teaches creators every day.", bn: "প্রতিদিন ক্রিয়েটরদের শেখানো একটি ট্রেনিং সেন্টারের তৈরি।" },
  "home.howEyebrow": { en: "How it works", bn: "কীভাবে কাজ করে" },
  "home.howTitle": { en: "Three simple steps", bn: "তিনটি সহজ ধাপ" },
  "home.howStep1Title": { en: "Pick a product", bn: "একটি প্রোডাক্ট বেছে নিন" },
  "home.howStep1Desc": {
    en: "Choose Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, Event Calendar or Prompt Engineering.",
    bn: "Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, Event Calendar বা Prompt Engineering বেছে নিন।",
  },
  "home.howStep2Title": { en: "Create and review", bn: "তৈরি করুন ও যাচাই করুন" },
  "home.howStep2Desc": {
    en: "Prepare your work, check metadata and the IP risk warning, and review every suggestion.",
    bn: "আপনার কাজ প্রস্তুত করুন, মেটাডেটা ও IP রিস্ক সতর্কতা দেখুন, এবং প্রতিটি পরামর্শ যাচাই করুন।",
  },
  "home.howStep3Title": { en: "Submit with confidence", bn: "আত্মবিশ্বাসের সাথে সাবমিট করুন" },
  "home.howStep3Desc": {
    en: "Use the reviewed titles, keywords and scripts in your own workflow — you stay in control.",
    bn: "যাচাই করা টাইটেল, কীওয়ার্ড ও স্ক্রিপ্ট আপনার নিজের কাজে ব্যবহার করুন — নিয়ন্ত্রণ আপনার হাতেই থাকে।",
  },
  "home.faqSeeAll": { en: "See all FAQs →", bn: "সব FAQ দেখুন →" },

  // ---- Closing call-to-action band (CtaSection) ----
  "home.ctaTitle": { en: "Start creating with Team IT Creator Studio", bn: "Team IT Creator Studio দিয়ে তৈরি করা শুরু করুন" },
  "home.ctaSubtitle": {
    en: "Explore the seven studio products and the plans. No account or payment is needed to browse.",
    bn: "সাতটি স্টুডিও প্রোডাক্ট ও প্ল্যানগুলো দেখুন। ব্রাউজ করতে কোনো অ্যাকাউন্ট বা পেমেন্ট লাগবে না।",
  },
  "home.ctaPricing": { en: "See Pricing", bn: "প্রাইসিং দেখুন" },
  "home.ctaContact": { en: "Contact Us", bn: "যোগাযোগ করুন" },

  // ---- Upscaler demo (homepage) ----
  "home.demoLoading": { en: "Loading demo…", bn: "ডেমো লোড হচ্ছে…" },
  "home.demoBefore": { en: "Before", bn: "আগে" },
  "home.demoAfter": { en: "After", bn: "পরে" },
  "home.demoBeforeAlt": { en: "Before — sample image at its original size", bn: "আগে — আসল আকারে নমুনা ছবি" },
  "home.demoAfterAlt": { en: "After — the same sample image, sharp", bn: "পরে — একই নমুনা ছবি, ঝকঝকে" },
  "home.demoAria": { en: "Before and after demo of the Image Upscaler", bn: "Image Upscaler-এর আগে ও পরে ডেমো" },
  "home.demoShowing": { en: "Showing: ", bn: "দেখানো হচ্ছে: " },
  "home.demoShowingAfter": { en: "After — upscaled", bn: "পরে — আপস্কেল করা" },
  "home.demoShowingBefore": { en: "Before — 800 × 600", bn: "আগে — 800 × 600" },
  "home.demoShow": { en: "Show {which}", bn: "{which} দেখান" },
  "home.demoPlay": { en: "▶ Play", bn: "▶ চালান" },
  "home.demoPause": { en: "⏸ Pause", bn: "⏸ বিরতি" },
  "home.demoNote": {
    en: "Demo preview — a sample image, not your file. The Windows desktop app upscales your own images on your PC.",
    bn: "ডেমো প্রিভিউ — একটি নমুনা ছবি, আপনার ফাইল নয়। Windows ডেস্কটপ অ্যাপ আপনার নিজের ছবি আপনার PC-তে আপস্কেল করে।",
  },

  // ---- Motion demo (homepage) ----
  "home.motionAria": {
    en: "Motion demo: a glowing aurora scene with orbiting rings and drifting particles, made with Video Studio",
    bn: "মোশন ডেমো: Video Studio দিয়ে তৈরি জ্বলজ্বলে অরোরা দৃশ্য, কক্ষপথে ঘূর্ণায়মান রিং ও ভাসমান কণাসহ",
  },
  "home.motionPlay": { en: "Play motion demo", bn: "মোশন ডেমো চালান" },
  "home.motionPause": { en: "Pause motion demo", bn: "মোশন ডেমো থামান" },
  "home.motionPlayBtn": { en: "▶ Play", bn: "▶ চালান" },
  "home.motionPauseBtn": { en: "❚❚ Pause", bn: "❚❚ বিরতি" },
  "home.motionCaption": { en: "Motion demo — made with Video Studio", bn: "মোশন ডেমো — Video Studio দিয়ে তৈরি" },

  // ---- About page ----
  "about.eyebrow": { en: "About Us", bn: "আমাদের সম্পর্কে" },
  "about.title": { en: "Built by teachers, for creators", bn: "শিক্ষকদের হাতে তৈরি, ক্রিয়েটরদের জন্য" },
  "about.desc": {
    en: "Team IT Creator Studio is a product of Team IT Center — a freelancing training center in Bangladesh.",
    bn: "Team IT Creator Studio হলো Team IT Center-এর একটি পণ্য — বাংলাদেশের একটি ফ্রিল্যান্সিং ট্রেনিং সেন্টার।",
  },
  "about.p1": {
    en: "We saw our students spend hours on repetitive work: writing titles and keywords for stock sites, upscaling images one by one, and repeating the same steps in Adobe Illustrator. The Studio exists to make that work faster — without pretending a tool can replace a creator's judgement.",
    bn: "আমরা দেখেছি আমাদের শিক্ষার্থীরা একই কাজে ঘণ্টার পর ঘণ্টা ব্যয় করে: স্টক সাইটের জন্য টাইটেল ও কীওয়ার্ড লেখা, একটা একটা করে ইমেজ আপস্কেল করা, আর Adobe Illustrator-এ একই ধাপ বারবার করা। স্টুডিও তৈরি হয়েছে সেই কাজ দ্রুত করার জন্য — কোনো টুল একজন ক্রিয়েটরের বিচারবুদ্ধির বিকল্প হতে পারে, এমন ভান না করে।",
  },
  "about.p2": {
    en: "That is why every product in the Studio is honest about what it does. Previews are labelled as demonstrations, the IP Risk Checker is a warning aid — never a guarantee — and pricing is shown clearly, with payment now open.",
    bn: "তাই স্টুডিওর প্রতিটি প্রোডাক্ট নিজে কী করে, তা নিয়ে সৎ। প্রিভিউগুলো ডেমোনস্ট্রেশন হিসেবে লেবেল করা থাকে, IP Risk Checker একটি সতর্কতামূলক সহায়ক — কখনোই নিশ্চয়তা নয় — আর দাম স্পষ্টভাবে দেখানো হয়, পেমেন্ট এখন খোলা আছে।",
  },
  "about.believeTitle": { en: "What we believe", bn: "আমরা যা বিশ্বাস করি" },
  "about.believe1": { en: "Creators stay in control of their work and their rights.", bn: "ক্রিয়েটররা নিজের কাজ ও অধিকারের নিয়ন্ত্রণ নিজের হাতে রাখেন।" },
  "about.believe2": { en: "Tools should be simple, fast and light — even on an 8 GB computer.", bn: "টুলগুলো সহজ, দ্রুত ও হালকা হওয়া উচিত — 8 GB কম্পিউটারেও।" },
  "about.believe3": { en: "Clear warnings beat false promises, especially around intellectual property.", bn: "মিথ্যা প্রতিশ্রুতির চেয়ে স্পষ্ট সতর্কতা ভালো, বিশেষ করে মেধাস্বত্বের ক্ষেত্রে।" },
  "about.productsTitle": { en: "The seven products", bn: "সাতটি প্রোডাক্ট" },
  "about.productsList": {
    en: "Video Studio, Image Upscaler (desktop app), Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, the Script Collection, Metadata Remover, the Event Calendar, and Prompt Engineering.",
    bn: "Video Studio, Image Upscaler (ডেস্কটপ অ্যাপ), Adobe Stock, Shutterstock, Freepik ও Dreamstime-এর জন্য Metadata Generator, Script Collection, Metadata Remover, Event Calendar এবং Prompt Engineering।",
  },

  // ---- About page: Team IT Center section (owner, voice call 2026-12-08 ~20:35) ----
  "about.centreTitle": { en: "Team IT Center", bn: "টিম আইটি সেন্টার" },
  "about.centreIntro": {
    en: "Team IT Center is a freelancing training center at Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj, Bangladesh. It teaches practical digital skills — graphic design, digital marketing, video editing and print-on-demand dropshipping — to students who want to work as freelancers, in Bangladesh and abroad.",
    bn: "Team IT Center হলো সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ, বাংলাদেশে অবস্থিত একটি ফ্রিল্যান্সিং ট্রেনিং সেন্টার। এখানে ফ্রিল্যান্সার হিসেবে বাংলাদেশে ও বিদেশে কাজ করতে আগ্রহী শিক্ষার্থীদের ব্যবহারিক ডিজিটাল দক্ষতা শেখানো হয় — গ্রাফিক ডিজাইন, ডিজিটাল মার্কেটিং, ভিডিও এডিটিং ও প্রিন্ট-অন-ডিমান্ড ড্রপশিপিং।",
  },
  "about.centreMotto": { en: "Committed through skill and trust", bn: "দক্ষতা ও বিশ্বস্ততায় আমরা প্রতিজ্ঞাবদ্ধ" },
  "about.centreAddressLabel": { en: "Address", bn: "ঠিকানা" },
  "about.centreAddress": { en: "Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj", bn: "সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ" },
  "about.centrePhoneLabel": { en: "Phone", bn: "ফোন" },
  "about.centreEmailLabel": { en: "Email", bn: "ইমেইল" },
  "about.centreWebsiteLabel": { en: "Website", bn: "ওয়েবসাইট" },
  "about.founderLabel": { en: "Founder", bn: "প্রতিষ্ঠাতা" },
  "about.founderTitle": { en: "Our founder", bn: "আমাদের প্রতিষ্ঠাতা" },
  "about.founderDesc": {
    en: "Team IT Center was founded by Md Abdullah Al-Amir. He started the center so that students in Nabiganj and the wider Habiganj area could learn modern, income-earning digital skills close to home, instead of having to move to a big city first. The same thinking sits behind Team IT Creator Studio, the center's own set of tools for designers and stock contributors: practical help, honestly described, for people building a freelancing career.",
    bn: "Team IT Center প্রতিষ্ঠা করেছেন মো. আবদুল্লাহ আল-আমির। তিনি সেন্টারটি শুরু করেছেন যাতে নবীগঞ্জ ও বৃহত্তর হবিগঞ্জ এলাকার শিক্ষার্থীরা বড় শহরে না গিয়েই বাড়ির কাছ থেকে আধুনিক, আয়-উপযোগী ডিজিটাল দক্ষতা শিখতে পারে। একই চিন্তা থেকে তৈরি Team IT Creator Studio — ডিজাইনার ও স্টক কন্ট্রিবিউটরদের জন্য সেন্টারের নিজস্ব টুলসমূহ: ফ্রিল্যান্সিং ক্যারিয়ার গড়তে থাকা মানুষের জন্য সৎভাবে বর্ণিত ব্যবহারিক সহায়তা।",
  },
  "about.courseDesc1": { en: " — design skills for client and stock work, with AI tools used as part of the learning process.", bn: " — ক্লায়েন্ট ও স্টকের কাজের জন্য ডিজাইন দক্ষতা, শেখার অংশ হিসেবে এআই টুলের ব্যবহারসহ।" },
  "about.courseDesc2": { en: " — how businesses reach and serve customers through online channels.", bn: " — অনলাইন মাধ্যম ব্যবহার করে ব্যবসা কীভাবে গ্রাহকের কাছে পৌঁছায় ও সেবা দেয়।" },
  "about.courseDesc3": { en: " — editing video for online content, from raw clips to a finished video.", bn: " — কাঁচা ক্লিপ থেকে সম্পূর্ণ ভিডিও পর্যন্ত অনলাইন কনটেন্টের জন্য ভিডিও এডিটিং।" },
  "about.courseDesc4": { en: " — how print-on-demand products are prepared and sold online.", bn: " — প্রিন্ট-অন-ডিমান্ড পণ্য কীভাবে তৈরি করে অনলাইনে বিক্রি করা হয়।" },
  "about.courseDesc5": { en: " — the in-person course at the center, for students starting from computer basics.", bn: " — কম্পিউটারের মৌলিক বিষয় থেকে শুরু করা শিক্ষার্থীদের জন্য সেন্টারে সরাসরি ক্লাসের কোর্স।" },
  "about.courseDesc6": { en: " — the online course, for students learning to contribute work to stock marketplaces.", bn: " — স্টক মার্কেটপ্লেসে কাজ জমা দেওয়া শিখতে আগ্রহী শিক্ষার্থীদের জন্য অনলাইন কোর্স।" },
  "about.howTitle": { en: "How students learn here", bn: "এখানে শিক্ষার্থীরা কীভাবে শেখে" },
  "about.howDesc": {
    en: "Students can learn in person at the center in Aushkandi Bazar, or online from home, depending on the course. Offline admission is for the Computer Basics with Graphics Design + AI course taught at the center; online admission is for Microstock Contributor Training, learned from home. Admission details, including how to apply, are on the admission pages linked below — and anyone unsure which course fits them can call or email the center first and ask.",
    bn: "কোর্স অনুযায়ী শিক্ষার্থীরা আউশকান্দি বাজারের সেন্টারে সরাসরি, অথবা ঘরে বসে অনলাইনে শিখতে পারে। অফলাইন ভর্তি সেন্টারে পড়ানো কম্পিউটার বেসিকস উইথ গ্রাফিক্স ডিজাইন + এআই কোর্সের জন্য; অনলাইন ভর্তি ঘরে বসে শেখা মাইক্রোস্টক কন্ট্রিবিউটর ট্রেনিংয়ের জন্য। আবেদনের পদ্ধতিসহ ভর্তির বিস্তারিত নিচে দেওয়া ভর্তির পেজগুলোতে আছে — আর কোন কোর্সটি নিজের জন্য উপযুক্ত তা নিয়ে দ্বিধা থাকলে আগে সেন্টারে কল বা ইমেইল করে জেনে নেওয়া যাবে।",
  },
  "about.missionDesc2": {
    en: "That means teaching skills that are actually used in today's online work, keeping the teaching practical, and being honest about what a course can and cannot do: a course teaches the skill, and the student's own practice and effort turn that skill into work.",
    bn: "এর মানে হলো আজকের অনলাইন কাজে সত্যিই ব্যবহৃত দক্ষতা শেখানো, শিক্ষাকে ব্যবহারিক রাখা, এবং একটি কোর্স কী করতে পারে আর কী পারে না তা নিয়ে সৎ থাকা: কোর্স দক্ষতা শেখায়, আর শিক্ষার্থীর নিজের অনুশীলন ও প্রচেষ্টাই সেই দক্ষতাকে কাজে পরিণত করে।",
  },
  "about.centreCoursesTitle": { en: "Our courses", bn: "আমাদের কোর্সসমূহ" },
  "about.centreCourse1": { en: "Graphic Design with AI", bn: "এআইসহ গ্রাফিক ডিজাইন" },
  "about.centreCourse2": { en: "Digital Marketing", bn: "ডিজিটাল মার্কেটিং" },
  "about.centreCourse3": { en: "Video Editing", bn: "ভিডিও এডিটিং" },
  "about.centreCourse4": { en: "POD Dropshipping", bn: "পিওডি ড্রপশিপিং" },
  "about.centreCourse5": { en: "Computer Basics with Graphics Design + AI", bn: "গ্রাফিক্স ডিজাইন + এআইসহ কম্পিউটার বেসিকস" },
  "about.centreCourse6": { en: "Microstock Contributor Training (Adobe Stock, Shutterstock, Dreamstime)", bn: "মাইক্রোস্টক কন্ট্রিবিউটর ট্রেনিং (Adobe Stock, Shutterstock, Dreamstime)" },
  "about.centreMissionTitle": { en: "Our mission", bn: "আমাদের লক্ষ্য" },
  "about.centreMission": {
    en: "To create skilled designers and freelancers who can work in Bangladesh and abroad, with modern technology and an AI-based skilled workforce.",
    bn: "আধুনিক প্রযুক্তি ও এআই-ভিত্তিক দক্ষ জনশক্তি দিয়ে বাংলাদেশে ও বিদেশে কাজ করতে পারে এমন দক্ষ ডিজাইনার ও ফ্রিল্যান্সার তৈরি করা।",
  },
  "about.centreAdmissionsTitle": { en: "Admissions", bn: "ভর্তি" },
  "about.centreOnlineAdmission": { en: "Online Admission — Microstock Contributor Training", bn: "অনলাইন ভর্তি — মাইক্রোস্টক কন্ট্রিবিউটর ট্রেনিং" },
  "about.centreOfflineAdmission": { en: "Offline Admission — Computer Basics with Graphics Design + AI Course", bn: "অফলাইন ভর্তি — কম্পিউটার বেসিকস উইথ গ্রাফিক্স ডিজাইন + এআই কোর্স" },

  // ---- About page: CSVGen Pro box (owner, voice call 2026-12-09 ~15:55) ----
  // External link box: contributors click and go to csvgen.pro in a new tab.
  "about.csvgenTitle": { en: "CSVGen Pro", bn: "CSVGen Pro" },
  "about.csvgenButton": { en: "Open CSVGen Pro", bn: "CSVGen Pro খুলুন" },

  // ---- About page: All Stock Market box (owner, voice call 2026-12-09 ~16:19) ----
  // Referral links to stock marketplaces; each market is its own small box.
  "about.stockMarketTitle": { en: "All Stock Market", bn: "All Stock Market" },
  "about.stockMarketEmpty": { en: "Referral links to stock marketplaces will appear here soon.", bn: "স্টক মার্কেটপ্লেসের রেফারেল লিংক শীঘ্রই এখানে যুক্ত হবে।" },

  // ---- Features page ----
  "features.eyebrow": { en: "Features", bn: "ফিচার" },
  "features.title": { en: "Everything in the Studio", bn: "স্টুডিওর সবকিছু" },
  "features.desc": { en: "Seven products, one consistent workflow.", bn: "সাতটি প্রোডাক্ট, একটি ধারাবাহিক কাজের ধারা।" },
  "features.cardVideoDesc": { en: "Motion video from images and ideas, with guided steps.", bn: "ছবি ও আইডিয়া থেকে মোশন ভিডিও, ধাপে ধাপে নির্দেশনাসহ।" },
  "features.cardVideoLink": { en: "Explore Video Studio", bn: "Video Studio দেখুন" },
  "features.cardUpscaleDesc": { en: "Separate Windows desktop app for AI upscaling.", bn: "AI আপস্কেলিংয়ের জন্য আলাদা Windows ডেস্কটপ অ্যাপ।" },
  "features.cardUpscaleLink": { en: "Explore Image Upscaler", bn: "Image Upscaler দেখুন" },
  "features.cardUpscaleNote": { en: "Windows desktop app", bn: "Windows ডেস্কটপ অ্যাপ" },
  "features.cardMetaDesc": { en: "Metadata for four marketplaces, with IP risk warnings.", bn: "চারটি মার্কেটপ্লেসের জন্য মেটাডেটা, IP রিস্ক সতর্কতাসহ।" },
  "features.cardMetaLink": { en: "Explore Metadata Generator", bn: "Metadata Generator দেখুন" },
  "features.cardScriptsDesc": { en: "Download the ZIP, unzip it, and use the .jsx file.", bn: "ZIP ডাউনলোড করুন, আনজিপ করুন, এবং .jsx ফাইলটি ব্যবহার করুন।" },
  "features.cardScriptsLink": { en: "Explore Script Collection", bn: "Script Collection দেখুন" },
  "features.cardScriptsNote": { en: "Download ZIP included", bn: "ZIP ডাউনলোড অন্তর্ভুক্ত" },
  "features.cardRemoverDesc": {
    en: "Inspect any image and clean its private metadata — GPS, camera and device details removed, original quality kept.",
    bn: "যেকোনো ছবি পরীক্ষা করুন ও এর ব্যক্তিগত মেটাডেটা পরিষ্কার করুন — GPS, ক্যামেরা ও ডিভাইসের তথ্য মুছে যাবে, আসল মান অপরিবর্তিত থাকবে।",
  },
  "features.cardRemoverLink": { en: "Explore Metadata Remover", bn: "Metadata Remover দেখুন" },
  "features.cardRemoverNote": { en: "Paid plans only", bn: "শুধু পেইড প্ল্যানে" },
  "features.cardCalendarDesc": { en: "Master event map for 2026–2030 — plan uploads and copy the best keywords.", bn: "2026–2030 মাস্টার ইভেন্ট ম্যাপ — আপলোড পরিকল্পনা করুন ও সেরা কীওয়ার্ড কপি করুন।" },
  "features.cardCalendarLink": { en: "Explore Event Calendar", bn: "Event Calendar দেখুন" },
  "features.cardPromptsDesc": { en: "Stock image prompts from the local prompt engine — no API key needed.", bn: "লোকাল প্রম্পট ইঞ্জিন থেকে স্টক ইমেজ প্রম্পট — কোনো API key লাগবে না।" },
  "features.cardPromptsLink": { en: "Explore Prompt Engineering", bn: "Prompt Engineering দেখুন" },
  "features.feat1Title": { en: "Motion video previews", bn: "মোশন ভিডিও প্রিভিউ" },
  "features.feat1Desc": { en: "See motion styles before you commit to a video workflow.", bn: "ভিডিও কাজে যাওয়ার আগে মোশন স্টাইল দেখে নিন।" },
  "features.feat2Title": { en: "Desktop image upscaling", bn: "ডেস্কটপ ইমেজ আপস্কেলিং" },
  "features.feat2Desc": { en: "Upscale on Windows, on your own PC — no upload needed in the planned app.", bn: "Windows-এ, নিজের PC-তে আপস্কেল করুন — পরিকল্পিত অ্যাপে কোনো আপলোড লাগবে না।" },
  "features.feat3Title": { en: "Four-marketplace metadata", bn: "চার মার্কেটপ্লেসের মেটাডেটা" },
  "features.feat3Desc": {
    en: "Titles, descriptions and keywords shaped for Adobe Stock, Shutterstock, Freepik and Dreamstime.",
    bn: "Adobe Stock, Shutterstock, Freepik ও Dreamstime-এর জন্য সাজানো টাইটেল, বিবরণ ও কীওয়ার্ড।",
  },
  "features.feat4Title": { en: "IP Risk Checker warnings", bn: "IP Risk Checker সতর্কতা" },
  "features.feat4Desc": {
    en: "GREEN, YELLOW and RED warnings for Adobe Stock drafts — a warning aid, never a guarantee.",
    bn: "Adobe Stock ড্রাফটের জন্য GREEN, YELLOW ও RED সতর্কতা — একটি সতর্কতামূলক সহায়ক, কখনোই নিশ্চয়তা নয়।",
  },
  "features.feat5Title": { en: "Illustrator scripts, ZIP download", bn: "Illustrator স্ক্রিপ্ট, ZIP ডাউনলোড" },
  "features.feat5Desc": { en: "Download the ZIP, unzip it, and use the .jsx file in your own Illustrator.", bn: "ZIP ডাউনলোড করুন, আনজিপ করুন, এবং আপনার নিজের Illustrator-এ .jsx ফাইলটি ব্যবহার করুন।" },
  "features.feat6Title": { en: "Metadata Remover", bn: "Metadata Remover" },
  "features.feat6Desc": {
    en: "Inspect any image and clean its private metadata — GPS, camera and device details removed, original quality kept.",
    bn: "যেকোনো ছবি পরীক্ষা করুন ও এর ব্যক্তিগত মেটাডেটা পরিষ্কার করুন — GPS, ক্যামেরা ও ডিভাইসের তথ্য মুছে যাবে, আসল মান অপরিবর্তিত থাকবে।",
  },
  "features.feat7Title": { en: "Light and mobile-first", bn: "হালকা ও মোবাইল-প্রথম" },
  "features.feat7Desc": { en: "Clean pages that load fast and stay usable on phones and low-memory PCs.", bn: "পরিষ্কার পেজ যা দ্রুত লোড হয় এবং ফোন ও কম মেমোরির PC-তেও ব্যবহারযোগ্য থাকে।" },

  // ---- FAQ page + homepage FAQ section ----
  // Q&As mirror FAQS in src/lib/site.ts (which this build may not
  // touch); FaqAccordion renders them by index via i18nPrefix.
  "faq.eyebrow": { en: "FAQ", bn: "FAQ" },
  "faq.title": { en: "Frequently asked questions", bn: "সচরাচর জিজ্ঞাসিত প্রশ্ন" },
  "faq.desc": { en: "Still stuck? Visit the Support page or contact the team.", bn: "এখনও আটকে আছেন? Support পেজে যান অথবা টিমের সাথে যোগাযোগ করুন।" },
  "faq.q1": { en: "What is Team IT Creator Studio?", bn: "Team IT Creator Studio কী?" },
  "faq.a1": {
    en: "It is a creator toolkit from Team IT Center: a Video Studio, a Windows desktop Image Upscaler, a Metadata Generator, a Script Collection, Metadata Remover, Event Calendar and Prompt Engineering — built for stock contributors and designers.",
    bn: "এটি Team IT Center-এর একটি ক্রিয়েটর টুলকিট: Video Studio, Windows ডেস্কটপ Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, Event Calendar এবং Prompt Engineering — স্টক কন্ট্রিবিউটর ও ডিজাইনারদের জন্য তৈরি।",
  },
  "faq.q2": { en: "Is there a free plan?", bn: "ফ্রি প্ল্যান কি আছে?" },
  "faq.a2": {
    en: "Yes. The Contributor Free Plan is free forever (৳0): 50 successful metadata generations per day, 50 free image upscales per day, 50 image prompts per day, 50 prompt generations per day and Event Calendar access, CSV export. Registration and login are required. Sign up and the Free Plan is active on your account right away — no payment needed. For unlimited use, upgrade to a paid plan.",
    bn: "হ্যাঁ। Contributor Free Plan চিরকাল ফ্রি (৳0): দিনে 50টি সফল মেটাডেটা তৈরি, দিনে 50টি ফ্রি ইমেজ আপস্কেল, দিনে 50টি ইমেজ প্রম্পট, দিনে 50টি প্রম্পট তৈরি এবং Event Calendar অ্যাক্সেস, CSV এক্সপোর্টসহ। রেজিস্ট্রেশন ও লগইন আবশ্যক। সাইন আপ করলেই Free Plan আপনার অ্যাকাউন্টে সাথে সাথে সক্রিয় হয়ে যাবে — কোনো পেমেন্ট লাগবে না। আনলিমিটেড ব্যবহারের জন্য পেইড প্ল্যানে আপগ্রেড করুন।",
  },
  "faq.q3": { en: "Is the Image Upscaler a web tool?", bn: "Image Upscaler কি একটি ওয়েব টুল?" },
  "faq.a3": {
    en: "No. The Image Upscaler is a separate downloadable Windows desktop application. It is not a vector tool and it is not a web tool. Version 1.0.9 is available to download from the Image Upscaler page — an active plan is required.",
    bn: "না। Image Upscaler একটি আলাদা ডাউনলোডযোগ্য Windows ডেস্কটপ অ্যাপ্লিকেশন। এটি ভেক্টর টুল নয় এবং ওয়েব টুলও নয়। ভার্সন 1.0.9 Image Upscaler পেজ থেকে ডাউনলোড করা যায় — একটি সক্রিয় প্ল্যান আবশ্যক।",
  },
  "faq.q4": { en: "Does the IP Risk Checker guarantee my file will be accepted on Adobe Stock?", bn: "IP Risk Checker কি নিশ্চয়তা দেয় যে আমার ফাইল Adobe Stock-এ গৃহীত হবে?" },
  "faq.a4": {
    en: "No. The IP Risk Checker is a warning aid only. It never implies IP clearance or stock acceptance. Every stock site makes its own decision, and you are responsible for the rights to your work.",
    bn: "না। IP Risk Checker শুধুমাত্র একটি সতর্কতামূলক সহায়ক। এটি কখনোই IP ক্লিয়ারেন্স বা স্টক গ্রহণের ইঙ্গিত দেয় না। প্রতিটি স্টক সাইট নিজে সিদ্ধান্ত নেয়, এবং আপনার কাজের অধিকারের দায়িত্ব আপনার।",
  },
  "faq.q5": { en: "Can I download the scripts?", bn: "আমি কি স্ক্রিপ্টগুলো ডাউনলোড করতে পারি?" },
  "faq.a5": {
    en: "Yes. Each script in the Script Collection has a Download ZIP button — download the ZIP, unzip it, and use the .jsx file on your computer: in Illustrator with File > Scripts > Other Script, or in Photoshop with File > Scripts > Browse.",
    bn: "হ্যাঁ। Script Collection-এর প্রতিটি স্ক্রিপ্টে একটি Download ZIP বোতাম আছে — ZIP ডাউনলোড করুন, আনজিপ করুন, এবং .jsx ফাইলটি আপনার কম্পিউটারে ব্যবহার করুন: Illustrator-এ File > Scripts > Other Script দিয়ে, অথবা Photoshop-এ File > Scripts > Browse দিয়ে।",
  },
  "faq.q6": { en: "Which stock sites does the Metadata Generator support?", bn: "Metadata Generator কোন স্টক সাইটগুলো সমর্থন করে?" },
  "faq.a6": {
    en: "Adobe Stock, Shutterstock, Freepik and Dreamstime. Each site has its own rules; generated titles, descriptions and keywords are suggestions you should review before submitting.",
    bn: "Adobe Stock, Shutterstock, Freepik ও Dreamstime। প্রতিটি সাইটের নিজস্ব নিয়ম আছে; তৈরি করা টাইটেল, বিবরণ ও কীওয়ার্ড হলো পরামর্শ — সাবমিট করার আগে যাচাই করে নিন।",
  },
  "faq.q7": { en: "How do I get support?", bn: "আমি কীভাবে সাপোর্ট পাব?" },
  "faq.a7": {
    en: "Visit the Support page for help topics and the contact form, or use the Contact page to reach the Team IT Center team.",
    bn: "সাহায্যের বিষয় ও যোগাযোগ ফর্মের জন্য Support পেজে যান, অথবা Team IT Center টিমের সাথে যোগাযোগ করতে Contact পেজ ব্যবহার করুন।",
  },

  // ---- Support page ----
  "support.eyebrow": { en: "Support", bn: "সাপোর্ট" },
  "support.title": { en: "How can we help?", bn: "আমরা কীভাবে সাহায্য করতে পারি?" },
  "support.desc": {
    en: "Browse help topics, check the FAQ, or send a message. There is no live chat yet — the form below sends your message to the team.",
    bn: "সাহায্যের বিষয়গুলো দেখুন, FAQ যাচাই করুন, অথবা একটি বার্তা পাঠান। এখনও লাইভ চ্যাট নেই — নিচের ফর্মটি আপনার বার্তা টিমের কাছে পাঠায়।",
  },
  "support.topicVideoDesc": { en: "How motion video previews work.", bn: "মোশন ভিডিও প্রিভিউ কীভাবে কাজ করে।" },
  "support.topicUpscaleDesc": { en: "The Windows desktop app (version 1.0.9) and system notes.", bn: "Windows ডেস্কটপ অ্যাপ (ভার্সন 1.0.9) ও সিস্টেম নোট।" },
  "support.topicMetaDesc": { en: "Four marketplaces, and what the IP Risk Checker can and cannot do.", bn: "চারটি মার্কেটপ্লেস, এবং IP Risk Checker কী করতে পারে আর কী পারে না।" },
  "support.topicScriptsDesc": { en: "Viewing and copying Vector and Photoshop scripts, and running them safely.", bn: "ভেক্টর ও ফটোশপ স্ক্রিপ্ট দেখা ও কপি করা, এবং নিরাপদে চালানো।" },
  "support.topicRemoverDesc": {
    en: "Inspect any image and clean its private metadata — GPS, camera and device details removed, original quality kept. Paid plans only.",
    bn: "যেকোনো ছবি পরীক্ষা করুন ও এর ব্যক্তিগত মেটাডেটা পরিষ্কার করুন — GPS, ক্যামেরা ও ডিভাইসের তথ্য মুছে যাবে, আসল মান অপরিবর্তিত থাকবে। শুধু পেইড প্ল্যানে।",
  },
  "support.topicPricingTitle": { en: "Pricing and plans", bn: "প্রাইসিং ও প্ল্যান" },
  "support.topicPricingDesc": { en: "BDT pricing and what each plan includes.", bn: "BDT প্রাইসিং এবং প্রতিটি প্ল্যানে কী কী আছে।" },
  "support.topicAccountsTitle": { en: "Accounts and payment", bn: "অ্যাকাউন্ট ও পেমেন্ট" },
  "support.topicAccountsDesc": { en: "Accounts and payment are live — sign up, choose a plan and pay with bKash.", bn: "অ্যাকাউন্ট ও পেমেন্ট চালু আছে — সাইন আপ করুন, প্ল্যান বেছে নিন এবং bKash-এ পেমেন্ট করুন।" },
  "support.learnMore": { en: "Learn more →", bn: "আরও জানুন →" },
  "support.stillTitle": { en: "Still need help?", bn: "এখনও সাহায্য দরকার?" },
  "support.stillBefore": { en: "Check the ", bn: "আগে " },
  "support.stillAfter": { en: " first — it answers the most common questions. If that does not help, use the form.", bn: " যাচাই করুন — এতে সবচেয়ে সাধারণ প্রশ্নগুলোর উত্তর আছে। তাতে না হলে ফর্মটি ব্যবহার করুন।" },
  "support.faqLink": { en: "FAQ", bn: "FAQ" },

  // ---- Contact page + contact form ----
  "contact.eyebrow": { en: "Contact", bn: "যোগাযোগ" },
  "contact.title": { en: "Contact us", bn: "আমাদের সাথে যোগাযোগ করুন" },
  "contact.desc": {
    en: "Questions about the Studio, a product, or the plans? Send a message — or visit the Support page for help topics.",
    bn: "স্টুডিও, কোনো প্রোডাক্ট, বা প্ল্যান নিয়ে প্রশ্ন আছে? একটি বার্তা পাঠান — অথবা সাহায্যের বিষয়ের জন্য Support পেজে যান।",
  },
  "contact.orgDesc": {
    en: "Team IT Center is a freelancing training center at Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj, Bangladesh. Team IT Creator Studio is a product of Team IT Center. For admission, course or Studio questions, call us, email us, or send a message with the form.",
    bn: "Team IT Center হলো সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ, বাংলাদেশে অবস্থিত একটি ফ্রিল্যান্সিং ট্রেনিং সেন্টার। Team IT Creator Studio হলো Team IT Center-এর একটি পণ্য। ভর্তি, কোর্স বা স্টুডিও সম্পর্কে জানতে আমাদের কল করুন, ইমেইল করুন, অথবা ফর্ম দিয়ে বার্তা পাঠান।",
  },
  "contact.directorLabel": { en: "Founder & Director", bn: "প্রতিষ্ঠাতা ও পরিচালক" },
  "contact.emailLabel": { en: "Email:", bn: "ইমেইল:" },
  "contact.coursesLabel": { en: "Courses:", bn: "কোর্সসমূহ:" },
  "contact.coursesValue": {
    en: "Graphic Design, Digital Marketing, Video Editing, POD Dropshipping",
    bn: "গ্রাফিক ডিজাইন, ডিজিটাল মার্কেটিং, ভিডিও এডিটিং, পিওডি ড্রপশিপিং",
  },
  "contact.phoneLabel": { en: "Phone:", bn: "ফোন:" },
  "contact.addressLabel": { en: "Address:", bn: "ঠিকানা:" },
  "contact.addressValue": { en: "Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj, Bangladesh", bn: "সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ, বাংলাদেশ" },
  "contact.websiteLabel": { en: "Website:", bn: "ওয়েবসাইট:" },
  "contact.supportLabel": { en: "Support:", bn: "সাপোর্ট:" },
  "contact.supportBefore": { en: "see the ", bn: "" },
  "contact.supportLink": { en: "Support page", bn: "Support পেজটি দেখুন" },
  "contact.replyNote": {
    en: "We aim to reply to genuine enquiries as soon as we can. There is no live support chat yet — send a message with the form and we will get back to you.",
    bn: "আমরা আন্তরিক জিজ্ঞাসার উত্তর যত দ্রুত সম্ভব দেওয়ার চেষ্টা করি। এখনও লাইভ সাপোর্ট চ্যাট নেই — ফর্ম দিয়ে একটি বার্তা পাঠান, আমরা আপনাকে উত্তর দেব।",
  },
  "contact.formName": { en: "Name", bn: "নাম" },
  "contact.formEmail": { en: "Email", bn: "ইমেইল" },
  "contact.formMessage": { en: "Message", bn: "বার্তা" },
  "contact.formWebsite": { en: "Website", bn: "ওয়েবসাইট" },
  "contact.formSend": { en: "Send message", bn: "বার্তা পাঠান" },
  "contact.formSending": { en: "Sending…", bn: "পাঠানো হচ্ছে…" },
  "contact.formSentTitle": { en: "Message sent.", bn: "বার্তা পাঠানো হয়েছে।" },
  "contact.formSentBody": { en: "Thank you — your message has been sent. We aim to reply as soon as we can.", bn: "ধন্যবাদ — আপনার বার্তা পাঠানো হয়েছে। আমরা যত দ্রুত সম্ভব উত্তর দেওয়ার চেষ্টা করব।" },
  "contact.formSendAnother": { en: "Send another message", bn: "আরেকটি বার্তা পাঠান" },
  "contact.formErrEmpty": { en: "Please fill in your name, email and message.", bn: "অনুগ্রহ করে আপনার নাম, ইমেইল ও বার্তা পূরণ করুন।" },
  "contact.formErrUnavailable": {
    en: "Your message could not be sent right now. Please call us instead — the phone number is on the Contact page.",
    bn: "আপনার বার্তা এখন পাঠানো যায়নি। অনুগ্রহ করে আমাদের কল করুন — ফোন নম্বরটি Contact পেজে আছে।",
  },
  "contact.formErrFailed": {
    en: "Your message could not be sent. Please try again, or call us — the phone number is on the Contact page.",
    bn: "আপনার বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন, অথবা আমাদের কল করুন — ফোন নম্বরটি Contact পেজে আছে।",
  },

  // ---- Pricing page ----
  "pricing.desc": {
    en: "Pricing in Bangladeshi Taka (BDT). Prices may change at any time. Payment is open: pay with bKash Send Money, then submit your transaction ID — we activate your account after approval.",
    bn: "দাম বাংলাদেশি টাকায় (BDT)। দাম যেকোনো সময় পরিবর্তন হতে পারে। পেমেন্ট খোলা আছে: bKash Send Money দিয়ে পেমেন্ট করুন, তারপর আপনার Transaction ID জমা দিন — অনুমোদনের পর আমরা আপনার অ্যাকাউন্ট সক্রিয় করব।",
  },
  "pricing.noPlan": {
    en: "You do not have an active plan yet — book the Contributor Free Plan (৳0) below with one click, or buy a paid plan, then continue.",
    bn: "আপনার এখনও কোনো সক্রিয় প্ল্যান নেই — নিচে এক ক্লিকে Contributor Free Plan (৳0) বুক করুন, অথবা একটি পেইড প্ল্যান কিনুন, তারপর এগিয়ে যান।",
  },
  "pricing.howTitle": { en: "How to pay (paid plans)", bn: "কীভাবে পেমেন্ট করবেন (পেইড প্ল্যান)" },
  "pricing.payStep1a": { en: "Choose a paid plan above and click ", bn: "উপরে একটি পেইড প্ল্যান বেছে নিন এবং " },
  "pricing.payStep1b": { en: "Buy this plan", bn: "এই প্ল্যানটি কিনুন" },
  "pricing.payStep1c": { en: ". The Contributor Free Plan needs no payment — just sign up.", bn: "-এ ক্লিক করুন। Contributor Free Plan-এর জন্য কোনো পেমেন্ট লাগবে না — শুধু সাইন আপ করুন।" },
  "pricing.payStep2a": { en: "Send the plan amount via bKash ", bn: "bKash " },
  "pricing.payStep2b": { en: "Send Money", bn: "Send Money" },
  "pricing.payStep2c": { en: " to our personal bKash number ", bn: " দিয়ে প্ল্যানের টাকা আমাদের পার্সোনাল bKash নম্বরে পাঠান " },
  "pricing.payStep2d": { en: ".", bn: "।" },
  "pricing.payStep3": {
    en: "On the payment page, enter your own bKash number (the one you sent from) and your bKash Transaction ID (TrxID).",
    bn: "পেমেন্ট পেজে, আপনার নিজের bKash নম্বর (যেটি থেকে পাঠিয়েছেন) এবং আপনার bKash Transaction ID (TrxID) লিখুন।",
  },
  "pricing.payStep4": {
    en: "We check the payment and activate your account after approval — then you can log in and use the studio.",
    bn: "আমরা পেমেন্ট যাচাই করি এবং অনুমোদনের পর আপনার অ্যাকাউন্ট সক্রিয় করি — তারপর আপনি লগইন করে স্টুডিও ব্যবহার করতে পারবেন।",
  },
  "pricing.includesTitle": { en: "What the Studio includes", bn: "স্টুডিওতে কী কী আছে" },
  "pricing.inc1": { en: "Video Studio (paid plans only)", bn: "Video Studio (শুধু পেইড প্ল্যানে)" },
  "pricing.inc2": { en: "Image Upscaler (desktop app, v1.1.0)", bn: "Image Upscaler (ডেস্কটপ অ্যাপ, v1.1.0)" },
  "pricing.inc3": { en: "Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime", bn: "Adobe Stock, Shutterstock, Freepik ও Dreamstime-এর জন্য Metadata Generator" },
  "pricing.inc4": { en: "Script Collection (paid plans only)", bn: "Script Collection (শুধু পেইড প্ল্যানে)" },
  "pricing.inc5": { en: "Metadata Remover (paid plans only)", bn: "Metadata Remover (শুধু পেইড প্ল্যানে)" },
  "pricing.inc6": { en: "Event Calendar (Free access)", bn: "Event Calendar (ফ্রি অ্যাক্সেস)" },
  "pricing.inc7": { en: "Prompt Engineering (Free: 50 per day)", bn: "Prompt Engineering (ফ্রি: দিনে 50টি)" },
  "pricing.inc8": { en: "Support via the Support page", bn: "Support পেজের মাধ্যমে সাপোর্ট" },
  "pricing.freeSummary": {
    en: "The Contributor Free Plan includes 50 successful metadata generations per day, 50 free image upscales per day, 50 image prompts per day, 50 prompt generations per day and Event Calendar access, with CSV export. The Adobe Stock IP Risk Checker, Script Collection, Video Studio and Metadata Remover are on paid plans only.",
    bn: "Contributor Free Plan-এ আছে দিনে 50টি সফল মেটাডেটা তৈরি, দিনে 50টি ফ্রি ইমেজ আপস্কেল, দিনে 50টি ইমেজ প্রম্পট, দিনে 50টি প্রম্পট তৈরি এবং Event Calendar অ্যাক্সেস, CSV এক্সপোর্টসহ। Adobe Stock IP Risk Checker, Script Collection, Video Studio ও Metadata Remover শুধু পেইড প্ল্যানে।",
  },
  "pricing.refundBefore": { en: "Refunds, if any, follow the ", bn: "রিফান্ড, যদি থাকে, " },
  "pricing.refundLink": { en: "Refund Policy", bn: "Refund Policy" },
  "pricing.refundMiddle": { en: ". See also the ", bn: " অনুযায়ী হবে। আরও দেখুন " },
  "pricing.termsLink": { en: "Terms and Conditions", bn: "Terms and Conditions" },
  "pricing.refundAfter": { en: ".", bn: "।" },
  "pricing.faqTitle": { en: "Pricing questions", bn: "প্রাইসিং সংক্রান্ত প্রশ্ন" },
  "pricing.faqQ1": { en: "Are these prices final?", bn: "এই দামগুলো কি চূড়ান্ত?" },
  "pricing.faqA1": { en: "Prices may change at any time.", bn: "দাম যেকোনো সময় পরিবর্তন হতে পারে।" },
  "pricing.faqQ2": { en: "I took the Team IT Center Admission & Scholarship Exam — do I get a discount?", bn: "আমি Team IT Center ভর্তি ও বৃত্তি পরীক্ষা দিয়েছি — আমি কি ছাড় পাব?" },
  "pricing.faqA2": {
    en: "Yes. Admission-exam students get 50% off one paid plan with their own student code — the same single-use student code as other Team IT Center students. Enter your code in the student-code box above and the paid-plan prices halve; the discount is applied when you pay. One code works for one paid-plan purchase only. If you do not have a code yet, ask Team IT Center for yours.",
    bn: "হ্যাঁ। ভর্তি পরীক্ষার শিক্ষার্থীরা নিজের স্টুডেন্ট কোড দিয়ে একটি পেইড প্ল্যানে 50% ছাড় পান — Team IT Center-এর অন্যান্য শিক্ষার্থীদের মতোই একই একবার-ব্যবহারযোগ্য স্টুডেন্ট কোড। উপরের স্টুডেন্ট-কোড বাক্সে আপনার কোডটি লিখুন, পেইড প্ল্যানের দাম অর্ধেক হয়ে যাবে; পেমেন্ট করার সময় ছাড় প্রয়োগ হবে। একটি কোড শুধু একটি পেইড প্ল্যান কেনার জন্য কাজ করে। আপনার কোড এখনও না থাকলে, Team IT Center-এর কাছে চেয়ে নিন।",
  },
  "pricing.faqQ3": { en: "Can I pay now?", bn: "আমি কি এখন পেমেন্ট করতে পারি?" },
  "pricing.faqA3": {
    en: "Yes. Choose a plan and click Buy this plan, send the plan amount via bKash Send Money to our personal bKash number 01778742446, then enter your own bKash number and the Transaction ID. We check the payment and activate your account after approval.",
    bn: "হ্যাঁ। একটি প্ল্যান বেছে নিন এবং এই প্ল্যানটি কিনুন-এ ক্লিক করুন, আমাদের পার্সোনাল bKash নম্বর 01778742446-এ bKash Send Money দিয়ে প্ল্যানের টাকা পাঠান, তারপর আপনার নিজের bKash নম্বর ও Transaction ID লিখুন। আমরা পেমেন্ট যাচাই করি এবং অনুমোদনের পর আপনার অ্যাকাউন্ট সক্রিয় করি।",
  },
  "pricing.faqQ4": { en: "Is there a free plan?", bn: "ফ্রি প্ল্যান কি আছে?" },
  "pricing.faqA4": {
    en: "Yes. The Contributor Free Plan is free forever (৳0): 50 successful metadata generations per day, 50 free image upscales per day, 50 image prompts per day, 50 prompt generations per day and Event Calendar access, CSV export. Registration and login are required. Sign up and the Free Plan is active on your account right away — no payment needed. For unlimited use, upgrade to a paid plan.",
    bn: "হ্যাঁ। Contributor Free Plan চিরকাল ফ্রি (৳0): দিনে 50টি সফল মেটাডেটা তৈরি, দিনে 50টি ফ্রি ইমেজ আপস্কেল, দিনে 50টি ইমেজ প্রম্পট, দিনে 50টি প্রম্পট তৈরি এবং Event Calendar অ্যাক্সেস, CSV এক্সপোর্টসহ। রেজিস্ট্রেশন ও লগইন আবশ্যক। সাইন আপ করলেই Free Plan আপনার অ্যাকাউন্টে সাথে সাথে সক্রিয় হয়ে যাবে — কোনো পেমেন্ট লাগবে না। আনলিমিটেড ব্যবহারের জন্য পেইড প্ল্যানে আপগ্রেড করুন।",
  },
  "pricing.faqQ5": { en: "Which plan is best value?", bn: "কোন প্ল্যানটি সবচেয়ে ভালো মূল্যের?" },
  "pricing.faqA5": { en: "The 6 Months plan at BDT 999 works out to BDT 167 per month — the lowest monthly cost of the paid plans.", bn: "6 Months প্ল্যানটি BDT 999-এ প্রতি মাসে BDT 167 হয় — পেইড প্ল্যানগুলোর মধ্যে সর্বনিম্ন মাসিক খরচ।" },

  // ---- Pricing cards (plan data lives in src/lib/site.ts) ----
  "pricing.badgeStarter": { en: "STARTER", bn: "শুরু" },
  "pricing.badgePopular": { en: "MOST POPULAR", bn: "সবচেয়ে জনপ্রিয়" },
  "pricing.badgeValue": { en: "BEST VALUE", bn: "সেরা মূল্য" },
  "pricing.badgeFree": { en: "Free", bn: "ফ্রি" },
  "pricing.freeBlurb": { en: "Good for starting with daily limits.", bn: "দৈনিক সীমাসহ শুরু করার জন্য ভালো।" },
  "pricing.monthBlurb": { en: "Unlimited access for active contributors.", bn: "সক্রিয় কন্ট্রিবিউটরদের জন্য আনলিমিটেড অ্যাক্সেস।" },
  "pricing.sixBlurb": { en: "Same paid service with better long-term value.", bn: "একই পেইড সার্ভিস, দীর্ঘমেয়াদে আরও ভালো মূল্য।" },
  "pricing.freeMonths": { en: "Free forever", bn: "চিরকাল ফ্রি" },
  "pricing.month1Months": { en: "1 month", bn: "1 মাস" },
  "pricing.month6Months": { en: "6 months", bn: "6 মাস" },
  "pricing.freePerMonth": { en: "৳0 / forever", bn: "৳0 / চিরকাল" },
  "pricing.month1PerMonth": { en: "BDT 199 / month", bn: "BDT 199 / মাস" },
  "pricing.month6PerMonth": { en: "BDT 167 / month", bn: "BDT 167 / মাস" },
  "pricing.perMonthWord": { en: "month", bn: "মাস" },
  "pricing.featMeta50": { en: "50 metadata per day", bn: "দিনে 50টি মেটাডেটা" },
  "pricing.featUpscale50": { en: "50 image upscale per day", bn: "দিনে 50টি ইমেজ আপস্কেল" },
  "pricing.featPrompt50": { en: "50 image-to-prompt per day", bn: "দিনে 50টি ইমেজ-টু-প্রম্পট" },
  "pricing.featGen50": { en: "50 prompt generations per day", bn: "দিনে 50টি প্রম্পট তৈরি" },
  "pricing.featCalendar": { en: "Event Calendar access", bn: "Event Calendar অ্যাক্সেস" },
  "pricing.featMetaUnl": { en: "Unlimited metadata", bn: "আনলিমিটেড মেটাডেটা" },
  "pricing.featAiEps": { en: "Unlimited AI/EPS files", bn: "আনলিমিটেড AI/EPS ফাইল" },
  "pricing.featUpscaleUnl": { en: "Unlimited image upscale", bn: "আনলিমিটেড ইমেজ আপস্কেল" },
  "pricing.featPromptUnl": { en: "Unlimited Prompt Engine", bn: "আনলিমিটেড Prompt Engine" },
  "pricing.featSeo": { en: "More SEO-friendly output", bn: "আরও SEO-বান্ধব আউটপুট" },
  "pricing.featFaster": { en: "Faster workflow", bn: "দ্রুততর কাজের ধারা" },
  "pricing.buyPlan": { en: "Buy this plan →", bn: "এই প্ল্যানটি কিনুন →" },
  "pricing.offWithCode": { en: "{percent}% off with student code", bn: "স্টুডেন্ট কোডে {percent}% ছাড়" },

  // ---- Student discount code box ----
  "pricing.examOffer": { en: "Admission-exam student offer", bn: "ভর্তি পরীক্ষার শিক্ষার্থীদের অফার" },
  "pricing.examTitle": { en: "Took the Team IT Center Admission & Scholarship Exam?", bn: "Team IT Center ভর্তি ও বৃত্তি পরীক্ষা দিয়েছেন?" },
  "pricing.examDesc": {
    en: "Admission-exam students get 50% off one paid plan with their own student code — the same single-use student code as other Team IT Center students. Enter your code in the box below and the paid-plan prices halve. One code works for one paid-plan purchase only.",
    bn: "ভর্তি পরীক্ষার শিক্ষার্থীরা নিজের স্টুডেন্ট কোড দিয়ে একটি পেইড প্ল্যানে 50% ছাড় পান — Team IT Center-এর অন্যান্য শিক্ষার্থীদের মতোই একই একবার-ব্যবহারযোগ্য স্টুডেন্ট কোড। নিচের বাক্সে আপনার কোডটি লিখুন, পেইড প্ল্যানের দাম অর্ধেক হয়ে যাবে। একটি কোড শুধু একটি পেইড প্ল্যান কেনার জন্য কাজ করে।",
  },
  "pricing.haveCodeTitle": { en: "Have a student code?", bn: "স্টুডেন্ট কোড আছে?" },
  "pricing.haveCodeDesc": {
    en: "Team IT Center students — including admission-exam students — get 50% off any paid plan with their own student code. Enter it here — paid-plan prices below are halved.",
    bn: "Team IT Center-এর শিক্ষার্থীরা — ভর্তি পরীক্ষার শিক্ষার্থীসহ — নিজের স্টুডেন্ট কোড দিয়ে যেকোনো পেইড প্ল্যানে 50% ছাড় পান। এখানে লিখুন — নিচে পেইড প্ল্যানের দাম অর্ধেক হয়ে যাবে।",
  },
  "pricing.codePlaceholder": { en: "Example: STU-XXXXXX", bn: "উদাহরণ: STU-XXXXXX" },
  "pricing.applyCode": { en: "Apply code", bn: "কোড প্রয়োগ করুন" },
  "pricing.checking": { en: "Checking…", bn: "যাচাই করা হচ্ছে…" },
  "pricing.removeCode": { en: "Remove code", bn: "কোড সরান" },
  "pricing.errEnterCode": { en: "Enter your student code first.", bn: "আগে আপনার স্টুডেন্ট কোডটি লিখুন।" },
  "pricing.errCheckFailed": { en: "Could not check the code right now. Try again.", bn: "কোডটি এখন যাচাই করা যায়নি। আবার চেষ্টা করুন।" },
  "pricing.errNotSetup": { en: "Student codes are not set up yet. Try again soon.", bn: "স্টুডেন্ট কোড এখনও সেট আপ করা হয়নি। শীঘ্রই আবার চেষ্টা করুন।" },
  "pricing.codeApplied": { en: "{percent}% off applied — paid-plan prices below are halved.", bn: "{percent}% ছাড় প্রয়োগ হয়েছে — নিচে পেইড প্ল্যানের দাম অর্ধেক হয়ে গেছে।" },
  "pricing.errInvalid": { en: "That code is not valid or has already been used.", bn: "এই কোডটি বৈধ নয় অথবা ইতিমধ্যে ব্যবহার করা হয়েছে।" },
};
