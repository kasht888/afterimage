// Afterimage Trails — Liquid Glass Folder Deck + Horizontal Sliding Carousel
// Multi-row stacked chronological folder tabs (oldest -> newest, never autosorting)
// fused seamlessly into one continuous Liquid Glass sheet.
// Default inner view: horizontal sliding card carousel (trace card + cut note underneath, next card peeking).
// "View as a trail" toggles to the calm vertical trace+cut stack UI.
(() => {
  const STYLE_ID = 'ai-trails-studio-style';

  const STUDIO_CSS = `
    #sAdd, #sAdd2, #sRename, #sSearch, .endcap, .sabout, .smeta,
    .aglow, .sglow, .trace .aglow, .sitem .aglow, .ssearch-bar {
      display: none !important;
      opacity: 0 !important;
      visibility: hidden !important;
    }

    *, :host {
      box-sizing: border-box;
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
    }
    *::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }

    /* ── Centered Container (Spacious Viewport Footprint) ── */
    .seqwrap, .ai-print-shell {
      -webkit-mask-image: none !important;
      mask-image: none !important;
      width: min(1360px, 100%) !important;
      height: 100% !important;
      max-height: 100% !important;
      margin: 0 auto !important;
      display: flex !important;
      flex-direction: column !important;
      padding: 0 !important;
      color: var(--retina, #ECE7DF);
      font-family: var(--f-read, "Literata", Georgia, serif);
    }

    /* Keep native .shead mounted for event handlers & inline rename, hidden from visual flow */
    .shead.ai-native-hidden {
      position: absolute !important;
      width: 1px !important;
      height: 1px !important;
      overflow: hidden !important;
      clip-path: inset(50%) !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }
    .shead.ai-renaming {
      position: relative !important;
      z-index: 40 !important;
      width: 100% !important;
      height: auto !important;
      clip-path: none !important;
      opacity: 1 !important;
      pointer-events: auto !important;
      display: block !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
      background: transparent !important;
    }
    .ai-f-head-left.is-renaming .ai-f-title {
      display: none !important;
    }
    .shead.ai-renaming .stabs,
    .shead.ai-renaming .sabout,
    .shead.ai-renaming .smeta,
    .shead.ai-renaming .sbtns {
      display: none !important;
    }
    #sTitleIn {
      font-family: var(--f-display, "Imbue", Georgia, serif) !important;
      font-weight: 260 !important;
      font-size: clamp(30px, 3.6vw, 42px) !important;
      line-height: 1 !important;
      color: var(--retina, #ECE7DF) !important;
      background: rgba(255, 255, 255, 0.08) !important;
      border: 1px solid rgba(255, 255, 255, 0.28) !important;
      border-radius: 14px !important;
      padding: 6px 14px !important;
      width: min(460px, 100%) !important;
      outline: none !important;
      box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.25) !important;
    }
    #sTitleIn:focus {
      border-color: rgba(255, 255, 255, 0.45) !important;
    }

    /* ── Unified Single-Piece Liquid Glass Folder Deck ── */
    .ai-f-deck {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      isolation: isolate;
    }

    /* Single continuous Liquid Glass backdrop masked to [active tab + folder sheet] */
    .ai-f-glass {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        172deg,
        rgba(255, 255, 255, 0.14) 0%,
        rgba(30, 34, 48, 0.36) 28%,
        rgba(12, 14, 24, 0.56) 76%,
        rgba(255, 255, 255, 0.08) 100%
      );
      -webkit-backdrop-filter: blur(28px) saturate(195%) brightness(1.06);
      backdrop-filter: blur(28px) saturate(195%) brightness(1.06);
      -webkit-mask-size: 100% 100%;
      mask-size: 100% 100%;
      -webkit-mask-repeat: no-repeat;
      mask-repeat: no-repeat;
    }

    /* Crisp continuous Liquid Glass specular hairline rim */
    .ai-f-rim {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 2;
      pointer-events: none;
      overflow: visible;
    }

    /* ── Multi-Row Stacked Folder Tabs (Zero Horizontal Sliding) ── */
    .ai-f-tabs-back {
      position: relative;
      z-index: 0;
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      max-height: 36%;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 0 0 8px 0;
      margin-bottom: -14px;
      isolation: isolate;
    }
    .ai-f-tabs-back[hidden] {
      display: none !important;
    }

    .ai-f-tab-row {
      position: relative;
      display: flex;
      flex-wrap: nowrap;
      align-items: flex-end;
      gap: 4px;
      padding: 0;
      width: 100%;
    }
    .ai-f-tab-row.back {
      flex: none;
      height: 36px;
      margin-bottom: -6px;
      padding: 0 6px;
      z-index: 1;
    }
    .ai-f-tab-row.back:last-child {
      margin-bottom: 0;
    }
    .ai-f-tab-row.back::before {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: -8px;
      height: 16px;
      border-top-left-radius: 14px;
      border-top-right-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-bottom: 0;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.08) 0%, rgba(14, 16, 26, 0.5) 100%);
      pointer-events: none;
      z-index: 0;
    }
    .ai-f-tab-row.front {
      flex: none;
      height: 40px;
      z-index: 3;
      pointer-events: none;
    }
    .ai-f-tab-row.front.no-active {
      padding: 0 6px;
    }
    .ai-f-tab-row.front .ai-f-tab {
      pointer-events: auto;
    }

    .ai-f-tab {
      position: relative;
      z-index: 1;
      flex: 0 0 auto;
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      max-width: min(210px, 46%);
      height: 32px;
      margin-top: 6px;
      padding: 0 15px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-bottom: 0;
      border-top-left-radius: 12px;
      border-top-right-radius: 12px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.09) 0%, rgba(16, 18, 28, 0.56) 100%);
      color: rgba(236, 231, 223, 0.58);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 13px;
      font-weight: 400;
      letter-spacing: 0.005em;
      line-height: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.22);
      transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .ai-f-tab-row.back .ai-f-tab {
      height: 30px;
      margin-top: 0;
      margin-bottom: 6px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.065) 0%, rgba(12, 14, 22, 0.64) 100%);
      color: rgba(236, 231, 223, 0.5);
    }
    .ai-f-tab-row.back .ai-f-tab.active {
      height: 32px;
      margin-top: 0;
      margin-bottom: 6px;
      z-index: 6;
      border: 1px solid rgba(255, 255, 255, 0.36);
      border-bottom: 0;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.2) 0%, rgba(28, 30, 44, 0.84) 100%);
      box-shadow: inset 0 1.5px 1px rgba(255, 255, 255, 0.44), 0 0 18px rgba(255, 255, 255, 0.1);
      color: var(--retina, #ECE7DF);
      font-weight: 500;
      cursor: default;
    }
    .ai-f-tab-row.front .ai-f-tab:not(.active) {
      height: 34px;
      margin-top: 6px;
    }
    .ai-f-tab .tab-lbl {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ai-f-tab:hover:not(.active) {
      color: rgba(255, 255, 255, 0.94);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.15) 0%, rgba(24, 26, 38, 0.68) 100%);
      border-color: rgba(255, 255, 255, 0.26);
    }
    .ai-f-tab-row.front .ai-f-tab.active {
      height: 40px;
      margin-top: 0;
      border: 0;
      background: transparent;
      box-shadow: none;
      color: var(--retina, #ECE7DF);
      font-weight: 500;
      cursor: default;
    }
    .ai-f-tab .tab-dot {
      display: none;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: rgba(245, 242, 236, 0.92);
      box-shadow: 0 0 8px rgba(255, 255, 255, 0.72);
      flex: none;
    }
    .ai-f-tab.active .tab-dot {
      display: inline-block;
    }
    .ai-f-tab:focus-visible {
      outline: 1.5px solid rgba(255, 255, 255, 0.65);
      outline-offset: -3px;
    }

    /* ── Open Folder Sheet Content ── */
    .ai-f-sheet {
      position: relative;
      z-index: 3;
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .ai-f-head {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px 20px;
      padding: 16px 28px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .ai-f-head-left {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .ai-f-title {
      font-family: var(--f-display, "Imbue", Georgia, serif);
      font-weight: 260;
      font-variation-settings: "opsz" 100;
      font-size: clamp(30px, 3.6vw, 44px);
      line-height: 0.96;
      letter-spacing: -0.015em;
      color: var(--retina, #ECE7DF);
      margin: 0;
      cursor: text;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: opacity 0.18s ease;
    }
    .ai-f-title:hover {
      opacity: 0.82;
    }
    .ai-f-meta {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12.5px;
      color: rgba(196, 194, 210, 0.62);
      letter-spacing: 0.01em;
    }

    /* Right-hand Liquid Glass Action Controls (Search · Suggest a cut · View as a trail · Share) */
    .ai-f-actions {
      flex: none;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ai-f-search {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 36px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.05) 55%, rgba(255, 255, 255, 0.09) 100%);
      box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.34), inset 0 -1px 1px rgba(255, 255, 255, 0.14);
      color: rgba(226, 224, 236, 0.78);
      transition: border-color 0.2s ease, background 0.2s ease, width 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      width: 176px;
      cursor: text;
    }
    .ai-f-search:focus-within,
    .ai-f-search.has-q {
      width: 214px;
      border-color: rgba(255, 255, 255, 0.38);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.19) 0%, rgba(255, 255, 255, 0.08) 55%, rgba(255, 255, 255, 0.12) 100%);
      color: #ffffff;
    }
    .ai-f-search svg {
      flex: none;
      width: 14px;
      height: 14px;
      opacity: 0.75;
    }
    .ai-f-search:focus-within svg,
    .ai-f-search.has-q svg {
      opacity: 1;
    }
    .ai-f-search input {
      flex: 1 1 auto;
      min-width: 0;
      border: 0;
      background: transparent;
      outline: none;
      padding: 0;
      margin: 0;
      color: #ffffff;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 13px;
      line-height: 1;
    }
    .ai-f-search input::placeholder {
      color: rgba(206, 204, 218, 0.52);
    }
    .ai-f-search input::-webkit-search-cancel-button {
      display: none;
    }
    .ai-f-search-clear {
      appearance: none;
      border: 0;
      background: transparent;
      color: rgba(226, 224, 236, 0.72);
      font-size: 15px;
      line-height: 1;
      padding: 0 2px;
      cursor: pointer;
    }
    .ai-f-search-clear:hover {
      color: #ffffff;
    }

    /* Liquid Glass Pill Button (matching Apple Liquid Glass reference) */
    .ai-f-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 36px;
      padding: 0 15px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.24);
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.18) 0%,
        rgba(255, 255, 255, 0.065) 48%,
        rgba(18, 20, 32, 0.36) 80%,
        rgba(255, 255, 255, 0.12) 100%
      );
      color: rgba(246, 244, 240, 0.92);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12.5px;
      font-weight: 450;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      box-shadow:
        inset 0 1.5px 1px rgba(255, 255, 255, 0.42),
        inset 0 -1px 1.5px rgba(255, 255, 255, 0.2),
        0 6px 18px rgba(0, 0, 0, 0.28);
      transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease, transform 0.16s ease, box-shadow 0.18s ease;
    }
    .ai-f-btn:hover {
      color: #ffffff;
      border-color: rgba(255, 255, 255, 0.4);
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.25) 0%,
        rgba(255, 255, 255, 0.1) 48%,
        rgba(22, 24, 38, 0.34) 80%,
        rgba(255, 255, 255, 0.16) 100%
      );
      box-shadow:
        inset 0 1.5px 1.5px rgba(255, 255, 255, 0.54),
        inset 0 -1px 2px rgba(255, 255, 255, 0.26),
        0 8px 22px rgba(0, 0, 0, 0.34);
    }
    .ai-f-btn:active {
      transform: scale(0.96);
    }
    .ai-f-btn.is-active-mode {
      border-color: rgba(255, 255, 255, 0.42);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.1) 100%);
      box-shadow: inset 0 1.5px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1.5px rgba(255, 255, 255, 0.22);
      color: #ffffff;
    }
    .ai-f-btn.accent {
      border-color: rgba(255, 255, 255, 0.3);
      color: #ffffff;
    }

    /* ── Body Container (Switches cleanly between Horizontal Carousel & Vertical Trail) ── */
    .ai-f-body {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      position: relative;
      overflow: hidden;
    }
    .ai-f-body.anim-in {
      animation: aiFolderBodyIn 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes aiFolderBodyIn {
      from { opacity: 0.35; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    /* Empty / Search-Miss State */
    .ai-f-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 12px;
      flex: 1 1 auto;
      min-height: 220px;
      padding: 36px 16px;
      color: var(--murmur, #A8A5B4);
      font-family: var(--f-read, "Literata", Georgia, serif);
      font-size: 15.5px;
      line-height: 1.5;
    }
    .ai-f-empty small {
      display: block;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 13px;
      color: var(--faint, #85829A);
      margin-top: 2px;
    }
    .ai-f-empty[hidden] {
      display: none !important;
    }

    /* Hide native strip wrappers visually when moved into slides */
    .stripwrap.ai-parked {
      display: none !important;
    }

    /* =====================================================================
       MODE A (DEFAULT): HORIZONTAL SLIDING CAROUSEL (Pinterest rhythm, zero cassette!)
       One primary card in crisp focus, next card peeking cleanly on the right,
       with the trace's cut note panel tucked right underneath each card.
       ===================================================================== */
    .ai-c-stage {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      position: relative;
      overflow: hidden;
    }
    .ai-c-viewport {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: row;
      align-items: stretch;
      gap: 24px;
      overflow-x: auto;
      overflow-y: hidden;
      scroll-snap-type: x mandatory;
      scroll-behavior: smooth;
      -webkit-overflow-scrolling: touch;
      padding: 22px 28px 14px;
      scroll-padding-left: 28px;
      cursor: grab;
      -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 34px), transparent 100%);
      mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 34px), transparent 100%);
    }
    .ai-c-viewport.is-dragging {
      scroll-snap-type: none;
      scroll-behavior: auto;
      cursor: grabbing;
      user-select: none;
    }
    .ai-c-viewport::after {
      content: "";
      flex: 0 0 max(28px, calc(100% - min(620px, 74vw) - 56px));
      pointer-events: none;
    }

    .ai-c-slide {
      flex: 0 0 min(620px, 74vw);
      scroll-snap-align: start;
      scroll-snap-stop: always;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 0;
      height: 100%;
      opacity: 0.5;
      transform: scale(0.968);
      transform-origin: center left;
      transition:
        opacity 0.32s cubic-bezier(0.22, 1, 0.36, 1),
        transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .ai-c-slide.is-active {
      opacity: 1;
      transform: scale(1);
    }
    .ai-c-slide.ai-filtered-out {
      display: none !important;
    }
    .ai-c-slide:not(.is-active) {
      cursor: pointer;
    }
    .ai-c-slide:not(.is-active):hover {
      opacity: 0.74;
    }

    /* Slide Header Line (01 / 06 · subtle editorial counter) */
    .ai-c-slide-kicker {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 0 4px;
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 11px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: rgba(196, 194, 210, 0.56);
    }
    .ai-c-slide.is-active .ai-c-slide-kicker {
      color: rgba(236, 232, 240, 0.84);
    }
    .ai-c-slide-step {
      color: var(--retina, #ECE7DF);
      font-weight: 500;
    }

    /* Main Trace Card inside Carousel Slide (Liquid Glass) */
    .ai-f-sheet:not(.is-trail-mode) .sitem {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      max-height: none !important;
      width: 100% !important;
      padding: 24px 26px 16px !important;
      border-radius: 22px !important;
      border: 1px solid rgba(255, 255, 255, 0.18) !important;
      background: linear-gradient(
        170deg,
        rgba(255, 255, 255, 0.13) 0%,
        rgba(28, 32, 46, 0.42) 38%,
        rgba(12, 14, 24, 0.56) 80%,
        rgba(255, 255, 255, 0.08) 100%
      ) !important;
      box-shadow:
        inset 0 1.5px 1.5px rgba(255, 255, 255, 0.38),
        inset 0 -1.5px 2px rgba(255, 255, 255, 0.16),
        0 18px 42px rgba(0, 0, 0, 0.36) !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 14px !important;
      overflow: hidden !important;
      transition: border-color 0.24s ease, box-shadow 0.24s ease !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .ai-c-slide.is-active .sitem {
      border-color: rgba(255, 255, 255, 0.28) !important;
      box-shadow:
        inset 0 1.5px 1.5px rgba(255, 255, 255, 0.46),
        inset 0 -1.5px 2px rgba(255, 255, 255, 0.22),
        0 22px 50px rgba(0, 0, 0, 0.44) !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .sitem .trace.mini {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      padding-right: 4px !important;
    }

    /* Cut Note Card tucked neatly underneath the trace card (Pinterest ruled-note rhythm, zero cassette!) */
    .ai-f-sheet:not(.is-trail-mode) .ai-c-note-slot {
      flex: 0 0 auto;
    }
    .ai-f-sheet:not(.is-trail-mode) .cut {
      width: 100% !important;
      padding: 13px 18px !important;
      border-radius: 18px !important;
      border: 1px solid rgba(255, 255, 255, 0.15) !important;
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.095) 0%,
        rgba(18, 20, 32, 0.44) 65%,
        rgba(255, 255, 255, 0.06) 100%
      ) !important;
      box-shadow:
        inset 0 1px 1px rgba(255, 255, 255, 0.28),
        inset 0 -1px 1.5px rgba(255, 255, 255, 0.12) !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 7px !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .cut.empty {
      flex-direction: row !important;
      align-items: center !important;
      justify-content: space-between !important;
      padding: 10px 16px !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .cut::before {
      display: none !important;
      content: none !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .cut .note {
      background: transparent !important;
      border: 0 !important;
      border-top: 1px solid rgba(255, 255, 255, 0.08) !important;
      border-radius: 0 !important;
      padding: 8px 0 2px !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .cut .note:hover {
      background: transparent !important;
      border-top-color: rgba(255, 255, 255, 0.18) !important;
    }
    .ai-c-end-note {
      padding: 11px 16px;
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.035);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12px;
      color: rgba(186, 184, 202, 0.56);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    /* Bottom Liquid Glass Carousel Controls Bar */
    .ai-c-nav {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 10px 28px 18px;
    }
    .ai-c-nav[hidden] {
      display: none !important;
    }
    .ai-c-controls {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }
    /* Circular Apple Liquid Glass Arrow Button (matching Reference 3) */
    .ai-c-arrow {
      appearance: none;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.28);
      background: radial-gradient(
        120% 100% at 50% 0%,
        rgba(255, 255, 255, 0.22) 0%,
        rgba(255, 255, 255, 0.07) 48%,
        rgba(18, 20, 32, 0.42) 80%,
        rgba(255, 255, 255, 0.15) 100%
      );
      color: rgba(255, 255, 255, 0.92);
      display: grid;
      place-items: center;
      cursor: pointer;
      box-shadow:
        inset 0 1.5px 1.5px rgba(255, 255, 255, 0.48),
        inset 0 -1.5px 2px rgba(255, 255, 255, 0.24),
        0 8px 22px rgba(0, 0, 0, 0.36);
      transition: transform 0.16s ease, border-color 0.18s ease, opacity 0.18s ease, background 0.18s ease;
    }
    .ai-c-arrow:hover:not(:disabled) {
      border-color: rgba(255, 255, 255, 0.48);
      transform: scale(1.05);
      color: #ffffff;
    }
    .ai-c-arrow:active:not(:disabled) {
      transform: scale(0.94);
    }
    .ai-c-arrow:disabled {
      opacity: 0.32;
      cursor: default;
    }

    /* Center Liquid Glass Progress Capsule */
    .ai-c-dots-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 36px;
      padding: 0 14px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.15) 0%,
        rgba(255, 255, 255, 0.05) 50%,
        rgba(16, 18, 28, 0.36) 80%,
        rgba(255, 255, 255, 0.1) 100%
      );
      box-shadow:
        inset 0 1.5px 1px rgba(255, 255, 255, 0.38),
        inset 0 -1px 1.5px rgba(255, 255, 255, 0.18);
    }
    .ai-c-dot {
      appearance: none;
      border: 0;
      padding: 0;
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: rgba(236, 232, 240, 0.34);
      cursor: pointer;
      transition: width 0.24s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease, box-shadow 0.2s ease;
    }
    .ai-c-dot:hover {
      background: rgba(255, 255, 255, 0.72);
    }
    .ai-c-dot.active {
      width: 22px;
      background: rgba(255, 255, 255, 0.92);
      box-shadow: 0 0 10px rgba(255, 255, 255, 0.55);
    }
    .ai-c-counter {
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 11px;
      letter-spacing: 0.1em;
      color: rgba(226, 224, 236, 0.68);
      margin-left: 6px;
    }

    /* =====================================================================
       MODE B ("VIEW AS A TRAIL"): CALM VERTICAL TRACE & CUT STACK (Original UI)
       ===================================================================== */
    .ai-f-sheet.is-trail-mode .ai-f-body {
      overflow-y: auto;
      overflow-x: hidden;
      padding: 22px 28px 34px;
      -webkit-overflow-scrolling: touch;
      -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 24px), transparent 100%);
      mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 24px), transparent 100%);
    }
    .ai-f-sheet.is-trail-mode .ai-c-stage {
      overflow: visible;
      flex: none;
    }
    .ai-f-sheet.is-trail-mode .ai-c-viewport {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0;
      padding: 0;
      margin: 0 auto;
      width: 100%;
      max-width: 960px;
      overflow: visible;
      scroll-snap-type: none;
      cursor: auto;
      -webkit-mask-image: none;
      mask-image: none;
    }
    .ai-f-sheet.is-trail-mode .ai-c-viewport::after {
      display: none;
      content: none;
    }
    .ai-f-sheet.is-trail-mode .ai-c-slide {
      flex: none;
      width: 100%;
      height: auto;
      gap: 0;
      opacity: 1;
      transform: none;
      cursor: auto;
    }
    .ai-f-sheet.is-trail-mode .ai-c-slide-kicker,
    .ai-f-sheet.is-trail-mode .ai-c-end-note,
    .ai-f-sheet.is-trail-mode .ai-c-nav {
      display: none !important;
    }
    .ai-f-sheet.is-trail-mode .ai-c-note-slot {
      width: 100%;
    }
    .ai-f-sheet.is-trail-mode .sitem {
      width: 100% !important;
      min-height: 0 !important;
      max-height: none !important;
      padding: 20px 22px 14px !important;
      border-radius: 18px !important;
      border: 1px solid rgba(255, 255, 255, 0.14) !important;
      background: linear-gradient(165deg, rgba(255, 255, 255, 0.085) 0%, rgba(14, 16, 26, 0.36) 100%) !important;
      box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.24) !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 12px !important;
      transition: border-color 0.22s ease, background 0.22s ease !important;
    }
    .ai-f-sheet.is-trail-mode .sitem:hover {
      border-color: rgba(255, 255, 255, 0.24) !important;
      background: linear-gradient(165deg, rgba(255, 255, 255, 0.115) 0%, rgba(16, 18, 30, 0.44) 100%) !important;
    }

    /* ── Shared Native Trace Typography & Controls (Both Carousel & Trail Modes) ── */
    .tnode {
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      padding: 0 !important;
      border: 0 !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 11px !important;
      font-weight: 500 !important;
      letter-spacing: 0.08em !important;
      text-transform: uppercase !important;
      color: var(--faint, #85829A) !important;
    }
    .tnode::before {
      display: none !important;
      content: none !important;
    }
    .torb {
      display: inline-block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--orb, #ECE7DF);
      box-shadow: 0 0 8px var(--orb, rgba(255, 255, 255, 0.6));
      flex: none;
    }

    .sitem .trace.mini {
      padding: 0 !important;
      margin: 0 !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      text-align: left !important;
      gap: 10px !important;
      background: none !important;
      border: 0 !important;
      box-shadow: none !important;
    }
    .sitem .trace.mini .lit {
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 17.5px !important;
      line-height: 1.56 !important;
      color: var(--retina, #ECE7DF) !important;
      margin: 0 !important;
      max-width: 74ch !important;
    }
    .sitem .trace.mini.aph .lit {
      font-family: var(--f-display, "Imbue", Georgia, serif) !important;
      font-weight: 280 !important;
      font-variation-settings: "opsz" 90;
      font-size: clamp(28px, 3.2vw, 38px) !important;
      line-height: 1.08 !important;
      letter-spacing: -0.01em !important;
    }
    .sitem .trace.mini.concept .lit {
      font-family: var(--f-display, "Imbue", Georgia, serif) !important;
      font-weight: 280 !important;
      font-size: 26px !important;
      line-height: 1.15 !important;
    }
    .sitem .trace.mini .say,
    .sitem .trace.mini .body,
    .sitem .trace.mini .line {
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 16px !important;
      line-height: 1.56 !important;
      color: var(--retina, #ECE7DF) !important;
      margin: 0 !important;
    }
    .sitem .trace.mini .src,
    .sitem .trace.mini .source,
    .sitem .trace.mini .stamp,
    .sitem .trace.mini .film,
    .sitem .trace.mini .slug {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      color: rgba(186, 184, 202, 0.64) !important;
      letter-spacing: 0.01em !important;
    }
    .sitem .trace.mini .res {
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 14px !important;
      line-height: 1.48 !important;
      color: var(--murmur, #A8A5B4) !important;
      border-left: 1.5px solid color-mix(in srgb, var(--glow, #ECE7DF) 55%, transparent);
      padding-left: 11px;
      margin: 0 !important;
    }

    /* Calm hover-revealed frame actions */
    .sitem .ctrl {
      flex: none !important;
      display: flex !important;
      align-items: center !important;
      gap: 4px !important;
      padding-top: 8px !important;
      margin-top: auto !important;
      border-top: 1px solid rgba(255, 255, 255, 0.075) !important;
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    .sitem:hover .ctrl,
    .sitem:focus-within .ctrl,
    .ai-c-slide.is-active .sitem .ctrl {
      opacity: 0.85;
    }
    .sitem .ctrl:hover {
      opacity: 1;
    }
    .sitem .ctrl .mini-btn {
      appearance: none;
      padding: 4px 10px !important;
      min-height: 28px !important;
      min-width: 28px !important;
      border-radius: 999px !important;
      border: 0 !important;
      background: transparent !important;
      color: rgba(196, 194, 210, 0.68) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      cursor: pointer !important;
      transition: color 0.16s ease, background 0.16s ease !important;
    }
    .sitem .ctrl .mini-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.1) !important;
      color: #ffffff !important;
    }
    .sitem .ctrl .mini-btn:disabled {
      opacity: 0.28;
      cursor: default !important;
    }
    .sitem .ctrl .mini-btn[data-rm] {
      margin-left: auto !important;
    }

    /* ── Vertical Cut Connector (Trail Mode) + Shared Cut Typography ── */
    .ai-f-sheet.is-trail-mode .cut {
      width: 100% !important;
      padding: 14px 0 14px 28px !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 7px !important;
    }
    .ai-f-sheet.is-trail-mode .cut.empty {
      width: 100% !important;
      padding: 8px 0 8px 28px !important;
    }
    .ai-f-sheet.is-trail-mode .cut::before {
      content: "" !important;
      position: absolute !important;
      left: 11px !important;
      top: 0 !important;
      bottom: 0 !important;
      right: auto !important;
      width: 1px !important;
      height: auto !important;
      transform: none !important;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.1), color-mix(in srgb, var(--g, #ECE7DF) 42%, transparent), rgba(255, 255, 255, 0.1)) !important;
      box-shadow: none !important;
    }
    .cut.ai-filtered-out {
      display: none !important;
    }
    .cut .lab {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 11px !important;
      font-weight: 500 !important;
      letter-spacing: 0.08em !important;
      text-transform: uppercase !important;
      color: color-mix(in srgb, var(--g, #ECE7DF) 72%, var(--faint, #85829A)) !important;
    }
    .cut .add {
      appearance: none;
      width: auto !important;
      height: auto !important;
      min-width: 0 !important;
      min-height: 0 !important;
      padding: 5px 12px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.18) !important;
      background: rgba(255, 255, 255, 0.06) !important;
      color: rgba(226, 224, 236, 0.78) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      font-weight: 400 !important;
      cursor: pointer !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22) !important;
      transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease !important;
    }
    .cut .add::before,
    .cut .add::after {
      display: none !important;
      content: none !important;
    }
    .cut .add:hover {
      color: #ffffff !important;
      border-color: rgba(255, 255, 255, 0.34) !important;
      background: rgba(255, 255, 255, 0.12) !important;
    }
    .cut .note {
      appearance: none;
      width: 100% !important;
      padding: 10px 14px !important;
      border-radius: 12px !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      background: rgba(255, 255, 255, 0.045) !important;
      color: var(--retina, #ECE7DF) !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 14.5px !important;
      line-height: 1.52 !important;
      text-align: left !important;
      cursor: pointer !important;
      transition: border-color 0.18s ease, background 0.18s ease !important;
    }
    .cut .note:hover {
      border-color: rgba(255, 255, 255, 0.24) !important;
      background: rgba(255, 255, 255, 0.08) !important;
    }
    .cut.ai .note {
      border-style: dashed !important;
      border-color: rgba(255, 255, 255, 0.28) !important;
      background: rgba(255, 255, 255, 0.05) !important;
    }
    .cut #cutEd {
      width: 100% !important;
      min-height: 76px !important;
      padding: 10px 14px !important;
      border-radius: 14px !important;
      border: 1px solid rgba(255, 255, 255, 0.38) !important;
      background: rgba(10, 10, 18, 0.72) !important;
      color: var(--retina, #ECE7DF) !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 14.5px !important;
      line-height: 1.52 !important;
      outline: none !important;
      resize: vertical !important;
    }
    .cut .aib {
      display: flex !important;
      gap: 6px !important;
    }
    .cut .aib .mini-btn {
      padding: 5px 12px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.2) !important;
      background: rgba(255, 255, 255, 0.08) !important;
      color: rgba(246, 244, 240, 0.9) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      cursor: pointer !important;
    }
    .cut .aib .mini-btn[data-acc], .cut .aib #cutSave {
      border-color: rgba(255, 255, 255, 0.42) !important;
      background: rgba(255, 255, 255, 0.18) !important;
      color: #ffffff !important;
    }

    /* ── Mobile Responsive Refinements (<= 680px) ── */
    .lbl-short { display: none; }
    @media (max-width: 680px) {
      .lbl-full { display: none; }
      .lbl-short { display: inline; }
      .ai-f-tabs-back { padding-bottom: 7px; margin-bottom: -12px; }
      .ai-f-tab-row.front { height: 38px; }
      .ai-f-tab-row.back { height: 32px; margin-bottom: -5px; padding: 0 4px; }
      .ai-f-tab-row.back:last-child { margin-bottom: 0; }
      .ai-f-tab-row.back::before { bottom: -7px; height: 14px; }
      .ai-f-tab { height: 30px; margin-top: 6px; padding: 0 12px; font-size: 12px; max-width: 48%; }
      .ai-f-tab-row.back .ai-f-tab { height: 27px; margin-bottom: 5px; }
      .ai-f-tab-row.back .ai-f-tab.active { height: 29px; margin-bottom: 5px; }
      .ai-f-tab-row.front .ai-f-tab:not(.active) { height: 32px; margin-top: 6px; }
      .ai-f-tab-row.front .ai-f-tab.active { height: 38px; }
      .ai-f-head {
        flex-direction: column;
        align-items: stretch;
        gap: 10px;
        padding: 12px 14px 12px;
      }
      .ai-f-title { font-size: clamp(28px, 7.2vw, 34px); }
      .ai-f-actions {
        flex-wrap: nowrap;
        width: 100%;
        gap: 6px;
        overflow-x: hidden;
      }
      .ai-f-search {
        flex: 1 1 auto;
        width: auto;
        min-width: 90px;
        height: 34px;
      }
      .ai-f-search:focus-within,
      .ai-f-search.has-q {
        width: auto;
      }
      .ai-f-btn {
        height: 34px;
        padding: 0 12px;
        font-size: 12px;
        flex: none;
      }
      .ai-f-share-lbl { display: none; }
      .ai-f-btn.share-btn { width: 34px; padding: 0; }
      .ai-c-viewport {
        padding: 14px 14px 10px;
        scroll-padding-left: 14px;
        gap: 14px;
      }
      .ai-c-viewport::after {
        flex: 0 0 max(14px, calc(100% - 84% - 28px));
      }
      .ai-c-slide {
        flex: 0 0 84%;
        gap: 10px;
      }
      .ai-f-sheet:not(.is-trail-mode) .sitem {
        padding: 18px 18px 12px !important;
        border-radius: 20px !important;
      }
      .ai-c-nav {
        padding: 6px 14px 14px;
      }
      .ai-c-arrow {
        width: 36px;
        height: 36px;
      }
      .ai-f-sheet.is-trail-mode .ai-f-body {
        padding: 14px 14px 26px;
      }
      .ai-f-sheet.is-trail-mode .sitem {
        padding: 16px 16px 12px !important;
      }
      .ai-f-sheet.is-trail-mode .cut,
      .ai-f-sheet.is-trail-mode .cut.empty {
        padding-left: 22px !important;
      }
      .ai-f-sheet.is-trail-mode .cut::before {
        left: 8px !important;
      }
    }
  `;

  const SEARCH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg>';
  const SHARE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="13.5" height="13.5"><path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/></svg>';
  const PREV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  const NEXT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

  // Builds the single closed SVG path uniting the active tab (in its exact x0..x1 slot)
  // with the rounded Liquid Glass folder sheet beneath it.
  function buildFolderPath(W, H, yBase, sheetTop, rawL, rawR) {
    const TH = Math.max(24, sheetTop - yBase);
    const SR = Math.min(20, W * 0.25, Math.max(8, (H - sheetTop) * 0.25));
    const TR = Math.min(12, TH * 0.45);
    const FR = 11;
    const f = (n) => n.toFixed(1);

    if (!Number.isFinite(rawL) || !Number.isFinite(rawR) || rawR <= 20 || rawL >= W - 20) {
      const topR = Math.min(14, SR);
      return `M 0 ${f(sheetTop + topR)} Q 0 ${f(sheetTop)} ${f(topR)} ${f(sheetTop)} L ${f(W - topR)} ${f(sheetTop)} Q ${f(W)} ${f(sheetTop)} ${f(W)} ${f(sheetTop + topR)} L ${f(W)} ${f(H - SR)} Q ${f(W)} ${f(H)} ${f(W - SR)} ${f(H)} L ${f(SR)} ${f(H)} Q 0 ${f(H)} 0 ${f(H - SR)} Z`;
    }

    const x0 = Math.max(0, Math.min(W - 36, rawL));
    const x1 = Math.max(x0 + 36, Math.min(W, rawR));
    const tw = x1 - x0;
    const tr = Math.min(TR, tw * 0.35);

    const flushL = x0 <= 2;
    const flushR = W - x1 <= 2;
    const fL = flushL ? 0 : Math.min(FR, x0 * 0.48);
    const sL = flushL ? 0 : Math.min(SR, Math.max(0, x0 - fL));
    const fR = flushR ? 0 : Math.min(FR, (W - x1) * 0.48);
    const sR = flushR ? 0 : Math.min(SR, Math.max(0, (W - x1) - fR));

    const parts = [];
    if (flushL) {
      parts.push(`M 0 ${f(yBase + tr)}`);
      parts.push(`Q 0 ${f(yBase)} ${f(tr)} ${f(yBase)}`);
    } else {
      parts.push(`M 0 ${f(sheetTop + sL)}`);
      parts.push(`Q 0 ${f(sheetTop)} ${f(sL)} ${f(sheetTop)}`);
      parts.push(`L ${f(x0 - fL)} ${f(sheetTop)}`);
      parts.push(`Q ${f(x0)} ${f(sheetTop)} ${f(x0)} ${f(sheetTop - fL)}`);
      parts.push(`L ${f(x0)} ${f(yBase + tr)}`);
      parts.push(`Q ${f(x0)} ${f(yBase)} ${f(x0 + tr)} ${f(yBase)}`);
    }

    parts.push(`L ${f(x1 - tr)} ${f(yBase)}`);
    parts.push(`Q ${f(x1)} ${f(yBase)} ${f(x1)} ${f(yBase + tr)}`);

    if (flushR) {
      parts.push(`L ${f(W)} ${f(H - SR)}`);
    } else {
      parts.push(`L ${f(x1)} ${f(sheetTop - fR)}`);
      parts.push(`Q ${f(x1)} ${f(sheetTop)} ${f(x1 + fR)} ${f(sheetTop)}`);
      parts.push(`L ${f(W - sR)} ${f(sheetTop)}`);
      parts.push(`Q ${f(W)} ${f(sheetTop)} ${f(W)} ${f(sheetTop + sR)}`);
      parts.push(`L ${f(W)} ${f(H - SR)}`);
    }

    parts.push(`Q ${f(W)} ${f(H)} ${f(W - SR)} ${f(H)}`);
    parts.push(`L ${f(SR)} ${f(H)}`);
    parts.push(`Q 0 ${f(H)} 0 ${f(H - SR)}`);
    parts.push('Z');
    return parts.join(' ');
  }

  function bootTrailsFolderUI() {
    document.getElementById('ai-trails-nano')?.remove();

    let enhancing = false;
    let searchQuery = '';
    let viewMode = 'carousel'; // 'carousel' (default horizontal slider) | 'trail' (vertical trace+cut feed)
    let lastActiveIdx = -1;
    const savedSlideByTrail = new Map();
    let resizeObs = null;

    const triggerShare = (shead) => {
      const inner = shead?.querySelector('#sShare');
      if (inner) return inner.click();
      document.getElementById('ai-top-share')?.click();
    };

    const triggerCosmosSearch = (shead) => {
      const sBtn = shead?.querySelector('#sSearch');
      if (sBtn) sBtn.click();
    };

    const paintGlassShell = (deck, frontRow, glass, rimSvg, rimPath, activeTab) => {
      const W = Math.round(deck.clientWidth);
      const H = Math.round(deck.clientHeight);
      if (W < 40 || H < 80) return;

      const yBase = Math.max(0, Math.round(frontRow.offsetTop));
      const sheetTop = yBase + (Math.round(frontRow.offsetHeight) || 40);

      let rawL = NaN;
      let rawR = NaN;
      if (activeTab && activeTab.parentElement === frontRow) {
        rawL = activeTab.offsetLeft;
        rawR = rawL + activeTab.offsetWidth;
      }

      const d = buildFolderPath(W, H, yBase, sheetTop, rawL, rawR);
      const maskSvg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' width='${W}' height='${H}'><path fill='#000' d='${d}'/></svg>`;
      const maskUrl = `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")`;

      glass.style.webkitMaskImage = maskUrl;
      glass.style.maskImage = maskUrl;

      rimSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      rimPath.setAttribute('d', d);
    };

    // Pack tab buttons in STRICT oldest -> newest order across fixed natural rows.
    const layoutStackedRows = (deck, tabsBack, frontRow, allTabs, activeTabEl, scrollBackToActive) => {
      const W = Math.max(240, Math.round(deck.clientWidth) || 1200);
      const gap = 4;
      const usableW = Math.max(180, W - 26);

      const probe = document.createElement('div');
      probe.className = 'ai-f-tab-row front';
      probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:${W}px;overflow:hidden`;
      allTabs.forEach((tab) => probe.appendChild(tab));
      deck.appendChild(probe);

      const widths = allTabs.map((tab) => Math.ceil(tab.offsetWidth) + 2);
      probe.remove();

      const rows = [];
      let cur = [];
      let used = 0;
      allTabs.forEach((tab, idx) => {
        const w = widths[idx];
        if (cur.length > 0 && used + gap + w > usableW) {
          rows.push(cur);
          cur = [];
          used = 0;
        }
        cur.push({ tab, idx });
        used += (cur.length > 1 ? gap : 0) + w;
      });
      if (cur.length) rows.push(cur);

      const backRows = rows.slice(0, -1);
      const bottomRow = rows[rows.length - 1] || [];

      const backFrag = document.createDocumentFragment();
      backRows.forEach((rowItems, i) => {
        const rowEl = document.createElement('div');
        rowEl.className = 'ai-f-tab-row back';
        rowEl.style.zIndex = String(i + 1);
        rowItems.forEach(({ tab }) => rowEl.appendChild(tab));
        backFrag.appendChild(rowEl);
      });
      tabsBack.replaceChildren(backFrag);
      tabsBack.hidden = backRows.length === 0;

      const frontFrag = document.createDocumentFragment();
      bottomRow.forEach(({ tab }) => frontFrag.appendChild(tab));
      frontRow.replaceChildren(frontFrag);
      const hasActiveInFront = Boolean(activeTabEl && activeTabEl.parentElement === frontRow);
      frontRow.classList.toggle('no-active', !hasActiveInFront);

      if (scrollBackToActive && !tabsBack.hidden) {
        if (activeTabEl && tabsBack.contains(activeTabEl)) {
          activeTabEl.scrollIntoView({ block: 'nearest' });
        } else {
          tabsBack.scrollTop = tabsBack.scrollHeight;
        }
      }
    };

    const readSavedTrailsMeta = () => {
      try {
        const raw = JSON.parse(localStorage.getItem('afterimage.sequences') || 'null');
        if (Array.isArray(raw) && raw.length) return raw;
      } catch {}
      return Array.isArray(window.__AI?.SEQ) ? window.__AI.SEQ : [];
    };

    const enhance = () => {
      if (enhancing) return;
      const host = document.getElementById('trails');
      const root = host?.shadowRoot;
      if (!root) return;

      enhancing = true;
      try {
        let st = root.getElementById(STYLE_ID);
        if (!st) {
          st = document.createElement('style');
          st.id = STYLE_ID;
          st.textContent = STUDIO_CSS;
          root.appendChild(st);
        }

        // Skip if already enhanced for current render cycle
        if (root.querySelector('.ai-f-deck')) return;

        // If native view somehow entered 'print', seamlessly return to 'strip' so live controls stay mounted
        const printEl = root.querySelector('.print');
        const shead = root.querySelector('.shead');
        if (printEl && shead) {
          const backBtn = shead.querySelector('#sView');
          if (backBtn) {
            enhancing = false;
            backBtn.click();
            return;
          }
        }

        const seqwrap = root.querySelector('.seqwrap');
        const stripwrap = root.querySelector('.stripwrap');
        if (!seqwrap || !shead) return;

        const items = [...root.querySelectorAll('.sitem')];
        const cuts = [...root.querySelectorAll('.cut')];
        const nativeChips = [...shead.querySelectorAll('.stabs .chip')];
        const titleEl = shead.querySelector('.stitle');
        const trailTitle = (titleEl?.textContent || 'Untitled trail').trim();
        const traceCount = items.length;
        const writtenCuts = cuts.filter((c) => !c.classList.contains('empty')).length;
        const metaText = writtenCuts > 0
          ? `${traceCount} ${traceCount === 1 ? 'trace' : 'traces'} · ${writtenCuts} ${writtenCuts === 1 ? 'cut' : 'cuts'}`
          : `${traceCount} ${traceCount === 1 ? 'trace' : 'traces'}`;

        let activeIdx = nativeChips.findIndex((c) => c.getAttribute('aria-pressed') === 'true');
        if (activeIdx < 0) activeIdx = 0;

        const shouldAnimateBody = lastActiveIdx !== -1 && lastActiveIdx !== activeIdx;
        lastActiveIdx = activeIdx;

        shead.classList.add('ai-native-hidden');

        // Build Unified Liquid Glass Folder Deck
        const deck = document.createElement('div');
        deck.className = 'ai-f-deck';

        const glass = document.createElement('div');
        glass.className = 'ai-f-glass';
        glass.setAttribute('aria-hidden', 'true');

        const rimSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        rimSvg.setAttribute('class', 'ai-f-rim');
        rimSvg.setAttribute('aria-hidden', 'true');
        rimSvg.innerHTML = `<defs><linearGradient id="ai-f-rim-grad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="rgba(255,255,255,0.48)"/><stop offset="22%" stop-color="rgba(255,255,255,0.18)"/><stop offset="78%" stop-color="rgba(255,255,255,0.14)"/><stop offset="100%" stop-color="rgba(255,255,255,0.38)"/></linearGradient></defs><path fill="none" stroke="url(#ai-f-rim-grad)" stroke-width="1.25"/>`;
        const rimPath = rimSvg.querySelector('path');

        // 1. Multi-Row Stacked Folder Tabs (strict oldest -> newest, never autosorts!)
        const tabsBack = document.createElement('div');
        tabsBack.className = 'ai-f-tabs-back';
        tabsBack.setAttribute('role', 'tablist');
        tabsBack.setAttribute('aria-label', 'More saved trails');
        tabsBack.hidden = true;

        const frontRow = document.createElement('div');
        frontRow.className = 'ai-f-tab-row front';
        frontRow.setAttribute('role', 'tablist');
        frontRow.setAttribute('aria-label', 'Saved trails');

        const savedSeqs = readSavedTrailsMeta();
        const chipEntries = nativeChips.map((chip, origIdx) => {
          const seq = savedSeqs[origIdx];
          const ts = Number.isFinite(Number(seq?.created)) ? Number(seq.created) : origIdx;
          return { chip, origIdx, ts, seq };
        });
        const allHaveTimestamps = chipEntries.length > 1 && chipEntries.every((c) => Number.isFinite(Number(c.seq?.created)));
        if (allHaveTimestamps) {
          chipEntries.sort((a, b) => (a.ts - b.ts) || (a.origIdx - b.origIdx));
        }

        const allTabs = [];
        let activeTabEl = null;
        if (chipEntries.length > 0) {
          chipEntries.forEach(({ chip, origIdx }) => {
            const isAct = origIdx === activeIdx;
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-selected', isAct ? 'true' : 'false');
            tab.className = `ai-f-tab${isAct ? ' active' : ''}`;
            tab.innerHTML = `<span class="tab-dot" aria-hidden="true"></span><span class="tab-lbl"></span>`;
            tab.querySelector('.tab-lbl').textContent = chip.textContent.trim();
            tab.addEventListener('click', () => {
              if (isAct) return;
              chip.click();
            });
            if (isAct) activeTabEl = tab;
            allTabs.push(tab);
          });
        } else {
          const single = document.createElement('button');
          single.type = 'button';
          single.setAttribute('role', 'tab');
          single.setAttribute('aria-selected', 'true');
          single.className = 'ai-f-tab active';
          single.innerHTML = `<span class="tab-dot" aria-hidden="true"></span><span class="tab-lbl"></span>`;
          single.querySelector('.tab-lbl').textContent = trailTitle;
          activeTabEl = single;
          allTabs.push(single);
        }

        // 2. Open Folder Sheet (Header + Carousel / Trail Body)
        const sheet = document.createElement('div');
        sheet.className = `ai-f-sheet${viewMode === 'trail' ? ' is-trail-mode' : ''}`;

        const head = document.createElement('div');
        head.className = 'ai-f-head';

        const headLeft = document.createElement('div');
        headLeft.className = 'ai-f-head-left';
        const h2 = document.createElement('h2');
        h2.className = 'ai-f-title';
        h2.textContent = trailTitle;
        h2.title = 'Click to rename';
        h2.addEventListener('click', () => {
          headLeft.classList.add('is-renaming');
          shead.classList.remove('ai-native-hidden');
          shead.classList.add('ai-renaming');
          (shead.querySelector('.stitle') || shead.querySelector('#sRename'))?.click();
        });
        const metaEl = document.createElement('div');
        metaEl.className = 'ai-f-meta';
        metaEl.textContent = metaText;
        headLeft.append(shead, h2, metaEl);

        const actions = document.createElement('div');
        actions.className = 'ai-f-actions';

        // Inline Search Bar
        const searchLabel = document.createElement('label');
        searchLabel.className = `ai-f-search${searchQuery.trim() ? ' has-q' : ''}`;
        searchLabel.innerHTML = `${SEARCH_SVG}<input type="search" id="aiTrailSearch" placeholder="Search…" autocomplete="off" aria-label="Search traces" /><button type="button" class="ai-f-search-clear" aria-label="Clear search" ${searchQuery.trim() ? '' : 'hidden'}>×</button>`;
        const searchInp = searchLabel.querySelector('#aiTrailSearch');
        const searchClr = searchLabel.querySelector('.ai-f-search-clear');
        searchInp.value = searchQuery;

        // Suggest a cut
        const suggestBtn = document.createElement('button');
        suggestBtn.type = 'button';
        suggestBtn.className = 'ai-f-btn';
        suggestBtn.innerHTML = `<span class="lbl-full">Suggest a cut</span><span class="lbl-short">Suggest</span>`;
        suggestBtn.addEventListener('click', () => shead.querySelector('#sSuggest')?.click());

        // "View as a trail" <-> "Carousel" toggle button
        const modeBtn = document.createElement('button');
        modeBtn.type = 'button';
        modeBtn.className = `ai-f-btn${viewMode === 'trail' ? ' is-active-mode' : ''}`;
        const syncModeBtn = () => {
          const isTrail = viewMode === 'trail';
          modeBtn.classList.toggle('is-active-mode', isTrail);
          modeBtn.innerHTML = isTrail
            ? `<span class="lbl-full">Carousel</span><span class="lbl-short">Slide</span>`
            : `<span class="lbl-full">View as a trail</span><span class="lbl-short">Trail</span>`;
          sheet.classList.toggle('is-trail-mode', isTrail);
          items.forEach((it) => {
            const mvPrev = it.querySelector('[data-mv][data-d="-1"]');
            const mvNext = it.querySelector('[data-mv][data-d="1"]');
            if (mvPrev) mvPrev.textContent = isTrail ? '↑' : '←';
            if (mvNext) mvNext.textContent = isTrail ? '↓' : '→';
          });
        };

        // Share button
        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'ai-f-btn accent share-btn';
        shareBtn.setAttribute('aria-label', 'Share trail');
        shareBtn.innerHTML = `${SHARE_SVG}<span class="ai-f-share-lbl">Share</span>`;
        shareBtn.addEventListener('click', () => triggerShare(shead));

        actions.appendChild(searchLabel);
        if (traceCount >= 2) actions.appendChild(suggestBtn);
        actions.append(modeBtn, shareBtn);
        head.append(headLeft, actions);

        // 3. Body Content: Horizontal Sliding Carousel Stage (morphs into Vertical Trail in is-trail-mode)
        const body = document.createElement('div');
        body.className = `ai-f-body${shouldAnimateBody ? ' anim-in' : ''}`;

        const stage = document.createElement('div');
        stage.className = 'ai-c-stage';

        const viewport = document.createElement('div');
        viewport.className = 'ai-c-viewport';
        viewport.setAttribute('role', 'region');
        viewport.setAttribute('aria-label', 'Trail traces carousel');

        const nav = document.createElement('div');
        nav.className = 'ai-c-nav';
        nav.innerHTML = `
          <div class="ai-c-dots-pill" role="tablist" aria-label="Slide navigation"></div>
          <div class="ai-c-controls">
            <button type="button" class="ai-c-arrow ai-c-prev" aria-label="Previous trace">${PREV_SVG}</button>
            <button type="button" class="ai-c-arrow ai-c-next" aria-label="Next trace">${NEXT_SVG}</button>
          </div>
        `;
        const dotsPill = nav.querySelector('.ai-c-dots-pill');
        const prevBtn = nav.querySelector('.ai-c-prev');
        const nextBtn = nav.querySelector('.ai-c-next');

        // Build one slide per trace (trace card + its following cut note underneath)
        const slides = [];
        const pad2 = (n) => String(n).padStart(2, '0');
        const totalPad = pad2(items.length);

        cuts.forEach((c) => {
          const addBtn = c.querySelector('.add');
          if (addBtn) addBtn.textContent = '+ Write cut';
        });

        items.forEach((it, idx) => {
          it.setAttribute('draggable', 'false');
          const nextEl = it.nextElementSibling;
          const pairCut = (nextEl && nextEl.classList.contains('cut')) ? nextEl : null;

          const slide = document.createElement('div');
          slide.className = `ai-c-slide${idx === 0 ? ' is-active' : ''}`;
          slide.dataset.idx = String(idx);

          const kicker = document.createElement('div');
          kicker.className = 'ai-c-slide-kicker';
          const kindText = (it.querySelector('.tnode')?.textContent || 'trace').trim();
          kicker.innerHTML = `<span><span class="ai-c-slide-step">${pad2(idx + 1)}</span> / ${totalPad}</span><span>${kindText.replace(/[<>&]/g, '')}</span>`;

          slide.append(kicker, it);

          const noteSlot = document.createElement('div');
          noteSlot.className = 'ai-c-note-slot';
          if (pairCut) {
            noteSlot.appendChild(pairCut);
          } else {
            const endNote = document.createElement('div');
            endNote.className = 'ai-c-end-note';
            endNote.innerHTML = `<span>End of trail</span><span>${pad2(idx + 1)} / ${totalPad}</span>`;
            noteSlot.appendChild(endNote);
          }
          slide.appendChild(noteSlot);

          slides.push({ el: slide, item: it, cut: pairCut, idx });
          viewport.appendChild(slide);
        });

        // Keep empty original stripwrap parked in DOM in case native code queries it
        if (stripwrap) {
          stripwrap.classList.add('ai-parked');
          stage.appendChild(stripwrap);
        }

        const emptyEl = document.createElement('div');
        emptyEl.className = 'ai-f-empty';
        emptyEl.hidden = true;
        emptyEl.innerHTML = `<div class="empty-msg"></div><button type="button" class="ai-f-btn accent empty-act">Search cosmos</button>`;
        emptyEl.querySelector('.empty-act').addEventListener('click', () => triggerCosmosSearch(shead));

        // ── Carousel State, Scroll Sync, Click-to-Focus, Drag, Wheel & Arrows ──
        let curVisiblePos = 0;
        let dotBtns = [];
        let counterEl = null;

        const getVisibleSlides = () => slides.filter((s) => !s.el.classList.contains('ai-filtered-out'));

        const scrollToVisiblePos = (pos, instant = false) => {
          const vis = getVisibleSlides();
          if (!vis.length) return;
          const clamped = Math.max(0, Math.min(vis.length - 1, pos));
          const target = vis[clamped].el;
          const padL = parseFloat(getComputedStyle(viewport).paddingLeft) || 0;
          const left = Math.max(0, target.offsetLeft - padL);
          viewport.scrollTo({ left, behavior: instant ? 'auto' : 'smooth' });
          setActiveVisiblePos(clamped);
        };

        const setActiveVisiblePos = (pos) => {
          const vis = getVisibleSlides();
          if (!vis.length) {
            nav.hidden = true;
            return;
          }
          curVisiblePos = Math.max(0, Math.min(vis.length - 1, pos));
          savedSlideByTrail.set(activeIdx, vis[curVisiblePos].idx);
          vis.forEach((s, i) => s.el.classList.toggle('is-active', i === curVisiblePos));
          dotBtns.forEach((d, i) => {
            d.classList.toggle('active', i === curVisiblePos);
            d.setAttribute('aria-selected', i === curVisiblePos ? 'true' : 'false');
          });
          if (counterEl) {
            counterEl.textContent = `${pad2(curVisiblePos + 1)} / ${pad2(vis.length)}`;
          }
          prevBtn.disabled = curVisiblePos <= 0;
          nextBtn.disabled = curVisiblePos >= vis.length - 1;
          nav.hidden = viewMode === 'trail' || vis.length <= 1;
        };

        const rebuildDots = () => {
          const vis = getVisibleSlides();
          dotsPill.replaceChildren();
          dotBtns = [];
          const maxDots = 12;
          if (vis.length <= maxDots) {
            vis.forEach((_, i) => {
              const b = document.createElement('button');
              b.type = 'button';
              b.className = `ai-c-dot${i === curVisiblePos ? ' active' : ''}`;
              b.setAttribute('role', 'tab');
              b.setAttribute('aria-label', `Trace ${i + 1}`);
              b.addEventListener('click', () => scrollToVisiblePos(i));
              dotBtns.push(b);
              dotsPill.appendChild(b);
            });
          }
          counterEl = document.createElement('span');
          counterEl.className = 'ai-c-counter';
          counterEl.textContent = vis.length ? `${pad2(curVisiblePos + 1)} / ${pad2(vis.length)}` : '00 / 00';
          dotsPill.appendChild(counterEl);
          nav.hidden = viewMode === 'trail' || vis.length <= 1;
        };

        // Click a peeking neighbor slide to bring it into focus
        slides.forEach((s) => {
          s.el.addEventListener('click', (ev) => {
            if (viewMode === 'trail') return;
            if (s.el.classList.contains('is-active')) return;
            const vis = getVisibleSlides();
            const pos = vis.indexOf(s);
            if (pos >= 0) {
              ev.preventDefault();
              ev.stopPropagation();
              scrollToVisiblePos(pos);
            }
          }, true);
        });

        // Scroll listener to smoothly highlight active slide as user swipes or scrolls
        let scrollRaf = 0;
        const syncActiveFromScroll = () => {
          scrollRaf = 0;
          if (viewMode === 'trail') return;
          const vis = getVisibleSlides();
          if (!vis.length) return;
          const padL = parseFloat(getComputedStyle(viewport).paddingLeft) || 0;
          const anchor = viewport.scrollLeft + padL;
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < vis.length; i++) {
            const dist = Math.abs(vis[i].el.offsetLeft - anchor);
            if (dist < bestDist) {
              bestDist = dist;
              bestIdx = i;
            }
          }
          if (bestIdx !== curVisiblePos) setActiveVisiblePos(bestIdx);
        };
        viewport.addEventListener('scroll', () => {
          if (!scrollRaf) scrollRaf = requestAnimationFrame(syncActiveFromScroll);
        }, { passive: true });

        // Mouse drag-to-slide for effortless desktop horizontal swiping
        let dragState = null;
        let lastDragAt = 0;
        viewport.addEventListener('pointerdown', (ev) => {
          if (viewMode === 'trail' || ev.pointerType === 'touch' || ev.button !== 0) return;
          if (ev.target.closest?.('button, input, textarea, a, .note')) return;
          dragState = { id: ev.pointerId, x0: ev.clientX, scroll0: viewport.scrollLeft, moved: false };
        });
        viewport.addEventListener('pointermove', (ev) => {
          if (!dragState || ev.pointerId !== dragState.id) return;
          const dx = ev.clientX - dragState.x0;
          if (!dragState.moved && Math.abs(dx) > 6) {
            dragState.moved = true;
            viewport.classList.add('is-dragging');
          }
          if (dragState.moved) {
            viewport.scrollLeft = dragState.scroll0 - dx;
          }
        });
        const finishDrag = (ev) => {
          if (!dragState || ev.pointerId !== dragState.id) return;
          const wasMoved = dragState.moved;
          const dx = ev.clientX - dragState.x0;
          dragState = null;
          viewport.classList.remove('is-dragging');
          if (wasMoved) {
            lastDragAt = performance.now();
            const vis = getVisibleSlides();
            if (Math.abs(dx) > 48) {
              scrollToVisiblePos(curVisiblePos + (dx < 0 ? 1 : -1));
            } else {
              syncActiveFromScroll();
              if (vis.length) scrollToVisiblePos(curVisiblePos);
            }
          }
        };
        viewport.addEventListener('pointerup', finishDrag);
        viewport.addEventListener('pointercancel', finishDrag);
        viewport.addEventListener('click', (ev) => {
          if (performance.now() - lastDragAt < 250) {
            ev.stopImmediatePropagation();
            ev.preventDefault();
          }
        }, true);

        // Smooth wheel translation: vertical mouse wheel glides horizontally unless inside a scrollable trace body
        viewport.addEventListener('wheel', (ev) => {
          if (viewMode === 'trail') return;
          const traceEl = ev.target.closest?.('.trace.mini');
          if (traceEl && traceEl.scrollHeight > traceEl.clientHeight + 4) {
            const atTop = traceEl.scrollTop <= 0 && ev.deltaY < 0;
            const atBot = traceEl.scrollTop + traceEl.clientHeight >= traceEl.scrollHeight - 1 && ev.deltaY > 0;
            if (!atTop && !atBot) return;
          }
          if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && Math.abs(ev.deltaY) > 2) {
            ev.preventDefault();
            viewport.scrollLeft += ev.deltaY;
          }
        }, { passive: false });

        prevBtn.addEventListener('click', () => scrollToVisiblePos(curVisiblePos - 1));
        nextBtn.addEventListener('click', () => scrollToVisiblePos(curVisiblePos + 1));

        modeBtn.addEventListener('click', () => {
          viewMode = viewMode === 'carousel' ? 'trail' : 'carousel';
          syncModeBtn();
          const hasQ = Boolean(searchQuery.trim());
          slides.forEach((s) => {
            if (s.cut) s.cut.classList.toggle('ai-filtered-out', hasQ && viewMode === 'trail');
          });
          if (viewMode === 'carousel') {
            nav.hidden = getVisibleSlides().length <= 1;
            requestAnimationFrame(() => scrollToVisiblePos(curVisiblePos, true));
          } else {
            nav.hidden = true;
          }
        });

        const applyFilter = (raw) => {
          searchQuery = String(raw || '');
          const q = searchQuery.trim().toLowerCase();
          searchLabel.classList.toggle('has-q', Boolean(q));
          searchClr.hidden = !q;
          let visibleCount = 0;
          slides.forEach((s) => {
            const text = `${s.item.textContent} ${s.cut ? s.cut.textContent : ''}`.toLowerCase();
            const hit = !q || text.includes(q);
            s.el.classList.toggle('ai-filtered-out', !hit);
            if (s.cut) s.cut.classList.toggle('ai-filtered-out', Boolean(q) && viewMode === 'trail');
            if (hit) visibleCount++;
          });
          if (visibleCount === 0) {
            emptyEl.hidden = false;
            stage.hidden = true;
            emptyEl.querySelector('.empty-msg').innerHTML = q
              ? `No traces match “${q.replace(/[<>&]/g, '')}” in this trail.<small>Search across your whole cosmos instead.</small>`
              : `No traces in this trail yet.<small>Drift to add moments, or search your cosmos.</small>`;
          } else {
            emptyEl.hidden = true;
            stage.hidden = false;
            rebuildDots();
            const editingSlide = slides.find((s) => s.cut?.querySelector('#cutEd'));
            const desiredOrig = editingSlide ? editingSlide.idx : (savedSlideByTrail.get(activeIdx) ?? 0);
            const vis = getVisibleSlides();
            const matchPos = Math.max(0, vis.findIndex((s) => s.idx === desiredOrig));
            setActiveVisiblePos(matchPos);
            if (viewMode === 'carousel') {
              requestAnimationFrame(() => scrollToVisiblePos(matchPos, true));
            }
          }
        };

        searchInp.addEventListener('input', () => applyFilter(searchInp.value));
        searchInp.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Escape') {
            searchInp.value = '';
            applyFilter('');
            searchInp.blur();
          } else if (ev.key === 'Enter' && searchInp.value.trim()) {
            const anyShown = getVisibleSlides().length > 0;
            if (!anyShown) triggerCosmosSearch(shead);
          }
        });
        searchClr.addEventListener('click', () => {
          searchInp.value = '';
          applyFilter('');
          searchInp.focus();
        });

        // Expose slide navigation for document-level ArrowLeft / ArrowRight keys
        deck.__aiStepSlide = (delta) => {
          if (viewMode !== 'carousel') return false;
          if (getVisibleSlides().length <= 1) return false;
          scrollToVisiblePos(curVisiblePos + delta);
          return true;
        };

        stage.append(viewport, nav);
        body.append(stage, emptyEl);
        sheet.append(head, body);
        deck.append(tabsBack, glass, rimSvg, frontRow, sheet);
        seqwrap.replaceChildren(deck);

        syncModeBtn();
        applyFilter(searchQuery);

        let lastPackedW = 0;
        let hasInitialPack = false;
        const repackAndPaint = () => {
          const curW = Math.round(deck.clientWidth);
          if (curW > 40 && Math.abs(curW - lastPackedW) > 1) {
            const shouldScroll = !hasInitialPack;
            lastPackedW = curW;
            hasInitialPack = true;
            layoutStackedRows(deck, tabsBack, frontRow, allTabs, activeTabEl, shouldScroll);
          } else if (!hasInitialPack && !frontRow.childElementCount && !tabsBack.childElementCount) {
            allTabs.forEach((tab) => frontRow.appendChild(tab));
          }
          paintGlassShell(deck, frontRow, glass, rimSvg, rimPath, activeTabEl);
        };

        repackAndPaint();
        requestAnimationFrame(repackAndPaint);
        if (document.fonts?.ready) {
          document.fonts.ready.then(() => {
            if (deck.isConnected) {
              lastPackedW = 0;
              repackAndPaint();
            }
          }).catch(() => {});
        }

        if (resizeObs) resizeObs.disconnect();
        resizeObs = new ResizeObserver(() => {
          if (deck.isConnected) repackAndPaint();
        });
        resizeObs.observe(deck);
      } finally {
        enhancing = false;
      }
    };

    const attach = () => {
      const host = document.getElementById('trails');
      const root = host?.shadowRoot;
      if (!root) return false;
      enhance();
      if (!root.__aiStudioObs) {
        root.__aiStudioObs = new MutationObserver(() => enhance());
        root.__aiStudioObs.observe(root, { childList: true, subtree: true });
      }
      return true;
    };

    // Keyboard shortcuts: '/' focuses search, ArrowLeft/ArrowRight slide the carousel
    document.addEventListener('keydown', (ev) => {
      if (document.body.dataset.view !== 'trails') return;
      const target = ev.composedPath ? ev.composedPath()[0] : ev.target;
      if (target?.matches?.('input, textarea')) return;
      const root = document.getElementById('trails')?.shadowRoot;
      if (!root) return;

      if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        const deck = root.querySelector('.ai-f-deck');
        if (deck?.__aiStepSlide?.(ev.key === 'ArrowRight' ? 1 : -1)) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
        return;
      }

      if (ev.key === '/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        const inp = root.getElementById('aiTrailSearch');
        if (inp) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          inp.focus();
        }
      }
    }, true);

    if (!attach()) {
      const retry = setInterval(() => {
        if (attach()) clearInterval(retry);
      }, 120);
    }
    new MutationObserver(() => attach()).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootTrailsFolderUI);
  else bootTrailsFolderUI();
})();
