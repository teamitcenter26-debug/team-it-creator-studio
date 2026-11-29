# Team IT Creator Studio — Phase 1

Public website foundation. A product of Team IT Center.

## Stack
- Next.js 14.2.35 (App Router) + TypeScript + Tailwind CSS 3.4
- No auth, no payment, no AI APIs in Phase 1.

## Run (Windows 11, 8 GB RAM)
```bash
npm install
npm run dev
```
Open http://localhost:3000

Production build:
```bash
npm run build
npm start
```

## Windows setup (from the zip)
1. Copy `team-it-creator-studio-windows.zip` to the Windows PC and extract it.
2. Open a terminal in the extracted folder and run:
```bash
npm install
npm run dev
```
3. Open http://localhost:3000 in the browser.
4. IMPORTANT: do NOT copy `node_modules` or `.next` from the Linux machine — they are not in the zip. Run `npm install` fresh on Windows so Windows-compatible binaries are installed. `npm run build` then `npm start` gives the production version.

## Pages (17)
`/`, `/about`, `/features`, `/video-studio`, `/image-upscaler`,
`/metadata-generator`, `/vector-scripts`, `/pricing`, `/faq`,
`/contact`, `/support`, `/privacy-policy`, `/terms`, `/refund-policy`,
`/cookie-policy`, `/ai-disclaimer`, `/copyright-ip`

## Important rules (Phase 1)
- Image Upscaler is a separate Windows desktop app — not a vector tool.
- Metadata Generator previews are nonfunctional demonstrations.
  The IP Risk Checker never implies IP clearance or stock acceptance.
- Vector Scripts: Code Viewer + Copy Code only. No Download button.
- Pricing is provisional.
