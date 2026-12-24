---
name: afterimage-ui-ux
description: >-
  UI/UX design system, spacing scale, Liquid Glass tokens, layout clearance rules,
  Emil Kowalski / Rauno Freiberg / Jakub Krehel craft standards, and anti-bloat
  design checklist for Afterimage. Use before ANY visual, layout, CSS, component,
  animation, or mobile/desktop UX change in Afterimage.
---

# Afterimage UI/UX Design Skill

Pairs Afterimage's product identity with the world-class design engineering
standards in `design-engineering-vault` (Emil Kowalski, Vercel/Rauno Freiberg,
Jakub Krehel, Paul Bakaus Impeccable, Anthropic Frontend Design).

---

## 1. Core Craft Laws (Non-Negotiable)

1. **Restraint Over Addition (Experience + Operate Mode):** The user's thought and starfield lead; chrome recedes. NEVER invent unrequested floating pills, back buttons, status banners, modals, bursts, or lines.
2. **Concentric Geometry & Optical Alignment:**
   - Nested surfaces obey `outerRadius = innerRadius + padding`.
   - Buttons with icons get `2px` less padding on the icon side.
   - Never change `font-weight` on `:hover` (causes micro-layout jitter).
3. **Emil Kowalski Motion Discipline:**
   - Never use `transition: all` — list exact properties (`transform`, `opacity`, `border-color`, `color`).
   - Use `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for enters/exits and `cubic-bezier(0.32, 0.72, 0, 1)` for drawers/sheets. **Never `ease-in` on enters.**
   - Tactile press feedback: `:active { transform: scale(0.97); }` (`120–160ms`).
   - UI popovers/sheets animate from `scale(0.95); opacity: 0` (never `scale(0)`), keeping durations `<280ms`.
   - Never animate high-frequency keyboard shortcuts. Honor `prefers-reduced-motion`.
4. **Zero-Papercut Interaction Hygiene (Rauno / Vercel):**
   - Decorative glows & ambient layers ALWAYS have `pointer-events: none`.
   - Scrollable modals/drawers/panels ALWAYS have `overscroll-behavior: contain` and hidden native scrollbars (`scrollbar-width: none; ::-webkit-scrollbar { display: none }`).
   - Hover-only UI states live inside `@media (hover: hover)` so mobile touch never latches `:hover`.
   - Use `tabular-nums` on step counters (`03 / 12`), real ellipsis `…`, curly quotes `“` `”`, and `min-width: 0` on truncating flex children.
   - Replace native `window.confirm`/`window.alert` with in-app Liquid Glass dialogs (`window.__AI_CONFIRM`, `window.__AI_ALERT`).

---

## 2. Afterimage Design Scale (Tokens & Clearance)

### Spacing Scale (4px Base Grid)
`4px` (inline icon gap) · `8px` (pill gaps) · `12px` (card rhythm) · `16px` (mobile padding) · `24px` (desktop outer margin) · `28px` (folder sheet horizontal padding) · `32–48px` (major breathing zones).

### Fixed Chrome Clearance Zones
| Zone | Desktop (`> 640px`) | Mobile (`<= 640px`) |
| :--- | :--- | :--- |
| Top Header + `#trail` | Reserve top `68px` (`#trails { top: 68px }`) | Reserve `calc(env(safe-area-inset-top, 0px) + 74px)` |
| Bottom `.dock` | Reserve bottom `92px` | Reserve `calc(env(safe-area-inset-bottom, 0px) + 86px)` |
| Side Safe Margins | `24px` left/right | `10px–12px` left/right |

### Typography Scale
- **Display (`--f-display: "Imbue", Georgia, serif`)**: `22–44px`, weight `260–350`, line-height `0.96–1.15`, tracking `-0.015em`.
- **Reading (`--f-read / --reading: "Literata", Georgia, serif`)**: `13.5–16px`, weight `400`, line-height `1.5–1.7`.
- **UI Controls (`--f-ui / --ui: "Familjen Grotesk", system-ui, sans-serif`)**: `11.5–13.5px`, weight `450–500`, line-height `1`.
- **Metadata / Counters (`ui-monospace, "SF Mono", Menlo, monospace`)**: `10.5–12px`, `font-variant-numeric: tabular-nums`.

### Color Palette & Strict Accent Boundaries
- **Ground:** `#06070b` (cosmic dark)
- **Primary Ink:** `#ECE7DF` / `#FFFFFF` · **Secondary:** `rgba(214, 212, 228, 0.66)`
- **Liquid Glass Fill (Neutral):**
  `linear-gradient(168deg, rgba(255,255,255,0.14) 0%, rgba(22,26,40,0.56) 32%, rgba(10,12,20,0.82) 100%)`
- **Liquid Glass Rim:** `1px solid rgba(255, 255, 255, 0.22)` + `inset 0 1.5px 1.5px rgba(255, 255, 255, 0.38)`
- **Cosmos Rail Accent ONLY:** `#F07BB4` (meadow flower pink — **strictly forbidden** on Trails, Drift, Reader, or Dialogs)
- **Social Cosmos Stars:** Astral ice-cyan `#9CE8FF` (core `#eefbff → #9ce8ff`, halo `rgba(132, 224, 255, 0.36)`)
- **Destructive Hover:** Soft coral `#ff9f96` with `rgba(255, 90, 76, 0.12)` tint

---

## 3. Screen-Specific UX Contracts

- **Keep:** Calm composer, interactive meadow in bottom ~30% on mobile (no green seam line), rounded composer box, open-ended extracted essence.
- **Drift:** Center fovea + 4 directions; bottom-right lens toggle has **only two options** (`Open | Academic`); `Read more ↗` opens in-app Liquid Glass Reader; saving a trail preserves flow & position on return to Drift.
- **Trails:** Single-line horizontal trail slider + Search + icon-only Journals (book) toggle on topbar; folder header with editable title, trace count, `Public / Private` toggle, and subtle delete icon; bottom nav with dot pager / long-trail scrubber (>12 traces) + `Suggest a cut`, `View as a trail / Carousel`, `Share`, `<` `>`; hover-revealed `Start new trail →` on traces and journals.
- **Cosmos:** `1.4x–4.4x` zoom; `Personal | Social` top toggle; Social stars match native pinpoint design in astral ice-cyan (`#9CE8FF`), spring pop-in organically, float independently (no lines to personal stars, no bursts), and reveal a compact hover popover (`@username`, LED avatar, traces, `Follow`, `Save trail`, `Drift →`).

---

## 4. Mandatory Pre-Edit Audit (Before Shipping Any UI Change)

1. **Subtraction check:** Was every new element explicitly requested?
2. **Collision check:** Verified clearance against `header`, `#trail`, top-right avatar, `#ai-cosmos-layer-toggle`, and `.dock` on both desktop (`1440×900`) and mobile (`390×844`)?
3. **Polish check:** Concentric radii, explicit transitions (no `transition: all`), `@media (hover: hover)`, `overscroll-behavior: contain`, zero visible scrollbars, zero blue text-selection highlights?
4. **Isolation check:** Mobile-only rules isolated strictly in `mobile-overrides.css` / `mobile-ux.js`?
