import type { Dict } from "./types";

/**
 * Dictionary for the paid-classes area (integration pass, owner
 * 2026-12-08). Class titles/descriptions/prices are admin-entered
 * content from the database and stay as stored.
 */
export const classes: Dict = {
  "classes.pageEyebrow": { en: "Paid Classes", bn: "পেইড ক্লাস" },
  "classes.pageTitle": {
    en: "Video classes from Team IT Center",
    bn: "Team IT Center-এর ভিডিও ক্লাস",
  },
  "classes.pageDesc": {
    en: "Choose a class, pay with bKash, and watch online from home once the owner approves your payment. Every class stays locked until then.",
    bn: "একটি ক্লাস বেছে নিন, বিকাশে পেমেন্ট করুন, আর মালিক পেমেন্ট অনুমোদন করলেই ঘরে বসে অনলাইনে দেখুন। ততক্ষণ পর্যন্ত প্রতিটি ক্লাস লক থাকে।",
  },
  "classes.loading": { en: "Loading paid classes…", bn: "পেইড ক্লাস লোড হচ্ছে…" },
  "classes.notSetup": {
    en: "Paid classes are not set up yet — please check back soon.",
    bn: "পেইড ক্লাস এখনও সেট আপ হয়নি — পরে আবার দেখুন।",
  },
  "classes.empty": {
    en: "No paid classes yet — new classes will appear here when the owner adds them.",
    bn: "এখনও কোনো পেইড ক্লাস নেই — মালিক নতুন ক্লাস যোগ করলে এখানে দেখা যাবে।",
  },
  "classes.locked": { en: "🔒 Locked", bn: "🔒 লক করা" },
  // List-card badge (AdSense low-value fix, part C): the card says
  // what the class is; the lock/unlock step is explained in the
  // section text and on the class page itself.
  "classes.paidBadge": { en: "Paid class", bn: "পেইড ক্লাস" },
  "classes.videosBeingAdded": {
    en: "Videos for this class are being added. Please contact Team IT Center before enrolling.",
    bn: "এই ক্লাসের ভিডিও যোগ করা হচ্ছে। ভর্তির আগে অনুগ্রহ করে Team IT Center-এ যোগাযোগ করুন।",
  },
  "classes.homeEmpty": {
    en: "New video classes are being prepared. For course and admission information, please contact Team IT Center.",
    bn: "নতুন ভিডিও ক্লাস প্রস্তুত করা হচ্ছে। কোর্স ও ভর্তির তথ্যের জন্য অনুগ্রহ করে Team IT Center-এ যোগাযোগ করুন।",
  },
  "classes.unlocked": { en: "Unlocked ✓", bn: "আনলক করা ✓" },
  "classes.fallbackDesc": {
    en: "Video classes from Team IT Center — watch online from home after payment approval.",
    bn: "Team IT Center-এর ভিডিও ক্লাস — পেমেন্ট অনুমোদনের পর ঘরে বসে অনলাইনে দেখুন।",
  },
  "classes.videoOne": { en: "{count} video", bn: "{count}টি ভিডিও" },
  "classes.videoMany": { en: "{count} videos", bn: "{count}টি ভিডিও" },
  "classes.viewClass": { en: "View class →", bn: "ক্লাসটি দেখুন →" },
  "classes.loadingPage": { en: "Loading…", bn: "লোড হচ্ছে…" },
  "classes.notFound": { en: "Class not found", bn: "ক্লাসটি পাওয়া যায়নি" },
  "classes.notFoundDesc": {
    en: "This class does not exist, or paid classes are not set up yet.",
    bn: "এই ক্লাসটি নেই, অথবা পেইড ক্লাস এখনও সেট আপ হয়নি।",
  },
  "classes.seeAll": { en: "See all paid classes →", bn: "সব পেইড ক্লাস দেখুন →" },
  "classes.price": { en: "Price:", bn: "মূল্য:" },
  "classes.setupWarning": {
    en: "Paid classes are still being set up — please try again very soon.",
    bn: "পেইড ক্লাস এখনও সেট আপ হচ্ছে — একটু পরে আবার চেষ্টা করুন।",
  },
  "classes.loadingVideos": { en: "Loading videos…", bn: "ভিডিও লোড হচ্ছে…" },
  "classes.noVideos": {
    en: "No videos in this class yet — the owner is still adding them.",
    bn: "এই ক্লাসে এখনও কোনো ভিডিও নেই — মালিক এখনও যোগ করছেন।",
  },
  "classes.videoLoadFail": {
    en: "This video could not be loaded right now — please reload the page.",
    bn: "এই ভিডিওটি এখন লোড করা যাচ্ছে না — পেজটি আবার লোড করুন।",
  },
  "classes.classVideo": { en: "Class video", bn: "ক্লাসের ভিডিও" },
  "classes.lockedTitle": { en: "This class is locked 🔒", bn: "এই ক্লাসটি লক করা আছে 🔒" },
  "classes.lockedNeedAccount": {
    en: "Pay ৳{price} with bKash and the owner will unlock it for you after approval. You need an account first so the payment links to you.",
    bn: "৳{price} বিকাশে পাঠান, মালিক অনুমোদন করলেই ক্লাসটি আপনার জন্য খুলে যাবে। পেমেন্টটি আপনার অ্যাকাউন্টের সাথে যুক্ত করতে প্রথমে একটি অ্যাকাউন্ট লাগবে।",
  },
  "classes.createAccount": { en: "Create an account →", bn: "অ্যাকাউন্ট তৈরি করুন →" },
  "classes.loginBtn": { en: "Log in →", bn: "লগইন →" },
  "classes.paymentSubmitted": { en: "Payment already submitted", bn: "পেমেন্ট আগেই জমা দেওয়া হয়েছে" },
  "classes.pendingPayment": {
    en: "You already have a pending payment for this class (৳{amount}, TrxID {trx}, sent from {sender}). The owner is checking it — the class will unlock here after approval.",
    bn: "এই ক্লাসের জন্য আপনার একটি পেমেন্ট ইতিমধ্যে অপেক্ষমাণ আছে (৳{amount}, TrxID {trx}, {sender} থেকে পাঠানো)। মালিক যাচাই করছেন — অনুমোদনের পর ক্লাসটি এখানেই খুলে যাবে।",
  },
  "classes.submitAgain": {
    en: "I sent a different payment — submit again",
    bn: "আমি অন্য একটি পেমেন্ট পাঠিয়েছি — আবার জমা দিন",
  },
  "classes.paymentDone": { en: "Payment submitted ✓", bn: "পেমেন্ট জমা দেওয়া হয়েছে ✓" },
  "classes.paymentDoneDesc": {
    en: "We received your payment for {title} (৳{amount}, TrxID {trx}). The owner will check it — the class unlocks here after approval.",
    bn: "আপনার পেমেন্টটি পেয়েছি — {title} (৳{amount}, TrxID {trx})। মালিক যাচাই করবেন — অনুমোদনের পর ক্লাসটি এখানেই খুলে যাবে।",
  },
  "classes.backToClasses": { en: "Back to paid classes →", bn: "পেইড ক্লাসে ফিরে যান →" },
  "classes.sendMoneyTo": {
    en: "Send this amount via bKash Send Money to:",
    bn: "এই পরিমাণ বিকাশ Send Money দিয়ে পাঠান:",
  },
  "classes.copyNumber": { en: "Copy number", bn: "নম্বর কপি করুন" },
  "classes.amount": { en: "Amount:", bn: "পরিমাণ:" },
  "classes.classLabel": { en: "Class:", bn: "ক্লাস:" },
  "classes.signedInAs": {
    en: "Signed in as {email} — the payment will be linked to this account.",
    bn: "{email} হিসেবে সাইন ইন করেছেন — পেমেন্টটি এই অ্যাকাউন্টের সাথে যুক্ত হবে।",
  },
  "classes.senderLabel": { en: "Your bKash number", bn: "আপনার বিকাশ নম্বর" },
  "classes.senderPlaceholder": {
    en: "01XXXXXXXXX — the number you sent from",
    bn: "01XXXXXXXXX — যে নম্বর থেকে পাঠিয়েছেন",
  },
  "classes.trxLabel": { en: "bKash Transaction ID (TrxID)", bn: "বিকাশ ট্রানজ্যাকশন আইডি (TrxID)" },
  "classes.trxPlaceholder": {
    en: "From your bKash payment message",
    bn: "আপনার বিকাশ পেমেন্ট মেসেজ থেকে",
  },
  "classes.errSender": {
    en: "Enter your 11-digit bKash number, for example 017XXXXXXXX.",
    bn: "আপনার ১১ সংখ্যার বিকাশ নম্বর দিন, যেমন 017XXXXXXXX।",
  },
  "classes.errTrx": {
    en: "Enter your bKash Transaction ID (TrxID) from the payment message.",
    bn: "পেমেন্ট মেসেজ থেকে আপনার বিকাশ ট্রানজ্যাকশন আইডি (TrxID) দিন।",
  },
  "classes.payNotSetup": {
    en: "Class payments are not set up yet. Please try again soon — your money is safe, nothing was recorded.",
    bn: "ক্লাস পেমেন্ট এখনও সেট আপ হয়নি। একটু পরে আবার চেষ্টা করুন — আপনার টাকা নিরাপদ, কিছুই রেকর্ড হয়নি।",
  },
  "classes.submitting": { en: "Submitting…", bn: "জমা দেওয়া হচ্ছে…" },
  "classes.submitPayment": { en: "Submit payment", bn: "পেমেন্ট জমা দিন" },
  "classes.ownerChecks": {
    en: "The owner checks every payment by hand. The class unlocks after approval.",
    bn: "মালিক প্রতিটি পেমেন্ট নিজ হাতে যাচাই করেন। অনুমোদনের পর ক্লাসটি খুলে যাবে।",
  },
};
