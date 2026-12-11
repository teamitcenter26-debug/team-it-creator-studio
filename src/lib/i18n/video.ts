import type { Dict } from "./types";

/**
 * Dictionary for the video area (owner, 2026-12-08): Video Studio
 * page + the classic MotionStudio component. Template NAMES are
 * proper nouns and stay in English; only their descriptions are
 * translated. Brand names, plan names, URLs, numbers/currency and
 * file formats (MP4, MOV, WebM, 1080p, 4K, FPS) stay unchanged.
 *
 * Deliberately NOT in here (outside this area's files):
 * - Gemini prompt text sent to the AI (stays English, it is not UI).
 * - probe.summary / verification failures / MOV reason strings,
 *   which come from src/lib (renderProbe / exportVerify /
 *   webcodecsExport) — those read English until their own area
 *   is translated.
 * - src/components/ImageToMotionStudio.tsx strings (off-limits).
 */
export const video: Dict = {
  // ---- Template descriptions (names stay English) ----
  "video.tplZoomInDesc": {
    en: "Camera pushes in gently — good for landscapes and products.",
    bn: "ক্যামেরা ধীরে ধীরে ভেতরের দিকে যায় — ল্যান্ডস্কেপ ও প্রোডাক্টের জন্য ভালো।",
  },
  "video.tplZoomOutDesc": {
    en: "Camera pulls back to reveal the whole scene.",
    bn: "ক্যামেরা পেছনে সরে পুরো দৃশ্যটা দেখায়।",
  },
  "video.tplPanLeftDesc": {
    en: "Slow horizontal move to the left across the image.",
    bn: "ছবির ওপর দিয়ে ধীরে ধীরে বাম দিকে সরে।",
  },
  "video.tplPanRightDesc": {
    en: "Slow horizontal move to the right across the image.",
    bn: "ছবির ওপর দিয়ে ধীরে ধীরে ডান দিকে সরে।",
  },
  "video.tplZoomPanDesc": {
    en: "Pushes in while drifting sideways — a cinematic combo.",
    bn: "পাশে ভাসতে ভাসতে ভেতরের দিকে যায় — সিনেমাটিক কম্বিনেশন।",
  },
  "video.tplDriftDesc": {
    en: "Slow push-in with a soft vertical drift.",
    bn: "হালকা ওপর-নিচ ভাসমান ভাবসহ ধীরে ধীরে ভেতরের দিকে যায়।",
  },
  "video.tplFestiveDesc": {
    en: "Your festive photo with twinkling lights and gently falling snow — the photo stays, the lights come alive.",
    bn: "আপনার উৎসবের ছবিতে ঝিলমিলে আলো আর ধীরে ধীরে পড়া তুষার — ছবি যেমন আছে তেমনই থাকে, আলোগুলো প্রাণ পায়।",
  },
  "video.tplStarfieldDesc": {
    en: "Animated navy starfield with twinkling stars — no photo needed.",
    bn: "ঝিলমিলে তারায় ভরা অ্যানিমেটেড গাঢ় নীল আকাশ — ছবি লাগে না।",
  },
  "video.tplBargraphDesc": {
    en: "Animated rising bars with a glowing trend arrow — no photo needed.",
    bn: "উঠতে থাকা অ্যানিমেটেড বার আর জ্বলজ্বলে ট্রেন্ড তীর — ছবি লাগে না।",
  },
  "video.tplFinchartDesc": {
    en: "Four quarterly bars rise one by one with a glowing trend arrow — no photo needed.",
    bn: "চারটি ত্রৈমাসিক বার একে একে ওঠে, সঙ্গে জ্বলজ্বলে ট্রেন্ড তীর — ছবি লাগে না।",
  },
  "video.tplInfographicDesc": {
    en: "Stat cards with animated counters, bars and rings — numbers from your image or your own fields. No photo needed.",
    bn: "অ্যানিমেটেড কাউন্টার, বার ও রিংসহ পরিসংখ্যান কার্ড — সংখ্যাগুলো আপনার ছবি বা আপনার নিজের লেখা থেকে নেওয়া। ছবি লাগে না।",
  },
  "video.tplTechDesc": {
    en: "A glowing node network — connections draw in and pulses travel along them. No photo needed.",
    bn: "জ্বলজ্বলে নোড নেটওয়ার্ক — সংযোগগুলো আঁকা হয় আর পালস ছুটে যায়। ছবি লাগে না।",
  },
  "video.tplFlowDesc": {
    en: "Soft gradient blobs drift while particles float up — a calm abstract background. No photo needed.",
    bn: "নরম গ্রেডিয়েন্ট আকৃতি ভাসে আর কণাগুলো ওপরে ওঠে — শান্ত অ্যাবস্ট্রাক্ট ব্যাকগ্রাউন্ড। ছবি লাগে না।",
  },
  "video.tplReferenceDesc": {
    en: "Recreates your reference — its own elements animate with the observed timing. No photo needed.",
    bn: "আপনার রেফারেন্সটাই নতুন করে বানায় — তার নিজের উপাদানগুলো দেখা টাইমিং অনুযায়ী নড়ে। ছবি লাগে না।",
  },
  "video.tplSaleDesc": {
    en: "Bold SALE banner slides in with a glowing badge and accent shapes — no photo needed.",
    bn: "বড় SALE ব্যানার জ্বলজ্বলে ব্যাজ আর অ্যাকসেন্ট আকৃতিসহ স্লাইড করে আসে — ছবি লাগে না।",
  },
  "video.tplEidDesc": {
    en: "Crescent moon and twinkling stars glow over a warm greeting — no photo needed.",
    bn: "উষ্ণ শুভেচ্ছার ওপরে অর্ধচাঁদ আর ঝিলমিলে তারা জ্বলে — ছবি লাগে না।",
  },
  "video.tplNewyearDesc": {
    en: "Numbers count down, then fireworks sparkles burst over the greeting — no photo needed.",
    bn: "সংখ্যা গুনে গুনে কমে, তারপর শুভেচ্ছার ওপরে আতশবাজির ঝিলিক ফোটে — ছবি লাগে না।",
  },

  // ---- Toolbar / header ----
  "video.toolbarTitle": { en: "Video Studio", bn: "ভিডিও স্টুডিও" },
  "video.toolbarSubtitle": {
    en: "Runs entirely in your browser. Your image is never uploaded — and the video is made by the motion engine, not AI.",
    bn: "পুরোটাই আপনার ব্রাউজারে চলে। আপনার ছবি কখনো আপলোড হয় না — আর ভিডিও বানায় মোশন ইঞ্জিন, AI নয়।",
  },
  "video.statusRendering": { en: "● Rendering…", bn: "● রেন্ডার হচ্ছে…" },
  "video.statusStandby": { en: "Standby", bn: "স্ট্যান্ডবাই" },

  // ---- Mode switch ----
  "video.modeLabel": { en: "Video Studio mode", bn: "ভিডিও স্টুডিও মোড" },
  "video.modeClassic": { en: "Classic Studio", bn: "ক্লাসিক স্টুডিও" },
  "video.modeImageToMotion": { en: "✦ Image-to-Motion", bn: "✦ Image-to-Motion" },
  "video.modeNewBadge": { en: "NEW", bn: "নতুন" },
  "video.modeClassicDesc": {
    en: "Camera motion and animation templates for your still image.",
    bn: "আপনার স্থির ছবির জন্য ক্যামেরা মোশন ও অ্যানিমেশন টেমপ্লেট।",
  },
  "video.modeItmDesc": {
    en: "AI reads your image, plans the motion, and the engine draws it — 4 categories.",
    bn: "AI আপনার ছবি পড়ে, মোশন পরিকল্পনা করে, আর ইঞ্জিন তা আঁকে — ৪টি ক্যাটাগরি।",
  },

  // ---- Upload ----
  "video.uploadFiles": { en: "Upload Files", bn: "ফাইল আপলোড করুন" },
  "video.dropHint": {
    en: "Drag image here, or click to browse",
    bn: "এখানে ছবি টেনে আনুন, অথবা ক্লিক করে বেছে নিন",
  },
  "video.dropSupport": {
    en: "Supports JPG, PNG, WebP — or a reference video (MP4/WebM): Gemini samples frames across it and the engine redraws its motion.",
    bn: "JPG, PNG, WebP সমর্থন করে — অথবা রেফারেন্স ভিডিও (MP4/WebM): Gemini ভিডিওজুড়ে ফ্রেম নমুনা নেয় আর ইঞ্জিন তার মোশন নতুন করে আঁকে।",
  },
  "video.loaded": { en: "Loaded: {name}", bn: "লোড হয়েছে: {name}" },
  "video.refVideo": {
    en: "Reference video: {name} — frames sampled for motion timing.",
    bn: "রেফারেন্স ভিডিও: {name} — মোশন টাইমিংয়ের জন্য ফ্রেম নমুনা নেওয়া হয়েছে।",
  },
  "video.pasteImage": { en: "Paste Image", bn: "ছবি পেস্ট করুন" },
  "video.randomImage": { en: "Random Image", bn: "র‍্যান্ডম ছবি" },
  "video.randomSampleImage": { en: "Random sample image", bn: "র‍্যান্ডম নমুনা ছবি" },

  // ---- Reference match ----
  "video.matchingTitle": { en: "✦ Matching your reference…", bn: "✦ আপনার রেফারেন্স মিলিয়ে দেখা হচ্ছে…" },
  "video.matchingHint": {
    en: "Usually a few seconds — if it can't be read in time, Zoom + Pan is used on your photo instead.",
    bn: "সাধারণত কয়েক সেকেন্ড লাগে — সময়মতো পড়া না গেলে আপনার ছবিতে Zoom + Pan ব্যবহার করা হবে।",
  },
  "video.matchTitle": { en: "✦ Reference match", bn: "✦ রেফারেন্স মিলেছে" },
  "video.refLooksLike": { en: "Reference looks like", bn: "রেফারেন্সটি দেখতে" },
  "video.refSubjectPhoto": { en: "a photo", bn: "একটি ছবির মতো" },
  "video.refSubjectFestive": { en: "a festive photo", bn: "একটি উৎসবের ছবির মতো" },
  "video.refSubjectGeneric": { en: "a {subject}", bn: "{subject}-এর মতো" },
  "video.refUsing": { en: "Using: {name} • {duration}s", bn: "ব্যবহার হচ্ছে: {name} • {duration} সেকেন্ড" },
  "video.refBarColours": {
    en: " • bar colours taken from your reference",
    bn: " • বারগুলোর রং আপনার রেফারেন্স থেকে নেওয়া",
  },
  "video.refElements": {
    en: " • {count} observed elements animate with the reference timing",
    bn: " • {count}টি পর্যবেক্ষণ করা উপাদান রেফারেন্সের টাইমিং অনুযায়ী অ্যানিমেট হয়",
  },
  "video.refGeminiNote": {
    en: "Gemini only observes the reference — the video itself is drawn by the motion engine.",
    bn: "Gemini শুধু রেফারেন্সটি পর্যবেক্ষণ করে — ভিডিওটা আঁকে মোশন ইঞ্জিন।",
  },
  "video.autoNotice": { en: "Auto: {name} — {reason}.", bn: "অটো: {name} — {reason}।" },
  "video.autoDurationNote": {
    en: " Duration set to {duration}s (was {previous}s).",
    bn: " সময়কাল {duration} সেকেন্ড করা হয়েছে (আগে ছিল {previous} সেকেন্ড)।",
  },
  "video.keep": { en: "Keep", bn: "রাখুন" },
  "video.usePreviousTemplate": { en: "Use my previous template", bn: "আগের টেমপ্লেটটি ব্যবহার করুন" },
  "video.clearMatch": {
    en: "Clear match — use my own template choice",
    bn: "মিল মুছে ফেলুন — আমার নিজের টেমপ্লেট ব্যবহার করুন",
  },
  "video.matchDefault": {
    en: "Upload a reference image and Gemini will observe it and pick the template that matches its look.",
    bn: "একটি রেফারেন্স ছবি আপলোড করুন — Gemini তা পর্যবেক্ষণ করে তার সঙ্গে মানানসই টেমপ্লেট বেছে নেবে।",
  },
  "video.reasonRefScene": {
    en: "reference scene observed — its own elements animate with the observed timing",
    bn: "রেফারেন্স দৃশ্য পর্যবেক্ষণ করা হয়েছে — তার নিজের উপাদানগুলো দেখা টাইমিং অনুযায়ী অ্যানিমেট হয়",
  },

  // ---- Gemini key pool ----
  "video.keyPoolTitle": { en: "Gemini Key Pool", bn: "Gemini কী পুল" },
  "video.keySingular": { en: "Key", bn: "কী" },
  "video.keysPlural": { en: "Keys", bn: "কী" },
  "video.keyActive": { en: "• Active: {key}", bn: "• সক্রিয়: {key}" },
  "video.keyPoolNote": {
    en: "The same keys you manage on the Metadata page. Add as many of your own keys as you like — generation uses the Active key and switches on quota.",
    bn: "এগুলো সেই একই কী, যেগুলো আপনি Metadata পাতায় পরিচালনা করেন। আপনার যত খুশি নিজের কী যোগ করুন — জেনারেশন সক্রিয় কীটি ব্যবহার করে, আর কোটা শেষ হলে বদলে নেয়।",
  },
  "video.geminiReady": { en: "Gemini Ready ✓", bn: "Gemini প্রস্তুত ✓" },
  "video.setGeminiKey": { en: "Set Gemini key", bn: "Gemini কী সেট করুন" },

  // ---- AI motion suggestion ----
  "video.suggestButton": { en: "✦ Suggest motion with Gemini", bn: "✦ Gemini দিয়ে মোশন সাজেস্ট করুন" },
  "video.suggesting": { en: "Asking Gemini…", bn: "Gemini-কে জিজ্ঞেস করা হচ্ছে…" },
  "video.suggestNote": {
    en: "Gemini looks at your image and suggests the best motion style and length. The video itself is still made by the motion engine — Gemini only suggests. Uses your own key from the pool above.",
    bn: "Gemini আপনার ছবিটি দেখে সেরা মোশন স্টাইল ও দৈর্ঘ্য সাজেস্ট করে। ভিডিওটা তবু মোশন ইঞ্জিনই বানায় — Gemini শুধু সাজেস্ট করে। ওপরের পুল থেকে আপনার নিজের কী ব্যবহার করা হয়।",
  },
  "video.suggestApplied": {
    en: "Gemini suggests {name}, {duration}s",
    bn: "Gemini সাজেস্ট করেছে {name}, {duration} সেকেন্ড",
  },
  "video.suggestSwapped": {
    en: " — but the scorer rated that {score}/100 ({reason}), so {name} was used instead ({appliedReason}).",
    bn: " — তবে স্কোরার এটিকে {score}/100 ({reason}) রেট করেছে, তাই এর বদলে {name} ব্যবহার করা হয়েছে ({appliedReason})।",
  },
  "video.suggestKeyUsed": { en: "(used key {key}{switched})", bn: "(ব্যবহৃত কী {key}{switched})" },
  "video.suggestKeySwitched": {
    en: ", switched from {from} on quota",
    bn: ", কোটার কারণে {from} থেকে বদলানো হয়েছে",
  },
  "video.suggestAppliedSuffix": {
    en: ". Applied — preview it, then Start Render.",
    bn: "। প্রয়োগ করা হয়েছে — প্রিভিউ দেখুন, তারপর Start Render করুন।",
  },
  "video.suggestUnusable": {
    en: "Gemini replied, but its suggestion could not be applied as-is: {text}",
    bn: "Gemini উত্তর দিয়েছে, তবে তার সাজেশন যেমন আছে তেমন প্রয়োগ করা যায়নি: {text}",
  },

  // ---- Templates picker ----
  "video.templatesTitle": { en: "Animation Templates", bn: "অ্যানিমেশন টেমপ্লেট" },
  "video.searchPlaceholder": {
    en: "Search templates by name or style…",
    bn: "নাম বা স্টাইল দিয়ে টেমপ্লেট খুঁজুন…",
  },
  "video.searchLabel": { en: "Search templates", bn: "টেমপ্লেট খুঁজুন" },
  "video.filterAll": { en: "All", bn: "সবগুলো" },
  "video.filterCanvas": { en: "Canvas", bn: "ক্যানভাস" },
  "video.filterPresets": { en: "Presets", bn: "প্রিসেট" },
  "video.random": { en: "Random", bn: "র‍্যান্ডম" },
  "video.anotherVersion": { en: "↻ Another version", bn: "↻ আরেকটি সংস্করণ" },
  "video.noTemplateMatch": {
    en: "No template matches “{search}”.",
    bn: "“{search}”-এর সঙ্গে মেলে এমন কোনো টেমপ্লেট নেই।",
  },
  "video.canvasBadge": { en: "Canvas", bn: "ক্যানভাস" },
  "video.photoNotUsed": { en: "Photo not used", bn: "ছবি ব্যবহৃত হয়নি" },
  "video.presetsTitle": { en: "Your presets", bn: "আপনার প্রিসেট" },
  "video.presetPlaceholder": {
    en: "Preset name, e.g. Slow product zoom",
    bn: "প্রিসেটের নাম, যেমন Slow product zoom",
  },
  "video.presetNameLabel": { en: "Preset name", bn: "প্রিসেটের নাম" },
  "video.savePreset": { en: "Save Preset", bn: "প্রিসেট সংরক্ষণ করুন" },
  "video.noPresets": {
    en: "No presets saved yet — set a motion, duration, frame rate and resolution, then save it here. Presets stay in this browser.",
    bn: "এখনো কোনো প্রিসেট সংরক্ষণ করা হয়নি — একটি মোশন, সময়কাল, ফ্রেম রেট ও রেজোলিউশন সেট করুন, তারপর এখানে সংরক্ষণ করুন। প্রিসেট এই ব্রাউজারেই থাকে।",
  },
  "video.deletePresetLabel": { en: "Delete preset {name}", bn: "প্রিসেট মুছে ফেলুন: {name}" },
  "video.delete": { en: "Delete", bn: "মুছে ফেলুন" },
  "video.presetNeedName": { en: "Give the preset a name first.", bn: "আগে প্রিসেটের একটি নাম দিন।" },
  "video.presetSaved": {
    en: "Preset “{name}” saved in this browser.",
    bn: "প্রিসেট “{name}” এই ব্রাউজারে সংরক্ষণ করা হয়েছে।",
  },
  "video.presetApplied": { en: "Applied preset “{name}”.", bn: "প্রিসেট “{name}” প্রয়োগ করা হয়েছে।" },
  "video.confirmDiscardPhoto": {
    en: "“{name}” does not use your photo — the video will show the template's own scene instead. Use it anyway?",
    bn: "“{name}” আপনার ছবি ব্যবহার করে না — ভিডিওতে টেমপ্লেটের নিজের দৃশ্যই দেখাবে। তবু ব্যবহার করবেন?",
  },
  "video.randomNote": {
    en: "Random: {name} ({score}/100 — {reason}).",
    bn: "র‍্যান্ডম: {name} ({score}/100 — {reason})।",
  },
  "video.randomFallbackNote": {
    en: "Nothing scored 50+ for this image, so the best-scoring template was used: {name} ({score}/100 — {reason}).",
    bn: "এই ছবির জন্য কোনো টেমপ্লেট ৫০+ স্কোর পায়নি, তাই সেরা স্কোরের টেমপ্লেটটি ব্যবহার করা হয়েছে: {name} ({score}/100 — {reason})।",
  },
  "video.regenNote": {
    en: "Another version: {name}, {duration}s, {ratio}{ratioNote}",
    bn: "আরেকটি সংস্করণ: {name}, {duration} সেকেন্ড, {ratio}{ratioNote}",
  },
  "video.regenRatioNote": { en: " Ratio {ratio} ({reason})", bn: " অনুপাত {ratio} ({reason})" },

  // ---- Live preview ----
  "video.livePreview": { en: "LIVE PREVIEW", bn: "লাইভ প্রিভিউ" },
  "video.loopChip": { en: "{duration}s loop", bn: "{duration} সেকেন্ডের লুপ" },
  "video.frameLabel": { en: "Frame", bn: "ফ্রেম" },
  "video.frameRatioLabel": { en: "Frame ratio", bn: "ফ্রেম অনুপাত" },
  "video.previewAria": { en: "Motion video preview", bn: "মোশন ভিডিও প্রিভিউ" },
  "video.noPhotoProcedural": {
    en: "No photo needed — this background is drawn by the motion engine. Add a photo to place it over the background.",
    bn: "ছবি লাগে না — এই ব্যাকগ্রাউন্ড মোশন ইঞ্জিন আঁকে। ব্যাকগ্রাউন্ডের ওপরে বসাতে একটি ছবি যোগ করুন।",
  },
  "video.playPreview": { en: "Play preview", bn: "প্রিভিউ চালান" },
  "video.pausePreview": { en: "Pause preview", bn: "প্রিভিউ থামান" },
  "video.previewZoom": { en: "Preview zoom", bn: "প্রিভিউ জুম" },
  "video.previewProgress": { en: "{played}s / {total}s loop", bn: "{played} সেকেন্ড / {total} সেকেন্ডের লুপ" },

  // ---- Export ----
  "video.exportTitle": { en: "Export to Video", bn: "ভিডিওতে এক্সপোর্ট করুন" },
  "video.durationLabel": { en: "Duration (seconds)", bn: "সময়কাল (সেকেন্ড)" },
  "video.minDuration": { en: "Min 30s", bn: "সর্বনিম্ন ৩০ সেকেন্ড" },
  "video.customLabel": { en: "Custom:", bn: "নিজের মতো:" },
  "video.customSeconds": { en: "seconds (30–120)", bn: "সেকেন্ড (৩০–১২০)" },
  "video.customDurationAria": { en: "Custom duration in seconds", bn: "সেকেন্ডে নিজের মতো সময়কাল" },
  "video.resolutionLabel": { en: "Resolution (tier)", bn: "রেজোলিউশন (টিয়ার)" },
  "video.resolutionAria": { en: "Export resolution tier", bn: "এক্সপোর্ট রেজোলিউশন টিয়ার" },
  "video.outputLine": { en: "Output: {w} × {h} ({ratio})", bn: "আউটপুট: {w} × {h} ({ratio})" },
  "video.fourKNeedsSource": {
    en: " — 4K needs a source of at least 1920 × 1080 (yours is {w} × {h}).",
    bn: " — 4K-এর জন্য কমপক্ষে 1920 × 1080 সোর্স লাগবে (আপনারটা {w} × {h})।",
  },
  "video.fourKUnlocks": {
    en: " — 4K unlocks with a source of at least 1920 × 1080, or a procedural background.",
    bn: " — কমপক্ষে 1920 × 1080 সোর্স থাকলে, অথবা প্রসিডিউরাল ব্যাকগ্রাউন্ডে 4K খুলবে।",
  },
  "video.measuring4k": { en: "Measuring this machine for 4K…", bn: "এই মেশিনে 4K মাপা হচ্ছে…" },
  "video.probe4kIdle": {
    en: "4K probe runs when the render is configured.",
    bn: "রেন্ডার কনফিগার হলে 4K প্রোব চলবে।",
  },
  "video.framerateLabel": { en: "Framerate", bn: "ফ্রেমরেট" },
  "video.measuring60": { en: "Measuring this machine for 60 FPS…", bn: "এই মেশিনে 60 FPS মাপা হচ্ছে…" },
  "video.probe60Idle": {
    en: "60 FPS probe runs when the render is configured.",
    bn: "রেন্ডার কনফিগার হলে 60 FPS প্রোব চলবে।",
  },
  "video.formatLabel": { en: "Format", bn: "ফরম্যাট" },
  "video.movTitle": { en: "Export as a real QuickTime MOV file.", bn: "আসল QuickTime MOV ফাইল হিসেবে এক্সপোর্ট করুন।" },
  "video.notYetAvailable": { en: " — not yet available", bn: " — এখনো পাওয়া যাচ্ছে না" },
  "video.mp4Unavailable": {
    en: "This browser cannot record MP4 — it can only record WebM, so MP4 stays off here.",
    bn: "এই ব্রাউজার MP4 রেকর্ড করতে পারে না — শুধু WebM পারে, তাই এখানে MP4 বন্ধ থাকে।",
  },
  "video.formatNote": {
    en: "WebM records in any browser. MP4 is the default where this browser can record it.",
    bn: "WebM যেকোনো ব্রাউজারে রেকর্ড হয়। যেখানে এই ব্রাউজার MP4 রেকর্ড করতে পারে, সেখানে MP4-ই ডিফল্ট।",
  },
  "video.qualityLabel": {
    en: "Quality level ({bitrate} Mbps bitrate)",
    bn: "কোয়ালিটি লেভেল ({bitrate} Mbps বিটরেট)",
  },
  "video.qualityAria": {
    en: "Video quality in megabits per second",
    bn: "প্রতি সেকেন্ডে মেগাবিটে ভিডিও কোয়ালিটি",
  },
  "video.qualityNote": {
    en: "Higher bitrate = sharper video, bigger file.",
    bn: "বেশি বিটরেট = আরও ঝকঝকে ভিডিও, বড় ফাইল।",
  },

  // ---- Capability probe warning ----
  "video.probeWarnTitle": {
    en: "This machine may struggle with {fps} FPS — measured, not guessed",
    bn: "এই মেশিনে {fps} FPS চালাতে কষ্ট হতে পারে — মাপা হয়েছে, আন্দাজ নয়",
  },
  "video.probeWarnTitle4k": {
    en: "This machine may struggle with {fps} FPS at 4K — measured, not guessed",
    bn: "এই মেশিনে {fps} FPS-এ 4K চালাতে কষ্ট হতে পারে — মাপা হয়েছে, আন্দাজ নয়",
  },
  "video.probeWarnDetail": {
    en: "Median draw {median} ms/frame (slot is {slot} ms) — the render would take about {wall}s of wall-clock for a {duration}s clip. The file itself would still be the full length; only the wait grows.",
    bn: "মিডিয়ান ড্র {median} মি.সে./ফ্রেম (স্লট {slot} মি.সে.) — {duration} সেকেন্ডের ক্লিপ রেন্ডার করতে প্রায় {wall} সেকেন্ড লাগবে। ফাইলটা তবু পুরো দৈর্ঘ্যেরই হবে; শুধু অপেক্ষা বাড়বে।",
  },
  "video.renderAnyway": { en: "Render anyway", bn: "তবু রেন্ডার করুন" },
  "video.switch30": { en: "Switch to 30 FPS", bn: "30 FPS-এ বদলে নিন" },
  "video.retry1440": { en: "Retry at 1440p (2K)", bn: "1440p (2K)-তে আবার চেষ্টা করুন" },
  "video.retry1080": { en: "Retry at 1080p", bn: "1080p-তে আবার চেষ্টা করুন" },
  "video.measuring": { en: "Measuring…", bn: "মাপা হচ্ছে…" },
  "video.rerunProbe": { en: "Re-run probe", bn: "প্রোব আবার চালান" },
  "video.probeChoiceNote": {
    en: "Your choice is recorded in this browser for these settings.",
    bn: "এই সেটিংসের জন্য আপনার পছন্দ এই ব্রাউজারেই সংরক্ষণ করা হয়েছে।",
  },
  "video.probeDecided": {
    en: "Probe said {rating} for these settings — you chose “Render anyway” ({median} ms/frame measured). The render will take about {wall}s of wall-clock.",
    bn: "প্রোব বলেছে এই সেটিংসের জন্য {rating} — আপনি “Render anyway” বেছে নিয়েছেন ({median} মি.সে./ফ্রেম মাপা হয়েছে)। রেন্ডার করতে প্রায় {wall} সেকেন্ড লাগবে।",
  },
  "video.ratingNotSustainable": { en: "not sustainable", bn: "টেকসই নয়" },
  "video.ratingSlow": { en: "slow but possible", bn: "ধীর, তবে সম্ভব" },

  // ---- Start render / paid notice ----
  "video.startRender": { en: "▶  Start Render", bn: "▶  রেন্ডার শুরু করুন" },
  "video.renderNote": {
    en: "Renders run one at a time, in order. Keep this tab visible while rendering. Each video downloads directly when its render finishes.",
    bn: "রেন্ডার একবারে একটি করে, ক্রমানুসারে চলে। রেন্ডার চলার সময় এই ট্যাবটি খোলা রাখুন। প্রতিটি ভিডিওর রেন্ডার শেষ হলে সরাসরি ডাউনলোড হয়।",
  },
  "video.paidFeatureFull": {
    en: "Video Studio is a paid feature — upgrade to a paid plan to render videos.",
    bn: "ভিডিও স্টুডিও একটি পেইড ফিচার — ভিডিও রেন্ডার করতে পেইড প্ল্যানে আপগ্রেড করুন।",
  },
  "video.paidFeaturePrefix": {
    en: "Video Studio is a paid feature —",
    bn: "ভিডিও স্টুডিও একটি পেইড ফিচার —",
  },
  "video.paidFeatureLink": {
    en: "upgrade to a paid plan to render videos →",
    bn: "ভিডিও রেন্ডার করতে পেইড প্ল্যানে আপগ্রেড করুন →",
  },

  // ---- Render queue ----
  "video.queueTitle": { en: "Render Queue System (Sequential)", bn: "রেন্ডার কিউ সিস্টেম (ক্রমানুসারে)" },
  "video.queueActive": { en: "{active}/1 active", bn: "{active}/1 সক্রিয়" },
  "video.queueQueued": { en: " • {queued} queued", bn: " • {queued}টি অপেক্ষমাণ" },
  "video.blobBudget": {
    en: "Videos kept in this tab: {count} • {used} / {budget} • at most {max} live downloads",
    bn: "এই ট্যাবে রাখা ভিডিও: {count}টি • {used} / {budget} • সর্বোচ্চ {max}টি লাইভ ডাউনলোড",
  },
  "video.queueEmpty": {
    en: "No renders in queue. Click Start Render to begin rendering.",
    bn: "কিউতে কোনো রেন্ডার নেই। রেন্ডার শুরু করতে Start Render-এ ক্লিক করুন।",
  },
  "video.jobRendering": { en: "Rendering… {pct}%", bn: "রেন্ডার হচ্ছে… {pct}%" },
  "video.jobDone": { en: "Done ✓", bn: "সম্পন্ন ✓" },
  "video.jobFailed": { en: "Failed", bn: "ব্যর্থ হয়েছে" },
  "video.jobIncomplete": { en: "Incomplete", bn: "অসম্পূর্ণ" },
  "video.jobQueued": { en: "Queued", bn: "অপেক্ষমাণ" },
  "video.jobSettings": {
    en: "Queued with: {template} • {duration}s • {fps} FPS • {tier} • {ratio} • {format} • {bitrate} Mbps • {w}×{h}",
    bn: "কিউ করা হয়েছে: {template} • {duration} সেকেন্ড • {fps} FPS • {tier} • {ratio} • {format} • {bitrate} Mbps • {w}×{h}",
  },
  "video.cancelRender": { en: "Cancel render", bn: "রেন্ডার বাতিল করুন" },
  "video.verifyingFile": {
    en: "Measuring the exported file — duration, frame rate, frames and resolution…",
    bn: "এক্সপোর্ট করা ফাইলটি মাপা হচ্ছে — সময়কাল, ফ্রেম রেট, ফ্রেম ও রেজোলিউশন…",
  },
  "video.measuredDuration": {
    en: "Measured: {duration} s (expected {expected} s)",
    bn: "মাপা হয়েছে: {duration} সেকেন্ড (প্রত্যাশিত {expected} সেকেন্ড)",
  },
  "video.measuredFps": { en: "{fps} FPS (selected {selected} FPS)", bn: "{fps} FPS (নির্বাচিত {selected} FPS)" },
  "video.measuredFpsMissing": {
    en: "fps not measured (selected {selected} FPS)",
    bn: "FPS মাপা যায়নি (নির্বাচিত {selected} FPS)",
  },
  "video.measuredFrames": { en: "frames {got} / {expected}{diff}", bn: "ফ্রেম {got} / {expected}{diff}" },
  "video.schedulerStats": {
    en: "Draw: median {median} ms, max {max} ms, wall {wall} s, slow {slow}/{total} frames",
    bn: "আঁকা: মাঝামাঝি {median} মি.সে., সর্বোচ্চ {max} মি.সে., মোট সময় {wall} সেকেন্ড, ধীর {slow}/{total} ফ্রেম",
  },
  "video.errEncoderFailed": {
    en: "Video encoder error: {detail} — no file was saved. Try 1080p / 30 FPS.",
    bn: "ভিডিও এনকোডার ত্রুটি: {detail} — কোনো ফাইল সংরক্ষিত হয়নি। 1080p / 30 FPS চেষ্টা করুন।",
  },
  "video.retryUsed": { en: "Retry used", bn: "পুনরায় চেষ্টা ব্যবহৃত হয়েছে" },
  "video.retry": { en: "Retry", bn: "আবার চেষ্টা করুন" },
  "video.retryAt": { en: "Retry at {tier} ↓", bn: "{tier}-তে আবার চেষ্টা করুন ↓" },
  "video.downloadVideo": { en: "Download video ({ext}) ↓", bn: "ভিডিও ডাউনলোড করুন ({ext}) ↓" },
  "video.redownload": { en: "Re-download", bn: "আবার ডাউনলোড করুন" },
  "video.linkExpired": {
    en: "Download link expired (at most {max} live downloads) — the video is still kept in this tab, re-download is free.",
    bn: "ডাউনলোড লিংকের মেয়াদ শেষ (সর্বোচ্চ {max}টি লাইভ ডাউনলোড) — ভিডিওটি এই ট্যাবেই আছে, আবার ডাউনলোড বিনামূল্যে।",
  },
  "video.jobLabel": {
    en: "Render #{n} — {name}, {duration}s, {w} × {h}, {format}",
    bn: "রেন্ডার #{n} — {name}, {duration} সেকেন্ড, {w} × {h}, {format}",
  },
  "video.jobLabelRetry": { en: "{label} — retry at {tier}", bn: "{label} — {tier}-তে আবার চেষ্টা" },
  "video.exportSettingsNote": {
    en: "Export settings: {w} × {h} ({ratio}), {duration} seconds, {fps} FPS, {format} — the measured duration, frame rate, frame count and resolution appear on each finished job card after verification. Check the file before you submit it anywhere.",
    bn: "এক্সপোর্ট সেটিংস: {w} × {h} ({ratio}), {duration} সেকেন্ড, {fps} FPS, {format} — যাচাইয়ের পর প্রতিটি সম্পূর্ণ জব কার্ডে মাপা সময়কাল, ফ্রেম রেট, ফ্রেম সংখ্যা ও রেজোলিউশন দেখাবে। কোথাও জমা দেওয়ার আগে ফাইলটি দেখে নিন।",
  },

  // ---- Errors / status messages ----
  "video.noImage": {
    en: "Choose an image first, or pick a template that doesn't need one",
    bn: "আগে একটি ছবি বেছে নিন, অথবা এমন টেমপ্লেট নিন যাতে ছবি লাগে না",
  },
  "video.errImageUnreadable": {
    en: "That image could not be read. Please try a JPG, PNG or WebP file.",
    bn: "ছবিটি পড়া যায়নি। JPG, PNG বা WebP ফাইল দিয়ে আবার চেষ্টা করুন।",
  },
  "video.errChooseImage": {
    en: "Please choose a JPG, PNG or WebP image.",
    bn: "JPG, PNG বা WebP ছবি বেছে নিন।",
  },
  "video.errFileUnreadable": {
    en: "That file could not be read. Please try again.",
    bn: "ফাইলটি পড়া যায়নি। আবার চেষ্টা করুন।",
  },
  "video.errClipboardEmpty": {
    en: "No image found on the clipboard — copy an image first, then paste.",
    bn: "ক্লিপবোর্ডে কোনো ছবি পাওয়া যায়নি — আগে একটি ছবি কপি করুন, তারপর পেস্ট করুন।",
  },
  "video.errClipboardBlocked": {
    en: "Your browser blocked clipboard access. Click the drop area and press Ctrl+V (Cmd+V on Mac) to paste.",
    bn: "আপনার ব্রাউজার ক্লিপবোর্ডের অনুমতি দেয়নি। ড্রপ জায়গায় ক্লিক করে Ctrl+V (Mac-এ Cmd+V) চাপুন।",
  },
  "video.errSampleFailed": {
    en: "The sample image could not be made. Please upload your own image.",
    bn: "নমুনা ছবিটি বানানো যায়নি। আপনার নিজের ছবি আপলোড করুন।",
  },
  "video.errNeedGeminiKey": {
    en: "Add your own Gemini API key first — it stays in this browser. The key setup opened for you.",
    bn: "আগে আপনার নিজের Gemini API কী যোগ করুন — এটি এই ব্রাউজারেই থাকে। কী সেটআপ আপনার জন্য খুলে দেওয়া হয়েছে।",
  },
  "video.errSuggestionStopped": { en: "The suggestion was stopped.", bn: "সাজেশন থামানো হয়েছে।" },
  "video.errGoogleUnreachable": {
    en: "Could not reach Google — check your connection and try again.",
    bn: "Google-এর সঙ্গে যোগাযোগ করা যায়নি — সংযোগ দেখে আবার চেষ্টা করুন।",
  },
  "video.errSuggestionFailed": { en: "The suggestion failed. Try again.", bn: "সাজেশন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।" },
  "video.errMatchNeedsKey": {
    en: "Reference matching needs your own Gemini key — save one with “Set Gemini key” above. Until then, pick any template below — the video is still drawn by the motion engine.",
    bn: "রেফারেন্স মেলাতে আপনার নিজের Gemini কী লাগবে — ওপরে “Set Gemini key” দিয়ে একটি সংরক্ষণ করুন। ততক্ষণ নিচ থেকে যেকোনো টেমপ্লেট বেছে নিন — ভিডিওটা তবু মোশন ইঞ্জিনই আঁকবে।",
  },
  "video.errMatchTimeout": {
    en: "Reference matching took too long, so Zoom + Pan is used on your photo instead. Pick any template below to change it.",
    bn: "রেফারেন্স মেলাতে বেশি সময় লেগে গেছে, তাই আপনার ছবিতে Zoom + Pan ব্যবহার করা হচ্ছে। বদলাতে নিচ থেকে যেকোনো টেমপ্লেট বেছে নিন।",
  },
  "video.errMatchUnreadable": {
    en: "Could not read this reference — Zoom + Pan is used on your photo instead. Pick any template below to change it.",
    bn: "এই রেফারেন্সটি পড়া যায়নি — আপনার ছবিতে Zoom + Pan ব্যবহার করা হচ্ছে। বদলাতে নিচ থেকে যেকোনো টেমপ্লেট বেছে নিন।",
  },
  "video.samplerDark": {
    en: "Source video is dark — frames brightened for analysis",
    bn: "সোর্স ভিডিও অন্ধকার — বিশ্লেষণের জন্য ফ্রেম উজ্জ্বল করা হয়েছে",
  },
  "video.samplerIdentical": {
    en: "Some sampled frames look identical even after re-sampling — the video may contain a still section.",
    bn: "আবার নমুনা নেওয়ার পরও কিছু ফ্রেম একই রকম দেখাচ্ছে — ভিডিওতে স্থির অংশ থাকতে পারে।",
  },
  "video.errVideoUnreadable": {
    en: "That video could not be read. Please try an MP4 or WebM file.",
    bn: "ভিডিওটি পড়া যায়নি। MP4 বা WebM ফাইল দিয়ে আবার চেষ্টা করুন।",
  },
  "video.errMinDuration": { en: "Minimum duration is 30 seconds", bn: "সর্বনিম্ন সময়কাল ৩০ সেকেন্ড" },
  "video.errProbeBlocks": {
    en: "This machine measured a median draw of {median} ms/frame at {w}×{h}, {fps} FPS — {rating} (est. wall {wall}s for a {duration}s clip). Choose “Render anyway” below, or switch to 30 FPS / a lower tier first.",
    bn: "এই মেশিনে {w}×{h}, {fps} FPS-এ মিডিয়ান ড্র {median} মি.সে./ফ্রেম মাপা হয়েছে — {rating} (আনুমানিক {wall} সেকেন্ড লাগবে {duration} সেকেন্ডের ক্লিপের জন্য)। নিচে “Render anyway” বেছে নিন, অথবা আগে 30 FPS / নিচের টিয়ারে বদলে নিন।",
  },
  "video.errFreeLimit": {
    en: "You have reached this month's free limit of {limit} videos. It resets on the 1st of next month — upgrade to a paid plan for unlimited videos.",
    bn: "এই মাসের ফ্রি সীমা {limit}টি ভিডিও শেষ হয়ে গেছে। আগামী মাসের ১ তারিখে আবার শুরু হবে — সীমাহীন ভিডিওর জন্য পেইড প্ল্যানে আপগ্রেড করুন।",
  },
  "video.errBudgetFull": {
    en: "This render needs about {needed} and {used} of video is already kept in this tab — the {budget} in-tab budget is full. Download or delete an older video first, then try again.",
    bn: "এই রেন্ডারের জন্য প্রায় {needed} লাগবে, আর এই ট্যাবে ইতিমধ্যে {used} ভিডিও রাখা আছে — {budget} ইন-ট্যাব বাজেট ভরে গেছে। আগে পুরনো ভিডিও ডাউনলোড বা মুছে নিন, তারপর আবার চেষ্টা করুন।",
  },
  "video.errMonthlyLimit": {
    en: "Monthly free limit of {limit} videos reached. It resets on the 1st of next month — upgrade to a paid plan for unlimited videos.",
    bn: "{limit}টি ভিডিওর মাসিক ফ্রি সীমা শেষ। আগামী মাসের ১ তারিখে আবার শুরু হবে — সীমাহীন ভিডিওর জন্য পেইড প্ল্যানে আপগ্রেড করুন।",
  },
  "video.errBudgetFullJob": {
    en: "In-tab video budget ({budget}) is full — {used} already kept. Download or delete an older video first.",
    bn: "ইন-ট্যাব ভিডিও বাজেট ({budget}) ভরে গেছে — {used} ইতিমধ্যে রাখা আছে। আগে পুরনো ভিডিও ডাউনলোড বা মুছে নিন।",
  },
  "video.errQueuedImage": { en: "The queued image could not be read.", bn: "কিউ করা ছবিটি পড়া যায়নি।" },
  "video.errCannotRender": { en: "This browser cannot render video.", bn: "এই ব্রাউজার ভিডিও রেন্ডার করতে পারে না।" },
  "video.errCannotRecord": {
    en: "Sorry — this browser cannot record video. Please try Chrome or Edge.",
    bn: "দুঃখিত — এই ব্রাউজার ভিডিও রেকর্ড করতে পারে না। Chrome বা Edge দিয়ে চেষ্টা করুন।",
  },
  "video.errVerificationFailed": { en: "Verification failed: {failures}", bn: "যাচাই ব্যর্থ হয়েছে: {failures}" },
  "video.errRenderCancelled": {
    en: "Render cancelled — no video was saved.",
    bn: "রেন্ডার বাতিল করা হয়েছে — কোনো ভিডিও সংরক্ষণ হয়নি।",
  },
  "video.errRenderFailed": { en: "Rendering failed.", bn: "রেন্ডার ব্যর্থ হয়েছে।" },

  // ---- Video Studio page (server component, <T>) ----
  "video.howTitle": { en: "How it works", bn: "এটি কীভাবে কাজ করে" },
  "video.howStart": { en: "Start:", bn: "শুরু:" },
  "video.howStep1": {
    en: "drag in an image, paste one, or try a random image.",
    bn: "একটি ছবি টেনে আনুন, পেস্ট করুন, অথবা র‍্যান্ডম ছবি ব্যবহার করুন।",
  },
  "video.howMotion": { en: "Choose motion:", bn: "মোশন বেছে নিন:" },
  "video.howStep2": {
    en: "pick an animation template — slow zoom, pan, or a combo — or save your own preset. Your own Gemini keys (shared with the Metadata page) can suggest the best motion for your image.",
    bn: "একটি অ্যানিমেশন টেমপ্লেট বেছে নিন — ধীর জুম, প্যান, অথবা কম্বো — অথবা নিজের প্রিসেট সংরক্ষণ করুন। আপনার নিজের Gemini কী (Metadata পাতার সঙ্গে ভাগ করা) আপনার ছবির জন্য সেরা মোশন সাজেস্ট করতে পারে।",
  },
  "video.howPreview": { en: "Preview:", bn: "প্রিভিউ:" },
  "video.howStep3": {
    en: "watch it live in 16:9, 9:16 or 1:1 before anything is final.",
    bn: "চূড়ান্ত করার আগে 16:9, 9:16 বা 1:1-এ লাইভ দেখুন।",
  },
  "video.howExport": { en: "Export:", bn: "এক্সপোর্ট:" },
  "video.howStep4": {
    en: "set duration, resolution, frame rate and quality, then Start Render — the video downloads directly when rendering finishes.",
    bn: "সময়কাল, রেজোলিউশন, ফ্রেম রেট ও কোয়ালিটি সেট করুন, তারপর Start Render — রেন্ডার শেষ হলে ভিডিও সরাসরি ডাউনলোড হয়।",
  },
  "video.howItm": { en: "Image-to-Motion (new mode, paid only):", bn: "Image-to-Motion (নতুন মোড, শুধু পেইড):" },
  "video.howStep5": {
    en: "switch to the new mode, upload an image, let AI analyse it and plan the motion in one of 4 categories, then render — with a Download 4K button for paid users.",
    bn: "নতুন মোডে যান, ছবি আপলোড করুন, AI-কে তা বিশ্লেষণ করে ৪টি ক্যাটাগরির একটিতে মোশন পরিকল্পনা করতে দিন, তারপর রেন্ডার করুন — পেইড ব্যবহারকারীদের জন্য Download 4K বাটনসহ।",
  },
  "video.madeTitle": { en: "Made for stock video", bn: "স্টক ভিডিওর জন্য তৈরি" },
  "video.madeText": {
    en: "Short, clean, loop-friendly motion that fits stock video libraries. You review every result before you use it.",
    bn: "ছোট, পরিষ্কার, লুপ-বান্ধব মোশন যা স্টক ভিডিও লাইব্রেরির সঙ্গে মানায়। ব্যবহার করার আগে প্রতিটি ফলাফল আপনিই দেখে নেন।",
  },
  "video.aboutTitle": { en: "About this tool", bn: "এই টুল সম্পর্কে" },
  "video.aboutText": {
    en: "The Video Studio adds camera-style motion to your own still image and exports a real video file — all in your browser, with no upload. The video is made by the in-browser motion engine, not by AI: your own Gemini key is only used to suggest a motion style. MP4 is the export where this browser can record it (otherwise WebM) — a real file, never a renamed one — and MOV is not yet available. For AI-generated video from a prompt, a connected AI video service would be needed — that is a later step, not part of this tool. The new Image-to-Motion mode (same page, paid only) uses Gemini to read your image and write a motion plan — Financial Graph, Business Infographic, Abstract Background or Technology Graphics — then the same engine draws the video, with a Download 4K button for paid users. Numbers in an infographic are only the ones Gemini read from your image or you typed; template numbers are labelled illustrative.",
    bn: "ভিডিও স্টুডিও আপনার নিজের স্থির ছবিতে ক্যামেরা-ধরনের মোশন যোগ করে আর একটি আসল ভিডিও ফাইল এক্সপোর্ট করে — পুরোটাই আপনার ব্রাউজারে, কোনো আপলোড ছাড়া। ভিডিও বানায় ব্রাউজারের ভেতরের মোশন ইঞ্জিন, AI নয়: আপনার নিজের Gemini কী শুধু মোশন স্টাইল সাজেস্ট করতে ব্যবহৃত হয়। যেখানে এই ব্রাউজার MP4 রেকর্ড করতে পারে, সেখানে MP4-ই এক্সপোর্ট হয় (নইলে WebM) — আসল ফাইল, কখনো নাম বদলানো ফাইল নয় — আর MOV এখনো পাওয়া যাচ্ছে না। প্রম্পট থেকে AI দিয়ে ভিডিও বানাতে একটি সংযুক্ত AI ভিডিও সার্ভিস লাগবে — সেটি পরের ধাপ, এই টুলের অংশ নয়। নতুন Image-to-Motion মোড (একই পাতা, শুধু পেইড) Gemini দিয়ে আপনার ছবি পড়ে আর একটি মোশন পরিকল্পনা লেখে — Financial Graph, Business Infographic, Abstract Background অথবা Technology Graphics — তারপর একই ইঞ্জিন ভিডিও আঁকে, পেইড ব্যবহারকারীদের জন্য Download 4K বাটনসহ। ইনফোগ্রাফিকের সংখ্যাগুলো শুধু সেগুলোই, যেগুলো Gemini আপনার ছবি থেকে পড়েছে বা আপনি লিখেছেন; টেমপ্লেটের সংখ্যাগুলো নমুনা হিসেবে চিহ্নিত থাকে।",
  },
  "video.chipSlowZoom": { en: "Slow zoom", bn: "ধীর জুম" },
  "video.chipPan": { en: "Pan", bn: "প্যান" },
  "video.chipZoomPan": { en: "Zoom + Pan", bn: "Zoom + Pan" },
  "video.chipWebm": { en: "WebM export", bn: "WebM এক্সপোর্ট" },
};
