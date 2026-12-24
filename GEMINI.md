---
description: Authoritative product context, UI/UX design restraint, spacing scale, and engineering rules for Afterimage.
---

# Afterimage — Project Rules & Context

You are working on **Afterimage** (`C:\Users\Sanchit\Downloads\AFTERIMAGE\after-image`, branch `main` → `https://github.com/kasht888/afterimage.git`, live at `https://afterimage.web.app`).

Read and obey every rule below before designing, editing, or shipping anything.

---

## 1. Product Philosophy & Context (Never Lose Sight of This)

- **What Afterimage is:** An interpretive note-taking and thought-trail synthesis app — **direction-giving, NOT AI-first**.
- **Core Loop:**
  1. **Keep** — Capture a passage, film scene, line of dialogue, moment, or concept (works offline; auto-saves immediately as step #1 of a new trail). Extracts an **open-ended essence** (thread, hunch, or lingering question — never a closed summary).
  2. **Drift** — Move outward in 4 directions: **Deeper (↑)** (named concept/lineage), **Closer (↓)** (same feeling + same technique in a real work), **Kin (←)** (same feeling + different device/domain), **Stranger (→)** (subtractive/flipped key element on a 1–5 `How far` dial).
  3. **Trails** — Single-line horizontal trail tabs with Search + Journals (book) icon on the topbar; inside each trail: horizontal sliding Carousel or vertical `View as a trail` stack, directional Cuts, hover-revealed `Start new trail →` branching, `Public / Private` toggle, and bottom nav (`Suggest a cut`, `View as a trail`, `Share`, `<` `>`).
  4. **Cosmos** — WebGL2 starfield with essence-based affinity clustering (`Regions → Titles → Words` across `1.4x–4.4x` zoom). **Personal ↔ Social** lives *inside* the starfield: Social pops real users' public trails in as independent astral ice-cyan stars (`#9CE8FF`) with hover inspection — **no separate feed modal, no connecting lines to personal stars, no particle bursts**.

---

## 2. Strict UI/UX Restraint & Anti-Bloat Rules

1. **Subtraction First — Zero Unrequested Chrome:**
   - NEVER invent or bolt on extra floating pills, back buttons, banners, badges, modals, or overlays that the user did not explicitly ask for.
   - If a feature fits inside an existing bar, card, or native interaction (hover, swipe, existing nav), integrate it there instead of creating a new floating container.
2. **Spacing & Clearance Discipline (4px / 8px Scale):**
   - Use a consistent spacing scale: `4, 8, 12, 16, 24, 32, 48px`.
   - Always check clearance against fixed chrome before positioning anything:
     - Top header (`header`) + top `#trail` constellation bar: desktop `#trails` starts at `top: 68px`, mobile at `calc(env(safe-area-inset-top, 0px) + 74px)`.
     - Bottom dock (`.dock`): reserve `bottom: 92px` desktop / `calc(env(safe-area-inset-bottom, 0px) + 86px)` mobile.
   - Never let controls crowd the logo, top-right LED avatar, or `Save as new trail` bar.
3. **Color & Material Discipline:**
   - Ground: cosmic dark `#06070b`.
   - Surfaces: **neutral translucent Liquid Glass** (crisp `1px` specular white rim, subtle top highlight, dark frosted depth).
   - **Color boundaries (strict):**
     - Meadow flower pink (`#F07BB4`) is **ONLY** for Cosmos rail controls — never tint Trails, Drift, modals, or buttons pink.
     - Astral ice-cyan (`#9CE8FF`) is for Social Cosmos stars.
     - Warm white (`#ECE7DF` / `#FFFFFF`) is for personal stars & primary typography.
4. **Typography & Calmness:**
   - Display titles: `Imbue` (`--f-display`), light weight (`260–350`).
   - Reading prose: `Literata` (`--f-read` / `--reading`).
   - UI controls: `Familjen Grotesk` (`--f-ui` / `--ui`).
   - Metadata/counters: `ui-monospace`.
   - Hide native scrollbars visually (`scrollbar-width: none; ::-webkit-scrollbar { display: none }`) while preserving smooth scroll.
   - Never allow blue browser text-selection highlights outside `input`, `textarea`, and the in-app Reader body (`.ai-rd-body`).
   - Replace native `window.confirm` / `window.alert` with in-app Liquid Glass dialogs (`window.__AI_CONFIRM`, `window.__AI_ALERT`).
5. **Progressive Disclosure:**
   - Secondary actions (e.g., `Start new trail →`, star details, delete icons) stay quiet until hover/focus (with graceful `@media (hover: none)` fallbacks on touch devices).
6. **Desktop vs. Mobile Strict Separation:**
   - Mobile-only layout and touch gestures belong exclusively in `public/ui/mobile-overrides.css` (`@media (max-width: 640px)`) and `public/ui/mobile-ux.js`. Never regress desktop when editing mobile or vice versa.

---

## 3. Engineering & Deployment Rules

- **Skill Activation:** Load `afterimage-ui-ux` before any UI/CSS/layout work, and `afterimage-dev` before backend, bundle, state, or deployment changes.
- **Zero-Dep Node 22 Backend:** Never add external npm dependencies to root `package.json`. Keep `src/db.js`'s GCS-FUSE JSON fallback intact for Cloud Run (`/data`).
- **Cache Busting (Mandatory):**
  - Editing `public/ui/assets/index-Dv98NfhE.js` → bump `?v=N` in `public/ui/index.html`.
  - Editing `public/ui/assets/space-Bqmtst6N.js` → bump `?v=N` inside `index-Dv98NfhE.js`.
  - Major shell UI changes → bump `CACHE_NAME` in `public/ui/sw.js`.
- **Verification Before Every Commit:**
  - Run `node --check <file>` on every modified `.js` file.
  - Shell is **Windows PowerShell 5.1** (use `;`, never `&&` or `||`).
- **Deploy Command (Cloud Shell):**
  `git -C afterimage pull && bash afterimage/deploy-cloudrun.sh`
