// Afterimage Trails — Stacked Physical Folder-Tab Journal (ASCII Editorial Edition)
// Inspired by tactile stacked index-folder tabs + static ASCII ridge/emblem illustrations.
// Zero moving/generative background canvas — pure crisp static ASCII editorial UI.
(() => {
  const STYLE_ID = 'ai-trails-studio-style';

  const STUDIO_CSS = `
    #sAdd, #sAdd2, #sRename, #sSearch, .endcap, .sabout .sdesc, .sabout .ssep,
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
    *::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }

    /* ── Centered Journal Viewport ── */
    .seqwrap, .ai-print-shell {
      -webkit-mask-image: none !important;
      mask-image: none !important;
      width: min(760px, 100%) !important;
      height: 100% !important;
      max-height: 100% !important;
      margin: 0 auto !important;
      display: flex !important;
      flex-direction: column !important;
      padding: 0 4px !important;
      color: #f3eee5;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
    }

    /* Hide native .shead visually (kept in DOM so native buttons/rename stay 100% live) */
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
      z-index: 30 !important;
      width: 100% !important;
      height: auto !important;
      clip-path: none !important;
      opacity: 1 !important;
      pointer-events: auto !important;
      padding: 10px 14px !important;
      margin-bottom: 8px !important;
      background: #141520 !important;
      border: 1.5px solid #f2a65a !important;
      border-radius: 10px !important;
    }
    .shead.ai-renaming .stabs,
    .shead.ai-renaming .sabout,
    .shead.ai-renaming .smeta,
    .shead.ai-renaming .sbtns { display: none !important; }
    #sTitleIn {
      font: 700 18px/1.2 var(--f-display, "Imbue", Georgia, serif) !important;
      color: #fff6ea !important;
      background: #0c0d14 !important;
      border: 1px solid rgba(242, 166, 90, 0.6) !important;
      border-radius: 6px !important;
      padding: 6px 10px !important;
      width: 100% !important;
      outline: none !important;
    }

    /* ── Journal Root Container ── */
    .ai-journal {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      position: relative;
    }

    /* ── Top Editorial Masthead + Static ASCII Mountain Ridge & Circular Seal ── */
    .ai-j-head {
      flex: none;
      position: relative;
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: start;
      padding: 4px 10px 10px;
      min-height: 104px;
      overflow: hidden;
      user-select: none;
    }
    .ai-j-brand {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .ai-j-wordmark {
      font-family: var(--f-display, "Imbue", Georgia, serif);
      font-size: clamp(34px, 5vw, 48px);
      font-weight: 300;
      line-height: 0.88;
      letter-spacing: -0.01em;
      color: #f2a65a;
      text-shadow: 2px 2px 0 rgba(90, 166, 242, 0.35);
      margin: 0;
    }
    .ai-j-sub {
      font-size: 9.5px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: rgba(243, 238, 229, 0.56);
    }
    .ai-j-motto {
      margin-top: 4px;
      font-size: 9.5px;
      line-height: 1.35;
      letter-spacing: 0.08em;
      color: rgba(243, 238, 229, 0.68);
      transform: rotate(-3deg);
      transform-origin: left center;
      width: max-content;
    }
    .ai-j-motto::after {
      content: "━━━━━━";
      display: block;
      color: #f2a65a;
      font-size: 8px;
      letter-spacing: 0;
      margin-top: 1px;
    }

    /* Static ASCII Circular Stamp Seal (top right, like "COFFEE JOURNAL • BEANS • EST 2026") */
    .ai-j-seal {
      position: relative;
      z-index: 2;
      width: 68px;
      height: 68px;
      border-radius: 50%;
      border: 1.5px solid rgba(243, 238, 229, 0.45);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      background: rgba(12, 13, 20, 0.72);
      box-shadow: inset 0 0 0 3px rgba(12, 13, 20, 0.9), inset 0 0 0 4px rgba(243, 238, 229, 0.24);
      font-size: 7.5px;
      letter-spacing: 0.1em;
      color: rgba(243, 238, 229, 0.72);
      line-height: 1.25;
    }
    .ai-j-seal .seal-core {
      font-size: 14px;
      color: #f2a65a;
      line-height: 1;
      margin: 2px 0;
    }

    /* Static ASCII Mountain Ridge & Sun peeking behind the stacked folder tabs */
    .ai-j-ridge {
      position: absolute;
      right: 6px;
      bottom: -8px;
      margin: 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9.5px;
      line-height: 1.08;
      letter-spacing: 0.02em;
      color: rgba(130, 178, 214, 0.44);
      pointer-events: none;
      z-index: 1;
      white-space: pre;
      text-align: right;
    }
    .ai-j-ridge .sun {
      color: #f2a65a;
      text-shadow: 0 0 10px rgba(242, 166, 90, 0.65);
    }

    /* ── Stacked Physical Manila Folder Tabs Deck ── */
    .ai-folders {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      position: relative;
      z-index: 3;
    }

    /* Staggered Back Folder Tabs (like HUILA, NYERI peeking behind GUJI) */
    .ai-back-stack {
      flex: none;
      display: flex;
      flex-direction: column;
      position: relative;
    }
    .ai-back-row {
      position: relative;
      height: 28px;
      display: flex;
      align-items: flex-end;
      padding: 0 8px;
      margin-bottom: -10px;
      z-index: 1;
    }
    .ai-back-row::after {
      content: "";
      position: absolute;
      left: 6px;
      right: 6px;
      bottom: 0;
      height: 12px;
      border-top-left-radius: 14px;
      border-top-right-radius: 14px;
      border: 1.5px solid var(--tab-bd, rgba(243, 238, 229, 0.22));
      border-bottom: 0;
      background: var(--tab-bg, #171824);
      z-index: 0;
      pointer-events: none;
    }
    .ai-folder-tab {
      position: relative;
      z-index: 2;
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      max-width: 58%;
      padding: 6px 16px 7px;
      border-top-left-radius: 11px;
      border-top-right-radius: 11px;
      border: 1.5px solid var(--tab-bd, rgba(243, 238, 229, 0.28));
      border-bottom: 0;
      background: var(--tab-bg, #171824);
      color: rgba(243, 238, 229, 0.72);
      font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), color 0.16s ease, border-color 0.16s ease;
    }
    .ai-folder-tab:hover {
      color: #fff6ea;
      border-color: rgba(242, 166, 90, 0.65);
      transform: translateY(-2px);
    }
    .ai-folder-tab.align-left { margin-left: 14px; }
    .ai-folder-tab.align-mid { margin-left: 34%; }
    .ai-folder-tab.align-right { margin-left: auto; margin-right: 18px; }

    /* Active Front Folder Sheet (like the bright front GUJI card) */
    .ai-front-folder {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      position: relative;
      z-index: 5;
    }
    .ai-front-tab-bar {
      flex: none;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      padding: 0 14px;
      margin-bottom: -1.5px;
      position: relative;
      z-index: 2;
    }
    .ai-front-tab {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      max-width: 66%;
      padding: 8px 18px 8px;
      border-top-left-radius: 12px;
      border-top-right-radius: 12px;
      border: 1.5px solid rgba(243, 238, 229, 0.42);
      border-bottom: 1.5px solid #12131d;
      background: #12131d;
      color: #fff6ea;
      font: 700 11.5px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      letter-spacing: 0.13em;
      text-transform: uppercase;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ai-front-tab i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #f2a65a;
      box-shadow: 0 0 8px rgba(242, 166, 90, 0.9);
      flex: none;
    }

    /* Front Dotted-Ledger Folder Body */
    .ai-front-sheet {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      border-radius: 16px;
      border-top-left-radius: 12px;
      border: 1.5px solid rgba(243, 238, 229, 0.42);
      background:
        radial-gradient(rgba(243, 238, 229, 0.085) 1px, transparent 1px) 0 0 / 16px 16px,
        #12131d;
      box-shadow: 0 -8px 26px rgba(0, 0, 0, 0.45), 0 22px 54px rgba(0, 0, 0, 0.62);
      overflow-y: auto;
      padding: 20px 22px 28px;
    }

    /* Folder Hero Row ("GUJI / ETHIOPIA" + ASCII Contour Emblem + "TRACES 04") */
    .ai-sheet-hero {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 12px 18px;
      padding-bottom: 16px;
      border-bottom: 1px solid rgba(243, 238, 229, 0.14);
    }
    .ai-sheet-title {
      font-family: var(--f-display, "Imbue", Georgia, serif);
      font-size: clamp(32px, 5.2vw, 50px);
      font-weight: 300;
      line-height: 0.92;
      letter-spacing: 0.01em;
      text-transform: uppercase;
      color: #fff6ea;
      text-shadow: 2px 2px 0 rgba(242, 166, 90, 0.36);
      margin: 0;
      cursor: text;
    }
    .ai-sheet-title:hover { opacity: 0.85; }
    .ai-sheet-sub {
      margin-top: 6px;
      font-size: 10.5px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgba(243, 238, 229, 0.56);
    }
    .ai-sheet-emblem {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 4px;
    }
    .ai-contour {
      margin: 0;
      font-size: 8.5px;
      line-height: 1.05;
      color: rgba(242, 166, 90, 0.82);
      white-space: pre;
      text-align: center;
    }
    .ai-contour .peak { color: #fff6ea; }
    .ai-sheet-stat {
      text-align: right;
    }
    .ai-sheet-stat small {
      display: block;
      font-size: 8.5px;
      letter-spacing: 0.16em;
      color: rgba(243, 238, 229, 0.45);
      text-transform: uppercase;
    }
    .ai-sheet-stat b {
      font-size: 15px;
      letter-spacing: 0.04em;
      color: #fff6ea;
    }

    /* Ruled Ledger Metadata & Progress Bar (like "Natural / Light roast / Rested 16 days") */
    .ai-ledger-meta {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 14px 20px;
      padding: 14px 0;
      border-bottom: 1px dashed rgba(243, 238, 229, 0.18);
      align-items: start;
    }
    .ai-ledger-rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .ai-ledger-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: 7px;
      border-bottom: 1px solid rgba(243, 238, 229, 0.1);
      font-size: 12.5px;
      color: rgba(243, 238, 229, 0.88);
    }
    .ai-ledger-row span.k {
      font-size: 10px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(243, 238, 229, 0.48);
    }
    /* Progress gauge bar (like the pink slider under "Rested 16 days") */
    .ai-cut-gauge {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding-top: 2px;
    }
    .ai-gauge-track {
      position: relative;
      height: 6px;
      border-radius: 999px;
      background: rgba(243, 238, 229, 0.12);
      overflow: hidden;
    }
    .ai-gauge-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #f2a65a, #5aa6f2);
      transition: width 0.3s ease;
    }
    .ai-gauge-cap {
      font-size: 9px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(243, 238, 229, 0.46);
    }

    /* "SPHERES" / Tasting-Notes Pills + Actions Column */
    .ai-notes-col {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
      max-width: 260px;
    }
    .ai-notes-lbl {
      font-size: 9px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgba(243, 238, 229, 0.46);
    }
    .ai-pill-wrap {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 6px;
    }
    .ai-note-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid rgba(243, 238, 229, 0.24);
      background: rgba(255, 255, 255, 0.03);
      font-size: 11px;
      color: rgba(243, 238, 229, 0.86);
    }
    .sorb, .torb {
      display: inline-block;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #fff 0%, var(--orb, #f2a65a) 55%, transparent 100%);
      box-shadow: 0 0 8px var(--orb, #f2a65a);
      flex: none;
    }

    /* Folder Action & Search Bar */
    .ai-sheet-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      padding: 12px 0 14px;
      border-bottom: 1px solid rgba(243, 238, 229, 0.12);
      margin-bottom: 14px;
    }
    .ai-sheet-search {
      flex: 1 1 180px;
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid rgba(243, 238, 229, 0.2);
      background: rgba(8, 9, 14, 0.55);
    }
    .ai-sheet-search:focus-within { border-color: rgba(242, 166, 90, 0.65); }
    .ai-sheet-search input {
      width: 100%;
      border: 0;
      background: transparent;
      outline: none;
      color: #fff6ea;
      font: 400 12px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .ai-sheet-search input::placeholder { color: rgba(243, 238, 229, 0.36); }
    .ai-sheet-btns {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ai-j-btn {
      appearance: none;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid rgba(243, 238, 229, 0.26);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(243, 238, 229, 0.88);
      font: 600 11px/1.1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      letter-spacing: 0.04em;
      cursor: pointer;
      transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease, transform 0.14s ease;
    }
    .ai-j-btn:hover {
      border-color: #f2a65a;
      color: #fff6ea;
      background: rgba(242, 166, 90, 0.14);
      transform: translateY(-1px);
    }
    .ai-j-btn.primary {
      border-color: rgba(242, 166, 90, 0.55);
      background: rgba(242, 166, 90, 0.16);
      color: #ffcf96;
    }

    /* ── Traces & Cuts Ledger Feed inside Front Folder ── */
    .stripwrap {
      flex: none !important;
      overflow: visible !important;
      -webkit-mask-image: none !important;
      mask-image: none !important;
      padding: 0 !important;
    }
    .strip {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 0 !important;
      padding: 0 !important;
      margin: 0 !important;
      width: 100% !important;
      counter-reset: frame;
    }
    .strip::before { display: none !important; content: none !important; }
    .sitem.ai-filtered-out, .cut.ai-filtered-out { display: none !important; }

    .sitem {
      counter-increment: frame;
      width: 100% !important;
      min-height: 0 !important;
      max-height: none !important;
      padding: 14px 16px 12px !important;
      border-radius: 12px !important;
      border: 1px solid rgba(243, 238, 229, 0.16) !important;
      background: rgba(8, 9, 15, 0.55) !important;
      box-shadow: none !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 9px !important;
      transition: border-color 0.18s ease, background 0.18s ease !important;
    }
    .sitem:hover {
      border-color: rgba(242, 166, 90, 0.42) !important;
      background: rgba(14, 15, 24, 0.78) !important;
    }
    .tnode {
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      padding-bottom: 8px !important;
      border-bottom: 1px dashed rgba(243, 238, 229, 0.14) !important;
      font-size: 10.5px !important;
      letter-spacing: 0.1em !important;
      text-transform: uppercase !important;
      color: rgba(243, 238, 229, 0.58) !important;
    }
    .tnode::before {
      content: "[" counter(frame, decimal-leading-zero) "]";
      color: #f2a65a;
      font-weight: 700;
    }
    .sitem .trace.mini {
      padding: 0 !important;
      margin: 0 !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 8px !important;
    }
    .sitem .trace.mini blockquote,
    .sitem .trace.mini .quote,
    .sitem .trace.mini .lit,
    .sitem .trace.mini .say,
    .sitem .trace.mini .body {
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 15.5px !important;
      line-height: 1.56 !important;
      color: #f6f2ea !important;
      margin: 0 !important;
    }
    .sitem .trace.mini .residue,
    .sitem .trace.mini .res {
      border-left: 2px solid rgba(242, 166, 90, 0.55);
      padding-left: 10px;
      font-size: 13px !important;
      color: rgba(243, 238, 229, 0.72) !important;
    }
    .sitem .ctrl {
      display: flex !important;
      align-items: center !important;
      gap: 6px !important;
      padding-top: 8px !important;
      border-top: 1px solid rgba(243, 238, 229, 0.08) !important;
      opacity: 0.62;
      transition: opacity 0.16s ease;
    }
    .sitem:hover .ctrl, .sitem:focus-within .ctrl { opacity: 1; }
    .sitem .ctrl button {
      padding: 3px 9px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(243, 238, 229, 0.2) !important;
      background: transparent !important;
      color: rgba(243, 238, 229, 0.8) !important;
      font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      cursor: pointer !important;
    }
    .sitem .ctrl button:hover:not(:disabled) {
      border-color: #f2a65a !important;
      color: #f2a65a !important;
    }
    .sitem .ctrl button[data-rm] { margin-left: auto !important; }

    /* Inline ASCII Cut Connector */
    .cut {
      width: 100% !important;
      padding: 10px 0 10px 18px !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 6px !important;
    }
    .cut.empty { padding: 7px 0 7px 18px !important; }
    .cut::before {
      content: "" !important;
      position: absolute !important;
      left: 7px !important;
      top: 0 !important;
      bottom: 0 !important;
      width: 1.5px !important;
      background: repeating-linear-gradient(180deg, rgba(242, 166, 90, 0.5) 0 3px, transparent 3px 7px) !important;
    }
    .cut .lab {
      font-size: 9.5px !important;
      font-weight: 700 !important;
      letter-spacing: 0.12em !important;
      text-transform: uppercase !important;
      color: #f2a65a !important;
    }
    .cut.ai .lab { color: #5aa6f2 !important; }
    .cut .add {
      padding: 4px 10px !important;
      border-radius: 999px !important;
      border: 1px dashed rgba(243, 238, 229, 0.24) !important;
      background: transparent !important;
      color: rgba(243, 238, 229, 0.52) !important;
      font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      width: auto !important;
      height: auto !important;
      min-width: 0 !important;
      min-height: 0 !important;
      cursor: pointer !important;
    }
    .cut .add::before, .cut .add::after { display: none !important; content: none !important; }
    .cut .add:hover { border-color: #f2a65a !important; color: #f2a65a !important; }
    .cut .note, .cut #cutEd {
      width: 100% !important;
      padding: 10px 13px !important;
      border-radius: 10px !important;
      border: 1px solid rgba(242, 166, 90, 0.36) !important;
      background: rgba(242, 166, 90, 0.07) !important;
      color: #f6f2ea !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 13.5px !important;
      line-height: 1.5 !important;
      text-align: left !important;
      cursor: pointer;
    }
    .cut.ai .note {
      border-style: dashed !important;
      border-color: rgba(90, 166, 242, 0.5) !important;
      background: rgba(90, 166, 242, 0.07) !important;
    }
    .cut #cutEd {
      min-height: 76px !important;
      outline: none !important;
      cursor: text !important;
      background: #0c0d14 !important;
    }
    .cut .aib, .pc .aib { display: flex !important; gap: 6px !important; }
    .cut .aib .mini-btn, .pc .aib .mini-btn {
      padding: 4px 11px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(243, 238, 229, 0.28) !important;
      background: #141520 !important;
      color: #f6f2ea !important;
      font: 700 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      cursor: pointer !important;
    }
    .cut .aib .mini-btn[data-acc], .cut .aib #cutSave, .pc .aib .mini-btn[data-acc] {
      border-color: #f2a65a !important;
      background: #f2a65a !important;
      color: #0b0c12 !important;
    }

    /* Page View inside Front Folder Sheet */
    .print {
      padding: 4px 0 24px !important;
      margin: 0 !important;
      background: transparent !important;
      border: 0 !important;
    }
    .print .ph { display: none !important; }
    .print .pgrid { display: flex !important; flex-direction: column !important; gap: 14px !important; }
    .print .pi {
      padding: 16px 18px !important;
      border-radius: 12px !important;
      border: 1px solid rgba(243, 238, 229, 0.16) !important;
      background: rgba(8, 9, 15, 0.55) !important;
    }
    .print .pc {
      padding: 8px 14px !important;
      border-left: 2px solid #f2a65a !important;
      margin-left: 10px !important;
    }
    .print .pc .note {
      background: transparent !important;
      border: 0 !important;
      color: #f6f2ea !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 15px !important;
      text-align: left !important;
      cursor: pointer;
    }

    @media (max-width: 640px) {
      .ai-j-head { min-height: 92px; padding: 2px 6px 8px; }
      .ai-j-seal { width: 58px; height: 58px; font-size: 6.5px; }
      .ai-j-ridge { font-size: 8px; right: 2px; }
      .ai-front-sheet { padding: 16px 15px 22px; }
      .ai-ledger-meta { grid-template-columns: 1fr; gap: 10px; }
      .ai-notes-col { align-items: flex-start; max-width: none; }
      .ai-pill-wrap { justify-content: flex-start; }
      .sitem .ctrl { opacity: 0.92; }
    }
  `;

  const ASCII_RIDGE = [
    '             <span class="sun">.-.</span>',
    '            <span class="sun">(:::</span><span class="sun">)</span>       /\\',
    '             <span class="sun">\'-\'</span>  /\\   /::\\    /\\',
    '               /\\ /::\\ /::::\\  /::\\',
    '              /::\\::::\\::::::\\/::::\\',
    '             /::::\\::::\\::::::\\:::::\\',
  ].join('\n');

  const ASCII_CONTOUR = [
    '   .---.',
    '  / .-. \\',
    ' ( ( <span class="peak">▲</span> ) )',
    '  \\ \'-\' /',
    '   \'---\'',
  ].join('\n');

  const BACK_PALETTES = [
    { bg: '#1b191f', bd: 'rgba(242, 166, 90, 0.30)' },
    { bg: '#171c26', bd: 'rgba(90, 166, 242, 0.30)' },
    { bg: '#1e1821', bd: 'rgba(218, 160, 176, 0.30)' },
  ];

  function bootTrailsJournal() {
    document.getElementById('ai-trails-nano')?.remove();

    let enhancing = false;
    let searchQuery = '';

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

        if (root.querySelector('.ai-journal')) return;

        const seqwrap = root.querySelector('.seqwrap');
        const printEl = root.querySelector('.print');
        const shead = root.querySelector('.shead');
        const stripwrap = root.querySelector('.stripwrap');
        const wrapper = seqwrap || printEl?.parentElement;
        if (!wrapper || !shead) return;
        if (isPrintView(printEl)) wrapper.classList.add('ai-print-shell');

        const isPrint = Boolean(printEl);
        const items = [...root.querySelectorAll('.sitem')];
        const cuts = [...root.querySelectorAll('.cut')];
        const nativeChips = [...shead.querySelectorAll('.stabs .chip')];
        const titleEl = shead.querySelector('.stitle') || root.querySelector('.ph h2');
        const trailTitle = (titleEl?.textContent || 'Living Synthesis').trim();
        const traceCount = isPrint ? root.querySelectorAll('.pi').length : items.length;
        const maxCuts = Math.max(0, traceCount - 1);
        const writtenCuts = isPrint
          ? root.querySelectorAll('.pc .note').length
          : cuts.filter((c) => !c.classList.contains('empty')).length;
        const cutPct = maxCuts > 0 ? Math.round((writtenCuts / maxCuts) * 100) : 0;
        const spheres = [...shead.querySelectorAll('.ssphere')].map((sp) => ({
          name: sp.textContent.trim(),
          orb: sp.querySelector('.sorb')?.style.getPropertyValue('--orb') || '#f2a65a',
        }));

        shead.classList.add('ai-native-hidden');

        // Build Journal Root
        const journal = document.createElement('div');
        journal.className = 'ai-journal';

        // 1. Editorial ASCII Journal Masthead + Static Mountain Ridge & Seal
        const head = document.createElement('div');
        head.className = 'ai-j-head';
        head.innerHTML = `
          <div class="ai-j-brand">
            <h1 class="ai-j-wordmark">trails</h1>
            <span class="ai-j-sub">Afterimage · Field Journal</span>
            <div class="ai-j-motto">TRACES<br/>CUTS<br/>DRIFTS</div>
          </div>
          <div class="ai-j-seal" aria-hidden="true">
            <span>TRAIL LOG</span>
            <span class="seal-core">◈</span>
            <span>EST. 2026</span>
          </div>
          <pre class="ai-j-ridge" aria-hidden="true">${ASCII_RIDGE}</pre>
        `;
        journal.appendChild(head);

        // 2. Stacked Folder Deck
        const folders = document.createElement('div');
        folders.className = 'ai-folders';

        // Back staggered folder tabs (inactive saved trails peeking behind)
        const inactiveChips = nativeChips.filter((c) => c.getAttribute('aria-pressed') !== 'true');
        if (inactiveChips.length > 0) {
          const backStack = document.createElement('div');
          backStack.className = 'ai-back-stack';
          const aligns = ['align-left', 'align-right', 'align-mid'];
          inactiveChips.slice(0, 3).forEach((chip, i) => {
            const pal = BACK_PALETTES[i % BACK_PALETTES.length];
            const row = document.createElement('div');
            row.className = 'ai-back-row';
            row.style.setProperty('--tab-bg', pal.bg);
            row.style.setProperty('--tab-bd', pal.bd);
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = `ai-folder-tab ${aligns[i % aligns.length]}`;
            tab.textContent = chip.textContent.trim();
            tab.addEventListener('click', () => chip.click());
            row.appendChild(tab);
            backStack.appendChild(row);
          });
          folders.appendChild(backStack);
        }

        // Front Active Folder (tab + dotted ledger sheet)
        const front = document.createElement('div');
        front.className = 'ai-front-folder';

        const frontTabBar = document.createElement('div');
        frontTabBar.className = 'ai-front-tab-bar';
        frontTabBar.innerHTML = `<span class="ai-front-tab"><i></i><span>${trailTitle}</span></span>`;
        front.appendChild(frontTabBar);

        const sheet = document.createElement('div');
        sheet.className = 'ai-front-sheet';
        sheet.appendChild(shead);

        // Hero Row (Big Trail Name + ASCII Contour Emblem + Trace Count)
        const hero = document.createElement('div');
        hero.className = 'ai-sheet-hero';
        hero.innerHTML = `
          <div>
            <h2 class="ai-sheet-title" title="Click to rename trail">${trailTitle}</h2>
            <div class="ai-sheet-sub">${isPrint ? 'MONOGRAPH PAGE VIEW' : 'ACTIVE TRAIL DOSSIER'}</div>
          </div>
          <div class="ai-sheet-emblem">
            <pre class="ai-contour" aria-hidden="true">${ASCII_CONTOUR}</pre>
            <div class="ai-sheet-stat">
              <small>KEPT TRACES</small>
              <b>${String(traceCount).padStart(2, '0')} ITEMS</b>
            </div>
          </div>
        `;
        const triggerRename = () => {
          shead.classList.remove('ai-native-hidden');
          shead.classList.add('ai-renaming');
          (shead.querySelector('.stitle') || shead.querySelector('#sRename'))?.click();
        };
        hero.querySelector('.ai-sheet-title')?.addEventListener('click', triggerRename);
        sheet.appendChild(hero);

        // Ruled Ledger Metadata + Cut Progress Gauge + Sphere Pills
        const meta = document.createElement('div');
        meta.className = 'ai-ledger-meta';
        meta.innerHTML = `
          <div class="ai-ledger-rows">
            <div class="ai-ledger-row"><span>${traceCount} Traces sequenced</span><span class="k">Order</span></div>
            <div class="ai-ledger-row"><span>${writtenCuts} of ${maxCuts} Cuts written</span><span class="k">Synthesis</span></div>
            <div class="ai-cut-gauge">
              <div class="ai-gauge-track"><div class="ai-gauge-fill" style="width:${cutPct}%"></div></div>
              <span class="ai-gauge-cap">${cutPct}% MONTAGE LINKED</span>
            </div>
          </div>
          <div class="ai-notes-col">
            <span class="ai-notes-lbl">SPHERES</span>
            <div class="ai-pill-wrap">
              ${spheres.length
                ? spheres.map((sp) => `<span class="ai-note-pill"><i class="sorb" style="--orb:${sp.orb}"></i>${sp.name}</span>`).join('')
                : '<span class="ai-note-pill"><i class="sorb" style="--orb:#f2a65a"></i>Cosmos</span>'}
            </div>
          </div>
        `;
        sheet.appendChild(meta);

        // Folder Search + Action Pills
        const ctrls = document.createElement('div');
        ctrls.className = 'ai-sheet-controls';
        ctrls.innerHTML = `
          <label class="ai-sheet-search">
            <span style="color:rgba(242,166,90,0.75);font-size:12px">/</span>
            <input type="search" id="aiFolderSearch" placeholder="Search traces in this folder…" value="${searchQuery.replace(/"/g, '&quot;')}" autocomplete="off" />
          </label>
          <div class="ai-sheet-btns">
            <button type="button" class="ai-j-btn" data-act="suggest">Suggest cut</button>
            <button type="button" class="ai-j-btn primary" data-act="page">${isPrint ? 'Folder view' : 'Page view'}</button>
            <button type="button" class="ai-j-btn" data-act="share">Share</button>
          </div>
        `;
        const searchInp = ctrls.querySelector('#aiFolderSearch');
        const applyFilter = (raw) => {
          searchQuery = String(raw || '');
          const q = searchQuery.trim().toLowerCase();
          items.forEach((it) => {
            const hit = !q || it.textContent.toLowerCase().includes(q);
            it.classList.toggle('ai-filtered-out', !hit);
            const next = it.nextElementSibling;
            if (next && next.classList.contains('cut')) next.classList.toggle('ai-filtered-out', Boolean(q));
          });
        };
        if (searchQuery) applyFilter(searchQuery);
        searchInp.addEventListener('input', () => applyFilter(searchInp.value));
        searchInp.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Escape') { searchInp.value = ''; applyFilter(''); searchInp.blur(); }
        });
        ctrls.querySelectorAll('[data-act]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const act = btn.dataset.act;
            if (act === 'suggest') shead.querySelector('#sSuggest')?.click();
            else if (act === 'page') shead.querySelector('#sView')?.click();
            else if (act === 'share') (shead.querySelector('#sShare') || document.getElementById('ai-header-share'))?.click();
          });
        });
        sheet.appendChild(ctrls);

        // Append Traces/Cuts or Print Page inside the open front folder
        if (isPrint && printEl) {
          sheet.appendChild(printEl);
        } else if (stripwrap) {
          items.forEach((it) => {
            const mvUp = it.querySelector('[data-mv][data-d="-1"]');
            const mvDn = it.querySelector('[data-mv][data-d="1"]');
            if (mvUp) mvUp.textContent = '↑';
            if (mvDn) mvDn.textContent = '↓';
          });
          cuts.forEach((c, idx) => {
            const addBtn = c.querySelector('.add');
            if (addBtn) addBtn.textContent = `+ Write cut [${String(idx + 1).padStart(2, '0')} → ${String(idx + 2).padStart(2, '0')}]`;
          });
          sheet.appendChild(stripwrap);
        }

        front.appendChild(sheet);
        folders.appendChild(front);
        journal.appendChild(folders);
        wrapper.replaceChildren(journal);
      } finally {
        enhancing = false;
      }
    };

    const isPrintView = (el) => Boolean(el);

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

    if (!attach()) {
      const retry = setInterval(() => {
        if (attach()) clearInterval(retry);
      }, 120);
    }
    new MutationObserver(attach).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootTrailsJournal);
  else bootTrailsJournal();
})();
