// Afterimage Trails — Single-Line Horizontal Trail Slider + Big Glassy Windows-Style Folders + Sliding Carousel
// Single horizontal scrollable slider of trail tabs with a rightmost button that rearranges all trails
// into big translucent Liquid Glass folder icons (Windows-folder style).
// Inside each open trail: horizontal sliding card carousel (default) + "View as a trail" vertical stack + Share.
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
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    :host {
      --tr-fill-pill: linear-gradient(180deg, rgba(10, 11, 17, 0.24) 0%, rgba(4, 5, 9, 0.44) 100%);
      --tr-fill-card: linear-gradient(180deg, rgba(12, 13, 20, 0.34) 0%, rgba(6, 7, 11, 0.52) 100%);
      --tr-fill-panel: linear-gradient(180deg, rgba(10, 11, 17, 0.44) 0%, rgba(5, 6, 10, 0.64) 100%);
      --tr-rim-pill:
        radial-gradient(54% 52% at 50% 0%, rgba(255, 255, 255, 0.94) 0%, rgba(255, 255, 255, 0.36) 44%, transparent 76%),
        radial-gradient(38% 46% at 50% 100%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.18) 44%, transparent 74%),
        linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.065) 50%, rgba(255, 255, 255, 0.16) 100%);
      --tr-rim-card:
        radial-gradient(48% 28% at 50% 0%, rgba(255, 255, 255, 0.76) 0%, rgba(255, 255, 255, 0.26) 48%, transparent 80%),
        radial-gradient(36% 24% at 50% 100%, rgba(255, 255, 255, 0.48) 0%, rgba(255, 255, 255, 0.12) 48%, transparent 78%),
        linear-gradient(180deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.06) 50%, rgba(255, 255, 255, 0.14) 100%);
      --tr-border: rgba(255, 255, 255, 0.09);
      --tr-shadow-pill: inset 0 -6px 14px rgba(0, 0, 0, 0.36), 0 10px 26px rgba(0, 0, 0, 0.48);
      --tr-shadow-card: inset 0 -10px 22px rgba(0, 0, 0, 0.34), 0 18px 42px rgba(0, 0, 0, 0.46);
    }
    :host(.daylight) {
      --tr-fill-pill: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(252, 252, 251, 0.94) 100%);
      --tr-fill-card: linear-gradient(180deg, rgba(255, 255, 255, 0.95) 0%, rgba(253, 253, 252, 0.95) 100%);
      --tr-fill-panel: linear-gradient(180deg, rgba(250, 250, 248, 0.9) 0%, rgba(248, 248, 246, 0.9) 100%);
      --tr-rim-pill: linear-gradient(180deg, rgba(30, 30, 40, 0.08) 0%, rgba(30, 30, 40, 0.15) 100%);
      --tr-rim-card: linear-gradient(180deg, rgba(30, 30, 40, 0.07) 0%, rgba(30, 30, 40, 0.14) 100%);
      --tr-border: rgba(30, 30, 40, 0.14);
      --tr-shadow-pill: 0 1px 2px rgba(44, 48, 76, 0.07), 0 4px 12px rgba(44, 48, 76, 0.06);
      --tr-shadow-card: 0 1px 2px rgba(44, 48, 76, 0.06), 0 10px 24px rgba(44, 48, 76, 0.08);
    }
    /* Razor directional specular rims for every Trails pill, button, switch & card */
    .ai-f-folders-btn::after,
    .ai-f-search::after,
    .ai-f-btn::after,
    .ai-c-arrow::after,
    .ai-c-dots-pill::after,
    .ai-f-vis-switch::after,
    .ai-f-vis-thumb::after,
    .ai-trace-share::after,
    .ai-win-del::after,
    .ai-win-share::after,
    .ai-win-branch::after,
    .sitem .ctrl .ai-drift-from::after,
    .cut .aib .mini-btn::after {
      content: "";
      position: absolute;
      inset: -1px;
      border-radius: inherit;
      padding: 1px;
      background: var(--tr-rim-pill);
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
      pointer-events: none;
      z-index: 3;
    }
    .ai-f-sheet:not(.is-trail-mode) .sitem::after,
    .ai-f-sheet.is-trail-mode .sitem::after,
    .ai-f-sheet:not(.is-trail-mode) .cut:not(.empty)::after {
      content: "";
      position: absolute;
      inset: -1px;
      width: auto;
      height: auto;
      translate: none;
      transform: none;
      border-radius: inherit;
      padding: 1px;
      background: var(--tr-rim-card);
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
      pointer-events: none;
      z-index: 3;
    }
    .ai-f-sheet:not(.is-trail-mode) .sitem::after {
      inset: 0;
    }
    input, textarea, [contenteditable="true"] {
      -webkit-user-select: text !important;
      user-select: text !important;
      -webkit-touch-callout: default !important;
    }
    ::selection {
      background: transparent;
      color: inherit;
    }
    input::selection,
    textarea::selection {
      background: rgba(255, 255, 255, 0.18);
      color: inherit;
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
      background: var(--tr-fill-pill) !important;
      border: 1px solid var(--tr-border) !important;
      border-radius: 14px !important;
      padding: 6px 14px !important;
      width: min(460px, 100%) !important;
      outline: none !important;
      box-shadow: var(--tr-shadow-pill) !important;
    }
    #sTitleIn:focus {
      border-color: rgba(255, 255, 255, 0.28) !important;
    }

    /* ── Unified Single-Piece Clean Optical Glass Folder Deck ── */
    .ai-f-deck {
      position: relative;
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      width: 100%;
      min-height: 0;
      isolation: isolate;
    }

    /* Single continuous Clean Optical Glass backdrop masked to [active tab + folder sheet] */
    .ai-f-glass {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: var(--tr-fill-panel);
      -webkit-backdrop-filter: blur(7px) saturate(145%) contrast(1.03);
      backdrop-filter: blur(7px) saturate(145%) contrast(1.03);
      -webkit-mask-size: 100% 100%;
      mask-size: 100% 100%;
      -webkit-mask-repeat: no-repeat;
      mask-repeat: no-repeat;
    }
    :host(.daylight) .ai-f-glass {
      background: var(--tr-fill-panel);
      -webkit-backdrop-filter: blur(7px) saturate(150%);
      backdrop-filter: blur(7px) saturate(150%);
    }
    :host(.daylight) .seqwrap,
    :host(.daylight) .ai-f-title,
    :host(.daylight) .ai-f-wintitle,
    :host(.daylight) .ai-win-name,
    :host(.daylight) .sitem .trace.mini .lit,
    :host(.daylight) .sitem .trace.mini .say,
    :host(.daylight) .sitem .trace.mini .body {
      color: #16161d !important;
    }
    :host(.daylight) .ai-f-tab {
      background: var(--tr-fill-pill);
      border-color: var(--tr-border);
      color: rgba(38, 38, 46, 0.78);
    }
    :host(.daylight) .ai-f-deck:not(.is-folders-view) .ai-f-tab.active {
      color: #16161d;
    }
    :host(.daylight) .ai-f-search,
    :host(.daylight) .ai-f-folders-btn,
    :host(.daylight) .ai-f-btn,
    :host(.daylight) .ai-c-dots-pill,
    :host(.daylight) .ai-c-arrow,
    :host(.daylight) .ai-f-vis-switch {
      background: var(--tr-fill-pill);
      border-color: var(--tr-border);
      color: #16161d;
      box-shadow: var(--tr-shadow-pill);
    }
    :host(.daylight) .ai-f-vis-thumb {
      background: rgba(255, 255, 255, 0.36);
      border-color: rgba(24, 28, 48, 0.12);
    }
    :host(.daylight) .ai-f-vis-opt[aria-checked="true"] { color: #16161d; }
    :host(.daylight) .ai-f-search input { color: #16161d; }
    :host(.daylight) .ai-f-search input::placeholder { color: rgba(38, 38, 46, 0.72); }
    :host(.daylight) .ai-f-sheet:not(.is-trail-mode) .sitem,
    :host(.daylight) .ai-f-sheet.is-trail-mode .sitem,
    :host(.daylight) .ai-f-sheet:not(.is-trail-mode) .cut {
      background: var(--tr-fill-card) !important;
      border-color: var(--tr-border) !important;
      box-shadow: var(--tr-shadow-card) !important;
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

    /* ── Single Horizontal Trail Slider Line + Search + Rightmost Journals Button ── */
    .ai-f-topbar {
      position: relative;
      z-index: 4;
      flex: none;
      height: 48px;
      display: flex;
      align-items: flex-end;
      gap: 8px;
      width: 100%;
      padding: 0;
    }

    .ai-f-slider {
      position: relative;
      flex: 1 1 auto;
      min-width: 0;
      height: 48px;
      display: flex;
      flex-wrap: nowrap;
      align-items: flex-end;
      gap: 5px;
      overflow-x: auto;
      overflow-y: hidden;
      -webkit-overflow-scrolling: touch;
      scroll-behavior: auto;
      padding: 0 8px 0 0;
      -webkit-mask-image: none;
      mask-image: none;
    }
    .ai-f-slider.is-scrolled-r:not(.is-scrolled-l) {
      -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 28px), transparent 100%);
      mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 28px), transparent 100%);
    }
    .ai-f-slider.is-scrolled-l:not(.is-scrolled-r) {
      -webkit-mask-image: linear-gradient(to right, transparent 0, transparent 12px, #000 44px, #000 100%);
      mask-image: linear-gradient(to right, transparent 0, transparent 12px, #000 44px, #000 100%);
    }
    .ai-f-slider.is-scrolled-l.is-scrolled-r {
      -webkit-mask-image: linear-gradient(to right, transparent 0, transparent 12px, #000 44px, #000 calc(100% - 28px), transparent 100%);
      mask-image: linear-gradient(to right, transparent 0, transparent 12px, #000 44px, #000 calc(100% - 28px), transparent 100%);
    }
    .ai-f-deck.is-folders-view .ai-f-topbar {
      display: none !important;
    }
    .ai-f-deck.is-folders-view .ai-f-slider {
      opacity: 0.72;
      transition: opacity 0.2s ease;
    }
    @media (hover: hover) { .ai-f-deck.is-folders-view .ai-f-slider:hover {
      opacity: 1;
    } }

    .ai-f-tab {
      position: relative;
      z-index: 1;
      flex: 0 0 auto;
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      max-width: 210px;
      height: 38px;
      margin-top: 10px;
      padding: 0 16px;
      border: 1px solid var(--tr-border);
      border-bottom: 0;
      border-top-left-radius: 13px;
      border-top-right-radius: 13px;
      background: var(--tr-fill-pill);
      color: rgba(236, 231, 223, 0.64);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 13px;
      font-weight: 400;
      letter-spacing: 0.005em;
      line-height: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34);
      transition: color 0.16s ease, border-color 0.16s ease;
    }
    .ai-f-tab .tab-lbl {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @media (hover: hover) {
      .ai-f-tab:hover:not(.active) {
        color: rgba(255, 255, 255, 0.94);
        border-color: rgba(255, 255, 255, 0.22);
      }
    }
    /* Active tab fuses seamlessly into the Liquid Glass sheet beneath it */
    .ai-f-deck:not(.is-folders-view) .ai-f-tab.active {
      height: 48px;
      margin-top: 0;
      border: 0;
      background: transparent;
      box-shadow: none;
      color: #ffffff;
      font-weight: 500;
      cursor: default;
    }
    .ai-f-deck.is-folders-view .ai-f-tab.active {
      border-color: rgba(255, 255, 255, 0.3);
      color: #ffffff;
      font-weight: 500;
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

    /* Rightmost Button on the Single Slider Line: Toggle All Trails View — Clean Optical Glass */
    .ai-f-folders-btn {
      position: relative;
      z-index: 8;
      flex: 0 0 auto;
      appearance: none;
      display: inline-flex !important;
      visibility: visible !important;
      opacity: 1 !important;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      margin-bottom: 8px;
      padding: 0;
      border-radius: 50%;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      color: #ffffff;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12.5px;
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: var(--tr-shadow-pill);
      transition: transform 0.16s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
    }
    @media (hover: hover) {
      .ai-f-folders-btn:hover {
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.26);
      }
    }
    .ai-f-folders-btn:active {
      transform: scale(0.95);
    }
    .ai-f-folders-btn.is-on {
      border-color: rgba(255, 255, 255, 0.26);
      background: var(--tr-fill-pill);
      color: #ffffff;
    }
    .ai-f-folders-btn svg {
      display: block;
      flex: none;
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
    .ai-f-deck.is-folders-view .ai-f-sheet {
      display: none !important;
    }

    /* ── BIG GLASSY WINDOWS-STYLE FOLDERS VIEW ── */
    .ai-f-winview {
      position: relative;
      z-index: 3;
      flex: 1 1 auto;
      min-height: 0;
      display: none;
      flex-direction: column;
      overflow: hidden;
      animation: aiWinViewIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .ai-f-deck.is-folders-view .ai-f-winview {
      display: flex;
    }
    @keyframes aiWinViewIn {
      from { opacity: 0; transform: scale(0.975) translateY(8px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }

    .ai-f-winhead {
      flex: none;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      grid-template-areas: "title search back";
      align-items: center;
      gap: 12px 10px;
      padding: 20px 28px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .ai-f-wintitle-wrap {
      grid-area: title;
      display: flex;
      align-items: baseline;
      gap: 10px;
      min-width: 0;
    }
    .ai-f-wintitle {
      font-family: var(--f-display, "Imbue", Georgia, serif);
      font-weight: 280;
      font-variation-settings: "opsz" 100;
      font-size: clamp(30px, 3.2vw, 38px);
      line-height: 0.96;
      letter-spacing: -0.015em;
      color: var(--retina, #F5F2EC);
      margin: 0;
      text-wrap: balance;
    }
    .ai-f-wincount {
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgba(196, 194, 210, 0.56);
      white-space: nowrap;
    }
    .ai-f-winsearch {
      grid-area: search;
      width: 220px;
      height: 36px;
    }
    .ai-f-winback {
      grid-area: back;
      justify-self: end;
    }

    .ai-f-winscroll {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 28px 30px 38px;
      -webkit-overflow-scrolling: touch;
      -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 16px, #000 calc(100% - 24px), transparent 100%);
      mask-image: linear-gradient(to bottom, transparent 0, #000 16px, #000 calc(100% - 24px), transparent 100%);
    }

    .ai-f-wingrid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
      gap: 28px 24px;
      align-items: start;
      justify-items: center;
    }

    /* Individual Big Glassy Windows-Style Folder Tile */
    .ai-win-folder {
      position: relative;
      appearance: none;
      border: 0;
      background: transparent;
      padding: 12px 10px 10px;
      width: 100%;
      max-width: 196px;
      border-radius: 22px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      cursor: pointer;
      color: var(--retina, #ECE7DF);
      text-align: center;
      transition: background 0.2s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @media (hover: hover) { .ai-win-folder:hover {
      background: rgba(255, 255, 255, 0.055);
      transform: translateY(-4px);
    } }
    .ai-win-del,
    .ai-win-share {
      position: absolute;
      top: 8px;
      z-index: 6;
      width: 28px;
      height: 28px;
      padding: 0;
      display: grid;
      place-items: center;
      border-radius: 50%;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      box-shadow: var(--tr-shadow-pill);
      color: rgba(236, 231, 223, 0.8);
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.16s ease, color 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
    }
    .ai-win-del {
      left: 8px;
    }
    .ai-win-share {
      right: 8px;
    }
    .ai-win-folder:focus-within .ai-win-del, .ai-win-folder:focus-within .ai-win-share {
      opacity: 1;
    }
    @media (hover: hover) { .ai-win-folder:hover .ai-win-del, .ai-win-folder:hover .ai-win-share {
      opacity: 1;
    } }
    @media (hover: none) {
      .ai-win-del,
      .ai-win-share { opacity: 0.82; }
    }
    @media (hover: hover) {
      .ai-win-share:hover {
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.28);
        transform: scale(1.06);
      }
    }
    .ai-win-share:active {
      transform: scale(0.92);
    }
    @media (hover: hover) { .ai-win-del:hover {
      color: #ff9f96;
      border-color: rgba(255, 130, 118, 0.5);
      background: rgba(255, 90, 76, 0.18);
      transform: scale(1.06);
    } }
    .ai-win-del:active {
      transform: scale(0.92);
    }
    .ai-win-folder:active {
      transform: translateY(-1px) scale(0.97);
    }

    /* 3D Layered Liquid Glass Journal / Diary Notebook Icon */
    .ai-win-icon {
      position: relative;
      width: 102px;
      height: 126px;
      flex: none;
      perspective: 680px;
    }

    /* Back cover of the journal */
    .ai-win-back {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .ai-win-back svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
      filter: drop-shadow(0 16px 28px rgba(0, 0, 0, 0.52));
    }

    /* Fanned translucent journal pages peeking along the right edge */
    .ai-win-sheet {
      position: absolute;
      left: 16px;
      right: 2px;
      top: 6px;
      bottom: 6px;
      border-radius: 3px 10px 10px 3px;
      border: 1px solid rgba(255, 255, 255, 0.24);
      background:
        repeating-linear-gradient(
          180deg,
          rgba(255, 255, 255, 0.08) 0px,
          rgba(255, 255, 255, 0.08) 1px,
          transparent 1px,
          transparent 9px
        ),
        linear-gradient(90deg, rgba(220, 224, 238, 0.14) 0%, rgba(255, 252, 245, 0.26) 100%);
      box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.42);
      transform-origin: left center;
      transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
    }
    .ai-win-sheet.s1 {
      right: 0px;
      top: 8px;
      bottom: 8px;
      opacity: 0.72;
      transform: translateX(0) rotate(0deg);
    }
    .ai-win-sheet.s2 {
      right: 3px;
      top: 5px;
      bottom: 5px;
      opacity: 0.9;
      transform: translateX(0) rotate(0deg);
    }
    @media (hover: hover) { .ai-win-folder:hover .ai-win-sheet.s1 {
      transform: translateX(4px) rotate(1.6deg);
    } }
    @media (hover: hover) { .ai-win-folder:hover .ai-win-sheet.s2 {
      transform: translateX(2px) rotate(-0.8deg);
    } }

    /* Front Clean Optical Glass Journal Cover */
    .ai-win-front {
      position: absolute;
      left: 0;
      right: 7px;
      top: 0;
      bottom: 0;
      border-radius: 5px 13px 13px 5px;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-card);
      -webkit-backdrop-filter: blur(5px) saturate(145%);
      backdrop-filter: blur(5px) saturate(145%);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.48),
        inset 0 -1px 0 rgba(255, 255, 255, 0.2),
        0 12px 28px rgba(0, 0, 0, 0.48);
      transform-origin: left center;
      transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 12px 12px 10px 20px;
      overflow: hidden;
      pointer-events: none;
    }
    /* Bound notebook spine crease on the left */
    .ai-book-spine {
      position: absolute;
      left: 11px;
      top: 0;
      bottom: 0;
      width: 2px;
      background: linear-gradient(90deg, rgba(0, 0, 0, 0.42) 0%, rgba(255, 255, 255, 0.34) 100%);
      pointer-events: none;
    }
    /* Classic diary vertical elastic closure strap on the right */
    .ai-book-band {
      position: absolute;
      right: 11px;
      top: 0;
      bottom: 0;
      width: 6px;
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.2) 0%,
        rgba(12, 14, 22, 0.34) 50%,
        rgba(255, 255, 255, 0.14) 100%
      );
      border-left: 1px solid rgba(255, 255, 255, 0.2);
      border-right: 1px solid rgba(0, 0, 0, 0.28);
      pointer-events: none;
    }
    /* Minimal ribbon bookmark peeking from top */
    .ai-book-ribbon {
      position: absolute;
      top: -1px;
      right: 22px;
      width: 11px;
      height: 20px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.44) 0%, rgba(255, 255, 255, 0.16) 100%);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%);
      pointer-events: none;
    }
    /* Embossed journal cover label plaque */
    .ai-book-plaque {
      width: 42px;
      height: 22px;
      margin-top: 16px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.06);
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 4px;
      padding: 0 7px;
      box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.22);
    }
    .ai-book-plaque::before,
    .ai-book-plaque::after {
      content: '';
      display: block;
      height: 1.5px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.36);
    }
    .ai-book-plaque::after {
      width: 64%;
      opacity: 0.65;
    }
    .ai-book-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-right: 10px;
    }
    @media (hover: hover) { .ai-win-folder:hover .ai-win-front {
      transform: rotateY(-17deg);
      border-color: rgba(255, 255, 255, 0.28);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.66),
        inset 0 -1px 0 rgba(255, 255, 255, 0.28),
        8px 14px 32px rgba(0, 0, 0, 0.48);
    } }
    .ai-win-folder.active .ai-win-front {
      border-color: rgba(255, 255, 255, 0.32);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.68),
        inset 0 -1px 0 rgba(255, 255, 255, 0.28),
        0 12px 30px rgba(0, 0, 0, 0.48);
    }
    .ai-win-badge {
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 10.5px;
      letter-spacing: 0.08em;
      color: rgba(255, 255, 255, 0.72);
    }
    .ai-win-open-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.94);
      box-shadow: 0 0 8px rgba(255, 255, 255, 0.85);
    }

    .ai-win-name {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 14px;
      font-weight: 500;
      line-height: 1.28;
      color: var(--retina, #ECE7DF);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
      max-width: 100%;
    }
    .ai-win-sub {
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 10.5px;
      letter-spacing: 0.06em;
      color: rgba(186, 184, 202, 0.56);
      margin-top: -6px;
    }
    .ai-win-branch {
      position: relative;
      margin-top: -2px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 26px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      box-shadow: var(--tr-shadow-pill);
      color: rgba(248, 246, 242, 0.94);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 11px;
      font-weight: 500;
      letter-spacing: 0.01em;
      white-space: nowrap;
      opacity: 0;
      transform: translateY(4px);
      pointer-events: none;
      transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.16s ease;
    }
    .ai-win-folder:focus-within .ai-win-branch {
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    }
    @media (hover: hover) { .ai-win-folder:hover .ai-win-branch {
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    } }
    @media (hover: hover) {
      .ai-win-branch:hover {
        border-color: rgba(255, 255, 255, 0.26);
        color: #ffffff;
      }
    }
    @media (hover: none) {
      .ai-win-branch {
        opacity: 0.9;
        transform: none;
        pointer-events: auto;
      }
    }

    /* ── Open Trail Header (Clean Editorial Title + Meta) ── */
    .ai-f-head {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px 18px;
      padding: 14px 28px 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.09);
    }
    .ai-f-head-left {
      min-width: 0;
      flex: 1 1 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px 18px;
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
    @media (hover: hover) { .ai-f-title:hover {
      opacity: 0.82;
    } }
    .ai-f-head-right {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .ai-f-meta {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12.5px;
      color: rgba(196, 194, 210, 0.62);
      letter-spacing: 0.01em;
      white-space: nowrap;
    }
    .ai-f-head-del {
      appearance: none;
      width: 28px;
      height: 28px;
      padding: 0;
      display: inline-grid;
      place-items: center;
      border-radius: 50%;
      border: 1px solid transparent;
      background: transparent;
      color: rgba(206, 204, 218, 0.42);
      cursor: pointer;
      opacity: 0.68;
      transition: color 0.16s ease, background 0.16s ease, border-color 0.16s ease, opacity 0.16s ease, transform 0.14s ease;
    }
    .ai-f-head-del:focus-visible {
      opacity: 1;
      color: #ff9f96;
      border-color: rgba(255, 130, 118, 0.36);
      background: rgba(255, 90, 76, 0.12);
      outline: none;
    }
    @media (hover: hover) { .ai-f-head-del:hover {
      opacity: 1;
      color: #ff9f96;
      border-color: rgba(255, 130, 118, 0.36);
      background: rgba(255, 90, 76, 0.12);
      outline: none;
    } }
    .ai-f-head-del:active {
      transform: scale(0.92);
    }
    /* Compact Icon-Only 2-Segment Sliding Clean Optical Glass Public | Private Switch */
    .ai-f-vis-switch {
      position: relative;
      display: inline-grid;
      grid-template-columns: 1fr 1fr;
      align-items: center;
      height: 30px;
      width: 72px;
      padding: 2px;
      border-radius: 999px;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      box-shadow: var(--tr-shadow-pill);
      isolation: isolate;
    }
    .ai-f-vis-thumb {
      position: absolute;
      top: 2px;
      bottom: 2px;
      left: 2px;
      width: calc(50% - 2px);
      border-radius: 999px;
      background: rgba(6, 7, 11, 0.24);
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: inset 0 -4px 10px rgba(0, 0, 0, 0.32);
      transform: translateX(0);
      transition: transform 0.24s cubic-bezier(0.23, 1, 0.32, 1), border-color 0.2s ease;
      pointer-events: none;
      z-index: 0;
    }
    .ai-f-vis-switch[data-vis="private"] .ai-f-vis-thumb {
      transform: translateX(100%);
    }
    /* Pixel sweep across the thumb when Public | Private is switched (not on first paint) */
    .ai-f-vis-thumb::before {
      content: "";
      position: absolute;
      inset: 1px;
      border-radius: inherit;
      pointer-events: none;
      opacity: 0;
      background: conic-gradient(rgba(236, 231, 223, 0.55) 25%, transparent 0 50%, rgba(236, 231, 223, 0.55) 0 75%, transparent 0) 0 0 / 4px 4px;
      -webkit-mask: linear-gradient(90deg, transparent 0%, #000 38%, #000 62%, transparent 100%) 100% 0 / 260% 100% no-repeat;
      mask: linear-gradient(90deg, transparent 0%, #000 38%, #000 62%, transparent 100%) 100% 0 / 260% 100% no-repeat;
    }
    .ai-f-vis-switch.is-live[data-vis="private"] .ai-f-vis-thumb::before { animation: ai-vis-px-a 0.46s steps(9, end) both; }
    .ai-f-vis-switch.is-live[data-vis="public"] .ai-f-vis-thumb::before { animation: ai-vis-px-b 0.46s steps(9, end) both; }
    @keyframes ai-vis-px-a {
      0% { opacity: 0; -webkit-mask-position: 100% 0; mask-position: 100% 0; }
      22% { opacity: 0.6; }
      100% { opacity: 0; -webkit-mask-position: 0% 0; mask-position: 0% 0; }
    }
    @keyframes ai-vis-px-b {
      0% { opacity: 0; -webkit-mask-position: 0% 0; mask-position: 0% 0; }
      22% { opacity: 0.6; }
      100% { opacity: 0; -webkit-mask-position: 100% 0; mask-position: 100% 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ai-f-vis-switch.is-live .ai-f-vis-thumb::before { animation: none; }
    }
    .ai-f-vis-opt {
      position: relative;
      z-index: 1;
      appearance: none;
      border: 0;
      background: transparent;
      width: 100%;
      height: 100%;
      padding: 0;
      display: inline-grid;
      place-items: center;
      border-radius: 999px;
      color: rgba(206, 204, 218, 0.52);
      cursor: pointer;
      transition: color 0.18s ease, transform 0.14s ease;
    }
    .ai-f-vis-opt:active {
      transform: scale(0.92);
    }
    /* The lock sits open while the trail is Public and closes when it turns Private */
    .ai-lock-shackle {
      stroke-dasharray: 20 20;
      transition: stroke-dasharray 0.24s cubic-bezier(0.23, 1, 0.32, 1);
    }
    .ai-f-vis-switch[data-vis="public"] .ai-lock-shackle { stroke-dasharray: 16.4 20; }
    .ai-f-vis-switch.is-live[data-vis="private"] .ai-f-vis-opt[data-v="private"] svg {
      animation: ai-lock-shut 0.36s cubic-bezier(0.23, 1, 0.32, 1) both;
    }
    @keyframes ai-lock-shut {
      0% { transform: translateY(-1.5px) scale(0.94); }
      45% { transform: translateY(0.8px) scale(1.06); }
      100% { transform: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ai-lock-shackle { transition: none; }
      .ai-f-vis-switch.is-live[data-vis="private"] .ai-f-vis-opt[data-v="private"] svg { animation: none; }
    }
    .ai-f-vis-opt[aria-checked="true"] {
      color: #ffffff;
    }
    @media (hover: hover) { .ai-f-vis-opt:hover {
      color: rgba(255, 255, 255, 0.92);
    } }

    /* Right-hand Liquid Glass Action Controls (Search · Suggest a cut · View as a trail · Share) */
    .ai-f-actions {
      flex: none;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ai-f-search {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 36px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      box-shadow: var(--tr-shadow-pill);
      color: rgba(226, 224, 236, 0.8);
      transition: border-color 0.2s ease, width 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      width: 176px;
      cursor: text;
    }
    .ai-f-search:focus-within,
    .ai-f-search.has-q {
      width: 214px;
      border-color: rgba(255, 255, 255, 0.26);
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
    .ai-f-search-in {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      align-items: center;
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
    @media (hover: hover) { .ai-f-search-clear:hover {
      color: #ffffff;
    } }

    /* Clean Optical Glass Pill Button */
    .ai-f-btn {
      position: relative;
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 36px;
      padding: 0 15px;
      border-radius: 999px;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      color: rgba(246, 244, 240, 0.92);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12.5px;
      font-weight: 450;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: var(--tr-shadow-pill);
      transition: color 0.18s ease, border-color 0.18s ease, transform 0.16s ease, box-shadow 0.18s ease;
    }
    @media (hover: hover) {
      .ai-f-btn:hover {
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.24);
      }
    }
    .ai-f-btn:active:not(:disabled) {
      transform: scale(0.96);
    }
    .ai-f-btn:disabled {
      opacity: 0.42;
      cursor: default;
    }
    .ai-f-btn.is-active-mode {
      border-color: rgba(255, 255, 255, 0.26);
      background: var(--tr-fill-pill);
      color: #ffffff;
    }
    .ai-f-btn.accent {
      border-color: rgba(255, 255, 255, 0.18);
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

    .stripwrap.ai-parked {
      display: none !important;
    }

    /* =====================================================================
       MODE A (DEFAULT): HORIZONTAL SLIDING CAROUSEL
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
    @media (hover: hover) { .ai-c-slide:not(.is-active):hover {
      opacity: 0.74;
    } }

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

    .sitem {
      position: relative !important;
    }
    .sitem .form {
      padding-right: 40px !important;
    }
    .ai-trace-share {
      position: absolute;
      top: 14px;
      right: 14px;
      z-index: 4;
      appearance: none;
      width: 30px;
      height: 30px;
      padding: 0;
      display: inline-grid;
      place-items: center;
      border-radius: 50%;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      box-shadow: var(--tr-shadow-pill);
      color: rgba(236, 231, 223, 0.78);
      cursor: pointer;
      opacity: 0.62;
      transition: opacity 0.16s cubic-bezier(0.23, 1, 0.32, 1), color 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
    }
    @media (hover: hover) {
      .sitem:hover .ai-trace-share,
      .ai-trace-share:focus-visible {
        opacity: 0.96;
      }
      .ai-trace-share:hover {
        opacity: 1;
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.26);
      }
    }
    @media (hover: none) {
      .ai-trace-share {
        opacity: 0.84;
        width: 34px;
        height: 34px;
      }
    }
    .ai-trace-share:active {
      transform: scale(0.94);
    }
    .ai-trace-share:focus-visible {
      outline: 1.5px solid rgba(255, 255, 255, 0.65);
      outline-offset: 2px;
    }

    .ai-f-sheet:not(.is-trail-mode) .sitem {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      max-height: none !important;
      width: 100% !important;
      padding: 24px 26px 16px !important;
      border-radius: 22px !important;
      border: 1px solid var(--tr-border) !important;
      background: var(--tr-fill-card) !important;
      box-shadow: var(--tr-shadow-card) !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 14px !important;
      overflow: hidden !important;
      transition: border-color 0.24s ease, box-shadow 0.24s ease !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .ai-c-slide.is-active .sitem {
      border-color: rgba(255, 255, 255, 0.15) !important;
      box-shadow: var(--tr-shadow-card) !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .sitem .trace.mini {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      padding-right: 4px !important;
    }

    .ai-f-sheet:not(.is-trail-mode) .ai-c-note-slot {
      flex: 0 0 auto;
    }
    .ai-f-sheet:not(.is-trail-mode) .cut {
      width: 100% !important;
      padding: 13px 18px !important;
      border-radius: 18px !important;
      border: 1px solid var(--tr-border) !important;
      background: var(--tr-fill-card) !important;
      box-shadow: var(--tr-shadow-card) !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 7px !important;
    }
    .ai-f-sheet:not(.is-trail-mode) .cut.empty:not(:has(#cutEd)) {
      flex-direction: row !important;
      align-items: center !important;
      justify-content: flex-start !important;
      padding: 2px 4px !important;
      border: 0 !important;
      border-radius: 0 !important;
      background: transparent !important;
      box-shadow: none !important;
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
    @media (hover: hover) { .ai-f-sheet:not(.is-trail-mode) .cut .note:hover {
      background: transparent !important;
      border-top-color: rgba(255, 255, 255, 0.18) !important;
    } }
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

    .ai-f-topbar .ai-f-search {
      flex: none;
      height: 34px;
      margin-bottom: 8px;
    }

    /* Bottom Liquid Glass Carousel Controls Bar */
    .ai-c-nav {
      flex: 0 0 auto;
      position: relative;
      z-index: 4;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px 14px;
      padding: 10px 28px 16px;
    }
    .ai-c-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .ai-f-sheet.is-trail-mode .ai-c-nav {
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      padding-top: 12px;
    }
    .ai-c-dots-pill[hidden],
    .ai-c-dots-pill:empty,
    .ai-c-arrows[hidden] {
      display: none !important;
    }
    .ai-c-controls {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
    .ai-c-arrows {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .ai-c-arrow {
      position: relative;
      appearance: none;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      color: rgba(255, 255, 255, 0.92);
      display: grid;
      place-items: center;
      cursor: pointer;
      box-shadow: var(--tr-shadow-pill);
      transition: transform 0.16s ease, border-color 0.18s ease, opacity 0.18s ease;
    }
    @media (hover: hover) {
      .ai-c-arrow:hover:not(:disabled) {
        border-color: rgba(255, 255, 255, 0.26);
        transform: scale(1.05);
        color: #ffffff;
      }
    }
    .ai-c-arrow:active:not(:disabled) {
      transform: scale(0.94);
    }
    .ai-c-arrow:disabled {
      opacity: 0.32;
      cursor: default;
    }

    .ai-c-dots-pill {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 36px;
      padding: 0 14px;
      border-radius: 999px;
      border: 1px solid var(--tr-border);
      background: var(--tr-fill-pill);
      box-shadow: var(--tr-shadow-pill);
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
    @media (hover: hover) { .ai-c-dot:hover {
      background: rgba(255, 255, 255, 0.72);
    } }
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
    .ai-c-scrub {
      -webkit-appearance: none;
      appearance: none;
      width: clamp(90px, 20vw, 170px);
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.22);
      outline: none;
      cursor: pointer;
    }
    .ai-c-scrub::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 10px rgba(255, 255, 255, 0.6);
      cursor: pointer;
    }
    .ai-c-scrub::-moz-range-thumb {
      width: 14px;
      height: 14px;
      border: 0;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 10px rgba(255, 255, 255, 0.6);
      cursor: pointer;
    }

    /* =====================================================================
       MODE B ("VIEW AS A TRAIL"): CALM VERTICAL TRACE & CUT STACK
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
    .ai-f-sheet.is-trail-mode .ai-c-end-note {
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
      border: 1px solid var(--tr-border) !important;
      background: var(--tr-fill-card) !important;
      box-shadow: var(--tr-shadow-card) !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 12px !important;
      transition: border-color 0.22s ease !important;
    }
    @media (hover: hover) {
      .ai-f-sheet.is-trail-mode .sitem:hover {
        border-color: rgba(255, 255, 255, 0.2) !important;
      }
    }

    /* ── Shared Native Trace Typography & Controls ── */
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
    .sitem:focus-within .ctrl, .ai-c-slide.is-active .sitem .ctrl {
      opacity: 0.85;
    }
    @media (hover: hover) { .sitem:hover .ctrl {
      opacity: 0.85;
    } }
    @media (hover: hover) { .sitem .ctrl:hover {
      opacity: 1;
    } }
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
      text-decoration: none !important;
      cursor: pointer !important;
      transition: color 0.16s ease, background 0.16s ease !important;
    }
    .sitem .ctrl .mini-btn:focus-visible {
      background: rgba(255, 255, 255, 0.1) !important;
      color: #ffffff !important;
      text-decoration: none !important;
      border-bottom: 0 !important;
    }
    @media (hover: hover) { .sitem .ctrl .mini-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.1) !important;
      color: #ffffff !important;
      text-decoration: none !important;
      border-bottom: 0 !important;
    } }
    .sitem .ctrl .mini-btn::after,
    .sitem .ctrl .mini-btn:hover::after {
      display: none !important;
      content: none !important;
    }
    .sitem .ctrl .mini-btn:disabled {
      opacity: 0.28;
      cursor: default !important;
    }
    .sitem .ctrl .ai-drift-from {
      position: relative !important;
      margin-left: auto !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 4px !important;
      padding: 4px 12px !important;
      border: 1px solid var(--tr-border) !important;
      background: var(--tr-fill-pill) !important;
      box-shadow: var(--tr-shadow-pill) !important;
      color: rgba(248, 246, 242, 0.94) !important;
      font-weight: 500 !important;
      transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.16s ease, color 0.16s ease !important;
    }
    @media (hover: hover) {
      .sitem .ctrl .ai-drift-from {
        opacity: 0;
        transform: translateY(4px);
        pointer-events: none;
      }
      .sitem:hover .ctrl .ai-drift-from,
      .sitem:focus-within .ctrl .ai-drift-from {
        opacity: 1;
        transform: translateY(0);
        pointer-events: auto;
      }
      .sitem .ctrl .ai-drift-from:hover {
        border-color: rgba(255, 255, 255, 0.26) !important;
        color: #ffffff !important;
      }
    }
    .sitem .ctrl .ai-read-more {
      margin-left: 0 !important;
      text-decoration: none !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 4px !important;
      color: rgba(232, 229, 240, 0.78) !important;
    }
    @media (hover: hover) { .sitem .ctrl .ai-read-more:hover {
      color: #ffffff !important;
    } }
    .sitem .ctrl .mini-btn[data-rm] {
      margin-left: 0 !important;
    }
    .sitem .ctrl .mini-btn[data-mv],
    .sitem .ctrl .mini-btn[data-rm] {
      display: inline-grid !important;
      place-items: center !important;
      width: 28px !important;
      padding: 0 !important;
      color: rgba(206, 204, 218, 0.78) !important;
    }
    .sitem .ctrl .mini-btn[data-mv] svg,
    .sitem .ctrl .mini-btn[data-rm] svg { pointer-events: none; }
    .sitem .ctrl .mini-btn[data-mv]:active:not(:disabled),
    .sitem .ctrl .mini-btn[data-rm]:active { transform: scale(0.92); }
    @media (hover: hover) {
      .sitem .ctrl .mini-btn[data-rm]:hover { color: #ff9c9c !important; }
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
      border: 1px solid var(--tr-border) !important;
      background: var(--tr-fill-pill) !important;
      color: rgba(226, 224, 236, 0.8) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      font-weight: 400 !important;
      cursor: pointer !important;
      box-shadow: var(--tr-shadow-pill) !important;
      transition: color 0.18s ease, border-color 0.18s ease !important;
    }
    .cut .add::before,
    .cut .add::after {
      display: none !important;
      content: none !important;
    }
    @media (hover: hover) {
      .cut .add:hover {
        color: #ffffff !important;
        border-color: rgba(255, 255, 255, 0.26) !important;
      }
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
    @media (hover: hover) { .cut .note:hover {
      border-color: rgba(255, 255, 255, 0.24) !important;
      background: rgba(255, 255, 255, 0.08) !important;
    } }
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
      border: 1px solid var(--tr-border) !important;
      background: var(--tr-fill-pill) !important;
      box-shadow: var(--tr-shadow-pill) !important;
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
      position: relative !important;
      padding: 5px 12px !important;
      border-radius: 999px !important;
      border: 1px solid var(--tr-border) !important;
      background: var(--tr-fill-pill) !important;
      box-shadow: var(--tr-shadow-pill) !important;
      color: rgba(246, 244, 240, 0.9) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      cursor: pointer !important;
    }
    .cut .aib .mini-btn[data-acc], .cut .aib #cutSave {
      border-color: rgba(255, 255, 255, 0.22) !important;
      color: #ffffff !important;
    }

    /* ── Mobile Responsive Refinements (<= 680px) ── */
    .lbl-short { display: none; }
    @media (max-width: 680px) {
      .lbl-full { display: none; }
      .lbl-short { display: inline; }
      .ai-f-topbar { height: 38px; gap: 6px; }
      .ai-f-slider { height: 38px; gap: 4px; padding-right: 4px; }
      .ai-f-tab {
        height: 30px;
        margin-top: 8px;
        padding: 0 11px;
        gap: 5px;
        border-top-left-radius: 11px;
        border-top-right-radius: 11px;
        font-size: 11.5px;
        max-width: 136px;
      }
      .ai-f-tab .tab-dot { width: 4.5px; height: 4.5px; }
      .ai-f-deck:not(.is-folders-view) .ai-f-tab.active { height: 38px; margin-top: 0; }
      .ai-f-folders-btn {
        width: 38px;
        height: 38px;
        margin-bottom: 0;
        padding: 0;
        flex: none;
      }
      .ai-f-folders-btn::before {
        content: "";
        position: absolute;
        inset: -4px;
      }
      .ai-f-folders-btn svg { width: 18px; height: 18px; }
      .ai-f-topbar .ai-f-search {
        width: 92px;
        height: 30px;
        margin-bottom: 4px;
        padding: 0 9px;
        gap: 5px;
        flex: none;
      }
      .ai-f-topbar .ai-f-search:focus-within,
      .ai-f-topbar .ai-f-search.has-q {
        width: 148px;
      }
      .ai-f-search svg { width: 12.5px; height: 12.5px; }
      /* Keep computed font-size at 16px to prevent iOS Safari focus zoom,
         while optically scaling to match crisp phone UI proportions */
      .ai-f-search-in {
        position: relative;
        height: 100%;
        overflow: hidden;
      }
      .ai-f-search-in input {
        position: absolute;
        left: 0;
        top: 50%;
        width: 133.333%;
        height: 133.333%;
        font-size: 16px;
        line-height: 1.2;
        transform: translateY(-50%) scale(0.75);
        transform-origin: left center;
      }
      .ai-f-winsearch .ai-f-search-in input {
        width: 123.08%;
        height: 123.08%;
        transform: translateY(-50%) scale(0.8125);
      }
      .ai-f-search-clear { font-size: 14px; }

      .ai-f-head {
        flex-direction: column;
        align-items: stretch;
        gap: 6px;
        padding: 12px 14px 10px;
      }
      .ai-f-head-left { flex-wrap: wrap; gap: 6px; }
      .ai-f-title {
        flex: 1 0 100%;
        min-width: 0;
        font-size: clamp(22px, 6.2vw, 27px);
        line-height: 1.04;
        letter-spacing: -0.014em;
        color: #F6F3EE;
      }
      #sTitleIn {
        font-size: 22px !important;
        padding: 4px 10px !important;
        border-radius: 10px !important;
      }
      .ai-f-head-right {
        flex: 1 0 100%;
        justify-content: flex-start;
        gap: 8px;
      }
      .ai-f-meta {
        font-family: ui-monospace, "SF Mono", Menlo, monospace;
        font-size: 10.5px;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.04em;
        color: rgba(214, 212, 228, 0.56);
      }
      .ai-f-vis-switch { width: 64px; height: 26px; }
      .ai-f-vis-opt svg { width: 11.5px; height: 11.5px; }
      .ai-f-head-right .ai-f-head-del {
        position: relative;
        margin-left: auto;
        width: 28px;
        height: 28px;
      }
      .ai-f-head-right .ai-f-head-del::after {
        content: "";
        position: absolute;
        inset: -6px;
      }
      .ai-f-btn {
        height: 30px;
        padding: 0 10px;
        font-size: 11.5px;
        flex: none;
      }
      .ai-f-share-lbl { display: none; }
      .ai-f-btn.share-btn { width: 30px; padding: 0; }
      .ai-f-btn.share-btn svg { width: 12.5px; height: 12.5px; }

      .ai-c-viewport {
        padding: 10px 14px 8px;
        scroll-padding-left: 14px;
        gap: 10px;
      }
      .ai-c-slide { flex: 0 0 90%; min-width: 0; gap: 6px; }
      .ai-c-viewport::after { flex: 0 0 max(14px, calc(100% - 90% - 28px)); }
      .ai-c-slide-kicker {
        font-size: 10px;
        letter-spacing: 0.08em;
        padding: 0 2px;
      }
      .ai-c-slide-kicker > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .ai-c-slide-kicker > span:first-child { flex: none; }

      .ai-f-sheet:not(.is-trail-mode) .sitem {
        padding: 14px 15px 10px !important;
        border-radius: 16px !important;
        gap: 10px !important;
      }
      .sitem .form {
        padding-right: 34px !important;
        font-size: 10px !important;
      }
      .tnode {
        font-size: 10px !important;
        gap: 6px !important;
      }
      .ai-trace-share {
        top: 10px;
        right: 10px;
        width: 28px;
        height: 28px;
      }
      .ai-trace-share::before {
        content: "";
        position: absolute;
        inset: -6px;
      }
      .ai-trace-share svg { width: 12.5px; height: 12.5px; }
      .sitem .trace.mini { gap: 8px !important; }
      .sitem .trace.mini .lit {
        font-size: 15px !important;
        line-height: 1.48 !important;
      }
      .sitem .trace.mini.aph .lit {
        font-size: clamp(21px, 5.8vw, 26px) !important;
        line-height: 1.12 !important;
      }
      .sitem .trace.mini.concept .lit {
        font-size: 21px !important;
        line-height: 1.16 !important;
      }
      .sitem .trace.mini .say,
      .sitem .trace.mini .body,
      .sitem .trace.mini .line {
        font-size: 14.5px !important;
        line-height: 1.48 !important;
      }
      .sitem .trace.mini .src,
      .sitem .trace.mini .source,
      .sitem .trace.mini .stamp,
      .sitem .trace.mini .film,
      .sitem .trace.mini .slug {
        font-size: 11px !important;
      }
      .sitem .trace.mini .res {
        font-size: 13px !important;
        line-height: 1.44 !important;
        padding-left: 9px;
      }
      .sitem .ctrl {
        padding-top: 6px !important;
        gap: 2px !important;
        flex-wrap: wrap !important;
        row-gap: 4px !important;
      }
      .sitem .ctrl .mini-btn {
        padding: 3px 8px !important;
        min-height: 26px !important;
        min-width: 24px !important;
        font-size: 11px !important;
      }
      .sitem .ctrl .mini-btn[data-mv],
      .sitem .ctrl .mini-btn[data-rm] { width: 26px !important; padding: 0 !important; }
      .sitem .ctrl .ai-drift-from {
        padding: 3px 10px !important;
        font-size: 11px !important;
      }
      .sitem .ctrl .mini-btn:last-child { margin-left: auto !important; }

      .ai-f-sheet:not(.is-trail-mode) .cut {
        padding: 10px 12px !important;
        border-radius: 14px !important;
        gap: 5px !important;
      }
      .cut .lab { font-size: 10px !important; }
      .cut .add { padding: 4px 10px !important; font-size: 11px !important; }
      .cut .note { font-size: 13.5px !important; line-height: 1.45 !important; }
      .cut #cutEd {
        font-size: 16px !important;
        min-height: 64px !important;
        padding: 8px 11px !important;
        border-radius: 12px !important;
      }
      .ai-c-end-note {
        padding: 8px 12px;
        border-radius: 12px;
        font-size: 11px;
      }

      .ai-c-nav {
        padding: 6px 14px 10px;
        gap: 8px;
      }
      .ai-c-dots-pill {
        height: 30px;
        padding: 0 9px;
        gap: 5px;
      }
      .ai-c-dot { width: 5px; height: 5px; }
      .ai-c-dot.active { width: 16px; }
      .ai-c-counter {
        font-size: 10px;
        letter-spacing: 0.06em;
        margin-left: 3px;
      }
      .ai-c-controls {
        gap: 5px;
        flex: none;
        flex-wrap: nowrap;
      }
      .ai-c-arrow {
        width: 30px;
        height: 30px;
      }
      .ai-f-sheet.is-trail-mode .ai-f-body {
        padding: 12px 14px 22px;
      }
      .ai-f-sheet.is-trail-mode .sitem {
        padding: 14px 14px 10px !important;
        border-radius: 16px !important;
        gap: 9px !important;
      }
      .ai-f-sheet.is-trail-mode .cut,
      .ai-f-sheet.is-trail-mode .cut.empty {
        padding: 10px 0 10px 20px !important;
      }
      .ai-f-sheet.is-trail-mode .cut::before {
        left: 7px !important;
      }

      /* All Trails view: proportioned 2-row header + crisp 2-column phone grid */
      .ai-f-winhead {
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: "title back" "search search";
        gap: 10px 8px;
        padding: 12px 14px 12px;
      }
      .ai-f-wintitle {
        font-size: 24px;
        line-height: 1;
      }
      .ai-f-wincount {
        font-size: 10px;
      }
      .ai-f-winsearch {
        width: 100%;
        height: 34px;
        padding: 0 12px;
        gap: 7px;
      }
      .ai-f-top-actions {
        padding: 0 0 8px;
        gap: 6px;
      }
      .ai-f-top-actions .ai-f-actions {
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px;
      }
      .ai-f-winscroll {
        padding: 14px 14px 24px;
      }
      .ai-f-wingrid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px 12px;
      }
      .ai-win-folder {
        padding: 10px 8px 8px;
        gap: 8px;
        border-radius: 16px;
      }
      .ai-win-del,
      .ai-win-share {
        top: 6px;
        width: 26px;
        height: 26px;
      }
      .ai-win-del { left: 6px; }
      .ai-win-share { right: 6px; }
      .ai-win-del svg,
      .ai-win-share svg { width: 12px; height: 12px; }
      .ai-win-icon {
        width: 74px;
        height: 92px;
      }
      .ai-win-front {
        border-radius: 4px 10px 10px 4px;
        padding: 8px 8px 7px 15px;
      }
      .ai-book-spine { left: 8px; }
      .ai-book-band { right: 8px; width: 5px; }
      .ai-book-ribbon { right: 16px; width: 9px; height: 15px; }
      .ai-book-plaque {
        width: 32px;
        height: 17px;
        margin-top: 11px;
        padding: 0 5px;
        gap: 3px;
      }
      .ai-win-badge { font-size: 9.5px; }
      .ai-win-name {
        font-size: 12.5px;
        line-height: 1.24;
      }
      .ai-win-sub {
        font-size: 10px;
        margin-top: -4px;
      }
      .ai-win-branch {
        height: 24px;
        padding: 0 9px;
        font-size: 10.5px;
      }

      .sitem { min-width: 0; }
      /* One row under the cards: scrubber on the left, actions on the right. Swiping replaces the arrows. */
      .ai-c-arrows { display: none; }
      .ai-c-left { flex: 1 1 auto; min-width: 0; }
      .ai-c-dots-pill { flex: 1 1 auto; min-width: 0; }
      .ai-c-scrub { flex: 1 1 auto; min-width: 32px; width: auto; }
      .ai-c-counter { flex: none; white-space: nowrap; }
    }
    @media (max-width: 360px) {
      .ai-f-topbar .ai-f-search { width: 82px; padding: 0 8px; }
      .ai-f-topbar .ai-f-search:focus-within,
      .ai-f-topbar .ai-f-search.has-q { width: 132px; }
      .ai-f-tab { max-width: 118px; padding: 0 9px; font-size: 11px; }
      .ai-c-nav { padding: 6px 10px 10px; gap: 6px; }
      .ai-f-btn { padding: 0 8px; font-size: 11px; }
    }
    /* On white, dimmed parts keep enough ink to be read */
    :host(.daylight) .ai-c-slide:not(.is-active):not(.ai-filtered-out) { opacity: 0.9; }
    :host(.daylight) :is(.ai-f-head-del, .ai-trace-share) { opacity: 1; }
    :host(.daylight) :is(.ai-c-arrow, .mini-btn):disabled { opacity: 0.5 !important; }
    /* Journals as frosted white glass: light covers, pale page edges, a soft cool shadow close to the book */
    :host(.daylight) .ai-win-back svg { filter: drop-shadow(0 1px 1.5px rgba(44, 48, 76, 0.12)) drop-shadow(0 7px 12px rgba(44, 48, 76, 0.1)); }
    :host(.daylight) .ai-win-back svg * { fill: #e6e8f0; stroke: rgba(60, 64, 96, 0.2); }
    :host(.daylight) .ai-win-sheet {
      border-color: rgba(60, 64, 96, 0.16);
      background: repeating-linear-gradient(180deg, rgba(60, 64, 96, 0.07) 0 1px, transparent 1px 9px), #ffffff;
      box-shadow: none;
    }
    :host(.daylight) .ai-win-front,
    :host(.daylight) .ai-win-folder.active .ai-win-front {
      background: linear-gradient(155deg, rgba(255, 255, 255, 0.96) 0%, rgba(243, 245, 251, 0.9) 100%);
      border-color: rgba(60, 64, 96, 0.18);
      box-shadow: inset 0 1px 0 #ffffff, inset 0 0 0 1px rgba(255, 255, 255, 0.6), 0 1px 2px rgba(44, 48, 76, 0.07);
    }
    :host(.daylight) .ai-win-folder.active .ai-win-front { border-color: rgba(60, 64, 96, 0.42); }
    @media (hover: hover) {
      :host(.daylight) .ai-win-folder:hover .ai-win-front { border-color: rgba(60, 64, 96, 0.3); box-shadow: inset 0 1px 0 #ffffff, 4px 6px 14px rgba(44, 48, 76, 0.1); }
    }
    :host(.daylight) .ai-book-spine { background: linear-gradient(90deg, rgba(60, 64, 96, 0.2) 0%, #ffffff 100%); }
    :host(.daylight) .ai-book-band { background: rgba(60, 64, 96, 0.08); border-left-color: rgba(60, 64, 96, 0.12); border-right-color: rgba(60, 64, 96, 0.16); }
    :host(.daylight) .ai-book-ribbon { background: linear-gradient(180deg, rgba(60, 64, 96, 0.3) 0%, rgba(60, 64, 96, 0.14) 100%); }
    :host(.daylight) .ai-book-plaque { border-color: rgba(60, 64, 96, 0.16); background: #ffffff; box-shadow: none; }
    :host(.daylight) .ai-book-plaque::before, :host(.daylight) .ai-book-plaque::after { background: rgba(60, 64, 96, 0.3); }
    /* The trail dot keeps its night hue, re-mixed for paper: set lightness, stronger colour, pale ring, no glow */
    :host(.daylight) .torb {
      --ink: color-mix(in srgb, var(--orb, #6e6b80) 72%, #3a2050);
      background: var(--ink) !important;
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--ink) 18%, #ffffff) !important;
    }
    @supports (color: oklch(from red l c h)) {
      :host(.daylight) .torb { --ink: oklch(from var(--orb, #6e6b80) 0.62 max(c, 0.15) h); }
    }
    /* Slider, dots and small marks were white on white */
    :host(.daylight) .ai-c-scrub { background: rgba(31, 31, 35, 0.2); }
    :host(.daylight) .ai-c-scrub::-webkit-slider-thumb { background: #2c2d3a; box-shadow: 0 0 0 3px #ffffff, 0 1px 5px 2px rgba(24, 24, 34, 0.28); }
    :host(.daylight) .ai-c-scrub::-moz-range-thumb { background: #2c2d3a; box-shadow: 0 0 0 3px #ffffff, 0 1px 5px 2px rgba(24, 24, 34, 0.28); }
    :host(.daylight) .ai-c-dot { background: rgba(31, 31, 35, 0.28); }
    :host(.daylight) .ai-c-dot.active { background: #2c2d3a; box-shadow: none; }
    :host(.daylight) .ai-f-tab .tab-dot { background: #2c2d3a; box-shadow: none; }
    :host(.daylight) .ai-win-open-dot { background: #2c2d3a; box-shadow: none; }
    :host(.daylight) .cut .add::before, :host(.daylight) .cut .add::after { background: rgba(31, 31, 35, 0.7); }
    @media (hover: hover) { :host(.daylight) .ai-c-dot:not(.active):hover { background: rgba(31, 31, 35, 0.6); } }

    /* >>> day-ink: made by dev/gen-day-ink.py. Light text colours get a dark twin in the light theme. */
    :host(.daylight) .ai-f-tab { color: rgba(31, 31, 35, 0.76); }
    @media (hover: hover) { :host(.daylight) .ai-f-tab:hover:not(.active) { color: rgba(31, 31, 35, 0.94); } }
    :host(.daylight) .ai-f-deck:not(.is-folders-view) .ai-f-tab.active { color: rgba(31, 31, 35, 1.00); }
    :host(.daylight) .ai-f-deck.is-folders-view .ai-f-tab.active { color: rgba(31, 31, 35, 1.00); }
    :host(.daylight) .ai-f-folders-btn { color: rgba(31, 31, 35, 1.00); }
    @media (hover: hover) { :host(.daylight) .ai-f-folders-btn:hover { color: rgba(31, 31, 35, 1.00); } }
    :host(.daylight) .ai-f-folders-btn.is-on { color: rgba(31, 31, 35, 1.00); }
    :host(.daylight) .ai-f-wincount { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-win-del, :host(.daylight) .ai-win-share { color: rgba(31, 31, 35, 0.80); }
    @media (hover: hover) { :host(.daylight) .ai-win-share:hover { color: rgba(31, 31, 35, 1.00); } }
    @media (hover: hover) { :host(.daylight) .ai-win-del:hover { color: #a3392c; } }
    :host(.daylight) .ai-win-badge { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-win-sub { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-win-branch { color: rgba(31, 31, 35, 0.94); }
    @media (hover: hover) { :host(.daylight) .ai-win-branch:hover { color: rgba(31, 31, 35, 1.00); } }
    :host(.daylight) .ai-f-meta { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-f-head-del { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-f-head-del:focus-visible { color: #a3392c; }
    @media (hover: hover) { :host(.daylight) .ai-f-head-del:hover { color: #a3392c; } }
    :host(.daylight) .ai-f-vis-opt { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-f-vis-opt[aria-checked="true"] { color: rgba(31, 31, 35, 1.00); }
    @media (hover: hover) { :host(.daylight) .ai-f-vis-opt:hover { color: rgba(31, 31, 35, 0.92); } }
    :host(.daylight) .ai-f-search { color: rgba(31, 31, 35, 0.80); }
    :host(.daylight) .ai-f-search:focus-within, :host(.daylight) .ai-f-search.has-q { color: rgba(31, 31, 35, 1.00); }
    :host(.daylight) .ai-f-search input { color: rgba(31, 31, 35, 1.00); }
    :host(.daylight) .ai-f-search input::placeholder { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-f-search-clear { color: rgba(31, 31, 35, 0.76); }
    @media (hover: hover) { :host(.daylight) .ai-f-search-clear:hover { color: rgba(31, 31, 35, 1.00); } }
    :host(.daylight) .ai-f-btn { color: rgba(31, 31, 35, 0.92); }
    @media (hover: hover) { :host(.daylight) .ai-f-btn:hover { color: rgba(31, 31, 35, 1.00); } }
    :host(.daylight) .ai-f-btn.is-active-mode { color: rgba(31, 31, 35, 1.00); }
    :host(.daylight) .ai-f-btn.accent { color: rgba(31, 31, 35, 1.00); }
    :host(.daylight) .ai-c-slide-kicker { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-c-slide.is-active .ai-c-slide-kicker { color: rgba(31, 31, 35, 0.84); }
    :host(.daylight) .ai-trace-share { color: rgba(31, 31, 35, 0.78); }
    @media (hover: hover) { :host(.daylight) .ai-trace-share:hover { color: rgba(31, 31, 35, 1.00); } }
    :host(.daylight) .ai-c-end-note { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .ai-c-arrow { color: rgba(31, 31, 35, 0.92); }
    @media (hover: hover) { :host(.daylight) .ai-c-arrow:hover:not(:disabled) { color: rgba(31, 31, 35, 1.00); } }
    :host(.daylight) .ai-c-counter { color: rgba(31, 31, 35, 0.76); }
    :host(.daylight) .sitem .trace.mini .src, :host(.daylight) .sitem .trace.mini .source, :host(.daylight) .sitem .trace.mini .stamp, :host(.daylight) .sitem .trace.mini .film, :host(.daylight) .sitem .trace.mini .slug { color: rgba(31, 31, 35, 0.76) !important; }
    :host(.daylight) .sitem .ctrl .mini-btn { color: rgba(31, 31, 35, 0.76) !important; }
    :host(.daylight) .sitem .ctrl .mini-btn:focus-visible { color: rgba(31, 31, 35, 1.00) !important; }
    @media (hover: hover) { :host(.daylight) .sitem .ctrl .mini-btn:hover:not(:disabled) { color: rgba(31, 31, 35, 1.00) !important; } }
    :host(.daylight) .sitem .ctrl .ai-drift-from { color: rgba(31, 31, 35, 0.94) !important; }
    @media (hover: hover) { :host(.daylight) .sitem .ctrl .ai-drift-from:hover { color: rgba(31, 31, 35, 1.00) !important; } }
    :host(.daylight) .sitem .ctrl .ai-read-more { color: rgba(31, 31, 35, 0.78) !important; }
    @media (hover: hover) { :host(.daylight) .sitem .ctrl .ai-read-more:hover { color: rgba(31, 31, 35, 1.00) !important; } }
    :host(.daylight) .sitem .ctrl .mini-btn[data-mv], :host(.daylight) .sitem .ctrl .mini-btn[data-rm] { color: rgba(31, 31, 35, 0.78) !important; }
    @media (hover: hover) { :host(.daylight) .sitem .ctrl .mini-btn[data-rm]:hover { color: #a3392c !important; } }
    :host(.daylight) .cut .add { color: rgba(31, 31, 35, 0.80) !important; }
    @media (hover: hover) { :host(.daylight) .cut .add:hover { color: rgba(31, 31, 35, 1.00) !important; } }
    :host(.daylight) .cut .aib .mini-btn { color: rgba(31, 31, 35, 0.90) !important; }
    :host(.daylight) .cut .aib .mini-btn[data-acc], :host(.daylight) .cut .aib #cutSave { color: rgba(31, 31, 35, 1.00) !important; }
    @media (max-width: 680px) { :host(.daylight) .ai-f-title { color: rgba(31, 31, 35, 1.00); } }
    @media (max-width: 680px) { :host(.daylight) .ai-f-meta { color: rgba(31, 31, 35, 0.76); } }
    /* <<< day-ink */

    /* Touch: every control is there from the start, looks like a button and has a finger-sized target */
    @media (hover: none) {
      .sitem .ctrl { opacity: 1; }
      .ai-win-del, .ai-win-share { opacity: 1; }
      .ai-win-folder .ai-win-branch { opacity: 1; transform: none; pointer-events: auto; }
      .sitem .ctrl .mini-btn:not(.ai-drift-from) {
        border: 1px solid var(--tr-border) !important;
        background: var(--tr-fill-pill) !important;
      }
      .mini-btn, .ai-f-vis-opt, .ai-win-del, .ai-win-share, .ai-win-branch, .cut .add, .ai-f-head-del, .ai-trace-share { -webkit-tap-highlight-color: transparent; }
      .sitem .ctrl .mini-btn, .ai-f-vis-opt { position: relative !important; }
      .sitem .ctrl .mini-btn::before { content: ""; position: absolute; inset: -9px -3px; }
      .ai-f-vis-opt::before { content: ""; position: absolute; inset: -12px -4px; }
      .ai-c-scrub {
        height: 32px;
        background: linear-gradient(rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.22)) center / 100% 4px no-repeat;
        border-radius: 0;
      }
      :host(.daylight) .ai-c-scrub { background: linear-gradient(rgba(31, 31, 35, 0.2), rgba(31, 31, 35, 0.2)) center / 100% 4px no-repeat; }
      :is(.mini-btn, .ai-f-vis-opt, .ai-win-del, .ai-win-share, .ai-win-branch, .ai-f-head-del, .ai-trace-share, .ai-f-folders-btn, .ai-f-tab):active:not(:disabled) { scale: 0.94; filter: brightness(1.35); }
      :host(.daylight) :is(.mini-btn, .ai-f-vis-opt, .ai-win-del, .ai-win-share, .ai-win-branch, .ai-f-head-del, .ai-trace-share, .ai-f-folders-btn, .ai-f-tab):active:not(:disabled) { filter: brightness(0.88); }
    }
  `;

  const SEARCH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg>';
  const SHARE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="13.5" height="13.5"><path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/></svg>';
  const TRASH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="13.5" height="13.5"><path d="M3 6h18"/><path d="M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6"/><path d="M19 6l-1 13.5A1.5 1.5 0 0 1 16.5 21h-9A1.5 1.5 0 0 1 6 19.5L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
  const PREV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  const NEXT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  const FOLDERS_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" width="15" height="15" aria-hidden="true"><path d="M5 2.75h9.5A1.75 1.75 0 0 1 16.25 4.5v11a1.75 1.75 0 0 1-1.75 1.75H5a1.25 1.25 0 0 1-1.25-1.25V4A1.25 1.25 0 0 1 5 2.75Z"/><path d="M7.25 2.75v14.5"/><path d="M11.5 2.75v4.5l1.5-1.1 1.5 1.1v-4.5"/></svg>';
  const LOCK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="12.5" height="12.5" aria-hidden="true"><rect class="ai-lock-body" x="4" y="11" width="16" height="10" rx="2"/><path class="ai-lock-shackle" pathLength="20" d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const ARROW_SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="13.5" height="13.5"><path d="${{ left: 'M19 12H5M11 6l-6 6 6 6', right: 'M5 12h14M13 6l6 6-6 6', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6' }[d]}"/></svg>`;
  const GLOBE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" width="12.5" height="12.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a13 13 0 0 1 0 18"/><path d="M12 3a13 13 0 0 0 0 18"/></svg>';
  const WIN_BACK_SVG = `<svg viewBox="0 0 102 126" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="ai-wf-back" x1="0" y1="0" x2="0" y2="126" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="rgba(12,13,20,0.46)"/>
        <stop offset="100%" stop-color="rgba(5,6,10,0.68)"/>
      </linearGradient>
      <linearGradient id="ai-wf-rim" x1="0" y1="0" x2="0" y2="126" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="rgba(255,255,255,0.62)"/>
        <stop offset="45%" stop-color="rgba(255,255,255,0.1)"/>
        <stop offset="100%" stop-color="rgba(255,255,255,0.34)"/>
      </linearGradient>
    </defs>
    <path d="M8 2 H88 C94.6 2 100 7.4 100 14 V112 C100 118.6 94.6 124 88 124 H8 C4.7 124 2 121.3 2 118 V8 C2 4.7 4.7 2 8 2 Z" fill="url(#ai-wf-back)" stroke="url(#ai-wf-rim)" stroke-width="1.1"/>
  </svg>`;

  function buildFolderPath(W, H, yBase, sheetTop, rawL, rawR, roundTopLeft = false) {
    const TH = Math.max(24, sheetTop - yBase);
    const SR = Math.min(20, W * 0.25, Math.max(8, (H - sheetTop) * 0.25));
    const TR = Math.min(13, TH * 0.45);
    const FR = 11;
    const f = (n) => n.toFixed(1);

    if (!Number.isFinite(rawL) || !Number.isFinite(rawR) || rawR <= 20 || rawL >= W - 20) {
      const topR = Math.min(20, SR);
      if (sheetTop <= 1) {
        return `M 0 ${f(topR)} Q 0 0 ${f(topR)} 0 L ${f(W - topR)} 0 Q ${f(W)} 0 ${f(W)} ${f(topR)} L ${f(W)} ${f(H - SR)} Q ${f(W)} ${f(H)} ${f(W - SR)} ${f(H)} L ${f(SR)} ${f(H)} Q 0 ${f(H)} 0 ${f(H - SR)} Z`;
      }
      const tl = roundTopLeft ? Math.min(16, topR) : 0;
      const startTop = tl > 1 ? `M 0 ${f(sheetTop + tl)} Q 0 ${f(sheetTop)} ${f(tl)} ${f(sheetTop)}` : `M 0 ${f(sheetTop)}`;
      return `${startTop} L ${f(W - topR)} ${f(sheetTop)} Q ${f(W)} ${f(sheetTop)} ${f(W)} ${f(sheetTop + topR)} L ${f(W)} ${f(H - SR)} Q ${f(W)} ${f(H)} ${f(W - SR)} ${f(H)} L ${f(SR)} ${f(H)} Q 0 ${f(H)} 0 ${f(H - SR)} Z`;
    }

    const x0 = Math.max(0, Math.min(W - 36, rawL));
    const x1 = Math.max(x0 + 36, Math.min(W, rawR));
    const tw = x1 - x0;
    const tr = Math.min(TR, tw * 0.35);

    const flushL = x0 <= 2;
    const flushR = W - x1 <= 2;
    const fL = flushL ? 0 : Math.min(FR, x0 * 0.48);
    const fR = flushR ? 0 : Math.min(FR, (W - x1) * 0.48);
    const sL = (!flushL && roundTopLeft) ? Math.min(16, SR, Math.max(0, x0 - fL)) : 0;
    const sR = flushR ? 0 : Math.min(SR, Math.max(0, (W - x1) - fR));

    const parts = [];
    if (flushL) {
      parts.push(`M 0 ${f(yBase + tr)}`);
      parts.push(`Q 0 ${f(yBase)} ${f(tr)} ${f(yBase)}`);
    } else {
      if (sL > 1) {
        parts.push(`M 0 ${f(sheetTop + sL)}`);
        parts.push(`Q 0 ${f(sheetTop)} ${f(sL)} ${f(sheetTop)}`);
      } else {
        parts.push(`M 0 ${f(sheetTop)}`);
      }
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
    let viewMode = 'carousel'; // 'carousel' | 'trail'
    let foldersView = false;   // true = Big Glassy Windows-style Folders grid
    let lastActiveIdx = -1;
    let savedSliderScroll = null;
    const savedSlideByTrail = new Map();
    let resizeObs = null;

    const haptic = (k = 'tick') => { try { window.__AI_HAPTIC?.(k); } catch {} };

    const triggerShare = (shead) => {
      const inner = shead?.querySelector('#sShare');
      if (inner) return inner.click();
      document.getElementById('ai-top-share')?.click();
    };

    const deleteTrailAt = async (idx, title) => {
      const label = (title || 'this trail').trim();
      const ok = typeof window.__AI_CONFIRM === 'function'
        ? await window.__AI_CONFIRM({
            title: 'Delete trail?',
            message: `“${label}” will be permanently removed. This cannot be undone.`,
            confirmLabel: 'Delete',
            cancelLabel: 'Cancel',
            danger: true,
          })
        : window.confirm(`Delete "${label}"? This cannot be undone.`);
      if (!ok) return;
      haptic('mid');
      savedSlideByTrail.delete(idx);
      if (typeof window.__AI_DELETE_TRAIL === 'function') {
        window.__AI_DELETE_TRAIL(idx);
        return;
      }
      try {
        const arr = JSON.parse(localStorage.getItem('afterimage.sequences') || '[]');
        if (Array.isArray(arr) && idx >= 0 && idx < arr.length) {
          arr.splice(idx, 1);
          localStorage.setItem('afterimage.sequences', JSON.stringify(arr));
          window.location.reload();
        }
      } catch {}
    };

    const triggerCosmosSearch = (shead) => {
      const sBtn = shead?.querySelector('#sSearch');
      if (sBtn) sBtn.click();
    };

    const paintGlassShell = (deck, topbar, slider, glass, rimSvg, rimPath, activeTab) => {
      const W = Math.round(deck.clientWidth);
      const H = Math.round(deck.clientHeight);
      if (W < 40 || H < 80) return;

      const yBase = 0;
      const sheetTop = foldersView ? 0 : (Math.round(topbar.offsetHeight) || 48);

      const canScrollL = !foldersView && slider.scrollLeft > 2;
      const canScrollR = !foldersView && (slider.scrollLeft + slider.clientWidth < slider.scrollWidth - 2);
      slider.classList.toggle('is-scrolled-l', canScrollL);
      slider.classList.toggle('is-scrolled-r', canScrollR);

      let rawL = NaN;
      let rawR = NaN;
      if (!foldersView && activeTab && slider.contains(activeTab)) {
        const slW = slider.clientWidth;
        const relL = activeTab.offsetLeft - slider.scrollLeft;
        const relR = relL + activeTab.offsetWidth;
        if (relR > 20 && relL < slW - 20) {
          rawL = Math.max(0, relL);
          rawR = Math.min(slW, relR);
        }
      }

      const paintKey = `${W}|${H}|${sheetTop}|${Number.isFinite(rawL) ? Math.round(rawL) : 'n'}|${Number.isFinite(rawR) ? Math.round(rawR) : 'n'}|${canScrollL ? 1 : 0}|${canScrollR ? 1 : 0}`;
      if (deck.__aiPaintKey === paintKey) return;
      deck.__aiPaintKey = paintKey;

      const d = buildFolderPath(W, H, yBase, sheetTop, rawL, rawR, canScrollL);
      const maskSvg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' width='${W}' height='${H}'><path fill='#000' d='${d}'/></svg>`;
      const maskUrl = `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")`;

      glass.style.webkitMaskImage = maskUrl;
      glass.style.maskImage = maskUrl;

      rimSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      rimPath.setAttribute('d', d);
    };

    const sourceCache = new Map();
    const fallbackReadMore = (meta) => {
      const q = String(meta.src || meta.title || '').replace(/[“”"'`]/g, '').trim().slice(0, 80);
      if (!q) return null;
      return { url: '', label: `Read more · ${q.slice(0, 38)}` };
    };
    const resolveReadMore = (meta) => {
      const flt = typeof window.__AI_GET_FILTER_MODE === 'function' ? window.__AI_GET_FILTER_MODE() : 'open';
      const k = `${flt}|${meta.form}|${meta.title}|${meta.src}`.toLowerCase();
      if (sourceCache.has(k)) return sourceCache.get(k);
      const p = fetch(`/api/source?q=${encodeURIComponent(meta.title)}&src=${encodeURIComponent(meta.src)}&form=${encodeURIComponent(meta.form)}&filter=${encodeURIComponent(flt)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (j?.url ? j : null))
        .catch(() => null);
      sourceCache.set(k, p);
      return p;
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

        if (root.querySelector('.ai-f-deck')) return;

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
        deck.className = `ai-f-deck${foldersView ? ' is-folders-view' : ''}`;

        const glass = document.createElement('div');
        glass.className = 'ai-f-glass';
        glass.setAttribute('aria-hidden', 'true');

        const rimSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        rimSvg.setAttribute('class', 'ai-f-rim');
        rimSvg.setAttribute('aria-hidden', 'true');
        rimSvg.innerHTML = `<defs><linearGradient id="ai-f-rim-grad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="rgba(255,255,255,0.88)"/><stop offset="14%" stop-color="rgba(255,255,255,0.28)"/><stop offset="50%" stop-color="rgba(255,255,255,0.08)"/><stop offset="86%" stop-color="rgba(255,255,255,0.24)"/><stop offset="100%" stop-color="rgba(255,255,255,0.68)"/></linearGradient></defs><path fill="none" stroke="url(#ai-f-rim-grad)" stroke-width="1.15"/>`;
        const rimPath = rimSvg.querySelector('path');

        // 1. Single Horizontal Trail Slider Bar + Rightmost Big-Folders Toggle Button
        const topbar = document.createElement('div');
        topbar.className = 'ai-f-topbar';

        const slider = document.createElement('div');
        slider.className = 'ai-f-slider';
        slider.setAttribute('role', 'tablist');
        slider.setAttribute('aria-label', 'Saved trails');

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
              haptic('tick');
              savedSliderScroll = slider.scrollLeft;
              if (foldersView) {
                foldersView = false;
                deck.classList.remove('is-folders-view');
                foldersBtn.classList.remove('is-on');
                foldersBtn.setAttribute('aria-pressed', 'false');
                paintNow();
              }
              if (!isAct) chip.click();
            });
            if (isAct) activeTabEl = tab;
            slider.appendChild(tab);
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
          slider.appendChild(single);
        }

        // Rightmost button on the same single slider line: toggle All Trails view
        const foldersBtn = document.createElement('button');
        foldersBtn.type = 'button';
        foldersBtn.className = `ai-f-folders-btn${foldersView ? ' is-on' : ''}`;
        foldersBtn.setAttribute('aria-pressed', foldersView ? 'true' : 'false');
        foldersBtn.title = 'All trails';
        foldersBtn.setAttribute('aria-label', 'All trails');
        foldersBtn.innerHTML = FOLDERS_SVG;

        // Search bar sits right beside the all-trails icon on the trail headings topbar
        const searchLabel = document.createElement('label');
        searchLabel.className = `ai-f-search${searchQuery.trim() ? ' has-q' : ''}`;
        searchLabel.innerHTML = `${SEARCH_SVG}<span class="ai-f-search-in"><input type="search" id="aiTrailSearch" placeholder="Search" autocomplete="off" aria-label="Search trails" /></span><button type="button" class="ai-f-search-clear" aria-label="Clear search" ${searchQuery.trim() ? '' : 'hidden'}>×</button>`;
        const searchInp = searchLabel.querySelector('#aiTrailSearch');
        const searchClr = searchLabel.querySelector('.ai-f-search-clear');
        searchInp.value = searchQuery;

        topbar.append(slider, searchLabel, foldersBtn);

        // 2. All Trails Grid View
        const winView = document.createElement('div');
        winView.className = 'ai-f-winview';
        const folderEntries = chipEntries.length
          ? chipEntries
          : [{ chip: null, origIdx: 0, seq: savedSeqs[0] || { title: trailTitle, items: [] } }];

        winView.innerHTML = `
          <div class="ai-f-winhead">
            <div class="ai-f-wintitle-wrap">
              <h2 class="ai-f-wintitle">Trails</h2>
              <span class="ai-f-wincount">${folderEntries.length} ${folderEntries.length === 1 ? 'trail' : 'trails'}</span>
            </div>
            <label class="ai-f-search ai-f-winsearch">${SEARCH_SVG}<span class="ai-f-search-in"><input type="search" placeholder="Search trails…" autocomplete="off" aria-label="Search trails" /></span><button type="button" class="ai-f-search-clear ai-f-winsearch-clr" aria-label="Clear search" hidden>×</button></label>
            <button type="button" class="ai-f-btn ai-f-winback" aria-label="Back to trail">Back</button>
          </div>
          <div class="ai-f-winscroll"><div class="ai-f-wingrid"></div></div>
        `;
        const winGrid = winView.querySelector('.ai-f-wingrid');
        const winFilterWrap = winView.querySelector('.ai-f-winsearch');
        const winFilterInp = winView.querySelector('.ai-f-winsearch input');
        const winFilterClr = winView.querySelector('.ai-f-winsearch-clr');
        const winBackBtns = [...winView.querySelectorAll('.ai-f-winback')];

        const winCards = folderEntries.map(({ chip, origIdx, seq }) => {
          const isAct = origIdx === activeIdx;
          const titleStr = (chip?.textContent || seq?.title || trailTitle).trim();
          const itemCount = Array.isArray(seq?.items) ? seq.items.length : (isAct ? traceCount : 0);
          const padCount = String(itemCount).padStart(2, '0');

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `ai-win-folder${isAct ? ' active' : ''}`;
          btn.dataset.search = titleStr.toLowerCase();
          const firstItemId = Array.isArray(seq?.items) && seq.items.length ? seq.items[0] : '';
          btn.innerHTML = `
            <span class="ai-win-del" role="button" tabindex="0" aria-label="Delete trail" title="Delete trail">${TRASH_SVG}</span>
            <span class="ai-win-share" role="button" tabindex="0" aria-label="Share trail" title="Share trail">${SHARE_SVG}</span>
            <div class="ai-win-icon" aria-hidden="true">
              <div class="ai-win-back">${WIN_BACK_SVG}</div>
              <div class="ai-win-sheet s1"></div>
              <div class="ai-win-sheet s2"></div>
              <div class="ai-win-front">
                <span class="ai-book-spine"></span>
                <span class="ai-book-ribbon"></span>
                <span class="ai-book-band"></span>
                <span class="ai-book-plaque"></span>
                <span class="ai-book-foot">
                  <span class="ai-win-badge">${padCount}</span>
                  ${isAct ? '<span class="ai-win-open-dot"></span>' : ''}
                </span>
              </div>
            </div>
            <div class="ai-win-name"></div>
            <div class="ai-win-sub">${itemCount} ${itemCount === 1 ? 'trace' : 'traces'}</div>
          `;
          btn.querySelector('.ai-win-name').textContent = titleStr;
          const branchEl = btn.querySelector('.ai-win-branch');
          const onBranch = (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
            haptic('mid');
            foldersView = false;
            deck.classList.remove('is-folders-view');
            foldersBtn.classList.remove('is-on');
            foldersBtn.setAttribute('aria-pressed', 'false');
            window.__AI_BRANCH_FROM?.(firstItemId, titleStr);
          };
          branchEl?.addEventListener('click', onBranch);
          branchEl?.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') onBranch(ev);
          });
          const delEl = btn.querySelector('.ai-win-del');
          const onDel = (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
            deleteTrailAt(origIdx, titleStr);
          };
          delEl?.addEventListener('click', onDel);
          delEl?.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') onDel(ev);
          });
          const winShareEl = btn.querySelector('.ai-win-share');
          const onWinShare = (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
            haptic('tick');
            if (typeof window.__AI_OPEN_SHARE !== 'function') return;
            const firstNode = firstItemId && typeof window.__AI_GET_NODE === 'function' ? window.__AI_GET_NODE(firstItemId) : null;
            const quote = (firstNode?.text || firstNode?.lit || firstNode?.title || titleStr).trim();
            window.__AI_OPEN_SHARE({
              kind: 'trail',
              title: titleStr,
              subtitle: `${itemCount} ${itemCount === 1 ? 'trace' : 'traces'}`,
              count: Math.max(1, itemCount),
              cuts: 0,
              quote,
              start: window.__AI_GET_NODE?.(window.__AI_TRAIL_ITEMS?.(origIdx)[0])?.text || '',
              ways: window.__AI_TRAIL_WAYS?.(origIdx),
              path: window.__AI_TRAIL_ITEMS?.(origIdx),
              about: window.__AI_TRAIL_ABOUT?.(origIdx),
              flavour: quote,
            });
          };
          winShareEl?.addEventListener('click', onWinShare);
          winShareEl?.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') onWinShare(ev);
          });
          btn.addEventListener('click', () => {
            haptic('mid');
            foldersView = false;
            deck.classList.remove('is-folders-view');
            seqwrap.querySelector('.ai-f-top-actions')?.classList.remove('is-hidden');
            foldersBtn.classList.remove('is-on');
            foldersBtn.setAttribute('aria-pressed', 'false');
            if (!isAct && chip) {
              chip.click();
            } else {
              paintNow();
            }
          });
          return btn;
        });
        winGrid.append(...winCards);

        const applyWinSearch = () => {
          const q = (winFilterInp?.value || '').trim().toLowerCase();
          winFilterWrap?.classList.toggle('has-q', Boolean(q));
          if (winFilterClr) winFilterClr.hidden = !q;
          winCards.forEach((c) => { c.hidden = Boolean(q && !c.dataset.search.includes(q)); });
        };
        winFilterInp?.addEventListener('input', applyWinSearch);
        winFilterClr?.addEventListener('click', (ev) => {
          ev.preventDefault();
          if (winFilterInp) { winFilterInp.value = ''; winFilterInp.focus(); }
          applyWinSearch();
        });
        winFilterInp?.addEventListener('keydown', (ev) => ev.stopPropagation());

        // 3. Open Folder Sheet (Header + Carousel / Trail Body)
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
        const headRight = document.createElement('div');
        headRight.className = 'ai-f-head-right';
        const metaEl = document.createElement('div');
        metaEl.className = 'ai-f-meta';
        metaEl.textContent = metaText;

        const curSeqObj = savedSeqs[activeIdx];
        let isPrivate = curSeqObj?.visibility === 'private';
        const visSwitch = document.createElement('div');
        visSwitch.className = 'ai-f-vis-switch';
        visSwitch.setAttribute('role', 'radiogroup');
        visSwitch.setAttribute('aria-label', 'Trail visibility in Social Cosmos');
        visSwitch.dataset.vis = isPrivate ? 'private' : 'public';
        visSwitch.innerHTML = `
          <span class="ai-f-vis-thumb" aria-hidden="true"></span>
          <button type="button" role="radio" class="ai-f-vis-opt" data-v="public" aria-checked="${!isPrivate}" aria-label="Public trail" title="Public — visible in Social Cosmos">${GLOBE_SVG}</button>
          <button type="button" role="radio" class="ai-f-vis-opt" data-v="private" aria-checked="${isPrivate}" aria-label="Private trail" title="Private — hidden from Social Cosmos">${LOCK_SVG}</button>
        `;
        const applyVis = (nextVis) => {
          const nextPriv = nextVis === 'private';
          if (nextPriv === isPrivate) return;
          haptic('tick');
          isPrivate = nextPriv;
          visSwitch.classList.add('is-live');
          visSwitch.dataset.vis = nextVis;
          visSwitch.querySelectorAll('.ai-f-vis-opt').forEach((b) => {
            b.setAttribute('aria-checked', String(b.dataset.v === nextVis));
          });
          if (typeof window.__AI_SET_TRAIL_VISIBILITY === 'function') {
            window.__AI_SET_TRAIL_VISIBILITY(activeIdx, nextVis);
          } else {
            try {
              const arr = JSON.parse(localStorage.getItem('afterimage.sequences') || '[]');
              if (Array.isArray(arr) && arr[activeIdx]) {
                arr[activeIdx].visibility = nextVis;
                localStorage.setItem('afterimage.sequences', JSON.stringify(arr));
                fetch('/api/trails', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ trails: arr }),
                }).catch(() => {});
              }
            } catch {}
          }
        };
        visSwitch.addEventListener('click', (ev) => {
          const opt = ev.target.closest('.ai-f-vis-opt');
          if (!opt) return;
          applyVis(opt.dataset.v);
        });

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'ai-f-head-del';
        deleteBtn.setAttribute('aria-label', `Delete trail "${trailTitle}"`);
        deleteBtn.title = `Delete "${trailTitle}"`;
        deleteBtn.innerHTML = TRASH_SVG;
        deleteBtn.addEventListener('click', () => {
          deleteTrailAt(activeIdx, trailTitle);
        });
        headRight.append(metaEl, visSwitch, deleteBtn);
        headLeft.append(shead, h2, headRight);

        const suggestBtn = document.createElement('button');
        suggestBtn.type = 'button';
        suggestBtn.className = 'ai-f-btn';
        suggestBtn.disabled = traceCount < 2;
        if (traceCount < 2) suggestBtn.title = 'Add at least 2 traces to suggest a cut';
        suggestBtn.innerHTML = `<span class="lbl-full">Suggest a cut</span><span class="lbl-short">Suggest</span>`;
        suggestBtn.addEventListener('click', () => {
          if (traceCount >= 2) shead.querySelector('#sSuggest')?.click();
        });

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
            if (mvPrev) mvPrev.innerHTML = ARROW_SVG(isTrail ? 'up' : 'left');
            if (mvNext) mvNext.innerHTML = ARROW_SVG(isTrail ? 'down' : 'right');
          });
        };

        // Individual trail Share button (ONLY shown inside individual trails on the Trails page)
        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'ai-f-btn accent share-btn';
        shareBtn.setAttribute('aria-label', 'Share trail');
        shareBtn.innerHTML = `${SHARE_SVG}<span class="ai-f-share-lbl">Share</span>`;
        shareBtn.addEventListener('click', () => {
          haptic('tick');
          triggerShare(shead);
        });

        head.append(headLeft);

        // 4. Body Content: Horizontal Sliding Carousel Stage (morphs into Vertical Trail in is-trail-mode)
        const body = document.createElement('div');
        body.className = 'ai-f-body';

        const stage = document.createElement('div');
        stage.className = 'ai-c-stage';

        const viewport = document.createElement('div');
        viewport.className = 'ai-c-viewport';
        viewport.setAttribute('role', 'region');
        viewport.setAttribute('aria-label', 'Trail traces carousel');

        const nav = document.createElement('div');
        nav.className = 'ai-c-nav';
        nav.innerHTML = `
          <div class="ai-c-left">
            <div class="ai-c-dots-pill" role="tablist" aria-label="Slide navigation"></div>
            <div class="ai-c-arrows">
              <button type="button" class="ai-c-arrow ai-c-prev" aria-label="Previous trace">${PREV_SVG}</button>
              <button type="button" class="ai-c-arrow ai-c-next" aria-label="Next trace">${NEXT_SVG}</button>
            </div>
          </div>
          <div class="ai-c-controls"></div>
        `;
        const dotsPill = nav.querySelector('.ai-c-dots-pill');
        const controlsWrap = nav.querySelector('.ai-c-controls');
        const arrowsWrap = nav.querySelector('.ai-c-arrows');
        controlsWrap.append(suggestBtn, modeBtn, shareBtn);
        const prevBtn = nav.querySelector('.ai-c-prev');
        const nextBtn = nav.querySelector('.ai-c-next');

        const slides = [];
        const pad2 = (n) => String(n).padStart(2, '0');
        const totalPad = pad2(items.length);

        cuts.forEach((c) => {
          const addBtn = c.querySelector('.add');
          if (addBtn) addBtn.textContent = '+ Add note';
        });

        const scrubIdRe = /\[(?:Previous Take:\s*)?k[_\s-]*0*\d+\]|\(\s*(?:Previous Take:\s*)?k[_\s-]*0*\d+\s*\)|\bext_k_\d+(?:_[a-z]+)?\b|\bk_\d+\b|\bk\s+0*\d{1,4}\b/gi;
        items.forEach((it, idx) => {
          it.setAttribute('draggable', 'false');
          // Scrub any stray internal keep IDs (e.g. "k_0019", "k 19") inside rendered card text
          const tw = document.createTreeWalker(it, NodeFilter.SHOW_TEXT);
          let tn;
          while ((tn = tw.nextNode())) {
            if (!tn.nodeValue || !scrubIdRe.test(tn.nodeValue)) continue;
            scrubIdRe.lastIndex = 0;
            tn.nodeValue = tn.nodeValue.replace(scrubIdRe, '').replace(/\s*·\s*·\s*/g, ' · ').replace(/\s{2,}/g, ' ').trim();
          }
          // Top-right individual drift share button (distinct from trail-level Share in bottom nav)
          if (!it.querySelector('.ai-trace-share')) {
            const activeSeqS = savedSeqs[activeIdx];
            const itemIdS = Array.isArray(activeSeqS?.items) ? activeSeqS.items[idx] : '';
            const nodeS = itemIdS && typeof window.__AI_GET_NODE === 'function' ? window.__AI_GET_NODE(itemIdS) : null;
            const formS = (nodeS?.form || it.querySelector('.form')?.firstChild?.textContent || 'PASSAGE').trim();
            const srcS = (nodeS?.meta?.source || nodeS?.source?.[0] || it.querySelector('.src b')?.textContent || '').trim();
            const titleS = (nodeS?.title || it.querySelector('h4, .title')?.textContent || trailTitle || 'afterimage').trim();
            const textS = (nodeS?.text || nodeS?.lit || it.querySelector('blockquote, .lit, .say, .body, .line')?.textContent || '').replace(/\s+/g, ' ').trim();
            const essS = (nodeS?.ess || nodeS?.meta?.essence || titleS).trim();

            const shBtn = document.createElement('button');
            shBtn.type = 'button';
            shBtn.className = 'ai-trace-share';
            shBtn.title = 'Share this drift';
            shBtn.setAttribute('aria-label', 'Share this drift');
            shBtn.innerHTML = SHARE_SVG;
            shBtn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              ev.preventDefault();
              haptic('tick');
              if (typeof window.__AI_OPEN_SHARE === 'function') {
                const shown = window.__AI_GET_NODE?.(window.__AI_TRAIL_ITEMS?.(activeIdx)[idx]);
                const fullSrc = shown?.source?.join(' · ') || srcS;
                window.__AI_OPEN_SHARE({
                  kind: 'keep',
                  ways: window.__AI_TRAIL_WAYS?.(activeIdx),
                  path: window.__AI_TRAIL_ITEMS?.(activeIdx),
                  start: items[0]?.querySelector('blockquote, .lit, .say, .body, .line, h4, .title')?.textContent.replace(/\s+/g, ' ').trim() || '',
                  title: titleS,
                  text: textS,
                  source: /^(afterimage|kept|k_\d+)/i.test(fullSrc) ? '' : fullSrc,
                  form: formS.toUpperCase(),
                  essence: essS,
                });
              }
            });
            it.appendChild(shBtn);
          }

          const ctrl = it.querySelector('.ctrl');
          if (ctrl && !ctrl.querySelector('.ai-drift-from')) {
            const activeSeq = savedSeqs[activeIdx];
            const itemId = Array.isArray(activeSeq?.items) ? activeSeq.items[idx] : '';
            const node = itemId && typeof window.__AI_GET_NODE === 'function' ? window.__AI_GET_NODE(itemId) : null;
            const formTxt = (node?.formKey || it.querySelector('.form')?.firstChild?.textContent || '').trim().toLowerCase();
            const srcTxt = (node?.meta?.source || node?.source?.[0] || it.querySelector('.src b')?.textContent || '').trim();
            const cleanSrc = /^(afterimage|kept|k_\d+)/i.test(srcTxt) ? '' : srcTxt;
            const bodyTxt = (node?.title || it.querySelector('blockquote, .lit, .say, .body, .line')?.textContent || '').trim().slice(0, 80);
            const rmBtn = ctrl.querySelector('[data-rm]');
            if (rmBtn) {
              rmBtn.innerHTML = TRASH_SVG;
              rmBtn.title = 'Remove from trail';
            }

            if (itemId) {
              const branchBtn = document.createElement('button');
              branchBtn.type = 'button';
              branchBtn.className = 'mini-btn ai-drift-from';
              branchBtn.title = 'Start a new trail in Drift from this trace';
              branchBtn.textContent = 'Start new trail →';
              branchBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                haptic('mid');
                window.__AI_BRANCH_FROM?.(itemId, bodyTxt);
              });
              if (rmBtn) ctrl.insertBefore(branchBtn, rmBtn);
              else ctrl.appendChild(branchBtn);
            }

            const meta = { title: bodyTxt, src: cleanSrc, form: formTxt };
            const fb = fallbackReadMore(meta);
            if (fb && !ctrl.querySelector('.ai-read-more')) {
              const a = document.createElement('a');
              a.className = 'mini-btn ai-read-more';
              a.href = '#read-more';
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              a.title = fb.label;
              a.textContent = 'Read more ↗';
              a.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (!ev.metaKey && !ev.ctrlKey && !ev.shiftKey && typeof window.__AI_OPEN_READER === 'function') {
                  ev.preventDefault();
                  const h = a.getAttribute('href') || '';
                  const flt = typeof window.__AI_GET_FILTER_MODE === 'function' ? window.__AI_GET_FILTER_MODE() : 'open';
                  window.__AI_OPEN_READER(/^https?:\/\//i.test(h) ? h : '', a.title || bodyTxt, { q: meta.title, src: meta.src, form: meta.form, filter: flt });
                } else if (!/^https?:\/\//i.test(a.getAttribute('href') || '')) {
                  ev.preventDefault();
                }
              });
              if (rmBtn) ctrl.insertBefore(a, rmBtn);
              else ctrl.appendChild(a);
              if (cleanSrc || bodyTxt.length >= 6) {
                resolveReadMore(meta).then((hit) => {
                  if (!a.isConnected) return;
                  if (hit?.url) {
                    a.href = hit.url;
                    a.title = hit.label || 'Read more';
                  } else {
                    a.remove();
                  }
                });
              }
            }
          }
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

        if (stripwrap) {
          stripwrap.classList.add('ai-parked');
          stage.appendChild(stripwrap);
        }

        const emptyEl = document.createElement('div');
        emptyEl.className = 'ai-f-empty';
        emptyEl.hidden = true;
        emptyEl.innerHTML = `<div class="empty-msg"></div>`;

        let curVisiblePos = 0;
        let dotBtns = [];
        let scrubEl = null;
        let counterEl = null;

        const getVisibleSlides = () => slides.filter((s) => !s.el.classList.contains('ai-filtered-out'));

        const scrollToVisiblePos = (pos, instant = false) => {
          const vis = getVisibleSlides();
          if (!vis.length) return;
          const clamped = Math.max(0, Math.min(vis.length - 1, pos));
          const target = vis[clamped].el;
          const padL = parseFloat(getComputedStyle(viewport).paddingLeft) || 0;
          const left = Math.max(0, target.offsetLeft - padL);
          if (instant) {
            viewport.style.scrollBehavior = 'auto';
            viewport.scrollLeft = left;
            viewport.style.scrollBehavior = '';
          } else {
            viewport.scrollTo({ left, behavior: 'smooth' });
          }
          setActiveVisiblePos(clamped, !instant);
        };

        const setActiveVisiblePos = (pos, fireHaptic = false) => {
          const vis = getVisibleSlides();
          if (!vis.length) {
            dotsPill.hidden = true;
            arrowsWrap.hidden = true;
            return;
          }
          const nextPos = Math.max(0, Math.min(vis.length - 1, pos));
          if (fireHaptic && nextPos !== curVisiblePos) haptic('tick');
          curVisiblePos = nextPos;
          savedSlideByTrail.set(activeIdx, vis[curVisiblePos].idx);
          vis.forEach((s, i) => s.el.classList.toggle('is-active', i === curVisiblePos));
          dotBtns.forEach((d, i) => {
            d.classList.toggle('active', i === curVisiblePos);
            d.setAttribute('aria-selected', i === curVisiblePos ? 'true' : 'false');
          });
          if (scrubEl) {
            scrubEl.value = String(curVisiblePos);
          }
          if (counterEl) {
            counterEl.textContent = `${pad2(curVisiblePos + 1)} / ${pad2(vis.length)}`;
          }
          prevBtn.disabled = curVisiblePos <= 0;
          nextBtn.disabled = curVisiblePos >= vis.length - 1;
          const hideNavPager = viewMode === 'trail' || vis.length <= 1;
          dotsPill.hidden = hideNavPager;
          arrowsWrap.hidden = hideNavPager;
        };

        const rebuildDots = () => {
          const vis = getVisibleSlides();
          dotsPill.replaceChildren();
          dotBtns = [];
          scrubEl = null;
          const maxDots = window.matchMedia('(max-width: 680px)').matches ? 5 : 12;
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
          } else {
            scrubEl = document.createElement('input');
            scrubEl.type = 'range';
            scrubEl.className = 'ai-c-scrub';
            scrubEl.min = '0';
            scrubEl.max = String(vis.length - 1);
            scrubEl.value = String(curVisiblePos);
            scrubEl.setAttribute('aria-label', 'Jump to trace in trail');
            scrubEl.addEventListener('input', () => {
              scrollToVisiblePos(Number(scrubEl.value), true);
            });
            dotsPill.appendChild(scrubEl);
          }
          counterEl = document.createElement('span');
          counterEl.className = 'ai-c-counter';
          counterEl.textContent = vis.length ? `${pad2(curVisiblePos + 1)} / ${pad2(vis.length)}` : '00 / 00';
          dotsPill.appendChild(counterEl);
          const hideNavPager = viewMode === 'trail' || vis.length <= 1;
          dotsPill.hidden = hideNavPager;
          arrowsWrap.hidden = hideNavPager;
        };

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
          if (bestIdx !== curVisiblePos) setActiveVisiblePos(bestIdx, true);
        };
        viewport.addEventListener('scroll', () => {
          if (!scrollRaf) scrollRaf = requestAnimationFrame(syncActiveFromScroll);
        }, { passive: true });

        // Desktop mouse drag-to-slide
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
          haptic('tick');
          viewMode = viewMode === 'carousel' ? 'trail' : 'carousel';
          syncModeBtn();
          const hasQ = Boolean(searchQuery.trim());
          slides.forEach((s) => {
            if (s.cut) s.cut.classList.toggle('ai-filtered-out', hasQ && viewMode === 'trail');
          });
          if (viewMode === 'carousel') {
            const hideNavPager = getVisibleSlides().length <= 1;
            dotsPill.hidden = hideNavPager;
            arrowsWrap.hidden = hideNavPager;
            requestAnimationFrame(() => scrollToVisiblePos(curVisiblePos, true));
          } else {
            dotsPill.hidden = true;
            arrowsWrap.hidden = true;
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
            dotsPill.hidden = true;
            arrowsWrap.hidden = true;
            emptyEl.querySelector('.empty-msg').innerHTML = q
              ? `No traces match “${q.replace(/[<>&]/g, '')}” in this trail.<small>Try another keyword or clear the search.</small>`
              : `No traces in this trail yet.<small>Drift to add moments here.</small>`;
          } else {
            emptyEl.hidden = true;
            stage.hidden = false;
            rebuildDots();
            const editingSlide = slides.find((s) => s.cut?.querySelector('#cutEd'));
            const desiredOrig = editingSlide ? editingSlide.idx : (savedSlideByTrail.get(activeIdx) ?? 0);
            const vis = getVisibleSlides();
            const matchPos = Math.max(0, vis.findIndex((s) => s.idx === desiredOrig));
            setActiveVisiblePos(matchPos, false);
            if (viewMode === 'carousel') {
              scrollToVisiblePos(matchPos, true);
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

        deck.__aiStepSlide = (delta) => {
          if (foldersView || viewMode !== 'carousel') return false;
          if (getVisibleSlides().length <= 1) return false;
          scrollToVisiblePos(curVisiblePos + delta);
          return true;
        };

        const paintNow = () => paintGlassShell(deck, topbar, slider, glass, rimSvg, rimPath, activeTabEl);

        const setFoldersView = (open) => {
          const next = Boolean(open);
          if (foldersView === next) return;
          haptic('mid');
          foldersView = next;
          deck.classList.toggle('is-folders-view', foldersView);
          foldersBtn.classList.toggle('is-on', foldersView);
          foldersBtn.setAttribute('aria-pressed', foldersView ? 'true' : 'false');
          paintNow();
        };

        foldersBtn.addEventListener('click', () => setFoldersView(!foldersView));
        winBackBtns.forEach((b) => b.addEventListener('click', () => setFoldersView(false)));

        // The journals view opens from its button and closes from Back only; no swipe or wheel gesture.

        // Smooth wheel horizontal scrolling on the single trail slider line
        slider.addEventListener('wheel', (ev) => {
          if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && Math.abs(ev.deltaY) > 1) {
            ev.preventDefault();
            slider.scrollLeft += ev.deltaY;
          }
        }, { passive: false });

        let sliderPaintRaf = 0;
        slider.addEventListener('scroll', () => {
          savedSliderScroll = slider.scrollLeft;
          if (!sliderPaintRaf) {
            sliderPaintRaf = requestAnimationFrame(() => {
              sliderPaintRaf = 0;
              paintNow();
            });
          }
        }, { passive: true });

        stage.append(viewport);
        body.append(stage, emptyEl);
        sheet.append(head, body, nav);
        deck.append(topbar, glass, rimSvg, sheet, winView);
        seqwrap.replaceChildren(deck);

        syncModeBtn();
        applyFilter(searchQuery);

        // Preserve tab bar scroll position smoothly across trail switches — only nudge if active tab is off-screen
        const placeSliderOnce = () => {
          if (savedSliderScroll != null) {
            slider.scrollLeft = Math.max(0, Math.min(savedSliderScroll, Math.max(0, slider.scrollWidth - slider.clientWidth)));
          }
          if (activeTabEl && slider.contains(activeTabEl) && slider.clientWidth > 0) {
            const tabL = activeTabEl.offsetLeft;
            const tabR = tabL + activeTabEl.offsetWidth;
            const curL = slider.scrollLeft;
            const curR = curL + slider.clientWidth;
            if (savedSliderScroll == null) {
              slider.scrollLeft = Math.max(0, tabL - (slider.clientWidth - activeTabEl.offsetWidth) * 0.35);
            } else if (tabL < curL + 16) {
              slider.scrollLeft = Math.max(0, tabL - 20);
            } else if (tabR > curR - 16) {
              slider.scrollLeft = Math.max(0, tabR - slider.clientWidth + 24);
            }
            savedSliderScroll = slider.scrollLeft;
          }
          paintNow();
        };

        placeSliderOnce();
        if (document.fonts && document.fonts.status !== 'loaded') {
          document.fonts.ready.then(() => {
            if (deck.isConnected) paintNow();
          }).catch(() => {});
        }

        if (resizeObs) resizeObs.disconnect();
        resizeObs = new ResizeObserver(() => {
          if (deck.isConnected) paintNow();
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

    document.addEventListener('keydown', (ev) => {
      if (document.body.dataset.view !== 'trails') return;
      const target = ev.composedPath ? ev.composedPath()[0] : ev.target;
      if (target?.matches?.('input, textarea')) return;
      const root = document.getElementById('trails')?.shadowRoot;
      if (!root) return;

      if (ev.key === 'Escape' && foldersView) {
        const btn = root.querySelector('.ai-f-folders-btn');
        if (btn) { ev.preventDefault(); btn.click(); }
        return;
      }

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
