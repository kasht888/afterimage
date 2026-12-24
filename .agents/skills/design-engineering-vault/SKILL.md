---
name: design-engineering-vault
description: >-
  World-class UI/UX design engineering craft synthesized from top GitHub design
  repositories (Emil Kowalski's emil-design-eng, Vercel/Rauno Freiberg's Web
  Interface Guidelines, Anthropic's frontend-design, Paul Bakaus' Impeccable,
  Jakub Krehel's better-ui/motion/typography/colors, and UI/UX Pro Max).
  Locally stored and account-independent. Use before ANY frontend design,
  redesign, layout, motion, typography, or UI polish task.
---

# Design Engineering Vault (World-Class UI/UX Craft)

All 10 upstream source skills are stored permanently on local disk in `./sources/`
(inside `~/.gemini/config/skills/design-engineering-vault/sources/`) so they remain
available regardless of account switches or workspace changes.

## Local Reference Library (`./sources/`)
Load any full source file on demand when doing deep work in that specialty:
- **Motion & Interaction Polish:** [emil-design-eng.md](./sources/emil-design-eng.md) · [jakub-better-motion.md](./sources/jakub-better-motion.md)
- **Zero-Papercut Web Interface Audit:** [vercel-web-interface-guidelines.md](./sources/vercel-web-interface-guidelines.md) · [vercel-agent-web-design.md](./sources/vercel-agent-web-design.md)
- **Surfaces, Concentric Radii & Optical Alignment:** [jakub-better-ui.md](./sources/jakub-better-ui.md)
- **Typography & Color Systems:** [jakub-better-typography.md](./sources/jakub-better-typography.md) · [jakub-better-colors.md](./sources/jakub-better-colors.md)
- **Creative Direction, Surface Modes & Anti-Slop:** [anthropic-frontend-design.md](./sources/anthropic-frontend-design.md) · [impeccable.md](./sources/impeccable.md) · [ui-ux-pro-max.md](./sources/ui-ux-pro-max.md)

---

## 1. Strategic Framing (Before Writing a Single Line of CSS)

1. **The Brief Wins:** Honor pinned aesthetics, materials, fonts, and palettes. Never override a clear brief with generic defaults or unrequested widgets.
2. **Match Surface Mode:**
   - **Experience** (galleries, spatial canvases, Afterimage Drift/Cosmos): *the artifact leads and chrome recedes*.
   - **Operate** (tools, Trails, editors): scanability, predictable rhythm, and calm precision lead.
   - **Read** (in-app reader, essays): comfortable measure, generous line-height (`1.6–1.7`), quiet margins.
   - **Persuade** (landing/upgrade sheets): clear hierarchy and intentional focal points.
3. **Refinement Preserves; Redesign Replaces:** During refinement, preserve incumbent identity, spacing, and behavior outside scope. Never bolt on speculative floating pills, banners, or modals.

---

## 2. Geometry, Spacing & Optical Craft (Jakub Krehel + Rauno Freiberg)

- **4px / 8px Spacing Rhythm:** Use strict scale steps (`4, 8, 12, 16, 24, 32, 48px`). Never eyeball random odd spacing values unless making an explicit optical nudge.
- **Concentric Border Radii:** When nested surfaces share an even inset, `outerRadius = innerRadius + padding (+ borderWidth)`. Never give parent and padded child the exact same `border-radius`.
- **Optical Alignment:** Geometric centering often looks off. Give buttons `2px` less padding on their icon side, nudge triangular/play glyphs slightly toward their point, and align icons to cap-height.
- **Shadows for Elevation, Borders for Structure:** Use subtle layered transparent shadows for depth; reserve hairline borders for dividers, glass rims, inputs (≥3:1 non-text contrast), and active states.
- **Zero Dead Click Zones & Safe Areas:** Expand hit targets via padding (`min-height: 36–44px` on touch), apply `pointer-events: none` to all decorative glows/overlays, wrap full-bleed UI in `env(safe-area-inset-*)`, and add `overscroll-behavior: contain` to all scrollable drawers/modals.
- **Hover Hygiene:** Wrap hover-only visual states in `@media (hover: hover)` so touch taps never get stuck in `:hover`. Always set `-webkit-tap-highlight-color: transparent` on custom-pressed controls.

---

## 3. Motion Physics & Timing (Emil Kowalski's 4-Question Framework)

Before animating anything, answer:
1. **How often is it seen?**
   - `100+/day` (keyboard shortcuts, rapid switching) → **No animation. Ever.**
   - `Tens/day` (hover, list steps) → Minimal, `<160ms`.
   - `Occasional` (drawers, modals, popovers) → Crisp `180–260ms`.
   - `Rare` (onboarding, first-time reveal) → Thoughtful delight.
2. **What is its purpose?** Spatial continuity, state indication, or tactile confirmation. Never animate just for spectacle.
3. **What easing curve?**
   - Enter / Exit: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (fast start, smooth settle). **Never use `ease-in` for UI enters.**
   - On-screen morph/slide: `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`.
   - Drawers / sheets: `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
4. **How fast & clean?**
   - Button press: `:active { transform: scale(0.97); }` at `100–150ms`.
   - Popovers/cards: animate from `scale(0.95); opacity: 0` with trigger-aware `transform-origin` (never `scale(0)` on UI cards/popovers).
   - **Never `transition: all`** — explicitly list compositor properties (`transform`, `opacity`, `border-color`, `color`).
   - Always honor `prefers-reduced-motion: reduce`.

---

## 4. Typography, Color & Anti-Papercut Rules (Vercel Guidelines)

- **Zero Hover Layout Shift:** Never change `font-weight` on `:hover` or selected states — change `color`/`opacity` instead.
- **Typographic Polish:** Use real ellipsis `…`, curly quotes `“` `”`, `font-variant-numeric: tabular-nums` on counters/timers, `text-wrap: balance` on headings, `-webkit-font-smoothing: antialiased`, and `min-width: 0` on flex children that truncate.
- **Icon Discipline:** Use `currentColor` SVGs with stroke weight matched to adjacent text (`1.5px–1.75px` for regular/medium UI text); mark decorative icons `aria-hidden="true"`, and give icon-only buttons `aria-label`.
- **Dark Mode Discipline:** Set `color-scheme: dark`, avoid muddy low-contrast gray-on-gray text, and keep image outlines neutral (`oklch(1 0 0 / 0.1)`) rather than tinted.
- **Performance:** Never call `getBoundingClientRect()` / `offsetHeight` inside 60fps `requestAnimationFrame` loops; batch DOM reads before writes.

---

## 5. Self-Critique Before Shipping (Before | After | Why)

Before finishing any UI change, mentally audit every touched component:
- Is any element unrequested, redundant, or crowding fixed chrome? **Cut it.**
- Are nested radii concentric and spacings locked to the 4/8px scale?
- Are all transitions explicit (no `transition: all`), `<300ms`, and `ease-out`?
- Are hover effects guarded by `@media (hover: hover)` and overlays guarded by `overscroll-behavior: contain`?
- Does it look calm, intentional, and native at both desktop (`1440×900`) and mobile (`390×844`)?
