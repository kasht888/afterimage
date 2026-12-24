---
name: afterimage-ui-ux
description: >-
  UI/UX design system, spacing scale, Liquid Glass tokens, layout clearance rules,
  and anti-bloat design checklist for Afterimage. Use before ANY visual, layout,
  CSS, component, animation, or mobile/desktop UX change in Afterimage.
---

# Afterimage UI/UX Design Skill

Use this skill whenever designing, auditing, or modifying any screen, component,
animation, or CSS in Afterimage (`live-overrides.css`, `mobile-overrides.css`,
`trails-redesign.js`, `live-extras.js`, `mobile-ux.js`, `holo-share.js`, `bot-studio.html`).

---

## 1. Design Principles (Non-Negotiable)

1. **Restraint Over Addition:** Every new pixel must earn its place. Never add floating back buttons, unrequested filter pills, status banners, or extra modals. Prefer refining or integrating into existing surfaces.
2. **Native Surface Cohesion:** Every control must feel native to Afterimage's quiet cosmic editorial world — never like a tacked-on SaaS widget.
3. **Progressive Disclosure:** Keep the canvas serene. Reveal secondary actions (`Start new trail →`, social star popovers, card footers, delete buttons) on hover/focus on desktop, with clean touch fallbacks (`@media (hover: none)`).
4. **Spatial Breathing Room:** Generous outer margins and clear separation from fixed chrome (`header`, `#trail`, `.dock`) matter more than cramming extra controls into view.
5. **Motion with Restraint:** Use organic spring curves (`cubic-bezier(0.22, 1, 0.36, 1)` or `cubic-bezier(0.22, 1.45, 0.36, 1)` for star pop-in). Zero gratuitous particle bursts, laser lines, or heavy glow clutter.

---

## 2. Design Scale (Tokens & Rhythm)

### Spacing Scale (4px Base Grid)
- `4px` — Tight inline icon/label gap
- `8px` — Pill group gaps, compact button padding
- `12px` — Card internal rhythm, toolbar spacing
- `16px` — Panel padding (mobile), section gaps
- `24px` — Outer viewport margin (desktop), modal padding
- `28px` — Folder sheet horizontal padding (`padding: 0 28px`)
- `32px–48px` — Major layout breathing zones

### Fixed Chrome Clearance Zones
| Zone | Desktop (`> 640px`) | Mobile (`<= 640px`) |
| :--- | :--- | :--- |
| Top Header + `#trail` | Reserve top `68px` (`#trails { top: 68px }`) | Reserve `calc(env(safe-area-inset-top, 0px) + 74px)` |
| Bottom `.dock` | Reserve bottom `92px` | Reserve `calc(env(safe-area-inset-bottom, 0px) + 86px)` |
| Side Safe Margins | `24px` left/right | `10px–12px` left/right |

### Typography Scale
- **Display (`--f-display: "Imbue", Georgia, serif`)**: `22px–44px`, weight `260–350`, tight line-height (`0.96–1.15`), letter-spacing `-0.015em`.
- **Reading (`--f-read / --reading: "Literata", Georgia, serif`)**: `13.5px–16px`, weight `400`, generous line-height (`1.5–1.7`).
- **UI Controls (`--f-ui / --ui: "Familjen Grotesk", system-ui, sans-serif`)**: `11.5px–13.5px`, weight `450–500`, line-height `1`.
- **Metadata / Counters (`ui-monospace, "SF Mono", Menlo, monospace`)**: `10.5px–12px`, tracking `0.06em–0.1em`.

### Color Palette & Strict Accent Boundaries
- **Ground:** `#06070b` (cosmic dark)
- **Primary Ink:** `#ECE7DF` / `#FFFFFF`
- **Secondary / Murmur Ink:** `rgba(214, 212, 228, 0.66)` / `#A8A5B4`
- **Liquid Glass Fill (Neutral):**
  `linear-gradient(168deg, rgba(255,255,255,0.14) 0%, rgba(22,26,40,0.56) 32%, rgba(10,12,20,0.82) 100%)`
- **Liquid Glass Rim:** `1px solid rgba(255, 255, 255, 0.22)` + `inset 0 1.5px 1.5px rgba(255, 255, 255, 0.38)`
- **Cosmos Rail Accent ONLY:** `#F07BB4` (meadow flower pink — **strictly forbidden** on Trails, Drift, Reader, or Dialogs)
- **Social Cosmos Stars:** Astral ice-cyan `#9CE8FF` (core `#eefbff → #9ce8ff`, halo `rgba(132, 224, 255, 0.36)`)
- **Destructive Hover:** Soft coral `#ff9f96` with `rgba(255, 90, 76, 0.12)` tint

### Border Radii Scale
- `999px` — Pills, search inputs, toggles, icon buttons
- `20px–26px` — Main Liquid Glass sheets, modals, cards, reader drawer
- `12px–16px` — Nested items, cut notes, trace rows

---

## 3. Screen-Specific UX Contracts

### Keep (Home)
- Clean, calm composer with interactive meadow grass occupying bottom ~30% on mobile (no green seam line).
- Rounded composer box, quiet feedback, open-ended extracted essence.

### Drift
- Center fovea + 4 directional neighbors (`deeper`, `closer`, `kin`, `stranger`).
- Bottom-right lens pill has **only two toggles**: `Open | Academic`.
- `Read more ↗` opens in-app Liquid Glass Reader (`window.__AI_OPEN_READER`) with text selection → `Keep this line`.
- Saving a trail preserves full trail flow & cursor position when returning to Drift.

### Trails
- Topbar: single horizontal scrollable slider of trail tabs + Search input + icon-only Journals (book) toggle on the right.
- Folder header: editable title on left; trace count + `Public / Private` toggle + subtle trail delete icon on right.
- Bottom bar (`.ai-c-nav`): dot pager (or range scrubber when >12 traces) on left; `Suggest a cut`, `View as a trail / Carousel`, `Share`, and `<` `>` arrows on right.
- Hovering a trace card or journal reveals `Start new trail →`.

### Cosmos
- `1.4x` (zoomed out, stars closer) to `4.4x` (zoomed in, stars farther apart).
- `Personal | Social` toggle centered at top.
- Social stars match native pinpoint star design in astral ice-cyan (`#9CE8FF`), spring-pop in organically, float independently (no lines to personal stars, no bursts), and show a compact hover popover with `@username`, LED avatar, traces, `Follow`, `Save trail`, and `Drift →`.

---

## 4. Mandatory 5-Point Pre-Edit UX Audit

Before writing any CSS or DOM code, verify:
1. **Was this element asked for?** Remove anything speculative or redundant.
2. **Does it collide with fixed chrome?** Check `header`, `#trail`, top-right avatar, `#ai-cosmos-layer-toggle`, and `.dock` on both `1440×900` desktop and `390×844` iPhone safe areas.
3. **Are scrollbars & selection highlights clean?** No visible native scrollbars; no blue text-selection artifacts.
4. **Is the glass neutral & consistent?** No stray tints, no harsh native browser borders/alerts.
5. **Are desktop and mobile cleanly isolated?** Mobile-only rules go in `mobile-overrides.css` / `mobile-ux.js`.
