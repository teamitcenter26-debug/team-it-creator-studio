import type { Dict } from "./types";

/** Dictionary for the dashboard area — filled in by the language build (owner, 2026-12-08). */
export const dashboard: Dict = {
  // ---- Dashboard page ----
  "dash.eyebrow": { en: "Dashboard", bn: "ড্যাশবোর্ড" },
  "dash.checkingAccount": { en: "Checking your account…", bn: "আপনার অ্যাকাউন্ট যাচাই করা হচ্ছে…" },
  "dash.lockedTitle": { en: "Your plan is not active", bn: "আপনার প্ল্যানটি সক্রিয় নয়" },
  "dash.lockedDesc": {
    en: "You are signed in, but you do not have an active plan — so you cannot enter yet.",
    bn: "আপনি সাইন ইন করেছেন, কিন্তু আপনার কোনো সক্রিয় প্ল্যান নেই — তাই এখনও ঢুকতে পারবেন না।",
  },
  "dash.signedInAsBefore": { en: "Signed in as ", bn: "" },
  "dash.signedInAsAfter": { en: ".", bn: " হিসেবে সাইন ইন করেছেন।" },
  "dash.buyPlanUnlock": {
    en: "Buy a plan to unlock your dashboard and the contributor tools.",
    bn: "ড্যাশবোর্ড ও কন্ট্রিবিউটর টুলগুলো আনলক করতে একটি প্ল্যান কিনুন।",
  },
  "dash.bookFreePlan": {
    en: "Or book the Contributor Free Plan (৳0) — no payment needed:",
    bn: "অথবা Contributor Free Plan (৳0) বুক করুন — কোনো পেমেন্ট লাগবে না:",
  },
  "dash.seePlans": { en: "see plans →", bn: "প্ল্যানগুলো দেখুন →" },
  "dash.planNotActiveYet": {
    en: "Your plan is not active yet — buy a plan to unlock the panel.",
    bn: "আপনার প্ল্যানটি এখনও সক্রিয় হয়নি — প্যানেল আনলক করতে একটি প্ল্যান কিনুন।",
  },
  "dash.logout": { en: "Log out", bn: "লগ আউট" },
  "dash.welcome": { en: "Welcome", bn: "স্বাগতম" },
  "dash.welcomeName": { en: "Welcome, {name}", bn: "স্বাগতম, {name}" },
  "dash.welcomeDesc": {
    en: "Signed in as {email}. Your plan is active — {plan}.",
    bn: "{email} হিসেবে সাইন ইন করেছেন। আপনার প্ল্যানটি সক্রিয় — {plan}।",
  },
  "dash.planLabel": { en: "Plan: {plan}", bn: "প্ল্যান: {plan}" },
  "dash.todayMetadata": { en: "Today: {used} / 50 metadata generations", bn: "আজ: {used} / 50 মেটাডেটা জেনারেশন" },
  "dash.freeUpscalesToday": { en: "Free upscales used today: {used} / 50", bn: "আজ ফ্রি আপস্কেল ব্যবহার হয়েছে: {used} / 50" },
  "dash.videoPaidOnly": { en: "Video Studio — paid plans only", bn: "Video Studio — শুধু পেইড প্ল্যানে" },
  "dash.unlimitedVideos": { en: "Unlimited videos", bn: "আনলিমিটেড ভিডিও" },
  "dash.paidUntil": { en: "Paid until {date}", bn: "{date} পর্যন্ত পেইড" },
  "dash.planDaysLeft": { en: "{days} days left", bn: "{days} দিন বাকি" },
  "dash.planDayLeft": { en: "{days} day left", bn: "{days} দিন বাকি" },
  "dash.planHoursLeft": { en: "{hours} hours left", bn: "{hours} ঘণ্টা বাকি" },
  "dash.planHourLeft": { en: "{hours} hour left", bn: "{hours} ঘণ্টা বাকি" },
  "dash.renewPlan": { en: "Renew your plan →", bn: "আপনার প্ল্যানটি রিনিউ করুন →" },
  "dash.planExpired": {
    en: "Your {plan} plan expired on {date} — you are on the Free Plan now.",
    bn: "আপনার {plan} প্ল্যানটি {date} তারিখে মেয়াদ শেষ হয়েছে — আপনি এখন Free Plan-এ আছেন।",
  },
  "dash.upgradePaid": { en: "Upgrade to a paid plan →", bn: "পেইড প্ল্যানে আপগ্রেড করুন →" },
  "dash.activePlan": { en: "Active plan", bn: "সক্রিয় প্ল্যান" },

  // ---- Paid classes ----
  "dash.paidClassesTitle": { en: "Paid Classes", bn: "পেইড ক্লাস" },
  "dash.paidClassesDesc": {
    en: "Video classes from Team IT Center. Pay with bKash on the class page — the class unlocks here after the owner approves your payment.",
    bn: "Team IT Center-এর ভিডিও ক্লাস। ক্লাসের পেজে bKash দিয়ে পেমেন্ট করুন — মালিক আপনার পেমেন্ট অনুমোদন করলে ক্লাসটি এখানে আনলক হবে।",
  },
  "dash.classVideo": { en: "{count} video", bn: "{count}টি ভিডিও" },
  "dash.classVideos": { en: "{count} videos", bn: "{count}টি ভিডিও" },
  "dash.unlocked": { en: "Unlocked ✓", bn: "আনলক ✓" },
  "dash.paymentPending": { en: "Payment pending", bn: "পেমেন্ট অপেক্ষমাণ" },
  "dash.lockedBadge": { en: "🔒 Locked", bn: "🔒 লক করা" },
  "dash.watch": { en: "Watch →", bn: "দেখুন →" },
  "dash.viewClass": { en: "View class →", bn: "ক্লাসটি দেখুন →" },

  // ---- Set password ----
  "dash.setPasswordTitle": { en: "Set a password", bn: "পাসওয়ার্ড সেট করুন" },
  "dash.setPasswordDesc": {
    en: "Set a password for your account{email} so you can log in with your email and password later — even if you signed up with Google. If your account already has a password, this changes it.",
    bn: "আপনার অ্যাকাউন্টের{email} জন্য একটি পাসওয়ার্ড সেট করুন, যাতে পরে ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করতে পারেন — Google দিয়ে সাইন আপ করলেও। অ্যাকাউন্টে ইতিমধ্যে পাসওয়ার্ড থাকলে এটি পরিবর্তন হয়ে যাবে।",
  },
  "dash.passwordTooShort": { en: "Password must be at least 6 characters.", bn: "পাসওয়ার্ড কমপক্ষে 6 অক্ষরের হতে হবে।" },
  "dash.passwordsMismatch": { en: "The two passwords do not match.", bn: "দুটি পাসওয়ার্ড মিলছে না।" },
  "dash.passwordSetupPending": {
    en: "Password setup is still in progress — please try again very soon.",
    bn: "পাসওয়ার্ড সেটআপ এখনও চলছে — একটু পর আবার চেষ্টা করুন।",
  },
  "dash.passwordSaved": { en: "Password saved ✓", bn: "পাসওয়ার্ড সংরক্ষিত হয়েছে ✓" },
  "dash.passwordSavedDesc": {
    en: "Your password is set. Next time, log in with your email and this password — or keep using Google, both work.",
    bn: "আপনার পাসওয়ার্ড সেট হয়েছে। পরের বার ইমেইল ও এই পাসওয়ার্ড দিয়ে লগইন করুন — অথবা Google দিয়েই চালিয়ে যান, দুটোই চলবে।",
  },
  "dash.setDifferentPassword": { en: "Set a different password", bn: "অন্য পাসওয়ার্ড সেট করুন" },
  "dash.newPassword": { en: "New password", bn: "নতুন পাসওয়ার্ড" },
  "dash.newPasswordPlaceholder": { en: "At least 6 characters", bn: "কমপক্ষে 6 অক্ষর" },
  "dash.confirmNewPassword": { en: "Confirm new password", bn: "নতুন পাসওয়ার্ড নিশ্চিত করুন" },
  "dash.confirmPasswordPlaceholder": { en: "Repeat the new password", bn: "নতুন পাসওয়ার্ডটি আবার লিখুন" },
  "dash.saving": { en: "Saving…", bn: "সংরক্ষণ করা হচ্ছে…" },
  "dash.setPasswordBtn": { en: "Set password", bn: "পাসওয়ার্ড সেট করুন" },

  // ---- Referral section ----
  "dash.referralTitle": { en: "My Referral Link", bn: "আমার রেফারেল লিংক" },
  "dash.referralIntro": {
    en: "Share your link — when someone signs up through it, they are counted as your referral.",
    bn: "আপনার লিংকটি শেয়ার করুন — কেউ আপনার লিংকের মাধ্যমে সাইন আপ করলে তিনি আপনার রেফারেল হিসেবে গণনা হবেন।",
  },
  "dash.referralSuspended": {
    en: "Your referral benefits are suspended — your referral link is hidden and new referrals earn no commission. Commissions you already earned are unaffected. Please contact the admin if you think this is a mistake.",
    bn: "আপনার রেফারেল সুবিধা স্থগিত করা হয়েছে — আপনার রেফারেল লিংক লুকানো আছে এবং নতুন রেফারেলে কোনো কমিশন মিলবে না। আপনি ইতিমধ্যে যে কমিশন পেয়েছেন তা অপরিবর্তিত থাকবে। ভুল মনে হলে অ্যাডমিনের সঙ্গে যোগাযোগ করুন।",
  },
  "dash.referralNotReady": {
    en: "Referral codes activate after the database update — your referral link will appear here then.",
    bn: "ডাটাবেজ আপডেটের পর রেফারেল কোড সক্রিয় হবে — তখন আপনার রেফারেল লিংক এখানে দেখা যাবে।",
  },
  "dash.yourReferralCodeBefore": { en: "Your referral code: ", bn: "আপনার রেফারেল কোড: " },
  "dash.referralLinkLabel": { en: "Your referral link", bn: "আপনার রেফারেল লিংক" },
  "dash.copy": { en: "Copy", bn: "কপি" },
  "dash.copied": { en: "Copied ✓", bn: "কপি হয়েছে ✓" },
  "dash.share": { en: "Share", bn: "শেয়ার" },
  "dash.linkCopiedShare": { en: "Link copied — paste it anywhere ✓", bn: "লিংক কপি হয়েছে — যেকোনো জায়গায় পেস্ট করুন ✓" },
  "dash.referralEarnings": { en: "Referral Earnings", bn: "রেফারেল আয়" },
  "dash.referralEarningsDesc": {
    en: "You earn 20% of each referred customer's first approved payment. All amounts are in taka (৳).",
    bn: "আপনার রেফার করা প্রত্যেক কাস্টমারের প্রথম অনুমোদিত পেমেন্টের 20% আপনি পাবেন। সব অঙ্ক টাকায় (৳)।",
  },
  "dash.statClicks": { en: "Total Referral Clicks", bn: "মোট রেফারেল ক্লিক" },
  "dash.statRegistered": { en: "Total Registered Referrals", bn: "মোট রেজিস্টার্ড রেফারেল" },
  "dash.statPaid": { en: "Successful Paid Referrals", bn: "সফল পেইড রেফারেল" },
  "dash.statEarned": { en: "Total Commission Earned", bn: "মোট কমিশন আয়" },
  "dash.statPending": { en: "Pending Commission", bn: "অপেক্ষমাণ কমিশন" },
  "dash.statAvailable": { en: "Available Balance", bn: "উপলভ্য ব্যালেন্স" },
  "dash.statWithdrawn": { en: "Total Withdrawn", bn: "মোট উত্তোলন" },
  "dash.noReferralsYet": { en: "No referrals yet.", bn: "এখনও কোনো রেফারেল নেই।" },
  "dash.referralCountsPending": {
    en: "Referral counts will appear here once the database update is live.",
    bn: "ডাটাবেজ আপডেট লাইভ হলে রেফারেল সংখ্যা এখানে দেখা যাবে।",
  },
  "dash.earningsPending": {
    en: "Earnings will appear here once the database update is live.",
    bn: "ডাটাবেজ আপডেট লাইভ হলে আয় এখানে দেখা যাবে।",
  },
  "dash.commissionHistory": { en: "Commission History", bn: "কমিশনের ইতিহাস" },
  "dash.commissionHistoryPending": {
    en: "Commission history will appear here once the database update is live.",
    bn: "ডাটাবেজ আপডেট লাইভ হলে কমিশনের ইতিহাস এখানে দেখা যাবে।",
  },
  "dash.noCommissionsYet": { en: "No commissions yet", bn: "এখনও কোনো কমিশন নেই" },
  "dash.showingCommissions": {
    en: "Showing the latest {shown} of {total} commissions.",
    bn: "মোট {total}টি কমিশনের মধ্যে সর্বশেষ {shown}টি দেখানো হচ্ছে।",
  },
  "dash.withdrawalHistory": { en: "Withdrawal History", bn: "উত্তোলনের ইতিহাস" },
  "dash.withdrawalHistoryPending": {
    en: "Withdrawal history will appear here once the database update is live.",
    bn: "ডাটাবেজ আপডেট লাইভ হলে উত্তোলনের ইতিহাস এখানে দেখা যাবে।",
  },
  "dash.noWithdrawalsYet": { en: "No withdrawal requests yet", bn: "এখনও কোনো উত্তোলনের অনুরোধ নেই" },
  "dash.showingWithdrawals": {
    en: "Showing the latest {shown} of {total} withdrawal requests.",
    bn: "মোট {total}টি উত্তোলনের অনুরোধের মধ্যে সর্বশেষ {shown}টি দেখানো হচ্ছে।",
  },
  "dash.customer": { en: "Customer", bn: "কাস্টমার" },
  "dash.statusAvailable": { en: "Available", bn: "উপলভ্য" },
  "dash.statusPaid": { en: "Paid", bn: "পরিশোধিত" },
  "dash.statusApproved": { en: "Approved", bn: "অনুমোদিত" },
  "dash.statusPending": { en: "Pending", bn: "অপেক্ষমাণ" },
  "dash.statusPayable": { en: "Payable", bn: "প্রদেয়" },
  "dash.statusRejected": { en: "Rejected", bn: "প্রত্যাখ্যাত" },
  "dash.statusReversed": { en: "Reversed", bn: "বাতিল" },
  "dash.requestWithdrawal": { en: "Request a Withdrawal", bn: "উত্তোলনের অনুরোধ করুন" },
  "dash.withdrawalIntroBefore": { en: "Available Balance: ", bn: "উপলভ্য ব্যালেন্স: " },
  "dash.withdrawalIntroAfter": {
    en: " · Minimum withdrawal: ৳{min}. Requests are reviewed by the admin and paid manually to your bKash number.",
    bn: " · সর্বনিম্ন উত্তোলন: ৳{min}। অনুরোধগুলো অ্যাডমিন যাচাই করেন এবং আপনার bKash নম্বরে ম্যানুয়ালি পেমেন্ট করা হয়।",
  },
  "dash.bkashNumber": { en: "bKash number", bn: "bKash নম্বর" },
  "dash.save": { en: "Save", bn: "সংরক্ষণ করুন" },
  "dash.cancel": { en: "Cancel", bn: "বাতিল" },
  "dash.edit": { en: "Edit", bn: "এডিট" },
  "dash.saveBkash": { en: "Save bKash number", bn: "bKash নম্বর সংরক্ষণ করুন" },
  "dash.bkashInvalid": {
    en: "Enter your 11-digit bKash number, for example 017XXXXXXXX.",
    bn: "আপনার 11 সংখ্যার bKash নম্বর লিখুন, যেমন 017XXXXXXXX।",
  },
  "dash.couldNotConnect": { en: "Could not connect. Please try again.", bn: "সংযোগ করা যায়নি। আবার চেষ্টা করুন।" },
  "dash.bkashUpdated": {
    en: "Your bKash number was updated. The admin will verify it before payment.",
    bn: "আপনার bKash নম্বর আপডেট হয়েছে। পেমেন্টের আগে অ্যাডমিন এটি যাচাই করবেন।",
  },
  "dash.addBkashFirst": { en: "Add your bKash number first.", bn: "আগে আপনার bKash নম্বর যোগ করুন।" },
  "dash.bkashInvalidSaved": {
    en: "Your saved bKash number is not valid. Please update it.",
    bn: "আপনার সংরক্ষিত bKash নম্বরটি সঠিক নয়। আপডেট করুন।",
  },
  "dash.minWithdrawal": { en: "The minimum withdrawal is ৳{min}.", bn: "সর্বনিম্ন উত্তোলন ৳{min}।" },
  "dash.balanceUnknown": {
    en: "Your available balance is not known yet — please wait for the earnings to load and try again.",
    bn: "আপনার উপলভ্য ব্যালেন্স এখনও জানা যায়নি — আয় লোড হওয়া পর্যন্ত অপেক্ষা করুন, তারপর আবার চেষ্টা করুন।",
  },
  "dash.balanceBelowMin": {
    en: "Your available balance (৳{balance}) is below the minimum withdrawal of ৳{min}.",
    bn: "আপনার উপলভ্য ব্যালেন্স (৳{balance}) সর্বনিম্ন উত্তোলন ৳{min}-এর চেয়ে কম।",
  },
  "dash.amountOverBalance": { en: "The amount is more than your available balance.", bn: "অঙ্কটি আপনার উপলভ্য ব্যালেন্সের চেয়ে বেশি।" },
  "dash.balanceCheckFailed": {
    en: "Could not check your balance just now. Please try again.",
    bn: "এই মুহূর্তে আপনার ব্যালেন্স যাচাই করা যায়নি। আবার চেষ্টা করুন।",
  },
  "dash.balanceChanged": {
    en: "Your available balance changed — the amount is now more than your available balance.",
    bn: "আপনার উপলভ্য ব্যালেন্স বদলে গেছে — অঙ্কটি এখন আপনার উপলভ্য ব্যালেন্সের চেয়ে বেশি।",
  },
  "dash.withdrawalSubmitFailed": {
    en: "Could not submit the withdrawal request. Please try again.",
    bn: "উত্তোলনের অনুরোধ জমা দেওয়া যায়নি। আবার চেষ্টা করুন।",
  },
  "dash.withdrawalSubmitted": {
    en: "Withdrawal request submitted for ৳{amount}. It is now Pending — the admin will review it.",
    bn: "৳{amount}-এর উত্তোলনের অনুরোধ জমা দেওয়া হয়েছে। এটি এখন Pending আছে — অ্যাডমিন যাচাই করবেন।",
  },
  "dash.amountLabel": { en: "Amount (৳)", bn: "পরিমাণ (৳)" },
  "dash.amountPlaceholder": { en: "Minimum ৳{min}", bn: "সর্বনিম্ন ৳{min}" },
  "dash.submitting": { en: "Submitting…", bn: "জমা দেওয়া হচ্ছে…" },
  "dash.submitWithdrawal": { en: "Submit Withdrawal Request", bn: "উত্তোলনের অনুরোধ জমা দিন" },
  "dash.balanceBelowMinNote": {
    en: "Your available balance is below the minimum withdrawal of ৳{min}.",
    bn: "আপনার উপলভ্য ব্যালেন্স সর্বনিম্ন উত্তোলন ৳{min}-এর চেয়ে কম।",
  },
  "dash.balancePendingNote": {
    en: "Your available balance will appear here once the database update is live.",
    bn: "ডাটাবেজ আপডেট লাইভ হলে আপনার উপলভ্য ব্যালেন্স এখানে দেখা যাবে।",
  },

  // ---- Referral leaderboard ----
  "dash.topReferrers": { en: "Top Referrers", bn: "সেরা রেফারারগণ" },
  "dash.topReferrersDesc": {
    en: "Ranked by successful paid referrals — referees whose first payment was approved.",
    bn: "সফল পেইড রেফারেল অনুযায়ী সাজানো — যাদের প্রথম পেমেন্ট অনুমোদিত হয়েছে।",
  },
  "dash.leaderboardPending": {
    en: "The leaderboard will appear here once the database update is live.",
    bn: "ডাটাবেজ আপডেট লাইভ হলে লিডারবোর্ড এখানে দেখা যাবে।",
  },
  "dash.myPaidReferrals": { en: "Your successful paid referrals:", bn: "আপনার সফল পেইড রেফারেল:" },
  "dash.leaderboardAdminOnly": {
    en: "The full leaderboard is visible to the admin only — referral earnings are private, so each contributor can see only their own referrals.",
    bn: "সম্পূর্ণ লিডারবোর্ড শুধু অ্যাডমিন দেখতে পারেন — রেফারেল আয় ব্যক্তিগত, তাই প্রত্যেক কন্ট্রিবিউটর শুধু নিজের রেফারেলই দেখতে পারেন।",
  },
  "dash.loadingLeaderboard": { en: "Loading the leaderboard…", bn: "লিডারবোর্ড লোড হচ্ছে…" },
  "dash.noPaidReferrals": { en: "No successful paid referrals yet.", bn: "এখনও কোনো সফল পেইড রেফারেল নেই।" },
  "dash.youBadge": { en: "You", bn: "আপনি" },
  "dash.referrerLabel": { en: "Referrer {code}", bn: "রেফারার {code}" },
  "dash.referralSingular": { en: "referral", bn: "রেফারেল" },
  "dash.referralPlural": { en: "referrals", bn: "রেফারেল" },

  // ---- Master Prompt / All Niche PDF boxes ----
  "dash.noMasterPdfs": {
    en: "No master prompt PDFs yet — the owner will add them here.",
    bn: "এখনও কোনো Master Prompt PDF নেই — মালিক এখানে যোগ করবেন।",
  },
  "dash.noNichePdfs": {
    en: "No niche PDFs yet — the owner will add them here.",
    bn: "এখনও কোনো Niche PDF নেই — মালিক এখানে যোগ করবেন।",
  },
  "dash.download": { en: "Download", bn: "ডাউনলোড" },
  "dash.preparing": { en: "Preparing…", bn: "প্রস্তুত হচ্ছে…" },
  "dash.pdfDownloadFailed": {
    en: "This PDF could not be downloaded right now — please try again.",
    bn: "এই PDFটি এখন ডাউনলোড করা যাচ্ছে না — আবার চেষ্টা করুন।",
  },
  "dash.nichePdfOneOpen": { en: "1 PDF from the owner — click to open.", bn: "মালিকের 1টি PDF — খুলতে ক্লিক করুন।" },
  "dash.nichePdfManyOpen": { en: "{count} PDFs from the owner — click to open.", bn: "মালিকের {count}টি PDF — খুলতে ক্লিক করুন।" },
  "dash.nichePdfOneClose": { en: "1 PDF from the owner — click to close.", bn: "মালিকের 1টি PDF — বন্ধ করতে ক্লিক করুন।" },
  "dash.nichePdfManyClose": { en: "{count} PDFs from the owner — click to close.", bn: "মালিকের {count}টি PDF — বন্ধ করতে ক্লিক করুন।" },

  // ---- Desktop app download card ----
  "dash.downloadAppTitle": { en: "Download the desktop app", bn: "ডেস্কটপ অ্যাপটি ডাউনলোড করুন" },
  "dash.downloadAppDesc": {
    en: "Version 1.1.0 for Windows 10 and 11 (64-bit). About 146 MB. Once the download opens, install it, then log in with the same email and password you use on this website — an active plan is required.",
    bn: "Windows 10 ও 11 (64-bit)-এর জন্য Version 1.1.0। প্রায় 146 MB। ডাউনলোড শুরু হলে ইনস্টল করুন, তারপর এই ওয়েবসাইটে যে ইমেইল ও পাসওয়ার্ড ব্যবহার করেন তা দিয়ে লগইন করুন — সক্রিয় প্ল্যান থাকা আবশ্যক।",
  },
  "dash.downloadAppSystem": {
    en: "System: Windows 10 or 11, 8 GB RAM or more, SSD recommended.",
    bn: "সিস্টেম: Windows 10 বা 11, 8 GB RAM বা তার বেশি, SSD ব্যবহারের পরামর্শ দেওয়া হয়।",
  },
  "dash.downloadWindows": { en: "Download for Windows", bn: "Windows-এর জন্য ডাউনলোড করুন" },
  "dash.stepDownloadInstall": { en: "1. Download & install", bn: "1. ডাউনলোড ও ইনস্টল করুন" },
  "dash.stepDownloadInstallDesc": {
    en: "When the download opens, run the installer and follow the steps. It adds a Start menu and desktop shortcut.",
    bn: "ডাউনলোড শুরু হলে ইনস্টলার চালান এবং ধাপগুলো অনুসরণ করুন। এটি Start মেনু ও ডেস্কটপ শর্টকাট যোগ করে।",
  },
  "dash.stepLogin": { en: "2. Log in", bn: "2. লগইন করুন" },
  "dash.stepLoginDesc": {
    en: "Sign in inside the app with your website email and password. Only accounts with an active plan can use it — buy a plan first if you have not.",
    bn: "অ্যাপের ভেতরে আপনার ওয়েবসাইটের ইমেইল ও পাসওয়ার্ড দিয়ে সাইন ইন করুন। শুধুমাত্র সক্রিয় প্ল্যান আছে এমন অ্যাকাউন্টই এটি ব্যবহার করতে পারবে — না থাকলে আগে একটি প্ল্যান কিনুন।",
  },
  "dash.stepUpscale": { en: "3. Upscale", bn: "3. আপস্কেল করুন" },
  "dash.stepUpscaleDesc": {
    en: "Drop in your images, pick a scale up to 16×, press Start Enhancement. Finished files save automatically into your output folder.",
    bn: "আপনার ছবিগুলো দিন, 16× পর্যন্ত স্কেল বেছে নিন, Start Enhancement চাপুন। সম্পূর্ণ ফাইলগুলো আপনার আউটপুট ফোল্ডারে স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।",
  },

  // ---- Panel workspace ----
  "dash.dragPanel": { en: "Drag to move the {title} panel", bn: "{title} প্যানেলটি সরাতে টেনে নিন" },
  "dash.dragPanelTitle": { en: "Drag to move this panel", bn: "এই প্যানেলটি সরাতে টানুন" },
  "dash.moveLeft": { en: "Move {title} left", bn: "{title} বামে সরান" },
  "dash.moveRight": { en: "Move {title} right", bn: "{title} ডানে সরান" },
  "dash.movePanelLeft": { en: "Move panel left", bn: "প্যানেল বামে সরান" },
  "dash.movePanelRight": { en: "Move panel right", bn: "প্যানেল ডানে সরান" },
  "dash.panelFallback": { en: "Panel {n}", bn: "প্যানেল {n}" },

  // ---- API key settings ----
  "dash.apiKeysTitle": { en: "API Key Settings — your own keys", bn: "API Key সেটিংস — আপনার নিজের কী" },
  "dash.apiKeysSubtitle": {
    en: "One Gemini key powers every tool. Each contributor uses only their own key — the owner's key is never shared.",
    bn: "একটাই Gemini কী সব টুল চালায়। প্রত্যেক কন্ট্রিবিউটর শুধু নিজের কী ব্যবহার করেন — মালিকের কী কখনও শেয়ার করা হয় না।",
  },
  "dash.apiKeysOpenTitle": { en: "Click to open the API key box", bn: "API Key বাক্সটি খুলতে ক্লিক করুন" },
  "dash.apiKeysCloseTitle": { en: "Click to close the API key box", bn: "API Key বাক্সটি বন্ধ করতে ক্লিক করুন" },
  "dash.apiKeysStoredNote": {
    en: "Stored in this browser only — not encrypted. Encrypted server storage is coming after the next approval (Gate 2); until then your keys live only in this browser.",
    bn: "শুধু এই ব্রাউজারেই সংরক্ষিত — এনক্রিপ্ট করা নয়। পরবর্তী অনুমোদনের (Gate 2) পর এনক্রিপ্ট করা সার্ভার স্টোরেজ আসবে; ততদিন আপনার কী শুধু এই ব্রাউজারেই থাকবে।",
  },
  "dash.migrateTitle": { en: "Move your keys to encrypted storage — coming soon", bn: "আপনার কীগুলো এনক্রিপ্ট করা স্টোরেজে সরান — শীঘ্রই আসছে" },
  "dash.migrateDesc": {
    en: "Your keys are stored in this browser only right now. When encrypted server storage is ready, you will be able to test each key, move it to the encrypted store, and delete the browser copy here.",
    bn: "আপনার কীগুলো এখন শুধু এই ব্রাউজারেই সংরক্ষিত আছে। এনক্রিপ্ট করা সার্ভার স্টোরেজ প্রস্তুত হলে আপনি প্রতিটি কী পরীক্ষা করতে পারবেন, এনক্রিপ্ট করা স্টোরেজে সরাতে পারবেন এবং এখান থেকে ব্রাউজারের কপিটি মুছে ফেলতে পারবেন।",
  },
  "dash.migrateBtn": { en: "Migrate to encrypted storage (pending Gate 2)", bn: "এনক্রিপ্ট করা স্টোরেজে সরান (Gate 2 অপেক্ষমাণ)" },
  "dash.migrateBtnTitle": { en: "Pending Gate 2 — encrypted server storage (A9/A18)", bn: "Gate 2 অপেক্ষমাণ — এনক্রিপ্ট করা সার্ভার স্টোরেজ (A9/A18)" },
  "dash.dismiss": { en: "Dismiss", bn: "বন্ধ করুন" },
  "dash.keyConnected": { en: "Connected ✓", bn: "সংযুক্ত ✓" },
  "dash.keyFailed": { en: "Failed", bn: "ব্যর্থ" },
  "dash.keyNotTested": { en: "Not tested", bn: "পরীক্ষা করা হয়নি" },
  "dash.maskedKeyTitle": { en: "Masked key — only the last 4 characters are shown", bn: "মাস্ক করা কী — শুধু শেষ 4টি অক্ষর দেখানো হচ্ছে" },
  "dash.lastTested": { en: "Last tested {date}", bn: "সর্বশেষ পরীক্ষা: {date}" },
  "dash.noteGemini": {
    en: "Gemini keys are free from Google AI Studio. Add a second key so generation can switch keys if one hits its quota.",
    bn: "Gemini কী Google AI Studio থেকে ফ্রিতে পাওয়া যায়। একটি দ্বিতীয় কী যোগ করুন, যাতে কোনো কী কোটা শেষ হলে জেনারেশন অন্য কীতে যেতে পারে।",
  },
  "dash.makeActiveTitle": { en: "Click to make this key Active", bn: "এই কীটি Active করতে ক্লিক করুন" },
  "dash.activeBadge": { en: "✓ Active", bn: "✓ সক্রিয়" },
  "dash.removeKey": { en: "Remove", bn: "মুছুন" },
  "dash.removeKeyAria": { en: "Remove this {provider} key", bn: "এই {provider} কীটি মুছুন" },
  "dash.removeKeyTitle": { en: "Remove key", bn: "কী মুছুন" },
  "dash.noKeySaved": { en: "No {provider} key saved yet.", bn: "এখনও কোনো {provider} কী সংরক্ষিত হয়নি।" },
  "dash.keyPlaceholderGemini": { en: "AIza… or AQ.… — paste a Gemini API key", bn: "AIza… বা AQ.… — একটি Gemini API key পেস্ট করুন" },
  "dash.addKeyAria": { en: "Add a {provider} API key", bn: "{provider} API key যোগ করুন" },
  "dash.updateKey": { en: "Update key", bn: "কী আপডেট করুন" },
  "dash.saveKey": { en: "Save key", bn: "কী সংরক্ষণ করুন" },
  "dash.testConnection": { en: "Test Connection", bn: "সংযোগ পরীক্ষা করুন" },
  "dash.testing": { en: "Testing…", bn: "পরীক্ষা করা হচ্ছে…" },
  "dash.noKeyYet": { en: "No key saved yet — paste one above first.", bn: "এখনও কোনো কী সংরক্ষিত হয়নি — আগে উপরে একটি কী পেস্ট করুন।" },
  "dash.testUnreachable": { en: "The test could not reach the provider. Try again.", bn: "পরীক্ষাটি প্রোভাইডারের কাছে পৌঁছাতে পারেনি। আবার চেষ্টা করুন।" },
  "dash.lastTestFailed": { en: "Last test failed: {error}", bn: "সর্বশেষ পরীক্ষা ব্যর্থ হয়েছে: {error}" },
  "dash.dontStore": {
    en: "Don't store my {provider} key — keep it for this session only",
    bn: "আমার {provider} কীটি সংরক্ষণ করবেন না — শুধু এই সেশনের জন্য রাখুন",
  },
  "dash.getKeyGemini": { en: "Get a free Gemini key — Google AI Studio", bn: "ফ্রি Gemini কী নিন — Google AI Studio" },
  "dash.usageGemini": { en: "Usage & quotas — Google Cloud Console", bn: "ব্যবহার ও কোটা — Google Cloud Console" },
  "dash.importKeys": { en: "⭳ Import keys from .txt file", bn: "⭳ .txt ফাইল থেকে কী ইমপোর্ট করুন" },
  "dash.importKeysAria": { en: "Import Gemini API keys from a .txt file", bn: ".txt ফাইল থেকে Gemini API key ইমপোর্ট করুন" },
  "dash.importNote": {
    en: "One key per line. The file is read in this browser only and never uploaded. Keys already saved are skipped.",
    bn: "প্রতি লাইনে একটি কী। ফাইলটি শুধু এই ব্রাউজারেই পড়া হয়, কখনও আপলোড হয় না। ইতিমধ্যে সংরক্ষিত কীগুলো বাদ দেওয়া হয়।",
  },
  "dash.importAddedOne": { en: "Added 1 key ✓", bn: "1টি কী যোগ হয়েছে ✓" },
  "dash.importAddedMany": { en: "Added {count} keys ✓", bn: "{count}টি কী যোগ হয়েছে ✓" },
  "dash.importNone": { en: "No new keys added.", bn: "কোনো নতুন কী যোগ হয়নি।" },
  "dash.importDuplicateOne": { en: "1 duplicate skipped.", bn: "1টি ডুপ্লিকেট বাদ দেওয়া হয়েছে।" },
  "dash.importDuplicates": { en: "{count} duplicates skipped.", bn: "{count}টি ডুপ্লিকেট বাদ দেওয়া হয়েছে।" },
  "dash.importInvalidOne": { en: "1 invalid line ignored.", bn: "1টি ভুল লাইন উপেক্ষা করা হয়েছে।" },
  "dash.importInvalid": { en: "{count} invalid lines ignored.", bn: "{count}টি ভুল লাইন উপেক্ষা করা হয়েছে।" },
  "dash.importReadFailed": { en: "Could not read that file — try again.", bn: "ফাইলটি পড়া যায়নি — আবার চেষ্টা করুন।" },
  // Visible PanelWorkspace panel titles (integration pass): the titles
  // prop is matched by its English string for hideHeaderFor, so the
  // translation happens here via lookup — callers stay unchanged.
  "dash.panelTitle.scriptLibrary": { en: "Script Library", bn: "স্ক্রিপ্ট লাইব্রেরি" },
  "dash.panelTitle.howToUseScript": { en: "How to use a script", bn: "স্ক্রিপ্ট কীভাবে ব্যবহার করবেন" },
  "dash.panelTitle.promptEngineering": { en: "Prompt Engineering", bn: "প্রম্পট ইঞ্জিনিয়ারিং" },
};
