# Afterimage — Project Handoff & Continuation Context

Authoritative project context for **Afterimage** (kept in sync with `GEMINI.md` and `.agents/skills/{afterimage-ui-ux,afterimage-dev}/SKILL.md`).

---

## 1. Project Identity & Live Infrastructure

- **Product:** **Afterimage** — interpretive note-taking and thought-trail synthesis (**direction-giving, not AI-first**). Capture Keeps (works offline), Drift in 4 directions (**Deeper**, **Closer**, **Kin**, **Stranger**), organize **Trails** with directional **Cuts**, and explore **Cosmos** (Personal + in-starfield Social layer).
- **Local Repo:** `C:\Users\Sanchit\Downloads\AFTERIMAGE\after-image`
- **GitHub Repo:** `https://github.com/kasht888/afterimage.git` (branch: `main`)
- **Primary Live URL (Cloud Run + Firebase Hosting):** `https://afterimage.web.app`
  - GCP Project: `project-a0de2796-ea26-43bb-980` · Region: `asia-south1` · GCS Bucket: `gs://afterimage-data-657315840353`
  - **Deploy via Cloud Shell:**
    ```bash
    git -C afterimage pull && bash afterimage/deploy-cloudrun.sh
    ```
- **Admin Logs:** `https://afterimage.web.app/admin/logs`
- **Runtime:** Pure Node.js `>=22` (ESM, **zero external npm dependencies** in root `package.json`).

---

## 2. Current Architecture & Live Features

### Backend (`src/`)
- `src/server.js` — HTTP server, gzipped static serving, HTML injection, `/api/*` routes.
- `src/pipeline.js` & `src/drift.js` — Keep ingestion with **open-ended essence extraction** (`afterimage_stage1_deep_v10`), 4-direction Drift (`afterimage_drift_expand_deep_v9`, `Open | Academic` filter), Stranger 1–5 `How far` dial (default `2`), anti-cliché banlist, and direct human voice.
- `src/affinity.js` & `src/uiAdapter.js` — TF-IDF essence-based affinity layout for Cosmos star clustering.
- `src/socialStore.js` — Real-user Social Cosmos (`/api/social/{cosmos,publish,unpublish,follow,save}`), aggregates real accounts + non-private trails from `sessions/u_<uid>/` and enforces `visibility: 'private'` via `syncVisibility()`.
- `src/reader.js` & `src/mediaFetch.js` — SSRF-safe in-app Reader (`GET /api/reader`) and 650ms `Promise.any` source lookup (`GET /api/source`) supporting `open` and `academic` filters.
- `src/db.js`, `src/auth.js`, `src/firebaseAuth.js` — SQLite locally / GCS-FUSE-safe `auth-db.json` on Cloud Run; Google, Phone, and Email/Password auth; monthly swipe tracking (`plan`, `swipes_month`, `swipes_used`, `institute_id`); account deletion cleans both session data and Social Cosmos.
- `src/sessions.js` — Per-user isolated `synthesis.md`, `drift.json`, `feedback.json`, `trails.json` (`GET/POST /api/trails`).

### Frontend (`public/ui/`)
- `public/ui/index.html` — Bundle entry `./assets/index-Dv98NfhE.js?v=35`, PWA + service worker (`sw.js`, `afterimage-shell-v3`).
- `public/ui/assets/index-Dv98NfhE.js` — Core app (Drift, Cosmos, Trails, Keep). Auto-saves every Keep as trail step #1 (with offline queue fallback), preserves trail flow & cursor position when saving a trail and returning to Drift, exposes `window.__AI_BRANCH_FROM`, `window.__AI_SET_TRAIL_VISIBILITY`, `window.__AI_DELETE_TRAIL`, `window.__AI_OPEN_TRAIL`.
- `public/ui/live-extras.js` & `public/ui/live-overrides.css`:
  - Smart 2-turn Drift prefetching + `/api/source` prefetching.
  - In-app Liquid Glass Reader Drawer (`window.__AI_OPEN_READER`) with text highlight → `Keep this line`.
  - In-app Liquid Glass Confirm/Alert dialogs (`window.__AI_CONFIRM`, `window.__AI_ALERT`).
  - Bottom-right `Open | Academic` Drift lens toggle.
  - **In-starfield Social Cosmos**: `Personal | Social` toggle pops real users' public trails directly into the starfield as independent astral ice-cyan (`#9CE8FF`) pinpoint stars with spring pop-in and hover inspection popover (`@username`, LED avatar, traces, `Follow`, `Save trail`, `Drift →`) — no separate modal, no connecting lines, no burst.
  - Skippable 5-step onboarding guide, Cosmos unlock gate (`10 drifts or 3 saved trails`), Spring-sliding dock thumb, Afterimage Pro sheet.
- `public/ui/trails-redesign.js` — Single-line horizontal trail slider + Search + icon-only Journals (book) toggle on topbar; folder header with editable title, count, `Public / Private` toggle, and delete icon; horizontal Carousel / vertical `View as a trail` body with hover-revealed `Start new trail →` branching; bottom nav with dot pager / long-trail scrubber (>12 traces), `Suggest a cut`, `View as a trail`, `Share`, and `<` `>` arrows.
- `public/ui/bot-avatar.js` & `public/ui/bot-studio.html` — LED Matrix default character studio; `46px` top-right floating avatar when logged in.
- `public/ui/holo-share.js` — Transparent Share dossier with live pointer-tracking LED bot face.
- `public/ui/mobile-overrides.css` & `public/ui/mobile-ux.js` — Strictly isolated mobile layout & 4-way haptic touch gestures.

---

## 3. Customizations & Skills Installed

- **Always-on Rules:** `GEMINI.md` (repo root)
- **UI/UX Design Skill:** `.agents/skills/afterimage-ui-ux/SKILL.md` (also mirrored in `~/.gemini/config/skills/afterimage-ui-ux/SKILL.md`)
- **Developer Skill:** `.agents/skills/afterimage-dev/SKILL.md` (also mirrored in `~/.gemini/config/skills/afterimage-dev/SKILL.md`)
