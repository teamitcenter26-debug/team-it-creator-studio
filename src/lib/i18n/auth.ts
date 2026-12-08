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
    en: "Enter the registration number and mobile number the owner gave you, and your certificate file will download.",
    bn: "মালিক আপনাকে যে রেজিস্ট্রেশন নম্বর ও মোবাইল নম্বর দিয়েছেন সেগুলো দিন, আপনার সার্টিফিকেট ফাইল ডাউনলোড হবে।",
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
  "admission.step1Title": { en: "Fill in the application form", bn: "আবেদন ফর্মটি পূরণ করুন" },
  "admission.step1Text": {
    en: "Click the “Apply now” button and fill in the online admission form.",
    bn: "“এখনই আবেদন করুন” বোতামে ক্লিক করে অনলাইন ভর্তি ফর্মটি পূরণ করুন।",
  },
  "admission.step2Title": { en: "Send the fee via bKash", bn: "bKash-এ ফি পাঠান" },
  "admission.step2Text": {
    en: "Send ৳3,000 to bKash Personal 01778742446 and enter your Sender Number and TrxID in the form.",
    bn: "bKash Personal 01778742446 নম্বরে ৳৩,০০০ পাঠান এবং ফর্মে আপনার Sender Number ও TrxID দিন।",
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
    en: "Thank you — your admission application has been submitted. Your admission will be confirmed after your payment is verified.",
    bn: "ধন্যবাদ — আপনার ভর্তির আবেদন জমা হয়েছে। আপনার পেমেন্ট যাচাই করে ভর্তি নিশ্চিত করা হবে।",
  },
  "admission.formAnother": { en: "Submit another application", bn: "আরেকটি আবেদন করুন" },
  "admission.formSending": { en: "Submitting…", bn: "জমা দেওয়া হচ্ছে…" },
  "admission.formSubmit": { en: "Submit application", bn: "আবেদন জমা দিন" },
};
