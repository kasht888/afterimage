// Afterimage Trails — Minimal Frosted-Glass Folder Tabs (True In-Place Switching)
// Matches Afterimage's native liquid glass, Imbue + Literata + Familjen Grotesk typography,
// multi-row stacked fixed-position folder tabs fused seamlessly into one continuous frosted sheet,
// restored inline Search + full Cosmos search + Share holo-card, and calm vertical trace flow.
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

    /* ── Centered Container (Expanded spacious viewport footprint) ── */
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
      background: rgba(255, 255, 255, 0.06) !important;
      border: 1px solid rgba(255, 255, 255, 0.22) !important;
      border-radius: 12px !important;
      padding: 6px 14px !important;
      width: min(460px, 100%) !important;
      outline: none !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
    }
    #sTitleIn:focus {
      border-color: rgba(242, 166, 90, 0.55) !important;
    }

    /* ── Unified Single-Piece Frosted-Glass Folder Deck ── */
    .ai-f-deck {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      isolation: isolate;
    }

    /* Single continuous backdrop-blurred glass layer masked to [active tab + folder sheet] */
    .ai-f-glass {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        165deg,
        rgba(255, 255, 255, 0.088) 0%,
        rgba(26, 27, 38, 0.36) 38%,
        rgba(10, 10, 18, 0.62) 100%
      );
      -webkit-backdrop-filter: blur(26px) saturate(175%);
      backdrop-filter: blur(26px) saturate(175%);
      -webkit-mask-size: 100% 100%;
      mask-size: 100% 100%;
      -webkit-mask-repeat: no-repeat;
      mask-repeat: no-repeat;
    }

    /* Crisp continuous 1px SVG glass hairline edge (sky left -> bright top -> amber right) */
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
    /* Back rows sit at z-index 0 BEHIND .ai-f-glass (z-index 1) so no back ledge
       ever bleeds through the active translucent tab; front row sits at z-index 3. */
    .ai-f-tabs-back {
      position: relative;
      z-index: 0;
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      max-height: 38%;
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
    /* Subtle recessed glass folder ledge behind each back row for physical depth */
    .ai-f-tab-row.back::before {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: -8px;
      height: 16px;
      border-top-left-radius: 14px;
      border-top-right-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.085);
      border-bottom: 0;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(12, 13, 20, 0.52) 100%);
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
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-bottom: 0;
      border-top-left-radius: 12px;
      border-top-right-radius: 12px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.05) 0%, rgba(14, 15, 24, 0.58) 100%);
      color: rgba(236, 231, 223, 0.54);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 13px;
      font-weight: 400;
      letter-spacing: 0.005em;
      line-height: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
      transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .ai-f-tab-row.back .ai-f-tab {
      height: 30px;
      margin-top: 0;
      margin-bottom: 6px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.036) 0%, rgba(11, 12, 19, 0.66) 100%);
      color: rgba(236, 231, 223, 0.46);
    }
    /* Upper-row active tab stays in its permanent oldest->newest slot (never autosorts!) */
    .ai-f-tab-row.back .ai-f-tab.active {
      height: 32px;
      margin-top: 0;
      margin-bottom: 6px;
      z-index: 6;
      border: 1px solid rgba(242, 166, 90, 0.52);
      border-bottom: 0;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(24, 25, 38, 0.88) 100%);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 16px rgba(242, 166, 90, 0.16);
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
      color: rgba(236, 231, 223, 0.92);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(20, 21, 32, 0.72) 100%);
      border-color: rgba(255, 255, 255, 0.16);
    }
    /* Front-row active tab stays in its EXACT X slot and fuses transparently onto .ai-f-glass */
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
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--ember, #F2A65A);
      box-shadow: 0 0 8px rgba(242, 166, 90, 0.85);
      flex: none;
    }
    .ai-f-tab.active .tab-dot {
      display: inline-block;
    }
    .ai-f-tab:focus-visible {
      outline: 1.5px solid rgba(111, 195, 217, 0.75);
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

    /* ── Swipe-Down Pull Handle & Full All-Trails Grid Overlay ── */
    .ai-f-pull {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 8px 0 2px;
      background: transparent;
      border: 0;
      cursor: grab;
      touch-action: none;
    }
    .ai-f-pull:active { cursor: grabbing; }
    .ai-f-pull-bar {
      width: 40px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
      transition: width 0.2s ease, background 0.2s ease, transform 0.2s ease;
    }
    .ai-f-pull:hover .ai-f-pull-bar {
      width: 56px;
      background: rgba(242, 166, 90, 0.65);
    }

    .ai-f-grid-overlay {
      position: absolute;
      inset: 0;
      z-index: 20;
      display: flex;
      flex-direction: column;
      border-radius: 18px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: linear-gradient(165deg, rgba(22, 23, 34, 0.92) 0%, rgba(9, 10, 17, 0.96) 100%);
      -webkit-backdrop-filter: blur(28px) saturate(180%);
      backdrop-filter: blur(28px) saturate(180%);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 20px 60px rgba(0, 0, 0, 0.62);
      overflow: hidden;
      opacity: 0;
      transform: translateY(-28px) scale(0.985);
      pointer-events: none;
      visibility: hidden;
      transition: opacity 0.28s ease, transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.28s ease;
    }
    .ai-f-grid-overlay.open {
      opacity: 1;
      transform: translateY(0) scale(1);
      pointer-events: auto;
      visibility: visible;
    }
    .ai-f-grid-head {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px 16px;
      padding: 18px 26px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.085);
    }
    .ai-f-grid-title-wrap {
      display: flex;
      align-items: baseline;
      gap: 12px;
      min-width: 0;
    }
    .ai-f-grid-title {
      font-family: var(--f-display, "Imbue", Georgia, serif);
      font-weight: 260;
      font-size: clamp(28px, 3vw, 38px);
      line-height: 1;
      color: var(--retina, #ECE7DF);
      margin: 0;
    }
    .ai-f-grid-sub {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12px;
      color: var(--faint, #85829A);
      white-space: nowrap;
    }
    .ai-f-grid-tools {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .ai-f-grid-scroll {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 20px 26px 28px;
      -webkit-overflow-scrolling: touch;
    }
    .ai-f-grid-cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 14px;
    }
    .ai-f-grid-card {
      appearance: none;
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      text-align: left;
      gap: 8px;
      padding: 16px 18px 15px;
      min-height: 128px;
      border-radius: 15px;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.052) 0%, rgba(14, 15, 24, 0.42) 100%);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
      color: var(--retina, #ECE7DF);
      cursor: pointer;
      transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
    }
    .ai-f-grid-card:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.24);
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.09) 0%, rgba(18, 19, 32, 0.56) 100%);
    }
    .ai-f-grid-card.active {
      border-color: rgba(242, 166, 90, 0.55);
      background: linear-gradient(145deg, rgba(242, 166, 90, 0.12) 0%, rgba(20, 21, 34, 0.65) 55%, rgba(90, 166, 242, 0.1) 100%);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 0 24px rgba(242, 166, 90, 0.12);
    }
    .ai-f-grid-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 11px;
      letter-spacing: 0.06em;
      color: var(--faint, #85829A);
    }
    .ai-f-grid-card-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--ember, #F2A65A);
      box-shadow: 0 0 8px rgba(242, 166, 90, 0.9);
    }
    .ai-f-grid-card-title {
      font-family: var(--f-display, "Imbue", Georgia, serif);
      font-weight: 260;
      font-size: 25px;
      line-height: 1.04;
      color: var(--retina, #ECE7DF);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .ai-f-grid-card-snippet {
      font-family: var(--f-read, "Literata", Georgia, serif);
      font-size: 12.5px;
      line-height: 1.45;
      color: var(--murmur, #A8A5B4);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      margin-top: auto;
    }
    .ai-f-grid-card-meta {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 11.5px;
      color: var(--faint, #85829A);
    }
    .ai-f-grid-foot {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px 0 10px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 11.5px;
      color: var(--faint, #85829A);
      cursor: pointer;
    }

    .ai-f-head {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px 20px;
      padding: 10px 28px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.075);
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
      color: var(--faint, #85829A);
      letter-spacing: 0.01em;
    }

    /* Right-hand Calm Glass Action Controls (Search · Suggest a cut · View as a page · Share) */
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
      height: 34px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.13);
      background: rgba(255, 255, 255, 0.045);
      color: var(--murmur, #A8A5B4);
      transition: border-color 0.2s ease, background 0.2s ease, width 0.24s cubic-bezier(0.22, 1, 0.36, 1), padding 0.2s ease;
      width: 176px;
      cursor: text;
    }
    .ai-f-search:focus-within,
    .ai-f-search.has-q {
      width: 214px;
      border-color: rgba(255, 255, 255, 0.28);
      background: rgba(255, 255, 255, 0.08);
      color: var(--retina, #ECE7DF);
    }
    .ai-f-search svg {
      flex: none;
      width: 14px;
      height: 14px;
      opacity: 0.7;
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
      color: var(--retina, #ECE7DF);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 13px;
      line-height: 1;
    }
    .ai-f-search input::placeholder {
      color: var(--faint, #85829A);
    }
    .ai-f-search input::-webkit-search-cancel-button {
      display: none;
    }
    .ai-f-search-clear {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--murmur, #A8A5B4);
      font-size: 15px;
      line-height: 1;
      padding: 0 2px;
      cursor: pointer;
    }
    .ai-f-search-clear:hover {
      color: var(--retina, #ECE7DF);
    }

    .ai-f-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 34px;
      padding: 0 14px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: linear-gradient(165deg, rgba(255, 255, 255, 0.085) 0%, rgba(255, 255, 255, 0.025) 100%);
      color: rgba(236, 231, 223, 0.86);
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 12.5px;
      font-weight: 400;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
      transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease, transform 0.16s ease;
    }
    .ai-f-btn:hover {
      color: var(--retina, #ECE7DF);
      border-color: rgba(255, 255, 255, 0.28);
      background: linear-gradient(165deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.045) 100%);
    }
    .ai-f-btn:active {
      transform: scale(0.96);
    }
    .ai-f-btn.icon-only {
      width: 34px;
      padding: 0;
    }
    .ai-f-btn.accent {
      border-color: rgba(255, 255, 255, 0.22);
      color: var(--retina, #ECE7DF);
    }
    .ai-f-btn.accent:hover {
      border-color: rgba(242, 166, 90, 0.45);
      background: linear-gradient(135deg, rgba(242, 166, 90, 0.16) 0%, rgba(255, 255, 255, 0.06) 60%, rgba(90, 166, 242, 0.14) 100%);
    }

    /* ── Scrollable Body Inside Open Sheet ── */
    .ai-f-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 22px 28px 34px;
      -webkit-overflow-scrolling: touch;
      -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 24px), transparent 100%);
      mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 24px), transparent 100%);
    }
    .ai-f-body.anim-in {
      animation: aiFolderBodyIn 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes aiFolderBodyIn {
      from { opacity: 0.32; transform: translateY(6px); }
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

    /* ── Vertical Trace & Cut Feed (Native Afterimage Typography) ── */
    .stripwrap {
      flex: none !important;
      overflow: visible !important;
      -webkit-mask-image: none !important;
      mask-image: none !important;
      padding: 0 !important;
      display: block !important;
    }
    .strip {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 0 !important;
      padding: 0 !important;
      margin: 0 auto !important;
      width: 100% !important;
      max-width: 960px !important;
      min-height: 0 !important;
    }
    .strip::before {
      display: none !important;
      content: none !important;
    }
    .sitem.ai-filtered-out,
    .cut.ai-filtered-out {
      display: none !important;
    }

    .sitem {
      width: 100% !important;
      min-height: 0 !important;
      max-height: none !important;
      padding: 20px 22px 14px !important;
      border-radius: 16px !important;
      border: 1px solid rgba(255, 255, 255, 0.085) !important;
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.042) 0%, rgba(12, 12, 20, 0.24) 100%) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09) !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 12px !important;
      transition: border-color 0.22s ease, background 0.22s ease !important;
    }
    .sitem:hover {
      border-color: rgba(255, 255, 255, 0.16) !important;
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.062) 0%, rgba(14, 14, 24, 0.34) 100%) !important;
    }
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
      background: var(--orb, #F2A65A);
      box-shadow: 0 0 8px var(--orb, #F2A65A);
      flex: none;
    }

    /* Native Trace Typography inside each card — matches Drift exactly */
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
      font-size: 17px !important;
      line-height: 1.56 !important;
      color: var(--retina, #ECE7DF) !important;
      margin: 0 !important;
      max-width: 74ch !important;
    }
    .sitem .trace.mini.aph .lit {
      font-family: var(--f-display, "Imbue", Georgia, serif) !important;
      font-weight: 280 !important;
      font-variation-settings: "opsz" 90;
      font-size: clamp(26px, 3vw, 34px) !important;
      line-height: 1.08 !important;
      letter-spacing: -0.01em !important;
    }
    .sitem .trace.mini.concept .lit {
      font-family: var(--f-display, "Imbue", Georgia, serif) !important;
      font-weight: 280 !important;
      font-size: 25px !important;
      line-height: 1.15 !important;
    }
    .sitem .trace.mini .say,
    .sitem .trace.mini .body,
    .sitem .trace.mini .line {
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 15.5px !important;
      line-height: 1.55 !important;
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
      color: var(--faint, #85829A) !important;
      letter-spacing: 0.01em !important;
    }
    .sitem .trace.mini .res {
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 14px !important;
      line-height: 1.48 !important;
      color: var(--murmur, #A8A5B4) !important;
      border-left: 1.5px solid color-mix(in srgb, var(--glow, #F2A65A) 55%, transparent);
      padding-left: 11px;
      margin: 0 !important;
    }

    /* Calm hover-revealed frame actions */
    .sitem .ctrl {
      display: flex !important;
      align-items: center !important;
      gap: 4px !important;
      padding-top: 8px !important;
      border-top: 1px solid rgba(255, 255, 255, 0.055) !important;
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    .sitem:hover .ctrl,
    .sitem:focus-within .ctrl {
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
      color: var(--faint, #85829A) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      cursor: pointer !important;
      transition: color 0.16s ease, background 0.16s ease !important;
    }
    .sitem .ctrl .mini-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.07) !important;
      color: var(--retina, #ECE7DF) !important;
    }
    .sitem .ctrl .mini-btn:disabled {
      opacity: 0.28;
      cursor: default !important;
    }
    .sitem .ctrl .mini-btn[data-rm] {
      margin-left: auto !important;
    }

    /* ── Whisper-Quiet Vertical Cut Connector ── */
    .cut {
      width: 100% !important;
      padding: 14px 0 14px 28px !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 7px !important;
    }
    .cut.empty {
      width: 100% !important;
      padding: 8px 0 8px 28px !important;
    }
    .cut::before {
      content: "" !important;
      position: absolute !important;
      left: 11px !important;
      top: 0 !important;
      bottom: 0 !important;
      right: auto !important;
      width: 1px !important;
      height: auto !important;
      transform: none !important;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), color-mix(in srgb, var(--g, #F2A65A) 42%, transparent), rgba(255, 255, 255, 0.08)) !important;
      box-shadow: none !important;
    }
    .cut .lab {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 11px !important;
      font-weight: 500 !important;
      letter-spacing: 0.08em !important;
      text-transform: uppercase !important;
      color: color-mix(in srgb, var(--g, #F2A65A) 78%, var(--faint, #85829A)) !important;
    }
    .cut .add {
      appearance: none;
      width: auto !important;
      height: auto !important;
      min-width: 0 !important;
      min-height: 0 !important;
      padding: 4px 10px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      background: rgba(255, 255, 255, 0.025) !important;
      color: var(--faint, #85829A) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      font-weight: 400 !important;
      cursor: pointer !important;
      transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease !important;
    }
    .cut .add::before,
    .cut .add::after {
      display: none !important;
      content: none !important;
    }
    .cut .add:hover {
      color: var(--retina, #ECE7DF) !important;
      border-color: rgba(255, 255, 255, 0.24) !important;
      background: rgba(255, 255, 255, 0.06) !important;
    }
    .cut .note {
      appearance: none;
      width: 100% !important;
      padding: 10px 14px !important;
      border-radius: 12px !important;
      border: 1px solid rgba(255, 255, 255, 0.09) !important;
      background: rgba(255, 255, 255, 0.032) !important;
      color: var(--retina, #ECE7DF) !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 14.5px !important;
      line-height: 1.52 !important;
      text-align: left !important;
      cursor: pointer !important;
      transition: border-color 0.18s ease, background 0.18s ease !important;
    }
    .cut .note:hover {
      border-color: rgba(255, 255, 255, 0.2) !important;
      background: rgba(255, 255, 255, 0.055) !important;
    }
    .cut.ai .note {
      border-style: dashed !important;
      border-color: rgba(111, 195, 217, 0.42) !important;
      background: rgba(111, 195, 217, 0.05) !important;
    }
    .cut #cutEd {
      width: 100% !important;
      min-height: 76px !important;
      padding: 10px 14px !important;
      border-radius: 12px !important;
      border: 1px solid rgba(242, 166, 90, 0.45) !important;
      background: rgba(10, 10, 18, 0.72) !important;
      color: var(--retina, #ECE7DF) !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 14.5px !important;
      line-height: 1.52 !important;
      outline: none !important;
      resize: vertical !important;
    }
    .cut .aib, .pc .aib {
      display: flex !important;
      gap: 6px !important;
    }
    .cut .aib .mini-btn, .pc .aib .mini-btn {
      padding: 5px 12px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.14) !important;
      background: rgba(255, 255, 255, 0.05) !important;
      color: rgba(236, 231, 223, 0.85) !important;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      cursor: pointer !important;
    }
    .cut .aib .mini-btn[data-acc], .cut .aib #cutSave, .pc .aib .mini-btn[data-acc] {
      border-color: rgba(242, 166, 90, 0.45) !important;
      background: rgba(242, 166, 90, 0.16) !important;
      color: var(--retina, #ECE7DF) !important;
    }

    /* ── Publication / Page View inside Same Glass Sheet ── */
    .print {
      padding: 0 !important;
      margin: 0 auto !important;
      max-width: 960px !important;
      width: 100% !important;
      background: transparent !important;
      border: 0 !important;
      box-shadow: none !important;
    }
    .print .ph {
      display: none !important;
    }
    .print .pgrid {
      display: flex !important;
      flex-direction: column !important;
      gap: 18px !important;
    }
    .print .pi {
      padding: 20px 22px !important;
      border-radius: 16px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
      background: rgba(255, 255, 255, 0.03) !important;
    }
    .print .pi .trace {
      align-items: flex-start !important;
      text-align: left !important;
      padding: 0 !important;
    }
    .print .pc {
      padding: 8px 16px !important;
      border-left: 1.5px solid color-mix(in srgb, var(--g, #F2A65A) 52%, transparent) !important;
      margin-left: 14px !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 6px !important;
    }
    .print .pc .lab {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 11px !important;
      letter-spacing: 0.08em !important;
      text-transform: uppercase !important;
      color: var(--faint, #85829A) !important;
    }
    .print .pc .note {
      background: transparent !important;
      border: 0 !important;
      padding: 0 !important;
      color: var(--retina, #ECE7DF) !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 15.5px !important;
      line-height: 1.55 !important;
      text-align: left !important;
      cursor: pointer !important;
    }
    .print .pc .mini-btn {
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      font-size: 12px !important;
      color: var(--faint, #85829A) !important;
      padding: 4px 10px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      background: transparent !important;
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
        padding: 8px 14px 12px;
      }
      .ai-f-grid-head {
        padding: 14px 14px 12px;
        flex-wrap: wrap;
      }
      .ai-f-grid-scroll {
        padding: 14px 14px 20px;
      }
      .ai-f-grid-cards {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      .ai-f-grid-card {
        padding: 12px 13px;
        min-height: 112px;
      }
      .ai-f-grid-card-title {
        font-size: 21px;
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
        min-width: 96px;
      }
      .ai-f-search:focus-within,
      .ai-f-search.has-q {
        width: auto;
      }
      .ai-f-btn {
        height: 32px;
        padding: 0 11px;
        font-size: 12px;
        flex: none;
      }
      .ai-f-share-lbl { display: none; }
      .ai-f-btn.share-btn { width: 32px; padding: 0; }
      .ai-f-body {
        padding: 14px 14px 26px;
      }
      .sitem {
        padding: 16px 16px 12px !important;
      }
      .sitem .ctrl {
        opacity: 0.85;
      }
      .cut, .cut.empty {
        padding-left: 22px !important;
      }
      .cut::before {
        left: 8px !important;
      }
    }
  `;

  const SEARCH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg>';
  const SHARE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="13.5" height="13.5"><path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/></svg>';

  // Builds the single closed SVG path uniting the active tab (sitting at yBase..sheetTop
  // right in its exact x0..x1 slot!) with the rounded frosted-glass folder sheet beneath it.
  function buildFolderPath(W, H, yBase, sheetTop, rawL, rawR) {
    const TH = Math.max(24, sheetTop - yBase);
    const SR = Math.min(18, W * 0.25, Math.max(8, (H - sheetTop) * 0.25));
    const TR = Math.min(12, TH * 0.45);
    const FR = 11;
    const f = (n) => n.toFixed(1);

    if (!Number.isFinite(rawL) || !Number.isFinite(rawR) || rawR <= 20 || rawL >= W - 20) {
      const topR = Math.min(12, SR);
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
    let lastActiveIdx = -1;
    let lastView = '';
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
    // NEVER autosort or swap rows when clicking any tab: oldest stays top-left, newest stays bottom-right.
    const layoutStackedRows = (deck, tabsBack, frontRow, allTabs, activeTabEl, scrollBackToActive) => {
      const W = Math.max(240, Math.round(deck.clientWidth) || 1200);
      const gap = 4;
      // Reserve 26px per row: 12px for side padding (6px × 2) + 14px so whichever
      // tab becomes active (adding .tab-dot + font-weight: 500) never shifts rows or clips.
      const usableW = Math.max(180, W - 26);

      // Measure widths inside a probe matching deck width so percentage max-width resolves accurately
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

      // Strictly preserve chronological order: rows[0..n-2] stay above in tabsBack, rows[n-1] stays in frontRow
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

    // Read saved trails metadata from localStorage + window.__AI.T for rich All-Trails Grid previews
    const readSavedTrailsMeta = () => {
      try {
        const raw = JSON.parse(localStorage.getItem('afterimage.sequences') || 'null');
        if (Array.isArray(raw) && raw.length) return raw;
      } catch {}
      return Array.isArray(window.__AI?.SEQ) ? window.__AI.SEQ : [];
    };

    const previewSnippetForSeq = (seq) => {
      const T = window.__AI?.T || {};
      const items = Array.isArray(seq?.items) ? seq.items : [];
      for (const id of items) {
        const node = T[id];
        if (!node) continue;
        const txt = node.lit || node.say || node.body || (Array.isArray(node.lines) ? node.lines.map((l) => l[1] || l[0]).join(' ') : '') || node.title || '';
        const clean = String(txt).replace(/\s+/g, ' ').trim();
        if (clean) return clean.length > 110 ? `${clean.slice(0, 108)}…` : clean;
      }
      return '';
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

        const seqwrap = root.querySelector('.seqwrap');
        const printEl = root.querySelector('.print');
        const shead = root.querySelector('.shead');
        const stripwrap = root.querySelector('.stripwrap');
        const wrapper = seqwrap || printEl?.parentElement;
        if (!wrapper || !shead) return;

        const isPrint = Boolean(printEl);
        if (isPrint) wrapper.classList.add('ai-print-shell');

        const items = [...root.querySelectorAll('.sitem')];
        const cuts = [...root.querySelectorAll('.cut')];
        const nativeChips = [...shead.querySelectorAll('.stabs .chip')];
        const titleEl = shead.querySelector('.stitle') || root.querySelector('.ph h2');
        const trailTitle = (titleEl?.textContent || 'Untitled trail').trim();
        const traceCount = isPrint ? root.querySelectorAll('.pi').length : items.length;
        const writtenCuts = isPrint
          ? root.querySelectorAll('.pc .note').length
          : cuts.filter((c) => !c.classList.contains('empty')).length;
        const metaText = writtenCuts > 0
          ? `${traceCount} ${traceCount === 1 ? 'trace' : 'traces'} · ${writtenCuts} ${writtenCuts === 1 ? 'cut' : 'cuts'}`
          : `${traceCount} ${traceCount === 1 ? 'trace' : 'traces'}`;

        // Active index in ORIGINAL fixed order
        let activeIdx = nativeChips.findIndex((c) => c.getAttribute('aria-pressed') === 'true');
        if (activeIdx < 0) activeIdx = 0;

        const shouldAnimateBody = (lastActiveIdx !== -1 && lastActiveIdx !== activeIdx) || (lastView !== '' && lastView !== (isPrint ? 'print' : 'strip'));
        lastActiveIdx = activeIdx;
        lastView = isPrint ? 'print' : 'strip';

        shead.classList.add('ai-native-hidden');

        // Build Unified Glass Folder Deck
        const deck = document.createElement('div');
        deck.className = 'ai-f-deck';

        const glass = document.createElement('div');
        glass.className = 'ai-f-glass';
        glass.setAttribute('aria-hidden', 'true');

        const rimSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        rimSvg.setAttribute('class', 'ai-f-rim');
        rimSvg.setAttribute('aria-hidden', 'true');
        rimSvg.innerHTML = `<defs><linearGradient id="ai-f-rim-grad" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="rgba(90,166,242,0.34)"/><stop offset="28%" stop-color="rgba(255,255,255,0.24)"/><stop offset="72%" stop-color="rgba(255,255,255,0.22)"/><stop offset="100%" stop-color="rgba(242,166,90,0.34)"/></linearGradient></defs><path fill="none" stroke="url(#ai-f-rim-grad)" stroke-width="1"/>`;
        const rimPath = rimSvg.querySelector('path');

        // 1. Multi-Row Stacked Folder Tabs (back rows behind .ai-f-glass; front row pinned on top)
        const tabsBack = document.createElement('div');
        tabsBack.className = 'ai-f-tabs-back';
        tabsBack.setAttribute('role', 'tablist');
        tabsBack.setAttribute('aria-label', 'More saved trails');
        tabsBack.hidden = true;

        const frontRow = document.createElement('div');
        frontRow.className = 'ai-f-tab-row front';
        frontRow.setAttribute('role', 'tablist');
        frontRow.setAttribute('aria-label', 'Saved trails');

        // Strict oldest -> newest chronological order (never autosorts on click!)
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

        // 2. Open Folder Sheet (Header + Scrollable Body)
        const sheet = document.createElement('div');
        sheet.className = 'ai-f-sheet';

        const head = document.createElement('div');
        head.className = 'ai-f-head';

        const headLeft = document.createElement('div');
        headLeft.className = 'ai-f-head-left';
        const h2 = document.createElement('h2');
        h2.className = 'ai-f-title';
        h2.textContent = trailTitle;
        if (!isPrint) {
          h2.title = 'Click to rename';
          h2.addEventListener('click', () => {
            headLeft.classList.add('is-renaming');
            shead.classList.remove('ai-native-hidden');
            shead.classList.add('ai-renaming');
            (shead.querySelector('.stitle') || shead.querySelector('#sRename'))?.click();
          });
        } else {
          h2.style.cursor = 'default';
        }
        const metaEl = document.createElement('div');
        metaEl.className = 'ai-f-meta';
        metaEl.textContent = metaText;
        headLeft.append(shead, h2, metaEl);

        const actions = document.createElement('div');
        actions.className = 'ai-f-actions';

        // Restored Inline Search Bar (filters active trail; Enter with no local hits opens old full Cosmos search)
        const searchLabel = document.createElement('label');
        searchLabel.className = `ai-f-search${searchQuery.trim() ? ' has-q' : ''}`;
        searchLabel.innerHTML = `${SEARCH_SVG}<input type="search" id="aiTrailSearch" placeholder="Search…" autocomplete="off" aria-label="Search traces" /><button type="button" class="ai-f-search-clear" aria-label="Clear search" ${searchQuery.trim() ? '' : 'hidden'}>×</button>`;
        const searchInp = searchLabel.querySelector('#aiTrailSearch');
        const searchClr = searchLabel.querySelector('.ai-f-search-clear');
        searchInp.value = searchQuery;

        // Action Pills (matching old UI: Suggest a cut · View as a page · Share)
        const suggestBtn = document.createElement('button');
        suggestBtn.type = 'button';
        suggestBtn.className = 'ai-f-btn';
        suggestBtn.innerHTML = `<span class="lbl-full">Suggest a cut</span><span class="lbl-short">Suggest</span>`;
        suggestBtn.addEventListener('click', () => shead.querySelector('#sSuggest')?.click());

        const pageBtn = document.createElement('button');
        pageBtn.type = 'button';
        pageBtn.className = 'ai-f-btn';
        pageBtn.innerHTML = isPrint
          ? `<span>Back</span>`
          : `<span class="lbl-full">View as a page</span><span class="lbl-short">Page</span>`;
        pageBtn.addEventListener('click', () => shead.querySelector('#sView')?.click());

        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'ai-f-btn accent share-btn';
        shareBtn.setAttribute('aria-label', 'Share trail');
        shareBtn.innerHTML = `${SHARE_SVG}<span class="ai-f-share-lbl">Share</span>`;
        shareBtn.addEventListener('click', () => triggerShare(shead));

        if (!isPrint) actions.appendChild(searchLabel);
        if (!isPrint && traceCount >= 2) actions.appendChild(suggestBtn);
        actions.append(pageBtn, shareBtn);
        head.append(headLeft, actions);

        // 3. Body Content
        const body = document.createElement('div');
        body.className = `ai-f-body${shouldAnimateBody ? ' anim-in' : ''}`;

        const emptyEl = document.createElement('div');
        emptyEl.className = 'ai-f-empty';
        emptyEl.hidden = true;
        emptyEl.innerHTML = `<div class="empty-msg"></div><button type="button" class="ai-f-btn accent empty-act">Search cosmos</button>`;
        emptyEl.querySelector('.empty-act').addEventListener('click', () => triggerCosmosSearch(shead));

        const applyFilter = (raw) => {
          searchQuery = String(raw || '');
          const q = searchQuery.trim().toLowerCase();
          searchLabel.classList.toggle('has-q', Boolean(q));
          searchClr.hidden = !q;
          let visibleCount = 0;
          items.forEach((it) => {
            const hit = !q || it.textContent.toLowerCase().includes(q);
            it.classList.toggle('ai-filtered-out', !hit);
            if (hit) visibleCount++;
            const next = it.nextElementSibling;
            if (next && next.classList.contains('cut')) {
              next.classList.toggle('ai-filtered-out', Boolean(q));
            }
          });
          if (!isPrint && visibleCount === 0) {
            emptyEl.hidden = false;
            emptyEl.querySelector('.empty-msg').innerHTML = q
              ? `No traces match “${q.replace(/[<>&]/g, '')}” in this trail.<small>Search across your whole cosmos instead.</small>`
              : `No traces in this trail yet.<small>Drift to add moments, or search your cosmos.</small>`;
          } else {
            emptyEl.hidden = true;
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
            const anyShown = items.some((it) => !it.classList.contains('ai-filtered-out'));
            if (!anyShown) triggerCosmosSearch(shead);
          }
        });
        searchClr.addEventListener('click', () => {
          searchInp.value = '';
          applyFilter('');
          searchInp.focus();
        });

        if (isPrint && printEl) {
          body.appendChild(printEl);
        } else if (stripwrap) {
          items.forEach((it) => {
            const mvUp = it.querySelector('[data-mv][data-d="-1"]');
            const mvDn = it.querySelector('[data-mv][data-d="1"]');
            if (mvUp) mvUp.textContent = '↑';
            if (mvDn) mvDn.textContent = '↓';
            // Keep vertical list clean: turn off broken horizontal drag inside vertical flow
            it.setAttribute('draggable', 'false');
          });
          cuts.forEach((c) => {
            const addBtn = c.querySelector('.add');
            if (addBtn) addBtn.textContent = '+ Write cut';
          });
          body.appendChild(stripwrap);
        }
        body.appendChild(emptyEl);
        applyFilter(searchQuery);

        // 4. Swipe-Down Pull Handle + Full All-Trails Grid Overlay (Mobile & Web)
        const pullBtn = document.createElement('button');
        pullBtn.type = 'button';
        pullBtn.className = 'ai-f-pull';
        pullBtn.title = 'Swipe down or click to view all trails';
        pullBtn.setAttribute('aria-label', 'Show all trails grid');
        pullBtn.innerHTML = '<span class="ai-f-pull-bar" aria-hidden="true"></span>';

        const gridOverlay = document.createElement('div');
        gridOverlay.className = 'ai-f-grid-overlay';
        gridOverlay.setAttribute('role', 'dialog');
        gridOverlay.setAttribute('aria-label', 'All saved trails');
        gridOverlay.setAttribute('aria-hidden', 'true');

        const gridEntries = chipEntries.length
          ? chipEntries
          : [{ chip: null, origIdx: 0, seq: savedSeqs[0] || { title: trailTitle, items: [] } }];

        gridOverlay.innerHTML = `
          <div class="ai-f-grid-head">
            <div class="ai-f-grid-title-wrap">
              <h3 class="ai-f-grid-title">All trails</h3>
              <span class="ai-f-grid-sub">${gridEntries.length} ${gridEntries.length === 1 ? 'trail' : 'trails'} · oldest to newest</span>
            </div>
            <div class="ai-f-grid-tools">
              <label class="ai-f-search ai-f-grid-search">${SEARCH_SVG}<input type="search" placeholder="Filter trails…" autocomplete="off" aria-label="Filter trails" /></label>
              <button type="button" class="ai-f-btn ai-f-grid-close" aria-label="Close all trails grid">Close</button>
            </div>
          </div>
          <div class="ai-f-grid-scroll"><div class="ai-f-grid-cards"></div></div>
          <div class="ai-f-grid-foot">Swipe up or press Esc to return</div>
        `;

        const gridCardsBox = gridOverlay.querySelector('.ai-f-grid-cards');
        const gridFilterInp = gridOverlay.querySelector('.ai-f-grid-search input');
        const gridCloseBtn = gridOverlay.querySelector('.ai-f-grid-close');
        const gridFoot = gridOverlay.querySelector('.ai-f-grid-foot');
        const gridScroll = gridOverlay.querySelector('.ai-f-grid-scroll');

        const isGridOpen = () => gridOverlay.classList.contains('open');
        const setGridOpen = (open) => {
          const on = Boolean(open);
          gridOverlay.classList.toggle('open', on);
          gridOverlay.setAttribute('aria-hidden', on ? 'false' : 'true');
          if (!on && gridFilterInp) {
            gridFilterInp.value = '';
            gridCardsBox.querySelectorAll('.ai-f-grid-card').forEach((c) => { c.hidden = false; });
          }
        };

        const cardEls = gridEntries.map(({ chip, origIdx, seq }, orderIdx) => {
          const isAct = origIdx === activeIdx;
          const card = document.createElement('button');
          card.type = 'button';
          card.className = `ai-f-grid-card${isAct ? ' active' : ''}`;
          const titleStr = (chip?.textContent || seq?.title || trailTitle).trim();
          const itemCount = Array.isArray(seq?.items) ? seq.items.length : (isAct ? traceCount : 0);
          const cutCount = Array.isArray(seq?.cuts) ? seq.cuts.filter((c) => c && c.t && c.t.trim()).length : 0;
          const snippet = previewSnippetForSeq(seq);
          const countLine = cutCount > 0
            ? `${itemCount} ${itemCount === 1 ? 'trace' : 'traces'} · ${cutCount} ${cutCount === 1 ? 'cut' : 'cuts'}`
            : `${itemCount} ${itemCount === 1 ? 'trace' : 'traces'}`;

          const top = document.createElement('div');
          top.className = 'ai-f-grid-card-top';
          top.innerHTML = `<span>${String(orderIdx + 1).padStart(2, '0')}</span>${isAct ? '<span class="ai-f-grid-card-dot" aria-hidden="true"></span>' : ''}`;
          const ttl = document.createElement('div');
          ttl.className = 'ai-f-grid-card-title';
          ttl.textContent = titleStr;
          const meta = document.createElement('div');
          meta.className = 'ai-f-grid-card-meta';
          meta.textContent = countLine;

          card.append(top, ttl, meta);
          if (snippet) {
            const snip = document.createElement('div');
            snip.className = 'ai-f-grid-card-snippet';
            snip.textContent = snippet;
            card.appendChild(snip);
          }
          card.dataset.search = `${titleStr} ${snippet}`.toLowerCase();
          card.addEventListener('click', () => {
            setGridOpen(false);
            if (!isAct && chip) chip.click();
          });
          return card;
        });
        gridCardsBox.append(...cardEls);

        gridFilterInp?.addEventListener('input', () => {
          const q = gridFilterInp.value.trim().toLowerCase();
          cardEls.forEach((c) => { c.hidden = Boolean(q && !c.dataset.search.includes(q)); });
        });
        gridFilterInp?.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Escape') setGridOpen(false);
        });
        gridCloseBtn?.addEventListener('click', () => setGridOpen(false));
        gridFoot?.addEventListener('click', () => setGridOpen(false));
        pullBtn.addEventListener('click', () => setGridOpen(true));

        // Swipe-down gesture on BOTH mobile (touch) and web (mouse drag & trackpad overscroll)
        let pullDrag = null;
        let lastPullFiredAt = 0;
        const canStartPull = (ev) => {
          if (isGridOpen()) return false;
          if (ev.target.closest?.('input, textarea, .ai-f-search, .ai-f-btn, .mini-btn')) return false;
          const onTopZone = Boolean(ev.target.closest?.('.ai-f-pull, .ai-f-head, .ai-f-tabs-back, .ai-f-tab-row'));
          if (onTopZone) return true;
          // Inside body: allow touch pull-down when scrolled to very top
          return ev.pointerType === 'touch' && body.scrollTop <= 2;
        };

        deck.addEventListener('click', (ev) => {
          if (performance.now() - lastPullFiredAt < 350) {
            ev.stopImmediatePropagation();
            ev.preventDefault();
          }
        }, true);

        deck.addEventListener('pointerdown', (ev) => {
          if (ev.button !== 0 || !canStartPull(ev)) return;
          pullDrag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, touch: ev.pointerType === 'touch', fired: false };
        });
        deck.addEventListener('pointermove', (ev) => {
          if (!pullDrag || ev.pointerId !== pullDrag.id || pullDrag.fired) return;
          const dx = ev.clientX - pullDrag.x;
          const dy = ev.clientY - pullDrag.y;
          const thresh = pullDrag.touch ? 44 : 36;
          if (dy > thresh && dy > Math.abs(dx) * 1.15) {
            if (!pullDrag.touch || body.scrollTop <= 2 || ev.target.closest?.('.ai-f-pull, .ai-f-head, .ai-f-tabs-back, .ai-f-tab-row')) {
              pullDrag.fired = true;
              lastPullFiredAt = performance.now();
              setGridOpen(true);
            }
          }
        });
        const endPull = (ev) => { if (pullDrag && ev.pointerId === pullDrag.id) pullDrag = null; };
        deck.addEventListener('pointerup', endPull);
        deck.addEventListener('pointercancel', endPull);

        // Web trackpad two-finger swipe down (wheel deltaY < 0 at top of body or over header/tabs)
        let wheelOverscroll = 0;
        let wheelResetT = 0;
        deck.addEventListener('wheel', (ev) => {
          if (isGridOpen()) return;
          const inBackTabs = Boolean(ev.target.closest?.('.ai-f-tabs-back'));
          if (inBackTabs && tabsBack.scrollTop > 2) { wheelOverscroll = 0; return; }
          const onHeaderOrTabs = Boolean(ev.target.closest?.('.ai-f-pull, .ai-f-head, .ai-f-tabs-back, .ai-f-tab-row'));
          if (ev.deltaY < 0 && (onHeaderOrTabs || body.scrollTop <= 1)) {
            wheelOverscroll += -ev.deltaY;
            clearTimeout(wheelResetT);
            wheelResetT = setTimeout(() => { wheelOverscroll = 0; }, 280);
            if (wheelOverscroll >= 72) {
              wheelOverscroll = 0;
              setGridOpen(true);
            }
          } else {
            wheelOverscroll = 0;
          }
        }, { passive: true });

        // Swipe UP inside grid overlay to dismiss smoothly (mobile & web)
        let gridSwipe = null;
        gridOverlay.addEventListener('pointerdown', (ev) => {
          if (!isGridOpen() || ev.button !== 0 || ev.target.closest?.('input, button')) return;
          gridSwipe = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
        });
        gridOverlay.addEventListener('pointermove', (ev) => {
          if (!gridSwipe || ev.pointerId !== gridSwipe.id) return;
          const dx = ev.clientX - gridSwipe.x;
          const dy = ev.clientY - gridSwipe.y;
          const atBottom = !gridScroll || (gridScroll.scrollTop + gridScroll.clientHeight >= gridScroll.scrollHeight - 4);
          if (dy < -46 && Math.abs(dy) > Math.abs(dx) * 1.15 && (atBottom || ev.target.closest?.('.ai-f-grid-head, .ai-f-grid-foot'))) {
            gridSwipe = null;
            setGridOpen(false);
          }
        });
        const endGridSwipe = (ev) => { if (gridSwipe && ev.pointerId === gridSwipe.id) gridSwipe = null; };
        gridOverlay.addEventListener('pointerup', endGridSwipe);
        gridOverlay.addEventListener('pointercancel', endGridSwipe);

        sheet.append(pullBtn, head, body);
        deck.append(tabsBack, glass, rimSvg, frontRow, sheet, gridOverlay);
        wrapper.replaceChildren(deck);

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

    // Capture '/' shortcut cleanly to focus inline search, and Escape to close All-Trails Grid
    document.addEventListener('keydown', (ev) => {
      if (document.body.dataset.view !== 'trails') return;
      const root = document.getElementById('trails')?.shadowRoot;
      if (ev.key === 'Escape') {
        const ov = root?.querySelector('.ai-f-grid-overlay.open');
        if (ov) {
          ev.preventDefault();
          ov.classList.remove('open');
          ov.setAttribute('aria-hidden', 'true');
        }
        return;
      }
      if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const target = ev.composedPath ? ev.composedPath()[0] : ev.target;
      if (target?.matches?.('input, textarea')) return;
      const inp = root?.getElementById('aiTrailSearch');
      if (inp) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        inp.focus();
      }
    }, true);

    if (!attach()) {
      const retry = setInterval(() => {
        if (attach()) clearInterval(retry);
      }, 120);
    }
    new MutationObserver(attach).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootTrailsFolderUI);
  else bootTrailsFolderUI();
})();
