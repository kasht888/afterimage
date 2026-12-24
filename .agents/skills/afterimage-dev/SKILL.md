---
name: afterimage-dev
description: >-
  Full-stack developer architecture, global frontend hooks, persistence rules,
  cache-busting, verification, and Cloud Run deployment runbook for Afterimage.
  Use before editing backend routes, frontend bundle/scripts, auth, storage, or deploying.
---

# Afterimage Developer & Engineering Skill

Use this skill for any backend (`src/`), frontend (`public/ui/`), auth, offline sync,
database, performance, or deployment task in Afterimage.

---

## 1. Architecture & Source-of-Truth File Map

### Backend (`src/` — Pure Node.js >=22 ESM, Zero External NPM Dependencies)
- `src/server.js` — HTTP server, static gzipped asset serving, HTML injection (`BOOT_VER`), all `/api/*` routes.
- `src/pipeline.js` — Keep ingestion (`POST /api/keeps`), open-ended essence extraction, 4-direction Stage 1 synthesis.
- `src/drift.js` — 4-direction Drift expansion (`POST /api/drift/expand`, `filter: 'open' | 'academic'`), Stranger 1–5 dial (`POST /api/drift/stranger`), refresh blacklist, streak rules.
- `src/affinity.js` & `src/uiAdapter.js` — TF-IDF essence affinity layout for Cosmos stars & cross-keep links.
- `src/socialStore.js` — Real-user Social Cosmos (`/api/social/{cosmos,publish,unpublish,follow,save}`), scans `sessions/u_<uid>/` + respects `visibility: 'private'` via `syncVisibility()`.
- `src/reader.js` — SSRF-safe in-app article/metadata reader (`GET /api/reader`).
- `src/mediaFetch.js` — 650ms `Promise.any` source lookup (`GET /api/source`) supporting `open` and `academic` filters.
- `src/db.js` — Auth DB (`node:sqlite` locally, automatic GCS-FUSE-safe `auth-db.json` on Cloud Run `/data`), stores `plan`, `swipes_month`, `swipes_used`, `institute_id`, `listUsers()`.
- `src/auth.js` & `src/firebaseAuth.js` — Email/password + Google + Phone Firebase Auth, `listPublicUsers()`, `deleteAccount()` (also cleans Social Cosmos).
- `src/sessions.js` — Per-visitor/user isolated sessions (`synthesis.md`, `drift.json`, `feedback.json`, `trails.json`).
- `src/feedbackStore.js` & `src/eventLog.js` — Node feedback steering and `/admin/logs` telemetry.

### Frontend (`public/ui/`)
- `public/ui/index.html` — Shell HTML + bundle import (`./assets/index-Dv98NfhE.js?v=35`).
- `public/ui/assets/index-Dv98NfhE.js` — Core minified app bundle. Key global hooks:
  - `window.__AI_GET_NODE(id)` — Look up any trace node.
  - `window.__AI_MERGE_PREFETCH(id, data)` — Hydrate prefetched Drift directions.
  - `window.__AI_KEEP_AS_TRAIL(id, raw)` — Auto-save Keep as trail step #1.
  - `window.__AI_SWAP_TRAIL_ITEM(oldId, newId, raw)` — Swap offline placeholder ID after sync.
  - `window.__AI_OPEN_TRAIL(idx)` — Open a specific saved trail in Trails.
  - `window.__AI_DELETE_TRAIL(idx)` — Delete a saved trail.
  - `window.__AI_SET_TRAIL_VISIBILITY(idx, 'public'|'private')` — Toggle trail privacy & sync to `/api/trails`.
  - `window.__AI_BRANCH_FROM(id, label)` — Start a brand-new trail in Drift from any trace.
- `public/ui/live-extras.js` & `public/ui/live-overrides.css` — Prefetching (2-turn smart prefetch), Offline queue drain, In-app Reader (`window.__AI_OPEN_READER`), In-app Liquid Glass dialogs (`window.__AI_CONFIRM`, `window.__AI_ALERT`), `Open | Academic` filter pill, In-starfield Social Cosmos, Pro sheet (`window.__AI_OPEN_PRO`), Firebase Auth UI, Onboarding guide, Cosmos zoom & unlock gate.
- `public/ui/trails-redesign.js` — Trails Shadow DOM studio (single-line slider + Search + Journals book icon, Carousel / Trail mode, hover `Start new trail →`, `Public / Private` toggle, long-trail scrubber, bottom action bar).
- `public/ui/cosmos-constellation.js` — Cursor-only animated constellation lines + 3-stage zoom declutter.
- `public/ui/bot-avatar.js` & `public/ui/bot-studio.html` — LED Matrix default pixel avatar renderer & studio.
- `public/ui/holo-share.js` — Transparent share dossier with live pointer-tracking LED avatar.
- `public/ui/mobile-overrides.css` & `public/ui/mobile-ux.js` — Phone-only layout & 4-way haptic swipe engine.
- `public/ui/sw.js` — Network-first offline shell service worker (`afterimage-shell-v3`).

---

## 2. Engineering Checklist (Every Change)

1. **Read First:** Inspect the exact target lines before editing. Keep diffs surgical and minimal.
2. **Cache Busting:**
   - Edited `index-Dv98NfhE.js`? Increment `?v=N` in `public/ui/index.html`.
   - Edited `space-Bqmtst6N.js`? Increment `?v=N` inside `index-Dv98NfhE.js`.
   - Changed shell behavior/assets significantly? Bump `CACHE_NAME` in `public/ui/sw.js`.
3. **Syntax & Smoke Verification (Windows PowerShell 5.1 — use `;`, not `&&`):**
   ```powershell
   cd C:\Users\Sanchit\Downloads\AFTERIMAGE\after-image
   node --check <modified-file.js>
   ```
   For backend route changes, also run a quick local Node import/endpoint verification before pushing.
4. **Performance Guardrails:**
   - Never call `getBoundingClientRect()` inside 60fps `requestAnimationFrame` loops.
   - Keep `backdrop-filter` off full-screen WebGL2 canvases.
   - Keep root `package.json` zero-dependency.
5. **Commit & Push:**
   - Stage only intended files (`git add <files>`), commit with a clear message, push to `origin main`.
   - Provide the Cloud Shell deploy command when ready:
     `git -C afterimage pull && bash afterimage/deploy-cloudrun.sh`
