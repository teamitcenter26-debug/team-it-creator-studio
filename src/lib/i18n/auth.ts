import type { Dict } from "./types";

/**
 * Dictionary for the auth / pay / certificate / admission area
 * (owner, 2026-12-08). Brand names, plan names, URLs, numbers,
 * currency, the bKash number, TrxID and email addresses stay
 * unchanged in both languages.
 */
export const auth: Dict = {
  // ---- Login ----
  "auth.loginEyebrow": { en: "Login", bn: "লগইন" },
  "auth.loginTitle": { en: "Login to your account", bn: "আপনার অ্যাকাউন্টে লগইন করুন" },
  "auth.loginDesc": {
    en: "Login is for contributors with an active plan — a paid plan, or the free Contributor Free Plan (৳0, active on sign-up). If you have no active plan, you cannot enter — buy a plan first, then log in.",
    bn: "লগইন শুধুমাত্র সক্রিয় প্ল্যান আছে এমন কন্ট্রিবিউটরদের জন্য — পেইড প্ল্যান, অথবা ফ্রি Contributor Free Plan (৳0, সাইন আপের সময়ই সক্রিয় হয়)। সক্রিয় প্ল্যান না থাকলে ঢুকতে পারবেন না — আগে একটি প্ল্যান কিনুন, তারপর লগইন করুন।",
  },
  "auth.setupLogin": {
    en: "Accounts are being set up right now. Login will open as soon as setup finishes.",
    bn: "অ্যাকাউন্ট সেটআপ চলছে। সেটআপ শেষ হলেই লগইন চালু হবে।",
  },
  "auth.emailLabel": { en: "Email", bn: "ইমেইল" },
  "auth.passwordLabel": { en: "Password", bn: "পাসওয়ার্ড" },
  "auth.passwordPlaceholder": { en: "Your password", bn: "আপনার পাসওয়ার্ড" },
  "auth.loginSetupNotice": {
    en: "Login setup is still in progress — accounts open very soon. Nothing was submitted.",
    bn: "লগইন সেটআপ এখনো চলছে — অ্যাকাউন্ট খুব শীঘ্রই খুলবে। কিছুই জমা দেওয়া হয়নি।",
  },
  "auth.loginFailed": {
    en: "Could not log in. Check your email and password.",
    bn: "লগইন করা যায়নি। আপনার ইমেইল ও পাসওয়ার্ড যাচাই করুন।",
  },
  // Shown under the login error when Supabase says "Invalid login
  // credentials" (owner, 2026-12-08 — email/password login fix):
  // an account created with "Continue with Google" has NO password
  // in Supabase Auth, so no password can ever match. The hint points
  // to the two ways forward — Google sign-in, or set a password
  // first (Forgot password? / dashboard) and then use it here and
  // in the desktop upscaler. It says "may have been" because the
  // same error also appears for a wrong password — it never claims
  // to know which case this is.
  "auth.noPasswordHintTitle": {
    en: "No password on this account?",
    bn: "এই অ্যাকাউন্টে কি পাসওয়ার্ড সেট করা নেই?",
  },
  "auth.noPasswordHint": {
    en: "If this account was created with “Continue with Google”, it has no password yet — no password will ever match. Sign in with Google below, or set a password first and then use it here and in the desktop upscaler:",
    bn: "এই অ্যাকাউন্টটি “Continue with Google” দিয়ে তৈরি হয়ে থাকলে এতে এখনো কোনো পাসওয়ার্ড নেই — কোনো পাসওয়ার্ডই মিলবে না। নিচে Google দিয়ে সাইন ইন করুন, অথবা আগে পাসওয়ার্ড সেট করে তারপর এখানে ও ডেস্কটপ আপস্কেলারে ব্যবহার করুন:",
  },
  "auth.checkingBusy": { en: "Checking…", bn: "যাচাই করা হচ্ছে…" },
  "auth.loginButton": { en: "Login", bn: "লগইন" },
  "auth.forgotPassword": { en: "Forgot password?", bn: "পাসওয়ার্ড ভুলে গেছেন?" },
  "auth.noPlanYet": { en: "No plan yet?", bn: "এখনো কোনো প্ল্যান নেই?" },
  "auth.seePlans": { en: "See plans →", bn: "প্ল্যান দেখুন →" },
  "auth.orSignup": { en: "— or", bn: "— অথবা" },
  "auth.signupFree": { en: "sign up free", bn: "ফ্রিতে সাইন আপ করুন" },
  "auth.freePlanSuffix": { en: "(Free Plan, ৳0).", bn: "(Free Plan, ৳0)।" },
  "auth.noAccountYet": { en: "No account yet?", bn: "এখনো অ্যাকাউন্ট নেই?" },
  "auth.createAccount": { en: "Create an account →", bn: "অ্যাকাউন্ট তৈরি করুন →" },
  "auth.toolsNeedLogin": {
    en: "The tools need login and an active plan:",
    bn: "টুলগুলো ব্যবহার করতে লগইন ও সক্রিয় প্ল্যান লাগবে:",
  },
  "auth.and": { en: "and", bn: "এবং" },

  // ---- Sign up ----
  "auth.signupEyebrow": { en: "Sign up", bn: "সাইন আপ" },
  "auth.signupTitle": { en: "Create your account", bn: "আপনার অ্যাকাউন্ট তৈরি করুন" },
  "auth.signupDesc": {
    en: "Create your contributor account. The Contributor Free Plan (৳0) is active on your account right away — log in and use the tools within the daily limit of 50 metadata generations a day. No payment needed.",
    bn: "আপনার কন্ট্রিবিউটর অ্যাকাউন্ট তৈরি করুন। Contributor Free Plan (৳0) আপনার অ্যাকাউন্টে সঙ্গে সঙ্গেই সক্রিয় হবে — লগইন করে প্রতিদিন 50টি মেটাডেটা তৈরির সীমার মধ্যে টুলগুলো ব্যবহার করুন। কোনো পেমেন্ট লাগবে না।",
  },
  "auth.setupSignup": {
    en: "Accounts are being set up right now. Sign-up will open as soon as setup finishes.",
    bn: "অ্যাকাউন্ট সেটআপ চলছে। সেটআপ শেষ হলেই সাইন আপ চালু হবে।",
  },
  "auth.signupSetupError": {
    en: "Sign-up setup is still in progress — please try again very soon.",
    bn: "সাইন আপ সেটআপ এখনো চলছে — অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।",
  },
  "auth.passwordTooShort": {
    en: "Password must be at least 6 characters.",
    bn: "পাসওয়ার্ড কমপক্ষে 6 অক্ষরের হতে হবে।",
  },
  "auth.nameLabel": { en: "Your name", bn: "আপনার নাম" },
  "auth.namePlaceholder": { en: "Your full name", bn: "আপনার পুরো নাম" },
  "auth.passwordSignupPlaceholder": { en: "At least 6 characters", bn: "কমপক্ষে 6 অক্ষর" },
  "auth.referralLabel": { en: "Referral code (optional)", bn: "রেফারেল কোড (ঐচ্ছিক)" },
  "auth.referralHelp": {
    en: "If someone shared their referral link with you, their code is filled in here. Leave it blank if you do not have one.",
    bn: "কেউ আপনার সঙ্গে তাদের রেফারেল লিংক শেয়ার করলে, তাদের কোড এখানে বসানো থাকবে। আপনার কাছে কোড না থাকলে ফাঁকা রাখুন।",
  },
  "auth.creatingBusy": { en: "Creating…", bn: "তৈরি করা হচ্ছে…" },
  "auth.createAccountButton": { en: "Create account", bn: "অ্যাকাউন্ট তৈরি করুন" },
  "auth.alreadyHaveAccount": { en: "Already have an account?", bn: "ইতিমধ্যে অ্যাকাউন্ট আছে?" },
  "auth.loginLink": { en: "Log in →", bn: "লগইন করুন →" },
  "auth.accountCreated": { en: "Account created ✓", bn: "অ্যাকাউন্ট তৈরি হয়েছে ✓" },
  "auth.freePlanActiveSuffix": {
    en: " — your Contributor Free Plan is active",
    bn: " — আপনার Contributor Free Plan সক্রিয় আছে",
  },
  "auth.freePlanActiveDesc": {
    en: "Your Free Plan (৳0) is active. Log in and use the tools within the daily limit of 50 metadata generations per day, with CSV export. No payment needed — upgrade to a paid plan any time for unlimited use.",
    bn: "আপনার Free Plan (৳0) সক্রিয় আছে। লগইন করে প্রতিদিন 50টি মেটাডেটা তৈরির সীমার মধ্যে CSV এক্সপোর্টসহ টুলগুলো ব্যবহার করুন। কোনো পেমেন্ট লাগবে না — সীমাহীন ব্যবহারের জন্য যেকোনো সময় পেইড প্ল্যানে আপগ্রেড করুন।",
  },
  "auth.continueButton": { en: "Continue →", bn: "চালিয়ে যান →" },
  "auth.loginAndStart": { en: "Log in and start →", bn: "লগইন করে শুরু করুন →" },
  "auth.wantPaidPlan": { en: "Want a paid plan instead?", bn: "পেইড প্ল্যান নিতে চান?" },
  "auth.planWarning": {
    en: "Your account is created, but the Free Plan could not be activated automatically. Log in — you will be sent to the Pricing page to book the Free Plan (৳0) with one click.",
    bn: "আপনার অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু Free Plan স্বয়ংক্রিয়ভাবে সক্রিয় করা যায়নি। লগইন করুন — এক ক্লিকে Free Plan (৳0) বুক করতে আপনাকে Pricing পেজে পাঠানো হবে।",
  },
  "auth.referralNotFoundPre": {
    en: "Referral code {code} was not found, so no referrer will be recorded — your account will still be created.",
    bn: "রেফারেল কোড {code} পাওয়া যায়নি, তাই কোনো রেফারার রেকর্ড করা হবে না — তবুও আপনার অ্যাকাউন্ট তৈরি হবে।",
  },
  "auth.referralSavePending": {
    en: "Referral attribution could not be saved yet (database update pending) — your account and Free Plan are still active.",
    bn: "রেফারেল তথ্য এখনো সংরক্ষণ করা যায়নি (ডাটাবেস আপডেট বাকি) — আপনার অ্যাকাউন্ট ও Free Plan তবুও সক্রিয় আছে।",
  },
  "auth.referralApplied": {
    en: "Referral code {code} applied — thanks for joining through a referral.",
    bn: "রেফারেল কোড {code} প্রয়োগ হয়েছে — রেফারেলের মাধ্যমে যোগ দেওয়ার জন্য ধন্যবাদ।",
  },
  "auth.referralNotFound": {
    en: "Referral code {code} was not found, so no referrer was recorded — your account and Free Plan are still active.",
    bn: "রেফারেল কোড {code} পাওয়া যায়নি, তাই কোনো রেফারার রেকর্ড করা হয়নি — আপনার অ্যাকাউন্ট ও Free Plan তবুও সক্রিয় আছে।",
  },
  "auth.referralSelf": {
    en: "You cannot use your own referral code — your account and Free Plan are still active.",
    bn: "আপনি নিজের রেফারেল কোড ব্যবহার করতে পারবেন না — আপনার অ্যাকাউন্ট ও Free Plan তবুও সক্রিয় আছে।",
  },
  "auth.referralAlready": {
    en: "This account already has a referrer — your account and Free Plan are still active.",
    bn: "এই অ্যাকাউন্টের ইতিমধ্যে একজন রেফারার আছে — আপনার অ্যাকাউন্ট ও Free Plan তবুও সক্রিয় আছে।",
  },
  "auth.referralSaveFailed": {
    en: "Referral attribution could not be saved — your account and Free Plan are still active.",
    bn: "রেফারেল তথ্য সংরক্ষণ করা যায়নি — আপনার অ্যাকাউন্ট ও Free Plan তবুও সক্রিয় আছে।",
  },

  // ---- Forgot password ----
  "auth.forgotEyebrow": { en: "Forgot password", bn: "পাসওয়ার্ড ভুলে গেছেন" },
  "auth.forgotTitle": { en: "Reset your password", bn: "আপনার পাসওয়ার্ড রিসেট করুন" },
  "auth.forgotDesc": {
    en: "Enter the email of your account and we will send you a link to set a new password.",
    bn: "আপনার অ্যাকাউন্টের ইমেইল দিন, আমরা নতুন পাসওয়ার্ড সেট করার লিংক পাঠিয়ে দেব।",
  },
  "auth.setupForgot": {
    en: "Accounts are being set up right now. Password reset will open as soon as setup finishes.",
    bn: "অ্যাকাউন্ট সেটআপ চলছে। সেটআপ শেষ হলেই পাসওয়ার্ড রিসেট চালু হবে।",
  },
  "auth.forgotSetupError": {
    en: "Password reset setup is still in progress — please try again very soon.",
    bn: "পাসওয়ার্ড রিসেট সেটআপ এখনো চলছে — অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।",
  },
  "auth.checkEmail": { en: "Check your email ✓", bn: "আপনার ইমেইল চেক করুন ✓" },
  "auth.resetLinkSent1": {
    en: "We sent a password reset link to",
    bn: "আমরা পাসওয়ার্ড রিসেট লিংক পাঠিয়েছি এই ঠিকানায়",
  },
  "auth.resetLinkSent2": {
    en: ". Open it to set a new password. If you do not see it, check your spam folder.",
    bn: "। লিংকটি খুলে নতুন পাসওয়ার্ড সেট করুন। না পেলে স্প্যাম ফোল্ডার চেক করুন।",
  },
  "auth.backToLogin": { en: "Back to login →", bn: "লগইনে ফিরে যান →" },
  "auth.sendingBusy": { en: "Sending…", bn: "পাঠানো হচ্ছে…" },
  "auth.sendResetLink": { en: "Send reset link", bn: "রিসেট লিংক পাঠান" },
  "auth.rememberedPassword": { en: "Remembered your password?", bn: "পাসওয়ার্ড মনে পড়েছে?" },

  // ---- Reset password ----
  "auth.resetEyebrow": { en: "Reset password", bn: "পাসওয়ার্ড রিসেট" },
  "auth.resetTitle": { en: "Set a new password", bn: "নতুন পাসওয়ার্ড সেট করুন" },
  "auth.resetDesc": {
    en: "Choose a new password for your account.",
    bn: "আপনার অ্যাকাউন্টের জন্য নতুন পাসওয়ার্ড বেছে নিন।",
  },
  "auth.checkingLink": { en: "Checking your reset link…", bn: "আপনার রিসেট লিংক যাচাই করা হচ্ছে…" },
  "auth.invalidLinkTitle": {
    en: "This reset link is invalid or has expired.",
    bn: "এই রিসেট লিংকটি ভুল বা মেয়াদ শেষ হয়ে গেছে।",
  },
  "auth.invalidLinkDesc": {
    en: "Reset links work once and expire after a while. Request a new one and try again.",
    bn: "রিসেট লিংক একবারই কাজ করে এবং কিছুক্ষণ পর মেয়াদ শেষ হয়ে যায়। নতুন একটি চেয়ে আবার চেষ্টা করুন।",
  },
  "auth.requestNewLink": { en: "Request a new reset link →", bn: "নতুন রিসেট লিংক চান →" },
  "auth.passwordChanged": { en: "Password changed ✓", bn: "পাসওয়ার্ড পরিবর্তন হয়েছে ✓" },
  "auth.passwordChangedDesc": {
    en: "Your new password is set. Log in with it now.",
    bn: "আপনার নতুন পাসওয়ার্ড সেট হয়েছে। এখন এটি দিয়ে লগইন করুন।",
  },
  "auth.resettingFor": {
    en: "Resetting the password for {email}.",
    bn: "{email} অ্যাকাউন্টের পাসওয়ার্ড রিসেট করা হচ্ছে।",
  },
  "auth.recoveryEmailLabel": { en: "Recovery email", bn: "রিকভারি ইমেইল" },
  "auth.recoveryEmailPlaceholder": { en: "Your recovery email", bn: "আপনার রিকভারি ইমেইল" },
  "auth.recoveryEmailHelp": {
    en: "For the owner account, enter the recovery email as a second check.",
    bn: "মালিকের অ্যাকাউন্টের জন্য, দ্বিতীয় যাচাই হিসেবে রিকভারি ইমেইল দিন।",
  },
  "auth.newPasswordLabel": { en: "New password", bn: "নতুন পাসওয়ার্ড" },
  "auth.confirmPasswordLabel": { en: "Confirm new password", bn: "নতুন পাসওয়ার্ড আবার দিন" },
  "auth.confirmPasswordPlaceholder": { en: "Repeat the new password", bn: "নতুন পাসওয়ার্ডটি আবার লিখুন" },
  "auth.passwordsNoMatch": {
    en: "The two passwords do not match.",
    bn: "দুটি পাসওয়ার্ড মিলছে না।",
  },
  "auth.recoveryEmailNoMatch": {
    en: "The recovery email does not match. Check the email and try again.",
    bn: "রিকভারি ইমেইল মিলছে না। ইমেইলটি যাচাই করে আবার চেষ্টা করুন।",
  },
  "auth.savingBusy": { en: "Saving…", bn: "সংরক্ষণ করা হচ্ছে…" },
  "auth.setNewPassword": { en: "Set new password", bn: "নতুন পাসওয়ার্ড সেট করুন" },

  // ---- Google sign-in ----
  "auth.googleSetupError": {
    en: "Login setup is still in progress — please try again very soon.",
    bn: "লগইন সেটআপ এখনো চলছে — অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।",
  },
  "auth.googleFailed": {
    en: "Could not sign in with Google.",
    bn: "Google দিয়ে সাইন ইন করা যায়নি।",
  },
  "auth.or": { en: "or", bn: "অথবা" },
  "auth.continueGoogle": { en: "Continue with Google", bn: "Google দিয়ে চালিয়ে যান" },
  "auth.connectingGoogle": { en: "Connecting…", bn: "সংযোগ করা হচ্ছে…" },
  "auth.oneTapHelp": {
    en: "Already signed in to Google in this browser? Your Google account shows automatically — one click signs you in.",
    bn: "এই ব্রাউজারে ইতিমধ্যে Google-এ সাইন ইন করা আছে? আপনার Google অ্যাকাউন্ট স্বয়ংক্রিয়ভাবে দেখাবে — এক ক্লিকে সাইন ইন হবে।",
  },

  // ---- Password field ----
  "auth.showPassword": { en: "Show", bn: "দেখান" },
  "auth.hidePassword": { en: "Hide", bn: "লুকান" },
  "auth.showPasswordLabel": { en: "Show password", bn: "পাসওয়ার্ড দেখান" },
  "auth.hidePasswordLabel": { en: "Hide password", bn: "পাসওয়ার্ড লুকান" },

  // ---- Free plan button ----
  "auth.freeChecking": { en: "Checking…", bn: "যাচাই করা হচ্ছে…" },
  "auth.continueFree": { en: "Continue with Free", bn: "ফ্রি দিয়ে চালিয়ে যান" },
  "auth.planActiveNamed": { en: "{plan} plan active", bn: "{plan} প্ল্যান সক্রিয় আছে" },
  "auth.planActiveGeneric": { en: "Plan active", bn: "প্ল্যান সক্রিয় আছে" },
  "auth.goToDashboard": { en: "Go to dashboard →", bn: "ড্যাশবোর্ডে যান →" },
  "auth.freeBookError": {
    en: "Could not book the Free Plan — please try again.",
    bn: "Free Plan বুক করা যায়নি — অনুগ্রহ করে আবার চেষ্টা করুন।",
  },
  "auth.bookingBusy": { en: "Booking…", bn: "বুক করা হচ্ছে…" },
  "auth.freeNoPayment": {
    en: "৳0 — no payment needed, active right away.",
    bn: "৳0 — কোনো পেমেন্ট লাগবে না, সঙ্গে সঙ্গে সক্রিয় হবে।",
  },

  // ---- Pay (manual bKash) ----
  "pay.loading": { en: "Loading…", bn: "লোড হচ্ছে…" },
  "pay.chooseEyebrow": { en: "Pay", bn: "পেমেন্ট" },
  "pay.chooseTitle": { en: "Choose a plan first", bn: "আগে একটি প্ল্যান বেছে নিন" },
  "pay.chooseDesc": {
    en: "Pick a plan on the pricing page, then come back here to pay.",
    bn: "প্রাইসিং পেজ থেকে একটি প্ল্যান বেছে নিন, তারপর এখানে এসে পেমেন্ট করুন।",
  },
  "pay.eyebrow": { en: "Pay with bKash", bn: "bKash দিয়ে পেমেন্ট" },
  "pay.title": { en: "Pay for {plan}", bn: "{plan}-এর জন্য পেমেন্ট করুন" },
  "pay.desc": {
    en: "Send BDT {amount} via bKash Send Money, then submit your transaction details below.",
    bn: "bKash Send Money-এর মাধ্যমে BDT {amount} পাঠান, তারপর নিচে আপনার লেনদেনের তথ্য জমা দিন।",
  },
  "pay.discountApplied": {
    en: "{percent}% off with student code {code} — send BDT {due} instead of BDT {full}.",
    bn: "স্টুডেন্ট কোড {code}-এ {percent}% ছাড় — BDT {full}-এর বদলে BDT {due} পাঠান।",
  },
  "pay.codeNotSetup": {
    en: "Student codes are not set up yet — full price applies.",
    bn: "স্টুডেন্ট কোড এখনো সেটআপ হয়নি — পুরো মূল্য প্রযোজ্য।",
  },
  "pay.codeInvalid": {
    en: "That student code is not valid or has already been used — full price applies.",
    bn: "ওই স্টুডেন্ট কোডটি বৈধ নয় বা ইতিমধ্যে ব্যবহার করা হয়েছে — পুরো মূল্য প্রযোজ্য।",
  },
  "pay.examDiscount1": {
    en: "Took the Team IT Center Admission & Scholarship Exam? Admission-exam students get 50% off one paid plan with their student code — enter it in the student-code box on the",
    bn: "Team IT Center ভর্তি ও বৃত্তি পরীক্ষা দিয়েছেন? ভর্তি পরীক্ষার শিক্ষার্থীরা তাদের স্টুডেন্ট কোড দিয়ে একটি পেইড প্ল্যানে 50% ছাড় পান — প্রথমে",
  },
  "pay.pricingPageLink": { en: "pricing page", bn: "প্রাইসিং পেজে" },
  "pay.examDiscount2": {
    en: "first, then come back here to pay the halved amount.",
    bn: "গিয়ে স্টুডেন্ট কোডের বাক্সে কোডটি দিন, তারপর এখানে ফিরে এসে অর্ধেক মূল্য পেমেন্ট করুন।",
  },
  "pay.setupInProgress": {
    en: "Payment setup is still in progress — please try again very soon.",
    bn: "পেমেন্ট সেটআপ এখনো চলছে — অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।",
  },
  "pay.submittedTitle": { en: "Payment submitted ✓", bn: "পেমেন্ট জমা হয়েছে ✓" },
  "pay.submittedDesc": {
    en: "We received your {plan} payment (BDT {amount}, TrxID {trx}{code}). We will check it and activate your account after approval. You can log in once it is approved.",
    bn: "আপনার {plan} পেমেন্ট পেয়েছি (BDT {amount}, TrxID {trx}{code})। আমরা এটি যাচাই করব এবং অনুমোদনের পর আপনার অ্যাকাউন্ট সক্রিয় করব। অনুমোদন হলে লগইন করতে পারবেন।",
  },
  "pay.backToPricing": { en: "Back to pricing →", bn: "প্রাইসিং-এ ফিরে যান →" },
  "pay.alreadySubmittedTitle": { en: "Payment already submitted", bn: "পেমেন্ট ইতিমধ্যে জমা দেওয়া হয়েছে" },
  "pay.alreadySubmittedDesc": {
    en: "You already have a pending payment for {plan} (BDT {amount}, TrxID {trx}{code}, sent from {sender}). We are checking it — your account will be activated after approval.",
    bn: "আপনার {plan}-এর জন্য ইতিমধ্যে একটি পেন্ডিং পেমেন্ট আছে (BDT {amount}, TrxID {trx}{code}, পাঠানো হয়েছে {sender} থেকে)। আমরা এটি যাচাই করছি — অনুমোদনের পর আপনার অ্যাকাউন্ট সক্রিয় হবে।",
  },
  "pay.submitAgain": {
    en: "I sent a different payment — submit again",
    bn: "আমি অন্য একটি পেমেন্ট পাঠিয়েছি — আবার জমা দিন",
  },
  "pay.needAccountTitle": { en: "You need an account first", bn: "আগে আপনার একটি অ্যাকাউন্ট দরকার" },
  "pay.needAccountDesc": {
    en: "Your payment must be linked to your account. Create an account or log in, and you will come straight back here to pay for {plan}.",
    bn: "আপনার পেমেন্ট অবশ্যই আপনার অ্যাকাউন্টের সঙ্গে যুক্ত হতে হবে। অ্যাকাউন্ট তৈরি করুন বা লগইন করুন, তাহলে {plan}-এর পেমেন্ট করতে সরাসরি এখানেই ফিরে আসবেন।",
  },
  "pay.createAccount": { en: "Create an account →", bn: "অ্যাকাউন্ট তৈরি করুন →" },
  "pay.loginLink": { en: "Log in →", bn: "লগইন করুন →" },
  "pay.sendAmountLabel": {
    en: "Send this amount via bKash Send Money to:",
    bn: "bKash Send Money-এর মাধ্যমে এই পরিমাণ পাঠান এই নম্বরে:",
  },
  "pay.copyNumber": { en: "Copy number", bn: "নম্বর কপি করুন" },
  "pay.copied": { en: "Copied ✓", bn: "কপি হয়েছে ✓" },
  "pay.amountLabel": { en: "Amount:", bn: "পরিমাণ:" },
  "pay.planLabel": { en: "Plan:", bn: "প্ল্যান:" },
  "pay.offWithCode": {
    en: "{percent}% off with student code {code}",
    bn: "স্টুডেন্ট কোড {code}-এ {percent}% ছাড়",
  },
  "pay.signedInAs": {
    en: "Signed in as {email} — the payment will be linked to this account.",
    bn: "{email} হিসেবে সাইন ইন করা আছে — পেমেন্টটি এই অ্যাকাউন্টের সঙ্গে যুক্ত হবে।",
  },
  "pay.senderLabel": { en: "Your bKash number", bn: "আপনার bKash নম্বর" },
  "pay.senderPlaceholder": {
    en: "01XXXXXXXXX — the number you sent from",
    bn: "01XXXXXXXXX — যে নম্বর থেকে পাঠিয়েছেন",
  },
  "pay.trxLabel": { en: "bKash Transaction ID (TrxID)", bn: "bKash Transaction ID (TrxID)" },
  "pay.trxPlaceholder": {
    en: "From your bKash payment message",
    bn: "আপনার bKash পেমেন্ট মেসেজ থেকে",
  },
  "pay.senderInvalid": {
    en: "Enter your 11-digit bKash number, for example 017XXXXXXXX.",
    bn: "আপনার 11 সংখ্যার bKash নম্বর দিন, যেমন 017XXXXXXXX।",
  },
  "pay.trxInvalid": {
    en: "Enter your bKash Transaction ID (TrxID) from the payment message.",
    bn: "পেমেন্ট মেসেজ থেকে আপনার bKash Transaction ID (TrxID) দিন।",
  },
  "pay.codeJustUsed": {
    en: "This student code was just used — full price applies. Send the full amount below.",
    bn: "এই স্টুডেন্ট কোডটি এইমাত্র ব্যবহার করা হয়েছে — পুরো মূল্য প্রযোজ্য। নিচের পুরো পরিমাণ পাঠান।",
  },
  "pay.codeUsedError": {
    en: "This student code has already been used. The price below is now the full price — send that amount instead.",
    bn: "এই স্টুডেন্ট কোডটি ইতিমধ্যে ব্যবহার করা হয়েছে। নিচের মূল্য এখন পুরো মূল্য — সেই পরিমাণই পাঠান।",
  },
  "pay.setupMissing": {
    en: "Payment submissions are not set up yet. Please try again soon — your money is safe, nothing was recorded.",
    bn: "পেমেন্ট জমা দেওয়ার ব্যবস্থা এখনো সেটআপ হয়নি। অনুগ্রহ করে শীঘ্রই আবার চেষ্টা করুন — আপনার টাকা নিরাপদ, কিছুই রেকর্ড হয়নি।",
  },
  "pay.submittingBusy": { en: "Submitting…", bn: "জমা দেওয়া হচ্ছে…" },
  "pay.submitButton": { en: "Submit payment", bn: "পেমেন্ট জমা দিন" },
  "pay.manualCheck": {
    en: "We check every payment by hand. Your account is activated after approval.",
    bn: "আমরা প্রতিটি পেমেন্ট হাতে যাচাই করি। অনুমোদনের পর আপনার অ্যাকাউন্ট সক্রিয় হয়।",
  },

  // ---- Certificate ----
  "cert.eyebrow": { en: "Certificate", bn: "সার্টিফিকেট" },
  "cert.title": { en: "Download your certificate", bn: "আপনার সার্টিফিকেট ডাউনলোড করুন" },
  "cert.desc": {
    en: "Enter the registration number and mobile number the owner gave you — in the certificate box for your certificate, or in the ID card box to find your ID card and student registration card — and download your files with their buttons.",
    bn: "মালিক আপনাকে যে রেজিস্ট্রেশন নম্বর ও মোবাইল নম্বর দিয়েছেন সেগুলো সার্টিফিকেটের ঘরে দিন সার্টিফিকেটের জন্য, অথবা আইডি কার্ডের ঘরে দিন আইডি কার্ড ও স্টুডেন্ট রেজিস্ট্রেশন কার্ড খুঁজে পেতে — তারপর নিজ নিজ বোতাম দিয়ে ফাইল ডাউনলোড করুন।",
  },
  "cert.note": {
    en: "Your registration number is on the certificate notice from Team IT Center. If the number does not work, contact the centre.",
    bn: "আপনার রেজিস্ট্রেশন নম্বরটি Team IT Center-এর সার্টিফিকেট নোটিশে আছে। নম্বরটি কাজ না করলে সেন্টারে যোগাযোগ করুন।",
  },
  "cert.regLabel": { en: "Registration number", bn: "রেজিস্ট্রেশন নম্বর" },
  "cert.regPlaceholder": { en: "Example: TIC-2026-001", bn: "উদাহরণ: TIC-2026-001" },
  "cert.mobileLabel": { en: "Mobile number", bn: "মোবাইল নম্বর" },
  "cert.mobilePlaceholder": { en: "Example: 01XXXXXXXXX", bn: "উদাহরণ: 01XXXXXXXXX" },
  "cert.mobileHint": {
    en: "Enter the mobile number the centre has on file for this registration — both numbers must match.",
    bn: "এই রেজিস্ট্রেশনের জন্য সেন্টারে সংরক্ষিত মোবাইল নম্বরটি লিখুন — দুটি নম্বরই মিলতে হবে।",
  },
  "cert.mobileEmptyError": { en: "Enter your mobile number.", bn: "আপনার মোবাইল নম্বরটি দিন।" },
  "cert.emptyError": { en: "Enter your registration number first.", bn: "আগে আপনার রেজিস্ট্রেশন নম্বর দিন।" },
  "cert.setupError": {
    en: "Certificate lookup is not set up yet — please try again soon.",
    bn: "সার্টিফিকেট খোঁজার ব্যবস্থা এখনো সেটআপ হয়নি — অনুগ্রহ করে শীঘ্রই আবার চেষ্টা করুন।",
  },
  "cert.notFound": {
    en: "No certificate found for this registration number. Check the number and try again.",
    bn: "এই রেজিস্ট্রেশন নম্বরে কোনো সার্টিফিকেট পাওয়া যায়নি। নম্বরটি যাচাই করে আবার চেষ্টা করুন।",
  },
  "cert.linkFailed": {
    en: "Your certificate was found but the download link could not be made — please try again.",
    bn: "আপনার সার্টিফিকেট পাওয়া গেছে, কিন্তু ডাউনলোড লিংক তৈরি করা যায়নি — অনুগ্রহ করে আবার চেষ্টা করুন।",
  },
  "cert.checkingBusy": { en: "Checking…", bn: "যাচাই করা হচ্ছে…" },
  "cert.findButton": { en: "Find my certificate", bn: "আমার সার্টিফিকেট খুঁজুন" },
  "cert.foundTitle": { en: "Certificate found ✓", bn: "সার্টিফিকেট পাওয়া গেছে ✓" },
  "cert.foundDesc": {
    en: "Your certificate is ready to download. The link expires in 5 minutes.",
    bn: "আপনার সার্টিফিকেট ডাউনলোডের জন্য প্রস্তুত। লিংকটি 5 মিনিট পর মেয়াদ শেষ হবে।",
  },
  "cert.downloadButton": { en: "Download certificate ↓", bn: "সার্টিফিকেট ডাউনলোড করুন ↓" },
  "cert.idCardDownloadButton": { en: "Download ID card (PDF) ↓", bn: "আইডি কার্ড (PDF) ডাউনলোড করুন ↓" },
  // ---- Certificate + ID card split (owner, 2026-12-08): two fully
  // separate lookup boxes on /certificate, one per file ----
  "cert.boxTitle": { en: "Certificate", bn: "সার্টিফিকেট" },
  // ---- ID card box finds BOTH cards in one search (owner,
  // 2026-12-10 ~18:54); SEPARATE download buttons, one per card
  // (owner permission 2026-12-11 ~15:28 — the old single
  // combined button lost one download on his machine). The
  // certificate box stays separate. ----
  "cert.idCardBoxTitle": { en: "ID Card & Registration Card", bn: "আইডি কার্ড ও রেজিস্ট্রেশন কার্ড" },
  "cert.idCardFindButton": { en: "Find my ID card & registration card", bn: "আমার আইডি কার্ড ও রেজিস্ট্রেশন কার্ড খুঁজুন" },
  "cert.idCardSetupError": {
    en: "ID card lookup is not set up yet — please try again soon.",
    bn: "আইডি কার্ড খোঁজার ব্যবস্থা এখনো সেটআপ হয়নি — অনুগ্রহ করে শীঘ্রই আবার চেষ্টা করুন।",
  },
  "cert.idCardNotFound": {
    en: "No ID card found for this registration number. Check the number and try again.",
    bn: "এই রেজিস্ট্রেশন নম্বরে কোনো আইডি কার্ড পাওয়া যায়নি। নম্বরটি যাচাই করে আবার চেষ্টা করুন।",
  },
  "cert.idCardLinkFailed": {
    en: "Your ID card was found but the download link could not be made — please try again.",
    bn: "আপনার আইডি কার্ড পাওয়া গেছে, কিন্তু ডাউনলোড লিংক তৈরি করা যায়নি — অনুগ্রহ করে আবার চেষ্টা করুন।",
  },
  "cert.idCardFoundTitle": { en: "ID card found ✓", bn: "আইডি কার্ড পাওয়া গেছে ✓" },
  "cert.idCardFoundDesc": {
    en: "Your ID card is ready to download. The link expires in 5 minutes.",
    bn: "আপনার আইডি কার্ড ডাউনলোডের জন্য প্রস্তুত। লিংকটি 5 মিনিট পর মেয়াদ শেষ হবে।",
  },
  // ---- Paired ID card + registration card lookup (owner,
  // 2026-12-10 ~18:54): one search finds both files, each
  // downloads from its own button (separate buttons, owner
  // permission 2026-12-11 ~15:28); if only one exists, only
  // that one downloads and the page says which one is missing. ----
  "cert.idCardRegCardNotFound": {
    en: "No ID card or registration card found for this registration number. Check the number and try again.",
    bn: "এই রেজিস্ট্রেশন নম্বরে কোনো আইডি কার্ড বা রেজিস্ট্রেশন কার্ড পাওয়া যায়নি। নম্বরটি যাচাই করে আবার চেষ্টা করুন।",
  },
  "cert.idCardRegCardFoundTitle": { en: "ID card & registration card found ✓", bn: "আইডি কার্ড ও রেজিস্ট্রেশন কার্ড পাওয়া গেছে ✓" },
  "cert.idCardRegCardFoundDesc": {
    en: "Both files are ready. Download each one with its own button below. The links expire in 5 minutes.",
    bn: "দুটো ফাইলই প্রস্তুত। নিচের নিজ নিজ বোতাম দিয়ে প্রতিটা ডাউনলোড করুন। লিংক 5 মিনিট পর মেয়াদ শেষ হবে।",
  },
  "cert.regCardFoundTitle": { en: "Registration card found ✓", bn: "রেজিস্ট্রেশন কার্ড পাওয়া গেছে ✓" },
  "cert.regCardFoundDesc": {
    en: "Your registration card is ready to download. The link expires in 5 minutes.",
    bn: "আপনার রেজিস্ট্রেশন কার্ড ডাউনলোডের জন্য প্রস্তুত। লিংকটি 5 মিনিট পর মেয়াদ শেষ হবে।",
  },
  "cert.regCardDownloadButton": { en: "Download registration card (PDF) ↓", bn: "রেজিস্ট্রেশন কার্ড (PDF) ডাউনলোড করুন ↓" },
  "cert.regCardMissingNote": { en: "Registration card not uploaded yet.", bn: "রেজিস্ট্রেশন কার্ড এখনো আপলোড হয়নি।" },
  "cert.idCardMissingNote": { en: "ID card not uploaded yet.", bn: "আইডি কার্ড এখনো আপলোড হয়নি।" },
  // ---- Download-link hardening (owner report 2026-12-10 ~21:10):
  // signing a link can fail even when the file was found — the
  // message must now say WHICH card failed and WHY ({reason} is
  // the real storage error), never just "please try again". One
  // card's link failure must never hide the other card's link. ----
  "cert.linkFailedDetail": {
    en: "Your certificate was found, but its download link could not be created ({reason}). Please tell the centre.",
    bn: "আপনার সার্টিফিকেট পাওয়া গেছে, কিন্তু ডাউনলোড লিংক তৈরি করা যায়নি ({reason})। অনুগ্রহ করে সেন্টারে জানান।",
  },
  "cert.idCardLinkFailedDetail": {
    en: "Your ID card was found, but its download link could not be created ({reason}). Please tell the centre.",
    bn: "আপনার আইডি কার্ড পাওয়া গেছে, কিন্তু ডাউনলোড লিংক তৈরি করা যায়নি ({reason})। অনুগ্রহ করে সেন্টারে জানান।",
  },
  "cert.regCardLinkFailedDetail": {
    en: "Your registration card was found, but its download link could not be created ({reason}). Please tell the centre.",
    bn: "আপনার রেজিস্ট্রেশন কার্ড পাওয়া গেছে, কিন্তু ডাউনলোড লিংক তৈরি করা যায়নি ({reason})। অনুগ্রহ করে সেন্টারে জানান।",
  },
  "cert.bothLinksFailed": {
    en: "Both files were found, but neither download link could be created ({reason}). Please tell the centre and try again.",
    bn: "দুটো ফাইলই পাওয়া গেছে, কিন্তু কোনো ডাউনলোড লিংকই তৈরি করা যায়নি ({reason})। অনুগ্রহ করে সেন্টারে জানিয়ে আবার চেষ্টা করুন।",
  },
  "cert.partialIdCardLinkWarning": {
    en: "The ID card link could not be created ({reason}) — the registration card below still downloads.",
    bn: "আইডি কার্ডের লিংক তৈরি করা যায়নি ({reason}) — নিচের রেজিস্ট্রেশন কার্ডটি তবু ডাউনলোড হবে।",
  },
  "cert.partialRegCardLinkWarning": {
    en: "The registration card link could not be created ({reason}) — the ID card below still downloads.",
    bn: "রেজিস্ট্রেশন কার্ডের লিংক তৈরি করা যায়নি ({reason}) — নিচের আইডি কার্ডটি তবু ডাউনলোড হবে।",
  },

  // ---- Admission (pages were already in Bengali; en is the English
  // version so the toggle shows English in English mode) ----
  "admission.applyButton": { en: "Apply now", bn: "এখনই আবেদন করুন" },
  "admission.heroDesc": {
    en: "Learn online, and start earning by selling your own designs on the world's biggest stock marketplaces.",
    bn: "অনলাইনে শিখুন, আর বিশ্বের বড় স্টক মার্কেটপ্লেসগুলোতে নিজের ডিজাইন বিক্রি করে আয় শুরু করুন।",
  },
  "admission.platformsEyebrow": { en: "Where you will learn to work", bn: "যেখানে কাজ শিখবেন" },
  "admission.platformsTitle": { en: "Work on three big marketplaces", bn: "তিনটি বড় মার্কেটপ্লেসে কাজ" },
  "admission.platformsDesc": {
    en: "In this training you will learn to work as a contributor on the marketplaces below.",
    bn: "এই ট্রেনিংয়ে আপনি নিচের মার্কেটপ্লেসগুলোতে কন্ট্রিবিউটর হিসেবে কাজ করা শিখবেন।",
  },
  "admission.aboutEyebrow": { en: "About the classes", bn: "ক্লাস সম্পর্কে" },
  "admission.aboutTitle": { en: "What you need to know", bn: "যা যা জানা দরকার" },
  "admission.req1Title": { en: "Online classes", bn: "অনলাইন ক্লাস" },
  "admission.req1Text": {
    en: "You can attend classes online from home.",
    bn: "ঘরে বসে অনলাইনে ক্লাস করতে পারবেন।",
  },
  "admission.req2Title": { en: "A computer or laptop is required", bn: "কম্পিউটার বা ল্যাপটপ আবশ্যক" },
  "admission.req2Text": {
    en: "You need a computer or laptop to attend the classes.",
    bn: "ক্লাস করতে একটি কম্পিউটার বা ল্যাপটপ থাকতে হবে।",
  },
  "admission.req3Title": { en: "All tools free", bn: "সব টুল ফ্রি" },
  "admission.req3Text": {
    en: "All the tools you need for the classes are provided free.",
    bn: "ক্লাসের জন্য প্রয়োজনীয় সব টুল ফ্রি দেওয়া হবে।",
  },
  "admission.feeTitle": { en: "Admission fee & payment", bn: "ভর্তি ফি ও পেমেন্ট" },
  "admission.feeDesc": {
    en: "Admission fee is a one-time ৳3,000 — send it via bKash Personal.",
    bn: "ভর্তি ফি এককালীন ৳৩,০০০ — bKash Personal-এ পাঠাতে হবে।",
  },
  "admission.bkashNumberLabel": { en: "bKash Personal number", bn: "bKash Personal নম্বর" },
  "admission.feeNote": {
    en: "After sending the money, enter your Sender Number and TrxID in the form. No payment screenshot is needed.",
    bn: "টাকা পাঠানোর পর ফর্মে আপনার Sender Number ও TrxID দিন। পেমেন্টের স্ক্রিনশট দেওয়ার প্রয়োজন নেই।",
  },
  "admission.stepsEyebrow": { en: "Admission steps", bn: "ভর্তির ধাপ" },
  "admission.stepsTitle": { en: "How to apply", bn: "যেভাবে ভর্তি হবেন" },
  "admission.step1Title": { en: "Send the fee via bKash", bn: "bKash-এ ফি পাঠান" },
  "admission.step1Text": {
    en: "Send ৳3,000 to bKash Personal 01778742446. Keep your Sender Number and TrxID ready — you will enter them in the form.",
    bn: "bKash Personal 01778742446 নম্বরে ৳৩,০০০ পাঠান। আপনার Sender Number ও TrxID হাতে রাখুন — ফর্মে এগুলো দিতে হবে।",
  },
  "admission.step2Title": { en: "Fill in the application form", bn: "আবেদন ফর্মটি পূরণ করুন" },
  "admission.step2Text": {
    en: "Click the “Apply now” button, fill in the online admission form with your Sender Number and TrxID, and submit.",
    bn: "“এখনই আবেদন করুন” বোতামে ক্লিক করে Sender Number ও TrxID দিয়ে অনলাইন ভর্তি ফর্মটি পূরণ করে জমা দিন।",
  },
  "admission.closingTitle": { en: "Admissions are open — apply today", bn: "ভর্তি চলছে — আজই আবেদন করুন" },
  "admission.applyPageTitle": { en: "Admission application", bn: "ভর্তির আবেদন" },
  "admission.backToAdmission": { en: "← See admission details", bn: "← ভর্তির তথ্য দেখুন" },
  "admission.pillAdmission": { en: "Admission: {value}", bn: "ভর্তি: {value}" },
  "admission.pillClassStart": { en: "Classes start: {value}", bn: "ক্লাস শুরু: {value}" },
  "admission.factAdmission": { en: "Admission open", bn: "ভর্তি চলবে" },
  "admission.factClassStart": { en: "Classes start", bn: "ক্লাস শুরু" },
  "admission.factTotalClasses": { en: "Total classes", bn: "মোট ক্লাস" },
  "admission.factFee": { en: "Admission fee", bn: "ভর্তি ফি" },
  "admission.totalClassesValue": { en: "16 classes", bn: "১৬টি ক্লাস" },
  "admission.feeValue": { en: "৳3,000 one-time", bn: "৳৩,০০০ এককালীন" },
  "admission.closingLine": {
    en: "Admissions are open {dates}. Classes start from {classStart}.",
    bn: "ভর্তি চলবে {dates}। ক্লাস শুরু {classStart} থেকে।",
  },
  "admission.applyHeroLine": {
    en: "Microstock Contributor Training — admissions are open {dates}. Classes start from {classStart}.",
    bn: "Microstock Contributor Training — ভর্তি চলবে {dates}। ক্লাস শুরু {classStart} থেকে।",
  },

  // ---- Admission application form ----
  "admission.formName": { en: "Your full name", bn: "আপনার পূর্ণ নাম" },
  "admission.formMobile": { en: "Mobile number", bn: "মোবাইল নম্বর" },
  "admission.formEmail": { en: "Email address", bn: "ইমেইল ঠিকানা" },
  "admission.formOptional": { en: "(optional)", bn: "(ঐচ্ছিক)" },
  "admission.formDistrict": { en: "Your district", bn: "আপনার জেলা" },
  "admission.formDevice": { en: "Do you have a computer or laptop?", bn: "আপনার কি কম্পিউটার অথবা ল্যাপটপ আছে?" },
  "admission.formDeviceChoose": { en: "Choose", bn: "বেছে নিন" },
  "admission.deviceComputer": { en: "Yes, I have a computer", bn: "হ্যাঁ, কম্পিউটার আছে" },
  "admission.deviceLaptop": { en: "Yes, I have a laptop", bn: "হ্যাঁ, ল্যাপটপ আছে" },
  "admission.deviceBoth": { en: "I have both", bn: "দুটিই আছে" },
  "admission.deviceNone": { en: "No", bn: "নেই" },
  "admission.formPaymentTitle": { en: "Payment method: bKash Personal", bn: "পেমেন্ট মাধ্যম: bKash Personal" },
  "admission.formPaymentText": {
    en: "Send ৳3,000 to bKash Personal 01778742446. No payment screenshot is needed.",
    bn: "bKash Personal 01778742446 নম্বরে ৳৩,০০০ পাঠান। পেমেন্টের স্ক্রিনশট দেওয়ার প্রয়োজন নেই।",
  },
  "admission.formSender": { en: "The number you sent the money from", bn: "যে নম্বর থেকে টাকা পাঠিয়েছেন" },
  "admission.formTrx": { en: "Transaction ID (TrxID)", bn: "Transaction ID (TrxID)" },
  "admission.formConfirm": {
    en: "Admission confirmation — I have given all the information above correctly and I have sent the admission fee of ৳3,000 via bKash.",
    bn: "ভর্তি নিশ্চিতকরণ — আমি উপরের সব তথ্য সঠিকভাবে দিয়েছি এবং bKash-এ ভর্তি ফি ৳৩,০০০ পাঠিয়েছি।",
  },
  "admission.formIncomplete": {
    en: "Please fill in all the information and tick the confirmation box.",
    bn: "অনুগ্রহ করে সব তথ্য পূরণ করুন এবং নিশ্চিতকরণ বাক্সে টিক দিন।",
  },
  "admission.formUnavailable": {
    en: "Applications cannot be submitted right now. Please try again later, or contact us by phone — +8801778742446.",
    bn: "আবেদন এখন জমা দেওয়া যাচ্ছে না। অনুগ্রহ করে পরে আবার চেষ্টা করুন, অথবা ফোনে যোগাযোগ করুন — +8801778742446।",
  },
  "admission.formFailed": {
    en: "The application could not be submitted. Please try again, or contact us by phone — +8801778742446.",
    bn: "আবেদন জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন, অথবা ফোনে যোগাযোগ করুন — +8801778742446।",
  },
  "admission.formSentTitle": { en: "Application submitted.", bn: "আবেদন জমা হয়েছে।" },
  "admission.formSentDesc": {
    en: "Thank you — your admission application has been submitted. Your admission will be confirmed after your payment is verified. Once approved, log in with this email and password to watch the recorded classes.",
    bn: "ধন্যবাদ — আপনার ভর্তির আবেদন জমা হয়েছে। আপনার পেমেন্ট যাচাই করে ভর্তি নিশ্চিত করা হবে। অনুমোদন হলে এই ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করে রেকর্ড ক্লাস দেখতে পারবেন।",
  },
  "admission.formAnother": { en: "Submit another application", bn: "আরেকটি আবেদন করুন" },
  "admission.formSending": { en: "Submitting…", bn: "জমা দেওয়া হচ্ছে…" },
  "admission.formSubmit": { en: "Submit application", bn: "আবেদন জমা দিন" },
  // ---- Student login for recorded classes (owner, voice call
  // 2026-12-10 ~12:53–12:55): below the computer/laptop question the
  // student MUST set an email + password (email is now required, no
  // longer optional). After the owner approves the application, the
  // student logs in with them to watch the recorded classes. The
  // password field has a show/hide toggle. If the student forgets
  // the password, the login page's Forgot password sends a reset
  // link to this email (Supabase Auth — a link, not a numeric code).
  "admission.formLoginTitle": { en: "Student login — for recorded classes", bn: "স্টুডেন্ট লগইন — রেকর্ড ক্লাসের জন্য" },
  "admission.formLoginNote": {
    en: "To watch the recorded classes in future, log in with this email and password — so please remember them.",
    bn: "ভবিষ্যতে রেকর্ড ক্লাস দেখতে এই ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করতে হবে — তাই এগুলো মনে রাখুন।",
  },
  "admission.formForgotNote": {
    en: "If you forget the password, use “Forgot password” on the login page — a reset link will be sent to this email.",
    bn: "পাসওয়ার্ড ভুলে গেলে লগইন পেজের “Forgot password” ব্যবহার করুন — এই ইমেইলে নতুন পাসওয়ার্ড সেট করার লিঙ্ক পাঠানো হবে।",
  },
  "admission.formPassword": { en: "Password", bn: "পাসওয়ার্ড" },
  "admission.formPasswordHint": { en: "At least 6 characters", bn: "কমপক্ষে ৬ অক্ষর" },
  "admission.formPasswordShow": { en: "Show", bn: "দেখান" },
  "admission.formPasswordHide": { en: "Hide", bn: "লুকান" },
  "admission.formPasswordShort": {
    en: "Password must be at least 6 characters.",
    bn: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
  },
  "admission.formEmailRequired": {
    en: "Email is required — it is your login for the recorded classes.",
    bn: "ইমেইল আবশ্যক — এটাই রেকর্ড ক্লাসের জন্য আপনার লগইন।",
  },
  "admission.formEmailExists": {
    en: "An account already exists with this email. Please log in, or use “Forgot password” on the login page if you forgot the password.",
    bn: "এই ইমেইলে ইতিমধ্যে একটি অ্যাকাউন্ট আছে। অনুগ্রহ করে লগইন করুন, অথবা পাসওয়ার্ড ভুলে গেলে লগইন পেজের “Forgot password” ব্যবহার করুন।",
  },
  "admission.formAccountFailed": {
    en: "Your login account could not be created. Please try again, or contact us by phone — +8801778742446.",
    bn: "আপনার লগইন অ্যাকাউন্ট তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন, অথবা ফোনে যোগাযোগ করুন — +8801778742446।",
  },
  "admission.formViewClasses": { en: "View recorded classes", bn: "রেকর্ড ক্লাস দেখুন" },
  // ---- Send Back (owner, voice call 2026-12-11 ~17:53): if the
  // application has a mistake, the centre sends it back and the
  // student edits the SAME application and submits again. The
  // status check below works without login (mobile + email).
  "admission.statusTitle": { en: "Check your admission status", bn: "আপনার ভর্তির অবস্থা দেখুন" },
  "admission.statusDesc": { en: "Already applied? Enter the mobile number and email from your application to check its status. If we sent it back for correction, you can edit it here and submit again.", bn: "আগে আবেদন করেছেন? আপনার আবেদনের মোবাইল নম্বর ও ইমেইল লিখে অবস্থা দেখুন। সংশোধনের জন্য ফেরত পাঠানো হলে এখান থেকে এডিট করে আবার জমা দিতে পারবেন।" },
  "admission.statusMobile": { en: "Mobile number from your application", bn: "আবেদনের মোবাইল নম্বর" },
  "admission.statusEmail": { en: "Email from your application", bn: "আবেদনের ইমেইল" },
  "admission.statusCheck": { en: "Check status", bn: "অবস্থা দেখুন" },
  "admission.statusNotFound": { en: "No application was found with this mobile number and email. Check the details and try again.", bn: "এই মোবাইল নম্বর ও ইমেইল দিয়ে কোনো আবেদন পাওয়া যায়নি। তথ্যগুলো মিলিয়ে আবার চেষ্টা করুন।" },
  "admission.statusPending": { en: "Your application is still waiting for approval. Please check again later.", bn: "আপনার আবেদনটি এখনো অনুমোদনের অপেক্ষায় আছে। পরে আবার দেখুন।" },
  "admission.statusApproved": { en: "Congratulations — your application is approved! Log in with your email and password to watch the recorded classes.", bn: "অভিনন্দন — আপনার আবেদন অনুমোদিত হয়েছে! ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করে রেকর্ড ক্লাস দেখুন।" },
  "admission.statusRejected": { en: "Your application was not approved. Please contact the centre for details.", bn: "আপনার আবেদনটি অনুমোদিত হয়নি। বিস্তারিত জানতে সেন্টারে যোগাযোগ করুন।" },
  "admission.statusSentBack": { en: "Your application was sent back for correction. Please fix the mistake below, edit your application and submit it again.", bn: "আপনার আবেদনটি সংশোধনের জন্য ফেরত পাঠানো হয়েছে। নিচের ভুলটা ঠিক করে আবেদনটি এডিট করে আবার জমা দিন।" },
  "admission.statusError": { en: "Something went wrong. Please try again.", bn: "কিছু ভুল হয়েছে। আবার চেষ্টা করুন।" },
  "admission.editButton": { en: "Edit my application", bn: "আমার আবেদন এডিট করুন" },
  "admission.editTitle": { en: "Edit your application", bn: "আপনার আবেদন এডিট করুন" },
  "admission.editEmailNote": { en: "Your email is your login, so it cannot be changed here. If the email itself is wrong, please contact the centre.", bn: "আপনার ইমেইলটাই আপনার লগইন, তাই এখানে বদলানো যাবে না। ইমেইলটাই ভুল হলে সেন্টারে যোগাযোগ করুন।" },
  "admission.formResubmit": { en: "Submit again", bn: "আবার জমা দিন" },
  "admission.formResentTitle": { en: "Application submitted again.", bn: "আবেদন আবার জমা হয়েছে।" },
  "admission.formResentDesc": { en: "Thank you — your corrected application has been submitted again and is waiting for review. Once approved, log in with your email and password to watch the recorded classes.", bn: "ধন্যবাদ — আপনার সংশোধিত আবেদন আবার জমা হয়েছে এবং পর্যালোচনার অপেক্ষায় আছে। অনুমোদন হলে ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করে রেকর্ড ক্লাস দেখতে পারবেন।" },
  "admission.sendBackSetupNeeded": { en: "This service is not ready yet. Please contact the centre — +8801778742446.", bn: "এই সেবাটি এখনো চালু হয়নি। সেন্টারে যোগাযোগ করুন — +8801778742446।" },
  // ---- Recorded classes — student page (/recorded-classes).
  // Only students whose application was APPROVED can enter; the
  // page checks their linked application. Titles are links to the
  // owner's YouTube Unlisted videos (owner adds title + link in
  // admin; students click a title and YouTube opens).
  "recordedClasses.title": { en: "Recorded classes", bn: "রেকর্ড ক্লাস" },
  "recordedClasses.subtitle": {
    en: "Microstock Contributor Training — click a class title to watch it on YouTube.",
    bn: "Microstock Contributor Training — ক্লাসের টাইটেলে ক্লিক করলে ইউটিউবে ভিডিওটি খুলবে।",
  },
  "recordedClasses.loginNeededTitle": { en: "Please log in first", bn: "আগে লগইন করুন" },
  "recordedClasses.loginNeededDesc": {
    en: "Recorded classes are only for approved students. Please log in with the email and password you set in your application.",
    bn: "রেকর্ড ক্লাস শুধুমাত্র অনুমোদিত ছাত্র ছাত্রীদের জন্য। আবেদনের সময় যে ইমেইল ও পাসওয়ার্ড সেট করেছিলেন, সেটা দিয়ে লগইন করুন।",
  },
  "recordedClasses.loginButton": { en: "Log in", bn: "লগইন করুন" },
  "recordedClasses.pendingTitle": { en: "Your application is still waiting for approval", bn: "আপনার আবেদন এখনো অনুমোদনের অপেক্ষায় আছে" },
  "recordedClasses.pendingDesc": {
    en: "The owner will check your application and payment. Once approved, log in with the same email and password and your recorded classes will appear here.",
    bn: "আপনার আবেদন ও পেমেন্ট যাচাই করা হবে। অনুমোদন হলে একই ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করলে এখানে আপনার রেকর্ড ক্লাস দেখা যাবে।",
  },
  "recordedClasses.rejectedTitle": { en: "Your application was not approved", bn: "আপনার আবেদন অনুমোদিত হয়নি" },
  "recordedClasses.rejectedDesc": {
    en: "Please contact Team IT Center by phone — +8801778742446.",
    bn: "অনুগ্রহ করে ফোনে যোগাযোগ করুন — +8801778742446।",
  },
  "recordedClasses.noApplicationTitle": { en: "No admission application found", bn: "কোনো ভর্তির আবেদন পাওয়া যায়নি" },
  "recordedClasses.noApplicationDesc": {
    en: "Please apply first from the online admission form — set your email and password there, and your recorded classes will appear here after approval.",
    bn: "অনুগ্রহ করে প্রথমে অনলাইন ভর্তির ফর্ম থেকে আবেদন করুন — সেখানে ইমেইল ও পাসওয়ার্ড সেট করুন, অনুমোদনের পর এখানে আপনার রেকর্ড ক্লাস দেখা যাবে।",
  },
  "recordedClasses.applyButton": { en: "Apply now", bn: "এখনই আবেদন করুন" },
  "recordedClasses.emptyTitle": { en: "No recorded classes yet", bn: "এখনো কোনো রেকর্ড ক্লাস যোগ করা হয়নি" },
  "recordedClasses.emptyDesc": {
    en: "Recorded classes will appear here once the owner adds them.",
    bn: "রেকর্ড ক্লাস যোগ করা হলে এখানে দেখা যাবে।",
  },
  "recordedClasses.openYoutube": { en: "Watch on YouTube", bn: "ইউটিউবে দেখুন" },
  // ---- Offline student login setup (owner, voice call 2026-12-10
  // ~12:59): in the "Check your admission status" area on
  // /offline-admission, an approved offline student enters the
  // email + mobile number from their application and sets a
  // password, so they can watch the recorded classes from home —
  // the same facility as online students.
  "offlineAdmission.loginSetupTitle": { en: "Set up your login — watch recorded classes from home", bn: "লগইন সেট করুন — ঘরে বসে রেকর্ড ক্লাস দেখুন" },
  "offlineAdmission.loginSetupDesc": {
    en: "Approved offline students: enter the email and mobile number from your application, set a password, and then log in to watch the recorded classes on YouTube from home.",
    bn: "অনুমোদিত অফলাইন ছাত্র ছাত্রীরা: আবেদনে যে ইমেইল ও মোবাইল নম্বর দিয়েছিলেন সেটা লিখে পাসওয়ার্ড সেট করুন, তারপর লগইন করে ঘরে বসে ইউটিউবে রেকর্ড ক্লাস দেখুন।",
  },
  "offlineAdmission.loginSetupEmail": { en: "Email from your application", bn: "আবেদনের ইমেইল" },
  "offlineAdmission.loginSetupMobile": { en: "Mobile number from your application", bn: "আবেদনের মোবাইল নম্বর" },
  "offlineAdmission.loginSetupButton": { en: "Set up my login", bn: "আমার লগইন সেট করুন" },
  "offlineAdmission.loginSetupSetting": { en: "Setting up…", bn: "সেট করা হচ্ছে…" },
  "offlineAdmission.loginSetupDoneTitle": { en: "Your login is ready.", bn: "আপনার লগইন তৈরি।" },
  "offlineAdmission.loginSetupDoneDesc": {
    en: "Log in with this email and password to watch the recorded classes.",
    bn: "এই ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করে রেকর্ড ক্লাস দেখুন।",
  },
  "offlineAdmission.loginSetupNotFound": {
    en: "No approved application was found with this email and mobile number. Please check the details — use the same email and mobile number from your application — or contact Team IT Center by phone: +8801778742446.",
    bn: "এই ইমেইল ও মোবাইল নম্বরে কোনো অনুমোদিত আবেদন পাওয়া যায়নি। অনুগ্রহ করে যাচাই করুন — আবেদনের একই ইমেইল ও মোবাইল নম্বর ব্যবহার করুন — অথবা ফোনে যোগাযোগ করুন: +8801778742446।",
  },
  "offlineAdmission.loginSetupNotApproved": {
    en: "Your application is not approved yet. Your login can be set up only after approval — please check your admission status above.",
    bn: "আপনার আবেদন এখনো অনুমোদিত হয়নি। অনুমোদনের পরেই লগইন সেট করা যাবে — উপরে আপনার ভর্তির অবস্থা দেখে নিন।",
  },
  "offlineAdmission.loginSetupAlreadyLinked": {
    en: "A login is already set up for this application. Please log in, or use “Forgot password” on the login page if you forgot the password.",
    bn: "এই আবেদনের জন্য লগইন আগেই সেট করা আছে। অনুগ্রহ করে লগইন করুন, অথবা পাসওয়ার্ড ভুলে গেলে লগইন পেজের “Forgot password” ব্যবহার করুন।",
  },

  // ---- Offline Admission (Team IT Centre in-person course,
  // owner, voice call 2026-12-08 ~18:19: the page shows the paper
  // admission form's content exactly as in 3-page.pdf, EXCEPT the
  // money part of the terms — no fee amounts, no payment text.
  // Students apply themselves on the website, no sign-in.) ----
  "offlineAdmission.courseTitle": {
    en: "Computer Basics with Graphics Design + AI Course",
    bn: "Computer Basics with Graphics Design + AI Course",
  },
  "offlineAdmission.motto": {
    en: "Committed through skill and trust",
    bn: "দক্ষতা ও বিশ্বস্ততায় আমরা প্রতিজ্ঞাবদ্ধ",
  },
  "offlineAdmission.heroDesc": {
    en: "In-person admission at Team IT Center — learn computer basics, graphic design, stock marketplaces, AI tools and digital marketing, with hands-on training at the centre.",
    bn: "টিম আইটি সেন্টারে সরাসরি ভর্তি — কম্পিউটার বেসিক, গ্রাফিক ডিজাইন, স্টক মার্কেটপ্লেস, AI টুলস ও ডিজিটাল মার্কেটিং শিখুন, সেন্টারে হাতে-কলমে প্রশিক্ষণ সহ।",
  },
  "offlineAdmission.addressLabel": { en: "Address", bn: "ঠিকানা" },
  "offlineAdmission.address": {
    en: "Saudia Mansion, Aushkandi Bazar, Nabiganj, Habiganj",
    bn: "সৌদিয়া ম্যানশন, আউশকান্দি বাজার, নবীগঞ্জ, হবিগঞ্জ",
  },
  "offlineAdmission.phoneLabel": { en: "Mobile", bn: "মোবাইল" },
  "offlineAdmission.emailLabel": { en: "Email", bn: "ইমেইল" },
  "offlineAdmission.missionEyebrow": { en: "TEAM IT Center's Mission & Vision", bn: "TEAM IT Center এর লক্ষ্য ও উদ্দেশ্য" },
  "offlineAdmission.missionTitle": { en: "Our Mission & Vision", bn: "আমাদের লক্ষ্য ও উদ্দেশ্য" },
  "offlineAdmission.missionHeading": { en: "Our Mission", bn: "আমাদের লক্ষ্য" },
  "offlineAdmission.mission1": {
    en: "Build a skilled workforce based on modern technology and artificial intelligence (AI).",
    bn: "আধুনিক প্রযুক্তি ও কৃত্রিম বুদ্ধিমত্তা (AI) ভিত্তিক দক্ষ জনশক্তি তৈরি করা।",
  },
  "offlineAdmission.mission2": {
    en: "Make young people ready for self-employment through graphic design and digital skills.",
    bn: "গ্রাফিক ডিজাইন ও ডিজিটাল স্কিলের মাধ্যমে তরুণদের আত্মকর্মসংস্থানের উপযোগী করে তোলা।",
  },
  "offlineAdmission.mission3": {
    en: "Provide quality training and practical, hands-on education.",
    bn: "মানসম্মত প্রশিক্ষণ ও বাস্তবভিত্তিক শিক্ষা প্রদান।",
  },
  "offlineAdmission.mission4": {
    en: "Serve with honesty, trust and professionalism.",
    bn: "সততা, বিশ্বস্ততা ও পেশাদারিত্ব বজায় রেখে সেবা প্রদান।",
  },
  "offlineAdmission.mission5": {
    en: "Make technology easy and accessible for everyone.",
    bn: "প্রযুক্তিকে সহজ ও সবার জন্য গ্রহণযোগ্য করে তোলা।",
  },
  "offlineAdmission.visionHeading": { en: "Our Vision", bn: "আমাদের উদ্দেশ্য" },
  "offlineAdmission.vision1": {
    en: "Create skilled designers and freelancers who can work at home and abroad.",
    bn: "দক্ষ ডিজাইনার ও ফ্রিল্যান্সার তৈরি করা যারা দেশ-বিদেশে কাজ করতে সক্ষম।",
  },
  "offlineAdmission.vision2": {
    en: "Reduce unemployment through digital education.",
    bn: "ডিজিটাল শিক্ষার মাধ্যমে বেকারত্ব কমানো।",
  },
  "offlineAdmission.vision3": {
    en: "Give students training based on real projects and marketplaces.",
    bn: "শিক্ষার্থীদের বাস্তব প্রজেক্ট ও মার্কেটপ্লেস ভিত্তিক প্রশিক্ষণ দেওয়া।",
  },
  "offlineAdmission.vision4": {
    en: "Build a trusted IT platform locally, for a technology-driven future.",
    bn: "প্রযুক্তিনির্ভর ভবিষ্যৎ গড়ার জন্য স্থানীয় পর্যায়ে একটি নির্ভরযোগ্য আইটি প্ল্যাটফর্ম তৈরি করা।",
  },
  "offlineAdmission.vision5": {
    en: "Create professionals with ethics and a sense of responsibility.",
    bn: "নৈতিকতা ও দায়িত্ববোধ সম্পন্ন পেশাজীবী তৈরি করা।",
  },
  "offlineAdmission.principlesHeading": { en: "Our Principles", bn: "আমাদের মূলনীতি" },
  "offlineAdmission.principle1": { en: "Skill", bn: "দক্ষতা" },
  "offlineAdmission.principle2": { en: "Integrity", bn: "সততা" },
  "offlineAdmission.principle3": { en: "Trust", bn: "বিশ্বস্ততা" },
  "offlineAdmission.principle4": { en: "Quality Service", bn: "মানসম্পন্ন সেবা" },
  "offlineAdmission.principle5": { en: "Professionalism", bn: "পেশাদারিত্ব" },
  "offlineAdmission.contentsEyebrow": { en: "Course contents", bn: "কোর্সের বিষয়বস্তু" },
  "offlineAdmission.contentsTitle": { en: "What our course covers", bn: "আমাদের কোর্সে যা যা থাকছে" },
  "offlineAdmission.formCourseContentsTitle": { en: "What's included in our offline course", bn: "আমাদের অফলাইন কোর্সে যা যা থাকছে" },
  "offlineAdmission.sessionTitle": { en: "Session", bn: "সেশন" },
  "offlineAdmission.sessionDesc": { en: "Choose the months you will take the course", bn: "কোন মাস থেকে কোন মাস পর্যন্ত কোর্স করবেন, বেছে নিন" },
  "offlineAdmission.sessionFromMonth": { en: "From month", bn: "শুরুর মাস" },
  "offlineAdmission.sessionToMonth": { en: "To month", bn: "শেষের মাস" },
  "offlineAdmission.sessionYear": { en: "Year", bn: "সাল" },
  "offlineAdmission.sessionChooseMonth": { en: "Choose a month", bn: "মাস বেছে নিন" },
  "offlineAdmission.sessionChooseYear": { en: "Choose a year", bn: "সাল বেছে নিন" },
  "offlineAdmission.sessionRequired": { en: "Please choose your session — start month, end month and year.", bn: "সেশন বেছে নিন — শুরুর মাস, শেষের মাস ও সাল।" },
  "offlineAdmission.sessionOrderError": { en: "The end month cannot be before the start month.", bn: "শেষের মাস শুরুর মাসের আগে হতে পারবে না।" },
  "offlineAdmission.sessionTotal": { en: "Total", bn: "মোট" },
  "offlineAdmission.sessionMonths": { en: "months", bn: "মাস" },
  "offlineAdmission.month1": { en: "January", bn: "জানুয়ারি" },
  "offlineAdmission.month2": { en: "February", bn: "ফেব্রুয়ারি" },
  "offlineAdmission.month3": { en: "March", bn: "মার্চ" },
  "offlineAdmission.month4": { en: "April", bn: "এপ্রিল" },
  "offlineAdmission.month5": { en: "May", bn: "মে" },
  "offlineAdmission.month6": { en: "June", bn: "জুন" },
  "offlineAdmission.month7": { en: "July", bn: "জুলাই" },
  "offlineAdmission.month8": { en: "August", bn: "আগস্ট" },
  "offlineAdmission.month9": { en: "September", bn: "সেপ্টেম্বর" },
  "offlineAdmission.month10": { en: "October", bn: "অক্টোবর" },
  "offlineAdmission.month11": { en: "November", bn: "নভেম্বর" },
  "offlineAdmission.month12": { en: "December", bn: "ডিসেম্বর" },
  "offlineAdmission.contents1": { en: "Computer Basics (MS Word, MS Excel)", bn: "কম্পিউটার বেসিক (MS Word, MS Excel)" },
  "offlineAdmission.contents2": { en: "Basic Graphic Design (Adobe Photoshop, Adobe Illustrator, T-Shirt)", bn: "বেসিক গ্রাফিক ডিজাইন (Adobe Photoshop, Adobe Illustrator, T-Shirt)" },
  "offlineAdmission.contents3": { en: "Stock Market accounts (Adobe Stock, Shutterstock, Dreamstime)", bn: "স্টক মার্কেট অ্যাকাউন্ট (Adobe Stock, Shutterstock, Dreamstime)" },
  "offlineAdmission.contents4": { en: "AI Tools (ChatGPT, Leonardo, Ideogram, Google Flow, Master Prompt Engineering)", bn: "AI Tools (ChatGPT, Leonardo, Ideogram, Google Flow, Master Prompt Engineering)" },
  "offlineAdmission.contents5": { en: "Digital Marketing (Behance, Dribbble, Facebook, Instagram, Pinterest)", bn: "ডিজিটাল মার্কেটিং (Behance, Dribbble, Facebook, Instagram, Pinterest)" },
  "offlineAdmission.contents6": { en: "Fiverr.com / Freelancer.com marketplace introduction and work guidelines", bn: "Fiverr.com / Freelancer.com মার্কেটপ্লেস পরিচিতি ও কাজের গাইড লাইন" },
  "offlineAdmission.termsTitle": { en: "Our Terms", bn: "আমাদের শর্তাবলী" },
  "offlineAdmission.terms1": { en: "Course duration 6 months, 3 days a week.", bn: "কোর্স সময়সীমা ৬ মাস, সপ্তাহে ৩ দিন।" },
  "offlineAdmission.terms2": { en: "You must attend regularly, following the course routine.", bn: "কোর্সের রুটিন অনুযায়ী নিয়মিত উপস্থিত থাকতে হবে।" },
  "offlineAdmission.conductTitle": { en: "Student Code of Conduct, Discipline & Undertaking", bn: "শিক্ষার্থী আচরণবিধি, শৃঙ্খলা ও অঙ্গীকারনামা" },
  "offlineAdmission.conductIntro": {
    en: "To keep a safe, disciplined, respectful and harassment-free learning environment at Team IT Center, every student must follow the rules below.",
    bn: "টিম আইটি সেন্টারে একটি নিরাপদ, সুশৃঙ্খল, সম্মানজনক ও হয়রানিমুক্ত শিক্ষার পরিবেশ বজায় রাখার লক্ষ্যে প্রত্যেক শিক্ষার্থীকে নিম্নলিখিত নিয়মাবলি মেনে চলতে হবে।",
  },
  "offlineAdmission.conductS1Title": { en: "1. Behaviour & Discipline", bn: "১. আচরণ ও শৃঙ্খলা" },
  "offlineAdmission.conductS1P1": {
    en: "Every student must behave respectfully and politely towards teachers, officers, staff, classmates, visitors and everyone connected to the centre.",
    bn: "প্রত্যেক শিক্ষার্থীকে শিক্ষক, কর্মকর্তা, কর্মচারী, সহপাঠী, দর্শনার্থী এবং সংশ্লিষ্ট সকল ব্যক্তির প্রতি সম্মানজনক ও শালীন আচরণ করতে হবে।",
  },
  "offlineAdmission.conductS1P2": {
    en: "No one may take part in any act that harms the institution's environment, reputation, safety or discipline.",
    bn: "প্রতিষ্ঠানের পরিবেশ, সুনাম, নিরাপত্তা ও শৃঙ্খলা ক্ষুণ্ণ করে এমন কোনো কর্মকাণ্ডে জড়িত হওয়া যাবে না।",
  },
  "offlineAdmission.conductS2Title": { en: "2. Preventing Sexual Harassment & Misconduct", bn: "২. যৌন হয়রানি ও অসদাচরণ প্রতিরোধ" },
  "offlineAdmission.conductS2P1": {
    en: "Sexual harassment, indecent remarks, unwanted sexual proposals, indecent hints or insulting behaviour towards any student or person is completely prohibited.",
    bn: "কোনো শিক্ষার্থী বা ব্যক্তির প্রতি যৌন হয়রানি, অশালীন মন্তব্য, অনাকাঙ্ক্ষিত যৌন প্রস্তাব, অশোভন ইঙ্গিত কিংবা অপমানজনক আচরণ করা সম্পূর্ণ নিষিদ্ধ।",
  },
  "offlineAdmission.conductS2P2": {
    en: "Touching anyone's body, physically harassing, following, or intimidating anyone is not allowed in any situation.",
    bn: "কোনো অবস্থায় কারও শরীরে স্পর্শ করা, শারীরিকভাবে হয়রানি করা, অনুসরণ করা বা ভয়ভীতি প্রদর্শন করা যাবে না।",
  },
  "offlineAdmission.conductS2P3": {
    en: "Sexual harassment, blackmail, threats or harassing messages by mobile phone, social media or any other medium are prohibited.",
    bn: "মোবাইল ফোন, সামাজিক যোগাযোগমাধ্যম বা অন্য কোনো মাধ্যমে যৌন হয়রানি, ব্ল্যাকমেইল, হুমকি কিংবা হয়রানিমূলক বার্তা পাঠানো নিষিদ্ধ।",
  },
  "offlineAdmission.conductS2P4": {
    en: "No one's personal photos, videos or private information may be collected, published or shared without permission or a lawful basis.",
    bn: "কোনো ব্যক্তির ব্যক্তিগত ছবি, ভিডিও বা গোপনীয় তথ্য অনুমতি বা আইনসম্মত ভিত্তি ব্যতীত সংগ্রহ, প্রকাশ কিংবা প্রচার করা যাবে না।",
  },
  "offlineAdmission.conductS2P5": {
    en: "Inside the institution, in institution-related activities, or in online communication where applicable, no one may harass or misbehave towards any outsider, visitor or anyone else.",
    bn: "প্রতিষ্ঠানের অভ্যন্তরে, প্রতিষ্ঠান-সংশ্লিষ্ট কার্যক্রমে কিংবা প্রযোজ্য ক্ষেত্রে অনলাইন যোগাযোগে কোনো বহিরাগত ব্যক্তি, দর্শনার্থী বা অন্য কারও প্রতি হয়রানি ও অসদাচরণ করা যাবে না।",
  },
  "offlineAdmission.conductS3Title": { en: "3. Rules on Entry of Outsiders", bn: "৩. বহিরাগত ব্যক্তি প্রবেশসংক্রান্ত নিয়ম" },
  "offlineAdmission.conductS3P1": {
    en: "Without the institution's full consent, no student may bring an outsider into the classroom, office, computer lab or any other controlled place of the institution.",
    bn: "প্রতিষ্ঠানের পূর্ণসম্মতি ব্যতীত কোনো শিক্ষার্থী বহিরাগত ব্যক্তিকে শ্রেণিকক্ষ, অফিস, কম্পিউটার ল্যাব বা প্রতিষ্ঠানের অন্য কোনো নিয়ন্ত্রিত স্থানে প্রবেশ করাতে পারবে না।",
  },
  "offlineAdmission.conductS3P2": {
    en: "If an outsider must be brought to the institution for a special need, prior permission from the concerned authority is required.",
    bn: "বিশেষ প্রয়োজনে বহিরাগত ব্যক্তিকে প্রতিষ্ঠানে আনতে হলে সংশ্লিষ্ট কর্তৃপক্ষের পূর্বানুমতি গ্রহণ করতে হবে।",
  },
  "offlineAdmission.conductS3P3": {
    en: "If an outsider invited by a student misbehaves or causes disorder, the student's role and responsibility will be examined, and necessary action will be taken as per evidence and applicable rules.",
    bn: "কোনো শিক্ষার্থীর আমন্ত্রণে আগত বহিরাগত ব্যক্তির অসদাচরণ বা বিশৃঙ্খলার ঘটনায় সংশ্লিষ্ট শিক্ষার্থীর ভূমিকা ও দায়বদ্ধতা যাচাই করা হবে। প্রমাণ ও প্রযোজ্য বিধি অনুযায়ী প্রয়োজনীয় ব্যবস্থা গ্রহণ করা হবে।",
  },
  "offlineAdmission.conductS4Title": { en: "4. Complaints & Disciplinary Action", bn: "৪. অভিযোগ ও শাস্তিমূলক ব্যবস্থা" },
  "offlineAdmission.conductS4P1": {
    en: "If a complaint is raised about breaking this undertaking or any applicable rule of the institution, the authority will verify it properly and give the concerned person a chance to present their statement.",
    bn: "এই অঙ্গীকারনামা বা প্রতিষ্ঠানের প্রযোজ্য নিয়মাবলি লঙ্ঘনের অভিযোগ উত্থাপিত হলে কর্তৃপক্ষ যথাযথভাবে তা যাচাই করবে এবং সংশ্লিষ্ট ব্যক্তিকে বক্তব্য উপস্থাপনের সুযোগ দেবে।",
  },
  "offlineAdmission.conductS4P2": {
    en: "If the complaint is proven, the following action may be taken considering the nature and seriousness of the incident —",
    bn: "অভিযোগ প্রমাণিত হলে ঘটনার প্রকৃতি ও গুরুত্ব বিবেচনায় নিম্নলিখিত ব্যবস্থা গ্রহণ করা যেতে পারে —",
  },
  "offlineAdmission.conductS4M1": { en: "Verbal or written warning;", bn: "মৌখিক বা লিখিত সতর্কবার্তা প্রদান;" },
  "offlineAdmission.conductS4M2": { en: "Written explanation demanded;", bn: "লিখিত ব্যাখ্যা তলব;" },
  "offlineAdmission.conductS4M3": { en: "Temporarily suspending participation in classes or activities for a fixed period;", bn: "নির্দিষ্ট সময়ের জন্য ক্লাস বা কার্যক্রমে অংশগ্রহণ সাময়িকভাবে স্থগিত করা;" },
  "offlineAdmission.conductS4M4": { en: "In serious cases, permanent expulsion from the institution, following the applicable rules.", bn: "গুরুতর ক্ষেত্রে প্রযোজ্য বিধি অনুসরণ করে প্রতিষ্ঠান থেকে স্থায়ী বহিষ্কার।" },
  "offlineAdmission.conductS4P3": {
    en: "In serious or possibly law-breaking incidents, the guardian and the concerned law-enforcement authority may be informed as needed.",
    bn: "গুরুতর বা সম্ভাব্য আইনভঙ্গকারী ঘটনার ক্ষেত্রে প্রয়োজন অনুযায়ী অভিভাবক এবং সংশ্লিষ্ট আইনশৃঙ্খলা রক্ষাকারী কর্তৃপক্ষকে অবহিত করা হতে পারে।",
  },
  "offlineAdmission.conductS4P4": {
    en: "All disciplinary action will be taken following the applicable law, the institution's approved rules and a fair process.",
    bn: "সকল শাস্তিমূলক ব্যবস্থা প্রযোজ্য আইন, প্রতিষ্ঠানের অনুমোদিত বিধিমালা এবং ন্যায্য প্রক্রিয়া অনুসরণ করে গ্রহণ করা হবে।",
  },
  "offlineAdmission.conductS5Title": { en: "5. Student's Undertaking & Consent", bn: "৫. শিক্ষার্থীর অঙ্গীকার ও সম্মতি" },
  "offlineAdmission.conductS5P1": {
    en: "I declare that I have read and understood the above code of conduct, discipline rules and undertaking of Team IT Center, and I agree to follow them.",
    bn: "আমি ঘোষণা করছি যে, আমি টিম আইটি সেন্টারের উপরোক্ত আচরণবিধি, শৃঙ্খলাসংক্রান্ত নিয়মাবলি ও অঙ্গীকারনামা পড়েছি, বুঝেছি এবং তা মেনে চলতে সম্মত হয়েছি।",
  },
  "offlineAdmission.conductS5P2": {
    en: "I will try to keep the institution's safe, disciplined and respectful environment, and I will not be involved in any harassment, misconduct, threat or unauthorised entry.",
    bn: "আমি প্রতিষ্ঠানের নিরাপদ, সুশৃঙ্খল ও সম্মানজনক পরিবেশ বজায় রাখতে সচেষ্ট থাকব এবং কোনো ধরনের হয়রানি, অসদাচরণ, হুমকি বা অননুমোদিত প্রবেশের সঙ্গে জড়িত হব না।",
  },
  "offlineAdmission.conductS5P3": {
    en: "I also agree that if any complaint is raised against me, it will be verified properly, and if proven, I will face the decision taken under the applicable law and the institution's rules.",
    bn: "আমি আরও সম্মত হচ্ছি যে, আমার বিরুদ্ধে কোনো অভিযোগ উত্থাপিত হলে তা যথাযথভাবে যাচাই করা হবে এবং অভিযোগ প্রমাণিত হলে প্রযোজ্য আইন ও প্রতিষ্ঠানের বিধিমালা অনুযায়ী গৃহীত সিদ্ধান্তের মুখোমুখি হব।",
  },
  "offlineAdmission.formEyebrow": { en: "Apply", bn: "আবেদন করুন" },
  "offlineAdmission.formTitle": { en: "Admission application form", bn: "ভর্তি আবেদন ফরম" },
  "offlineAdmission.formDesc": {
    en: "Fill in the form below with your own details — from your mobile or computer. No sign-in is needed.",
    bn: "নিচের ফরমটি আপনার নিজের তথ্য দিয়ে পূরণ করুন — মোবাইল বা কম্পিউটার থেকে। সাইন ইন করার প্রয়োজন নেই।",
  },
  "offlineAdmission.formDate": { en: "Date", bn: "তারিখ" },
  "offlineAdmission.formName": { en: "Name", bn: "নাম" },
  "offlineAdmission.formFather": { en: "Father's name", bn: "পিতার নাম" },
  "offlineAdmission.formMother": { en: "Mother's name", bn: "মাতার নাম" },
  "offlineAdmission.formDob": { en: "Date of birth", bn: "জন্ম তারিখ" },
  "offlineAdmission.formDobHint": { en: "In words", bn: "কথায় লিখুন" },
  "offlineAdmission.formAddress": { en: "Address", bn: "ঠিকানা" },
  "offlineAdmission.formVillage": { en: "Village", bn: "গ্রাম" },
  "offlineAdmission.formVillagePlaceholder": { en: "Village", bn: "গ্রাম" },
  "offlineAdmission.formPostOffice": { en: "Post Office", bn: "পোস্ট অফিস" },
  "offlineAdmission.formPostOfficePlaceholder": { en: "Post Office", bn: "পোস্ট অফিস" },
  "offlineAdmission.formUpazila": { en: "Upazila", bn: "উপজেলা" },
  "offlineAdmission.formUpazilaPlaceholder": { en: "Upazila", bn: "উপজেলা" },
  "offlineAdmission.formDistrict": { en: "District", bn: "জেলা" },
  "offlineAdmission.formDistrictPlaceholder": { en: "District", bn: "জেলা" },
  "offlineAdmission.formEducation": { en: "Educational qualification", bn: "শিক্ষাগত যোগ্যতা" },
  "offlineAdmission.formMobile": { en: "Mobile number", bn: "মোবাইল নম্বর" },
  "offlineAdmission.formEmail": { en: "Email address", bn: "ইমেইল ঠিকানা" },
  "offlineAdmission.formDeclaration": {
    en: "I declare that all the information above is correct, and I am bound to follow all the rules and terms of TEAM IT Center.",
    bn: "আমি এই মর্মে অঙ্গীকার করছি যে, উপরোক্ত সকল তথ্য সঠিক এবং TEAM IT Center-এর সকল নিয়মাবলী ও শর্তাবলী মেনে চলতে বাধ্য থাকব।",
  },
  "offlineAdmission.formIncomplete": {
    en: "Please fill in all the required fields, add your photo and signature, and tick the declaration.",
    bn: "সব প্রয়োজনীয় ঘর পূরণ করুন, ছবি ও স্বাক্ষর দিন এবং অঙ্গীকারে টিক দিন।",
  },
  "offlineAdmission.formPhoto": { en: "Passport-size photo", bn: "পাসপোর্ট সাইজ ছবি" },
  "offlineAdmission.formPhotoHint": { en: "JPG, PNG or WebP, maximum 2 MB", bn: "JPG, PNG অথবা WebP, সর্বোচ্চ 2 MB" },
  "offlineAdmission.formPhotoTooBig": {
    en: "The photo is too big — maximum 2 MB. Please choose a smaller photo.",
    bn: "ছবিটি অনেক বড় — সর্বোচ্চ 2 MB। ছোট একটি ছবি বেছে নিন।",
  },
  "offlineAdmission.formPhotoInvalid": {
    en: "Please choose a JPG, PNG or WebP photo.",
    bn: "JPG, PNG অথবা WebP ছবি বেছে নিন।",
  },
  "offlineAdmission.formPhotoChange": { en: "Change photo", bn: "ছবি বদলান" },
  "offlineAdmission.formPhotoRemove": { en: "Remove", bn: "সরান" },
  "offlineAdmission.formSignature": { en: "Your signature", bn: "আপনার স্বাক্ষর" },
  "offlineAdmission.formSignatureHint": {
    en: "Draw your signature below with your finger or mouse — or sign on white paper, take a photo of it, and upload the photo here. The extra white paper around the photo is trimmed away automatically so the signature fits the box.",
    bn: "নিচে আঙুল বা মাউস দিয়ে আপনার স্বাক্ষর আঁকুন — অথবা সাদা কাগজে স্বাক্ষর করে তার ছবি তুলে এখানে আপলোড করুন। ছবির বাড়তি সাদা অংশ নিজে থেকেই কেটে স্বাক্ষরটি বাক্সে বসে যাবে।",
  },
  "offlineAdmission.formSignatureClear": { en: "Clear", bn: "মুছুন" },
  "offlineAdmission.formSignatureUpload": { en: "Upload signature image", bn: "স্বাক্ষরের ছবি আপলোড করুন" },
  "offlineAdmission.formGuardianSignature": { en: "Guardian's signature", bn: "অভিভাবকের স্বাক্ষর" },
  "offlineAdmission.formGuardianSignatureHint": {
    en: "Your guardian can draw below with a finger or mouse — or sign on white paper, take a photo of it, and upload the photo here. The extra white paper around the photo is trimmed away automatically so the signature fits the box. Optional — leave it blank if your guardian is not with you right now.",
    bn: "আপনার অভিভাবক নিচে আঙুল বা মাউস দিয়ে স্বাক্ষর করতে পারেন — অথবা সাদা কাগজে স্বাক্ষর করে তার ছবি তুলে এখানে আপলোড করুন। ছবির বাড়তি সাদা অংশ নিজে থেকেই কেটে স্বাক্ষরটি বাক্সে বসে যাবে। ঐচ্ছিক — অভিভাবক এখন সাথে না থাকলে খালি রাখুন।",
  },
  "offlineAdmission.formUnavailable": {
    en: "The form is unavailable right now. Please try again later.",
    bn: "ফরমটি এখন ব্যবহার করা যাচ্ছে না। পরে আবার চেষ্টা করুন।",
  },
  "offlineAdmission.formFailed": {
    en: "Your application could not be submitted. Please try again.",
    bn: "আপনার আবেদন জমা দেওয়া যায়নি। আবার চেষ্টা করুন।",
  },
  "offlineAdmission.formSentTitle": { en: "Application submitted.", bn: "আবেদন জমা হয়েছে।" },
  "offlineAdmission.formSentDesc": {
    en: "Thank you — your offline admission application has been submitted. The centre will contact you.",
    bn: "ধন্যবাদ — আপনার অফলাইন ভর্তির আবেদন জমা হয়েছে। সেন্টার থেকে আপনার সঙ্গে যোগাযোগ করা হবে।",
  },
  "offlineAdmission.formAnother": { en: "Submit another application", bn: "আরেকটি আবেদন করুন" },
  "offlineAdmission.formSending": { en: "Submitting…", bn: "জমা দেওয়া হচ্ছে…" },
  "offlineAdmission.formSubmit": { en: "Submit application", bn: "আবেদন জমা দিন" },
  // ---- Payment box (owner, voice call 2026-12-09 ~19:03) ----
  // The student clicks the box, then chooses bKash or Cash.
  // bKash shows the receiving number + amount + sender-mobile +
  // TrxID fields; Cash shows only the amount.
  "offlineAdmission.formPaymentTitle": { en: "Payment method", bn: "পেমেন্ট মাধ্যম" },
  "offlineAdmission.formPaymentHint": { en: "Tap the payment box, then choose bKash or Cash.", bn: "পেমেন্টের বাক্সে ক্লিক করুন, তারপর বিকাশ বা ক্যাশ বেছে নিন।" },
  "offlineAdmission.formPaymentBkash": { en: "bKash", bn: "বিকাশ" },
  "offlineAdmission.formPaymentCash": { en: "Cash", bn: "ক্যাশ" },
  "offlineAdmission.formPaymentNumber": { en: "bKash number", bn: "বিকাশ নম্বর" },
  "offlineAdmission.formPaymentNumberHint": { en: "Send the money to this bKash number, then enter your TrxID below.", bn: "এই বিকাশ নম্বরে টাকা পাঠান, তারপর নিচে আপনার ট্রানজেকশন আইডি লিখুন।" },
  "offlineAdmission.formPaymentAmount": { en: "Amount", bn: "টাকার পরিমাণ" },
  "offlineAdmission.formPaymentSenderMobile": { en: "bKash number you sent from", bn: "যে বিকাশ নম্বর থেকে টাকা পাঠিয়েছেন" },
  "offlineAdmission.formPaymentTrxid": { en: "Transaction ID (TrxID)", bn: "ট্রানজেকশন আইডি (TrxID)" },
  "offlineAdmission.formPaymentMethodRequired": { en: "Choose a payment method — bKash or Cash.", bn: "পেমেন্ট মাধ্যম বেছে নিন — বিকাশ অথবা ক্যাশ।" },
  "offlineAdmission.formPaymentBkashIncomplete": { en: "If you choose bKash, enter your bKash number and transaction ID (TrxID).", bn: "বিকাশ বেছে নিলে আপনার বিকাশ নম্বর ও ট্রানজেকশন আইডি (TrxID) লিখতে হবে।" },
  "offlineAdmission.formPaymentAmountHint": { en: "Enter the amount you actually paid.", bn: "আপনি যত টাকা দিয়েছেন, সেই অংক লিখুন।" },
  "offlineAdmission.formPaymentAmountRequired": { en: "Enter the amount you paid.", bn: "আপনি যত টাকা দিয়েছেন, সেই অংক লিখুন।" },
  "offlineAdmission.statusTitle": { en: "Check your admission status", bn: "আপনার ভর্তির অবস্থা দেখুন" },
  "offlineAdmission.statusDesc": { en: "Already applied? Enter the mobile number and date of birth (in words) from your application to check whether it is approved — and download your filled 3-page admission form.", bn: "আগে আবেদন করেছেন? আপনার আবেদনের মোবাইল নম্বর ও জন্ম তারিখ (কথায়) লিখে দেখুন আবেদনটি অনুমোদিত হয়েছে কিনা — আর আপনার পূরণ করা ৩ পৃষ্ঠার ভর্তি ফরম ডাউনলোড করুন।" },
  "offlineAdmission.statusMobile": { en: "Mobile number from your application", bn: "আবেদনের মোবাইল নম্বর" },
  "offlineAdmission.statusDob": { en: "Date of birth (in words, as on your application)", bn: "জন্ম তারিখ (কথায়, আবেদনে যেভাবে লিখেছেন)" },
  "offlineAdmission.statusCheck": { en: "Check status", bn: "অবস্থা দেখুন" },
  "offlineAdmission.statusNotFound": { en: "No application was found with this mobile number and date of birth. Check the details and try again.", bn: "এই মোবাইল নম্বর ও জন্ম তারিখ দিয়ে কোনো আবেদন পাওয়া যায়নি। তথ্যগুলো মিলিয়ে আবার চেষ্টা করুন।" },
  "offlineAdmission.statusPending": { en: "Your application is still waiting for approval. Please check again later.", bn: "আপনার আবেদনটি এখনো অনুমোদনের অপেক্ষায় আছে। পরে আবার দেখুন।" },
  "offlineAdmission.statusRejected": { en: "Your application was not approved. Please contact the centre for details.", bn: "আপনার আবেদনটি অনুমোদিত হয়নি। বিস্তারিত জানতে সেন্টারে যোগাযোগ করুন।" },
  "offlineAdmission.statusApproved": { en: "Congratulations — your application is approved! Download your filled admission form below.", bn: "অভিনন্দন — আপনার আবেদন অনুমোদিত হয়েছে! নিচ থেকে আপনার পূরণ করা ভর্তি ফরম ডাউনলোড করুন।" },
  "offlineAdmission.statusDownload": { en: "Download করুন", bn: "Download করুন" },
  "offlineAdmission.statusDownloading": { en: "Making your PDF…", bn: "আপনার PDF তৈরি হচ্ছে…" },
  "offlineAdmission.statusError": { en: "Something went wrong. Please try again.", bn: "কিছু ভুল হয়েছে। আবার চেষ্টা করুন।" },
  // Send Back (owner, voice call 2026-12-11 ~17:53): a mistaken
  // application is sent back; the student edits the SAME
  // application (photo/signatures kept) and submits again.
  "offlineAdmission.statusSentBack": { en: "Your application was sent back for correction. Please fix the mistake below, edit your application and submit it again.", bn: "আপনার আবেদনটি সংশোধনের জন্য ফেরত পাঠানো হয়েছে। নিচের ভুলটা ঠিক করে আবেদনটি এডিট করে আবার জমা দিন।" },
  "offlineAdmission.editButton": { en: "Edit my application", bn: "আমার আবেদন এডিট করুন" },
  "offlineAdmission.editTitle": { en: "Edit your application", bn: "আপনার আবেদন এডিট করুন" },
  "offlineAdmission.editDesc": { en: "Your previous information is already filled in — correct what is wrong and submit again. Your photo and signatures stay as they are unless you change them.", bn: "আপনার আগের তথ্য বসানো আছে — ভুলটা ঠিক করে আবার জমা দিন। ছবি ও স্বাক্ষর আগের মতোই থাকবে, চাইলে বদলাতে পারবেন।" },
  "offlineAdmission.formResubmit": { en: "Submit again", bn: "আবার জমা দিন" },
  "offlineAdmission.formResentTitle": { en: "Application submitted again.", bn: "আবেদন আবার জমা হয়েছে।" },
  "offlineAdmission.formResentDesc": { en: "Thank you — your corrected application has been submitted again and is waiting for review. The centre will contact you.", bn: "ধন্যবাদ — আপনার সংশোধিত আবেদন আবার জমা হয়েছে এবং পর্যালোচনার অপেক্ষায় আছে। সেন্টার থেকে আপনার সঙ্গে যোগাযোগ করা হবে।" },
  "offlineAdmission.sendBackSetupNeeded": { en: "This service is not ready yet. Please contact the centre — 01618-422240.", bn: "এই সেবাটি এখনো চালু হয়নি। সেন্টারে যোগাযোগ করুন — 01618-422240।" },
  "offlineAdmission.closingTitle": { en: "Admissions are open — apply today", bn: "ভর্তি চলছে — আজই আবেদন করুন" },
  "offlineAdmission.closingDesc": {
    en: "Visit the centre or fill in the form above to apply for the Computer Basics with Graphics Design + AI Course.",
    bn: "Computer Basics with Graphics Design + AI Course-এ ভর্তির জন্য সেন্টারে আসুন অথবা উপরের ফরমটি পূরণ করুন।",
  },
};
