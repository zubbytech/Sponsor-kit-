# Animation Skill Library — changes summary

Built 2026-12-29. Changes are in the local working tree only — **not pushed to GitHub**.

## What was added

- **Animation Library page** (`src/components/AnimationLibrary.tsx`): search box,
  category filter chips with counts (3D Shorts 27, Animated Shorts 11, 2D & Anime 7,
  Remotion 4, Blender 4, What-If 3, Manim 3, Motion Graphics 1), responsive card grid
  (1/2/3/4 columns), 24 cards at a time with "Load more", lazy-loaded thumbnails.
  Each card: thumbnail, title, creator credit ("by <channel>"), category tag,
  **Watch tutorial** (creator's YouTube video) and **Get the skill** (creator's own
  download link — skill files are NOT rehosted or claimed as SponsorKit's).
- **Attribution framing**: intro copy + footer disclaimer on the library page state
  SponsorKit is a curated directory linking out to each creator, with a takedown
  contact (support@sponsorkit.app). Browsing is free; copy notes tested picks/install
  guides are included with Creator Plus ($5/mo), linking to existing pricing.
  No separate $2 charge was implemented.
- **Navigation**: "Animation Library" top-nav item between Calculator and Pricing
  (`src/App.tsx`), plus entries in the workspace menu drawer
  (`src/components/MenuDrawer.tsx`, new `'library'` view tab) and the footer.
- **Homepage teaser**: new section "03. Animation Skill Library" between Sponsor
  Discovery (02) and Pricing (renumbered 03 → 04), showing 8 cards and a
  "View all 60 skills" button. Library code/data is lazy-loaded as its own chunk
  (~27 kB, ~8 kB gzip) so the homepage bundle barely grows.
- **Data**: `src/data/skills.ts` generated from the research pack CSV
  (60 entries: title, channel, video URL, skill URL, category, thumbnail path).
- **Thumbnails**: `public/skills/` — 60 JPGs resized to 640px wide, quality 75
  (2.8 MB total, down from 13 MB at 1280px).
- **SEO**: `public/robots.txt` and `public/sitemap.xml` (homepage URL; SPA, so one
  indexable URL for now).
- **Naming fix**: "Studio Pro" → "Creator Pro" everywhere user-facing
  (`src/types/kit.ts`, `server.ts` plan catalog, `src/components/LegalModal.tsx`,
  `index.html`). "Studio Proof" feature name unchanged.

## Files changed / added

Modified: `src/App.tsx`, `src/components/MenuDrawer.tsx`, `src/types/kit.ts`,
`src/components/LegalModal.tsx`, `server.ts`, `index.html`
Added: `src/components/AnimationLibrary.tsx`, `src/data/skills.ts`,
`public/skills/*.jpg` (60), `public/robots.txt`, `public/sitemap.xml`,
`ANIMATION-LIBRARY-CHANGES.md`, `animation-library-preview.png` (screenshot, optional to commit)

## Verification

- `bun install` OK; `bun run lint` (tsc --noEmit) passes with no errors.
- `bun run build` passes. New lazy chunk `AnimationLibrary-*.js` 27.08 kB
  (7.99 kB gzip). Pre-existing warning: main chunk 905 kB (269 kB gzip) — that
  predates this change (Firebase etc.); library data is not in it.
- Ran the production server locally and headless-checked with Chromium:
  nav shows "Animation Library", page heading "60 free AI animation skills",
  24 cards initially, search "blender" filters to 4. Screenshot:
  `animation-library-preview.png`. `/robots.txt` and thumbnails serve 200.

## Paystack diagnosis (live site)

Good news: **Paystack is actually configured and working at the key level.**
`GET https://sponsor-kit.onrender.com/api/paystack/status` returns
`configured: true`, live secret + public keys present, `keyValid: true`,
no key issue, default currency USD, USD→NGN rate 1550.

So the earlier "checkout disabled" impression most likely came from the
signed-out state: the checkout modal requires Google sign-in first
("Sign In with Google to Pay…"), and `/api/paystack/initialize` returns 401
without a Firebase token. There is no code bug disabling checkout.

Things for Zubby to confirm/finish in dashboards (names only, no values here):
1. Render → service → Environment: `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`
   (already set and valid), optionally `PAYSTACK_CURRENCY` (USD/NGN) and
   `PAYSTACK_USD_TO_NGN_RATE` (currently effectively 1550 — update if you want
   a different conversion; ₦ price = USD price × this rate).
2. Paystack Dashboard → Settings → API Keys & Webhooks: set the webhook URL to
   `https://sponsor-kit.onrender.com/api/paystack/webhook` (endpoint exists in
   `server.ts`).
3. If USD charges fail with a currency error, the server automatically retries
   in NGN; to charge in USD natively, USD must be enabled on the Paystack
   merchant account (ask Paystack support / check settlement settings).
4. Do one real end-to-end test: sign in with Google on the live site, buy
   Creator Plus ($5), confirm the plan activates and the receipt saves.
   (Not done here — needs Zubby's account/payment.)

Note: several error messages in the code still say "AI Studio Settings →
Secrets" — on Render those settings live in Render → Environment. Cosmetic;
can be reworded later.

## How to deploy

No `render.yaml` in the repo, so Render settings (build/start commands, env vars)
live in the Render dashboard; the service presumably auto-deploys from the GitHub
repo's main branch. To ship: commit and push these changes to
`github.com/zubbytech/Sponsor-kit-`, then confirm the Render deploy succeeds
(or trigger "Manual Deploy" in Render if auto-deploy is off). Build command
should run the Vite build (`bun run build` / `npm run build`) and start should
run the Express server (`server.ts`) — unchanged by this work.

## Left undone / next steps

- Push to GitHub + Render deploy (needs Zubby's GitHub access/approval).
- Real Paystack purchase test with a signed-in account (above).
- "Tested picks & install guides" for Creator Plus are copy only — the actual
  guides/ratings content still needs to be created before advertising it as a
  paid benefit.
- Optional: deep-linkable `/library` URL + per-page meta (SPA currently switches
  views in-state), and rewording the "AI Studio Secrets" error strings to Render.
