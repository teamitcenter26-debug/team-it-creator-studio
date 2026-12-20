import type { Dict } from "./types";

/** Dictionary key for a nav/footer link, by its href. */
export const NAV_KEY_BY_HREF: Record<string, string> = {
  "/": "nav.home",
  "/admission": "nav.admission",
  "/offline-admission": "nav.offlineAdmission",
  "/paid-classes": "nav.paidClass",
  "/features": "nav.features",
  "/video-studio": "nav.videoStudio",
  "/image-upscaler": "nav.imageUpscaler",
  "/metadata-generator": "nav.metadataGenerator",
  "/metadata-remover": "nav.metadataRemover",
  "/ip-risk-checker": "nav.ipRisk",
  "/vector-scripts": "nav.scripts",
  "/faq": "nav.faq",
  "/blog": "nav.blog",
  "/free-design-downloads": "nav.freeDesignDownload",
  "/about": "nav.about",
  "/contact": "nav.contact",
  "/support": "nav.support",
  "/certificate": "nav.certificate",
  "/pricing": "nav.pricing",
  "/privacy-policy": "nav.privacy",
  "/terms": "nav.terms",
  "/refund-policy": "nav.refund",
  "/cookie-policy": "nav.cookie",
  "/ai-disclaimer": "nav.aiDisclaimer",
  "/copyright-ip": "nav.copyright",
  "/dashboard": "nav.dashboard",
  "/login": "nav.login",
  "/event-calendar": "nav.eventCalendar",
  "/prompt-engineering": "nav.promptEngineering",
};

/**
 * Shared strings: header / footer / panel chrome / ToolGate /
 * generic buttons. Brand names stay exactly as they are.
 */
export const common: Dict = {
  // Navigation labels
  "nav.home": { en: "Home", bn: "হোম" },
  "nav.admission": { en: "Online Admission", bn: "অনলাইন ভর্তি" },
  "nav.offlineAdmission": { en: "Offline Admission", bn: "অফলাইন ভর্তি" },
  "nav.paidClass": { en: "Paid Class", bn: "পেইড ক্লাস" },
  "nav.features": { en: "Features", bn: "ফিচার" },
  "nav.videoStudio": { en: "Video Studio", bn: "ভিডিও স্টুডিও" },
  "nav.imageUpscaler": { en: "Image Upscaler", bn: "ইমেজ আপস্কেলার" },
  "nav.metadataGenerator": { en: "Metadata Generator", bn: "মেটাডেটা জেনারেটর" },
  "nav.metadataRemover": { en: "Metadata Remover", bn: "মেটাডেটা রিমুভার" },
  "nav.ipRisk": { en: "IP Risk Checker", bn: "আইপি রিস্ক চেকার" },
  "nav.scripts": { en: "Script Collection", bn: "স্ক্রিপ্ট কালেকশন" },
  "nav.faq": { en: "FAQ", bn: "জিজ্ঞাসা" },
  "nav.blog": { en: "Creator Blog", bn: "ক্রিয়েটর ব্লগ" },
  "nav.about": { en: "About", bn: "আমাদের সম্পর্কে" },
  "nav.contact": { en: "Contact", bn: "যোগাযোগ" },
  "nav.support": { en: "Support", bn: "সাপোর্ট" },
  "nav.certificate": { en: "Certificate", bn: "সার্টিফিকেট" },
  "nav.certificateIdCard": { en: "Certificate and ID Card", bn: "সার্টিফিকেট এবং আইডি কার্ড" },
  "nav.pricing": { en: "Pricing", bn: "প্রাইসিং" },
  "nav.privacy": { en: "Privacy Policy", bn: "প্রাইভেসি পলিসি" },
  "nav.terms": { en: "Terms of Use", bn: "ব্যবহারের শর্তাবলী" },
  "nav.refund": { en: "Refund Policy", bn: "রিফান্ড পলিসি" },
  "nav.cookie": { en: "Cookie Policy", bn: "কুকি পলিসি" },
  "nav.aiDisclaimer": { en: "AI Disclaimer", bn: "এআই ডিসক্লেইমার" },
  "nav.copyright": { en: "Copyright & IP Policy", bn: "কপিরাইট ও আইপি পলিসি" },
  "nav.dashboard": { en: "Dashboard", bn: "ড্যাশবোর্ড" },
  "nav.login": { en: "Login", bn: "লগইন" },
  "nav.signup": { en: "Sign up", bn: "সাইন আপ" },
  // Two-group header navigation (owner, voice call 2026-12-08
  // ~18:38-18:40): the group headings carry just the menu name —
  // no tagline text under them. The logo itself (owner, voice call
  // 2026-12-08 ~19:08) reads only "Team IT Center" — the old
  // "A product of Team IT Center" tagline under it was removed.
  "nav.groupTeamItCenter": { en: "Team IT Center", bn: "টিম আইটি সেন্টার" },
  "nav.groupCreatorStudio": { en: "Team IT Creator Studio", bn: "টিম আইটি ক্রিয়েটর স্টুডিও" },
  // Header items beside the Team IT Creator Studio group (owner,
  // voice call 2026-12-09 evening, FINAL): the All Stock Market
  // dropdown and the CSVGen Pro direct link. Brand names — the
  // same text in both languages.
  "nav.allStockMarket": { en: "All Stock Market", bn: "অল স্টক মার্কেট" },
  "nav.csbGenPro": { en: "CSVGen Pro", bn: "CSVGen Pro" },
  // Payoneer Sign Up header button (owner, voice call 2026-12-09
  // ~18:54): the name the owner dictated — "Payoneer Sign Up", not
  // "Sign In", because a new contributor opening an account signs
  // up. Brand + dictated name — the same text in both languages.
  "nav.payoneerSignUp": { en: "Payoneer Sign Up", bn: "Payoneer Sign Up" },
  "nav.eventCalendar": { en: "Event Calendar", bn: "ইভেন্ট ক্যালেন্ডার" },
  "nav.promptEngineering": { en: "Prompt Engineering", bn: "প্রম্পট ইঞ্জিনিয়ারিং" },
  "nav.menu": { en: "Menu", bn: "মেনু" },
  "nav.closeMenu": { en: "Close menu", bn: "মেনু বন্ধ করুন" },
  "nav.openGroupMenu": { en: "Open {name} menu", bn: "{name} মেনু খুলুন" },
  "nav.signOut": { en: "Sign out", bn: "সাইন আউট" },
  "nav.contributorPanel": { en: "Contributor Panel", bn: "কন্ট্রিবিউটর প্যানেল" },
  "nav.admin": { en: "Admin", bn: "অ্যাডমিন" },
  "nav.productOf": { en: "A product of Team IT Center", bn: "Team IT Center-এর একটি পণ্য" },

  // Footer
  "footer.tagline": {
    en: "Creator tools for stock contributors and designers — video, image, metadata and Vector and Photoshop scripts, in one studio.",
    bn: "স্টক কন্ট্রিবিউটর ও ডিজাইনারদের জন্য ক্রিয়েটর টুলস — ভিডিও, ইমেজ, মেটাডেটা এবং ভেক্টর ও ফটোশপ স্ক্রিপ্ট, একই স্টুডিওতে।",
  },
  "footer.products": { en: "Products", bn: "প্রোডাক্ট" },
  "footer.company": { en: "Company", bn: "কোম্পানি" },
  "footer.legal": { en: "Legal", bn: "আইনি" },
  "footer.rights": { en: "All rights reserved.", bn: "সর্বস্বত্ব সংরক্ষিত।" },
  "footer.followUs": { en: "Follow us", bn: "ফলো করুন" },
  "footer.groups": { en: "Facebook Groups", bn: "ফেসবুক গ্রুপ" },
  "footer.otherSites": { en: "Our other sites", bn: "আমাদের অন্যান্য সাইট" },

  // Facebook groups section (owner, 2026-12-17)
  "groups.title": { en: "Join our Facebook groups", bn: "আমাদের ফেসবুক গ্রুপে যোগ দিন" },
  "groups.desc": {
    en: "Our communities on Facebook — join a group to share, learn and talk with people who love the same things.",
    bn: "ফেসবুকে আমাদের কমিউনিটি — গ্রুপে যোগ দিয়ে একই আগ্রহের মানুষের সঙ্গে শেয়ার করুন, শিখুন আর আড্ডা দিন।",
  },
  "groups.join": { en: "Join group", bn: "গ্রুপে যোগ দিন" },

  // Generic buttons / words used across the site
  "common.save": { en: "Save", bn: "সংরক্ষণ করুন" },
  "common.cancel": { en: "Cancel", bn: "বাতিল" },
  "common.delete": { en: "Delete", bn: "মুছুন" },
  "common.download": { en: "Download", bn: "ডাউনলোড" },
  "common.copy": { en: "Copy", bn: "কপি" },
  "common.copied": { en: "Copied ✓", bn: "কপি হয়েছে ✓" },
  "common.close": { en: "Close", bn: "বন্ধ করুন" },
  "common.back": { en: "Back", bn: "ফিরে যান" },
  "common.loading": { en: "Loading…", bn: "লোড হচ্ছে…" },
  "common.search": { en: "Search", bn: "খুঁজুন" },
  "common.upload": { en: "Upload", bn: "আপলোড" },
  "common.submit": { en: "Submit", bn: "জমা দিন" },
  "common.continue": { en: "Continue", bn: "চালিয়ে যান" },
  "common.seePricing": { en: "See pricing →", bn: "প্রাইসিং দেখুন →" },
  "common.learnMore": { en: "Learn more", bn: "আরও জানুন" },

  // ToolGate (paid-only / locked tool screens)
  "toolgate.checking": { en: "Checking your plan…", bn: "আপনার প্ল্যান যাচাই করা হচ্ছে…" },
  "toolgate.paidOnlyTitle": { en: "This tool is on paid plans", bn: "এই টুলটি শুধু পেইড প্ল্যানে" },
  "toolgate.paidOnlyDesc": {
    en: "This tool is available on paid plans only.",
    bn: "এই টুলটি শুধুমাত্র পেইড প্ল্যানে ব্যবহার করা যায়।",
  },
  "toolgate.signedInFree": {
    en: "Signed in as {email} on the Contributor Free Plan — {tool} needs a paid plan.",
    bn: "{email} হিসেবে সাইন ইন করেছেন, Contributor Free Plan-এ আছেন — {tool} ব্যবহার করতে পেইড প্ল্যান লাগবে।",
  },
  "toolgate.upgrade": { en: "Upgrade to a paid plan to unlock it.", bn: "আনলক করতে পেইড প্ল্যানে আপগ্রেড করুন।" },
  "toolgate.lockedTitle": { en: "This tool is locked", bn: "এই টুলটি লক করা আছে" },
  "toolgate.lockedDesc": {
    en: "Log in with an active plan to unlock this tool — a paid plan, or the free Contributor Free Plan (৳0).",
    bn: "এই টুলটি আনলক করতে একটি সক্রিয় প্ল্যান দিয়ে লগইন করুন — পেইড প্ল্যান, অথবা ফ্রি Contributor Free Plan (৳0)।",
  },
  "toolgate.noPlan": {
    en: "Signed in as {email}, but your plan is not active.",
    bn: "{email} হিসেবে সাইন ইন করেছেন, কিন্তু আপনার প্ল্যানটি সক্রিয় নয়।",
  },
  "toolgate.forContributors": {
    en: "This tool is for contributors with an active plan.",
    bn: "এই টুলটি শুধুমাত্র সক্রিয় প্ল্যান আছে এমন কন্ট্রিবিউটরদের জন্য।",
  },
  "toolgate.buyPrompt": {
    en: "Buy a plan — or sign up free (Free Plan, ৳0) — then log in to use it.",
    bn: "একটি প্ল্যান কিনুন — অথবা ফ্রিতে সাইন আপ করুন (Free Plan, ৳0) — তারপর লগইন করে ব্যবহার করুন।",
  },
  "toolgate.buyOrSignup": {
    en: "Buy a plan, or sign up free, to unlock this tool.",
    bn: "এই টুলটি আনলক করতে একটি প্ল্যান কিনুন, অথবা ফ্রিতে সাইন আপ করুন।",
  },
  "toolgate.loginBtn": { en: "Login →", bn: "লগইন →" },
  "toolgate.noAccount": { en: "No account yet?", bn: "এখনও অ্যাকাউন্ট নেই?" },
  "toolgate.signupFree": { en: "Sign up free →", bn: "ফ্রিতে সাইন আপ করুন →" },
  // Free-with-sign-in prompt (owner access model, 2026-12-20)
  "toolgate.freeSignInTitle": { en: "Sign in free to use this tool", bn: "ফ্রিতে সাইন ইন করে এই টুলটি ব্যবহার করুন" },
  "toolgate.freeSignInDesc": {
    en: "This tool is completely free — just sign in with your email to start using it.",
    bn: "এই টুলটি সম্পূর্ণ ফ্রি — শুধু আপনার ইমেইল দিয়ে সাইন ইন করলেই ব্যবহার শুরু করতে পারবেন।",
  },
  "toolgate.freeSignInNote": {
    en: "No payment, no plan — a free account is all you need. After signing in you will come straight back to this tool.",
    bn: "কোনো পেমেন্ট নেই, কোনো প্ল্যান নেই — শুধু একটি ফ্রি অ্যাকাউন্টই যথেষ্ট। সাইন ইন করার পর সরাসরি এই টুলেই ফিরে আসবেন।",
  },

  // Pricing system OFF state + ad label (owner, 2026-12-12)
  "pricingOff.eyebrow": { en: "Creator Studio", bn: "ক্রিয়েটর স্টুডিও" },
  "pricingOff.title": { en: "Pricing is not available right now", bn: "এখন প্রাইসিং পাওয়া যাচ্ছে না" },
  "pricingOff.desc": {
    en: "There are no paid plans at the moment — every Creator Studio tool is free with a free email sign-in.",
    bn: "এই মুহূর্তে কোনো পেইড প্ল্যান নেই — ক্রিয়েটর স্টুডিওর সব টুল ফ্রি ইমেইল সাইন-ইনেই ফ্রি।",
  },
  "pricingOff.freeNow": {
    en: "Use every Creator Studio tool with a free account — sign in with your email, no payment needed.",
    bn: "ফ্রি অ্যাকাউন্ট দিয়ে ক্রিয়েটর স্টুডিওর সব টুল ব্যবহার করুন — ইমেইল দিয়ে সাইন ইন করুন, কোনো পেমেন্ট লাগবে না।",
  },
  "pricingOff.openStudio": { en: "Open Creator Studio →", bn: "ক্রিয়েটর স্টুডিও খুলুন →" },
  "ads.label": { en: "Advertisement", bn: "বিজ্ঞাপন" },
  "ads.close": { en: "Close", bn: "বন্ধ করুন" },
  "ads.closeIn": { en: "Close in {seconds}s", bn: "{seconds} সেকেন্ড পর বন্ধ করুন" },
  "ads.wait": { en: "Please wait {seconds}s", bn: "অনুগ্রহ করে {seconds} সেকেন্ড অপেক্ষা করুন" },
  "ads.viewWait": { en: "Ad shown — you can continue in {seconds}s", bn: "বিজ্ঞাপন দেখানো হয়েছে — {seconds} সেকেন্ড পর এগিয়ে যেতে পারবেন" },
  "ads.ready": { en: "Close with the ✕ button to continue", bn: "এগিয়ে যেতে ✕ বোতামে বন্ধ করুন" },
  "ads.step": { en: "Ad {step} of {total}", bn: "বিজ্ঞাপন {step} / {total}" },

  // Creator Studio hidden state (owner, voice call 2026-12-12):
  // the whole Studio can be hidden from the Admin panel; direct
  // visits to Studio pages show this plain unavailable state.
  "studioOff.eyebrow": { en: "Team IT Creator Studio", bn: "টিম আইটি ক্রিয়েটর স্টুডিও" },
  "studioOff.title": { en: "Creator Studio is currently unavailable", bn: "ক্রিয়েটর স্টুডিও এখন বন্ধ আছে" },
  "studioOff.desc": {
    en: "Team IT Creator Studio is closed for now. Please check back later.",
    bn: "টিম আইটি ক্রিয়েটর স্টুডিও আপাতত বন্ধ আছে। অনুগ্রহ করে পরে আবার দেখুন।",
  },
  "studioOff.instituteOpen": {
    en: "Team IT Center admissions, paid classes and certificates are open as usual.",
    bn: "টিম আইটি সেন্টারের ভর্তি, পেইড ক্লাস আর সার্টিফিকেট আগের মতোই খোলা আছে।",
  },
  "studioOff.backHome": { en: "← Back to Team IT Center home", bn: "← টিম আইটি সেন্টারের হোমে ফিরুন" },
  "studioOff.checking": { en: "Loading…", bn: "লোড হচ্ছে…" },

  // All Stock Market interstitial (owner, 2026-12-12): clicking a
  // stock-market link lands on our own page first (ads live there,
  // inside Creator Studio), then a clear Continue button sends the
  // visitor to the marketplace. Manual continue only — no forced
  // wait, no click trap.
  "stockGo.eyebrow": { en: "All Stock Market", bn: "অল স্টক মার্কেট" },
  "stockGo.title": { en: "You are leaving Team IT Center", bn: "আপনি Team IT Center থেকে বের হচ্ছেন" },
  "stockGo.desc": {
    en: "You are about to open {name}, an external stock marketplace website. Click the button below to continue there.",
    bn: "আপনি {name} খুলতে যাচ্ছেন — এটি একটি বাইরের স্টক মার্কেটপ্লেস ওয়েবসাইট। সেখানে যেতে নিচের বাটনে ক্লিক করুন।",
  },
  "stockGo.continue": { en: "Continue to {name} ↗", bn: "{name}-এ যান ↗" },
  "stockGo.back": { en: "← Back to Team IT Creator Studio", bn: "← Team IT Creator Studio-তে ফিরুন" },
  "stockGo.notFoundTitle": { en: "Market not found", bn: "মার্কেটটি পাওয়া যায়নি" },
  "stockGo.notFoundDesc": {
    en: "This stock market link is not in our All Stock Market list. Pick a market from the All Stock Market menu instead.",
    bn: "এই স্টক মার্কেট লিংকটি আমাদের অল স্টক মার্কেট তালিকায় নেই। অল স্টক মার্কেট মেনু থেকে একটি মার্কেট বেছে নিন।",
  },
  "stockGo.loading": { en: "Loading…", bn: "লোড হচ্ছে…" },

  // Notifications (owner, voice call 2026-12-12 ~13:32-13:36):
  // when the owner sends an application back for correction, a
  // notification reaches the student's account so on login they
  // understand the mistake and can fix + resubmit.
  "notifications.title": { en: "Notifications", bn: "নোটিফিকেশন" },
  "notifications.empty": { en: "No notifications.", bn: "কোনো নোটিফিকেশন নেই।" },
  "notifications.unread": { en: "{count} new", bn: "{count}টি নতুন" },
  "notifications.markAllRead": { en: "Mark all as read", bn: "সব পড়া হয়েছে বলে চিহ্নিত করুন" },
  "notifications.open": { en: "Open", bn: "খুলুন" },
  "notifications.bellLabel": { en: "Notifications", bn: "নোটিফিকেশন" },

  // Language toggle
  "lang.switchLabel": { en: "Switch language", bn: "ভাষা বদলান" },
};
