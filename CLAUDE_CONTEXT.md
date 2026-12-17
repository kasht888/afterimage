# Afterimage — Project Handoff & Continuation Context

Use this file to pick up development on **Afterimage** with full context on architecture, recent decisions, UI rules, deployment, and next steps.

---

## 1. Project Identity & Live Infrastructure

- **Product:** **Afterimage** — keep passages, film scenes, lines of dialogue, concepts, and moments, then drift between them across 4 interpretive directions (**Deeper**, **Closer**, **Kin**, **Stranger**), explore them as a **Cosmos** constellation, and save **Trails** with directional **Cuts**.
- **Local Repo:** `C:\Users\Sanchit\Downloads\AFTERIMAGE\after-image`
- **GitHub Repo:** `https://github.com/kasht888/afterimage.git` (branch: `main`, latest commit: `8553c5f`)
- **Primary Live URL (Cloud Run + Firebase Hosting):** `https://afterimage.web.app`
  - GCP Project: `project-a0de2796-ea26-43bb-980` · Region: `asia-south1`
  - **Deploy via Cloud Shell:**
    ```bash
    git -C afterimage pull && bash afterimage/deploy-cloudrun.sh
    ```
- **Secondary Live URL (Render, auto-deploys on `git push origin main`):** `https://after-image.onrender.com`
- **Admin Logs:** `https://afterimage.web.app/admin/logs` (password: `sandylan69`)
- **Runtime:** Pure Node.js `>=22` (ESM, **zero external npm dependencies** on the server — keep the root `package.json` dependency-free so Cloud Run builds stay fast).

---

## 2. Architecture & File Map

### Backend (`src/`)
- `src/server.js` — HTTP server, API routes, static asset serving, HTML script/CSS injection (`live-overrides.css`, `mobile-overrides.css`, `live-extras.js`, `mobile-ux.js`, `bot-avatar.js`, `holo-share.js`, `cosmos-constellation.js`), `/admin/logs`, `/verify-email`.
- `src/pipeline.js` & `src/drift.js` — 4-lens interpretive synthesis (`data/synthesis.md` + `skills/*`) and 4-direction drift generation (Stranger `far` dial defaults to **level 2**).
- `src/llmClient.js` — Multi-provider LLM client (Vertex AI / Gemini, Cerebras, etc.) + `resolvePrefetchModels` for fast background drift prefetch.
- `src/db.js` — Auth & user database using Node built-in `node:sqlite`, with **automatic GCS-FUSE fallback** (`auth-db.json`) when running on Cloud Run (`process.env.K_SERVICE` + `/data`, because SQLite WAL/locking fails on GCS FUSE) + legacy `users.json` migration.
- `src/auth.js` & `src/mailer.js` — Username-or-email login, signup, 6-digit email verification (`POST /api/auth/signup`, `POST /api/auth/verify`, `POST /api/auth/resend-verification`, `GET /verify-email`, `POST /api/auth/avatar`). Zero-dep Resend HTTPS + raw TLS/STARTTLS SMTP + dev-code preview fallback when mail env vars aren't set.
- `src/sessions.js`, `src/synthesisStore.js`, `src/uiAdapter.js`, `src/eventLog.js`, `src/webSearch.js`, `src/mediaFetch.js` — Per-user stores, UI state adapter, telemetry/logging, and media/web enrichment.

### Frontend (`public/ui/`)
- `public/ui/index.html` — Main HTML shell, PWA meta tags, service worker registration, and module entry (`./assets/index-Dv98NfhE.js?v=13`).
- `public/ui/assets/index-Dv98NfhE.js` — Core bundled frontend app (Drift, Cosmos, Trails, Keep, Auth hooks). Exposes `window.__AI_GET_NODE` and `window.__AI_MERGE_PREFETCH` for live prefetch hydration.
- `public/ui/assets/index-DTWMN2CV.css` — Core base styles.
- `public/ui/assets/space-Bqmtst6N.js` — WebGL2 Cosmos starfield & constellation renderer (imported as `./space-Bqmtst6N.js?v=2` inside `index-Dv98NfhE.js`; stars are slightly pixelated to match brand).
- `public/ui/assets/glyph-meadow-Dto3jxca.js` — Interactive Keep-screen meadow/grass background (`maxDpr: 1.25`).
- `public/ui/live-overrides.css` & `public/ui/live-extras.js` — Desktop & shared UI enhancements:
  - End-to-end drift prefetch (concurrency 2, hover priority, epoch cancellation, fetch dedup).
  - Bulletproof `Specify?` inline dropdown positioning (`getBoundingClientRect()`, `ResizeObserver`).
  - Keep synthesis pixel DNA loaders (2 readings only: *Form* & *Cosmos corner*; the 4 direction rows are hidden; no animation on the `Resynthesize` button).
  - Trail repeat fix (entering Keep / completing Keep / saving a trail starts a fresh trail).
  - Directional Trail Pair Cuts (`pairCuts["leftId>rightId"]` — swapping/reordering clears mismatched cuts; `.sglow` ASCII halo removed behind `#cutEd`).
  - Keyboard shortcuts (`WASD`/Arrows to move, `Shift+Dir` to refresh direction, `1-4` tabs, `R` refresh all, `T` add/save trail, `Shift+T` save as new trail, `Q` read more, `Z` share, `Ctrl+Z` back in trail).
- `public/ui/cosmos-constellation.js` — Interactive brightness-by-proximity constellation lines + 3-stage Cosmos zoom:
  - Zoomed out (`Regions`): affinity-mapped cluster titles only, zero star text.
  - Mid zoom (`Titles`): star titles on hover/focus/search only.
  - Zoomed in (`Words`): center-only (`data-center="1"`) 3–4 word (`...`) preview; titles only on hover.
- `public/ui/bot-avatar.js` & `public/ui/bot-studio.html` — Reddit-style WebGL2 pixel character avatar studio. Top-right shows borderless floating character **only when logged in** (hidden for guests; `@username` glides in on hover).
- `public/ui/holo-share.js` — Holographic pixelated share card generator.

### Mobile UI & Native App (`public/ui/mobile-*`, `mobile/`, `.github/workflows/`)
- **Strict Separation Rule:** ALL mobile-only layout & touch gestures live exclusively in `public/ui/mobile-overrides.css` (`@media (max-width: 640px)`) and `public/ui/mobile-ux.js` (`PHONE.matches` + `pointerType === 'touch'`). **Never alter desktop UI when tweaking mobile.**
- `public/ui/mobile-overrides.css` & `public/ui/mobile-ux.js`:
  - 4-edge compass layout (`DEEPER` top, `CLOSER` bottom, `KIN` left rotated `-90deg`, `STRANGER` right rotated `90deg`).
  - Trail centered at top (`top: 22px`) with full-width horizontal scroll (`max-width: calc(100vw - 24px)`) so past & future (`.ahead`) trail points never clip; `Save trail` tucked directly underneath (`margin-top: -24px`).
  - Stranger `.dial` rotated `-90deg` at bottom-right (`bottom: 124px`) so levels 1→5 increase upward.
  - Transparent `header` + `viewport-fit=cover` + `#space` at `100vw × 100lvh` so stars show continuously behind the top & bottom bars.
  - 60fps damped 4-way touch swipe (including up-to-down `deeper` without triggering pull-to-refresh) with **Afterimage chromatic ghost trail** (`#5AA6F2` sky + `#F2A65A` amber + soft blur decay).
  - **Directional Fill Bar + Pixelated Circular Celestial Space Timer Lock-In:** dragging toward a direction peeks at the thought and charges a glowing edge bar + orbital SVG ring with a crisp pixelated 4-point star & orbiting pixel dot (`~620ms` hold). Once filled to 100%, the star stays locked and **commits only when you let go** (`pointerup`); pulling back or releasing early cancels smoothly.
- **PWA:** `public/ui/manifest.webmanifest`, `public/ui/sw.js` (network-first shell cache, never caches `/api/` or `/admin`), and crisp pixel-art PNG icons in `public/ui/icons/` (`icon-180.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).
- **Capacitor Native Wrapper (`mobile/`):**
  - `mobile/capacitor.config.json` (`appId: "app.afterimage.mobile"`, points to `https://afterimage.web.app`, dark `#06070b` splash & translucent status bar, offline fallback `mobile/www/index.html`).
  - `mobile/package.json` (`@capacitor/core`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/splash-screen`).
  - `.github/workflows/build-mobile.yml` — Manual GitHub Action (`workflow_dispatch`) that builds and uploads `afterimage-android-apk` (debug `.apk`) in the cloud.

---

## 3. Brand, Aesthetic & Writing Guidelines

- **Visual Aesthetic:** Cosmic dark (`#06070b` ground), warm amber (`#F2A65A`) + cool sky (`#5AA6F2`) chromatic afterimage accents, subtle pixelated stars & crisp pixel-art icons (`shape-rendering="crispEdges"`), editorial Literata / Familjen Grotesk / Imbue typography.
- **Synthesis Writing Style ("Abstract Eyes / Akshat"):**
  - Direct, unpretentious, casual, exploratory — reads like someone thinking out loud with a clear point of view.
  - **Avoid** hyped/corporate/salesy buzzwords ("elevate", "unlock", "game-changing").
  - **No em dashes (`—`)** in generated synthesis prose; use commas, full stops, or shorter sentences.

---

## 4. Critical Engineering Constraints & Gotchas

1. **Cache Busting:**
   - Whenever editing `public/ui/assets/index-Dv98NfhE.js`, bump `?v=N` in `public/ui/index.html` (currently `?v=13`).
   - Whenever editing `public/ui/assets/space-Bqmtst6N.js`, bump `?v=N` inside `public/ui/assets/index-Dv98NfhE.js` (currently `?v=2`).
2. **Always Syntax-Check JS Before Committing:**
   - Run `node --check <file>` on every modified `.js` file.
3. **Cloud Run Env Vars & Storage:**
   - `deploy-cloudrun.sh` uses `--update-env-vars` (never `--set-env-vars`) so live secrets/mail vars aren't wiped on redeploy, and sets `PUBLIC_URL=https://afterimage.web.app`.
   - `/data` on Cloud Run is GCS FUSE — keep `src/db.js`'s JSON fallback intact for Cloud Run.
4. **Performance Guardrails (Already Optimized — Don't Regress):**
   - `FoilDrift` WebGL pauses when not on Drift/Cosmos/Login.
   - Avoid live `backdrop-filter` blur over full-screen WebGL2 canvases and avoid `getBoundingClientRect()` inside 60fps `requestAnimationFrame` loops.
   - DNA loaders idle at 0% CPU when nothing is loading.
5. **Local Dev Shell:** User is on Windows PowerShell 5.1 (no `&&`/`||`; use `;`).

---

## 5. Natural Next Steps / Pending Roadmap

- **Google Play Store Release:** Generate a release keystore, add a signed `.aab` job to `.github/workflows/build-mobile.yml`, and add a `/privacy` policy page on `afterimage.web.app` (required by both Play Store & App Store).
- **iOS TestFlight / App Store:** Add a macOS GitHub Actions workflow to build, sign, and upload `.ipa` to TestFlight once the user's Apple Developer account is ready.
- **Backend Loading Speedups:** Further reduce Keep/Drift latency (parallelizing/streaming synthesis steps, faster model routing).
- **Live Verification Emails:** Configure `RESEND_API_KEY` (or SMTP vars) on Cloud Run so signup verification codes send real emails instead of dev-preview codes.
