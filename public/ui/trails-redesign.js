// Afterimage Trails — Retro OS ASCII Two-Pane Workspace (Slack/Classic-OS Tree & Thread Layout)
// Zero generative ASCII canvas or background animation — pure crisp ASCII window UI.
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
      scrollbar-width: thin;
      scrollbar-color: rgba(242, 237, 228, 0.25) transparent;
    }
    *::-webkit-scrollbar { width: 6px; height: 6px; }
    *::-webkit-scrollbar-thumb { background: rgba(242, 237, 228, 0.22); border-radius: 0; }
    *::-webkit-scrollbar-track { background: transparent; }

    /* ── Outer Centering Container ── */
    .seqwrap, .ai-print-shell {
      -webkit-mask-image: none !important;
      mask-image: none !important;
      width: min(1040px, 100%) !important;
      height: 100% !important;
      max-height: 100% !important;
      margin: 0 auto !important;
      display: flex !important;
      flex-direction: column !important;
      padding: 0 !important;
    }

    /* ── Classic Retro ASCII Window Shell ── */
    .ai-win {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      border-radius: 12px;
      background: #0c0d14;
      border: 1.5px solid rgba(242, 237, 228, 0.42);
      box-shadow: 7px 7px 0 rgba(0, 0, 0, 0.68), 0 24px 64px rgba(0, 0, 0, 0.55);
      overflow: hidden;
      color: #f2ede4;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
    }

    /* 1. Top Window Titlebar (● ○ ○ | Afterimage Trails) */
    .ai-win-titlebar {
      flex: none;
      height: 36px;
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      padding: 0 14px;
      background: #12141f;
      border-bottom: 1.5px solid rgba(242, 237, 228, 0.28);
      user-select: none;
    }
    .ai-win-dots {
      display: inline-flex;
      align-items: center;
      gap: 7px;
    }
    .ai-win-dots i {
      display: block;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 1.5px solid rgba(242, 237, 228, 0.65);
    }
    .ai-win-dots i:first-child {
      background: #f2a65a;
      border-color: #f2a65a;
    }
    .ai-win-name {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #f6f2ea;
    }
    .ai-win-meta-top {
      justify-self: end;
      font-size: 10.5px;
      letter-spacing: 0.08em;
      color: rgba(242, 237, 228, 0.52);
    }

    /* 2. Sub-Toolbar Row (aligned with Left Sidebar | Right Thread Pane) */
    .ai-win-toolbar {
      flex: none;
      display: grid;
      grid-template-columns: 248px 14px minmax(0, 1fr);
      align-items: center;
      min-height: 40px;
      background: #0f111a;
      border-bottom: 1.5px solid rgba(242, 237, 228, 0.26);
    }
    .ai-tb-left {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 0 12px;
      height: 100%;
    }
    .ai-tb-sep {
      width: 14px;
      height: 100%;
      border-left: 1.5px solid rgba(242, 237, 228, 0.24);
      border-right: 1.5px solid rgba(242, 237, 228, 0.24);
      background: #12141f;
    }
    .ai-tb-right {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 0 16px;
      height: 100%;
      min-width: 0;
    }
    .ai-tb-icon {
      appearance: none;
      width: 28px;
      height: 28px;
      border: 1px solid transparent;
      border-radius: 5px;
      background: transparent;
      color: rgba(242, 237, 228, 0.72);
      display: grid;
      place-items: center;
      cursor: pointer;
      padding: 0;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }
    .ai-tb-icon:hover {
      background: rgba(242, 237, 228, 0.08);
      border-color: rgba(242, 237, 228, 0.24);
      color: #fff;
    }
    .ai-tb-icon.accent:hover {
      color: #f2a65a;
      border-color: rgba(242, 166, 90, 0.48);
    }
    .ai-tb-channel {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      font-size: 13.5px;
      font-weight: 700;
      color: #fff6ea;
      cursor: text;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ai-tb-channel .hash {
      color: #f2a65a;
      font-weight: 700;
    }
    .ai-tb-channel:hover {
      text-decoration: underline;
      text-decoration-style: dotted;
      text-underline-offset: 4px;
    }
    .ai-tb-stats {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      flex: none;
      font-size: 11.5px;
      color: rgba(242, 237, 228, 0.66);
    }
    .ai-tb-stats b {
      color: #f2a65a;
      font-weight: 600;
    }
    .ai-mob-drawer-btn {
      display: none;
    }

    /* 3. Two-Pane Main Split Body */
    .ai-win-body {
      flex: 1 1 auto;
      min-height: 0;
      display: grid;
      grid-template-columns: 248px 14px minmax(0, 1fr);
    }

    /* Left ASCII Tree Sidebar */
    .ai-win-side {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 14px 12px;
      overflow-y: auto;
      background: #0d0e16;
      min-height: 0;
    }
    /* Retro bevelled Workspace Box ("MyTeam v" in reference) */
    .ai-ws-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 10px;
      border: 1.5px solid rgba(242, 237, 228, 0.42);
      border-radius: 5px;
      background: #141622;
      box-shadow: 3px 3px 0 rgba(242, 166, 90, 0.25);
      font-size: 12.5px;
      font-weight: 700;
      color: #f6f2ea;
      letter-spacing: 0.03em;
    }
    .ai-ws-box .ws-arrow {
      width: 20px;
      height: 20px;
      display: grid;
      place-items: center;
      border-left: 1.5px solid rgba(242, 237, 228, 0.26);
      margin: -7px -10px -7px 8px;
      padding: 0 4px;
      font-size: 9px;
      color: #f2a65a;
    }

    /* Summary "Cuts / Threads" Row */
    .ai-side-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 4px;
      font-size: 12.5px;
      font-weight: 600;
      color: rgba(242, 237, 228, 0.86);
    }
    .ai-side-row svg { flex: none; color: #f2a65a; }
    .ai-side-row .cnt {
      margin-left: auto;
      font-size: 10.5px;
      color: rgba(242, 237, 228, 0.48);
    }

    /* ASCII Tree Directory Section ("[-] [folder] Trails") */
    .ai-tree-sec {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .ai-tree-head {
      appearance: none;
      border: 0;
      background: transparent;
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 3px 2px 6px;
      font: 700 12.5px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      color: #f6f2ea;
      cursor: pointer;
      text-align: left;
    }
    .ai-tree-head .pm {
      display: inline-grid;
      place-items: center;
      width: 14px;
      height: 14px;
      border: 1.5px solid rgba(242, 237, 228, 0.52);
      border-radius: 2px;
      font-size: 10px;
      line-height: 1;
      color: #f2a65a;
      flex: none;
    }
    .ai-tree-list {
      display: flex;
      flex-direction: column;
      padding-left: 7px;
    }
    .ai-tree-item {
      position: relative;
      appearance: none;
      border: 0;
      background: transparent;
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      padding: 6px 6px 6px 20px;
      border-radius: 4px;
      font: 400 12.5px/1.25 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      color: rgba(242, 237, 228, 0.56);
      text-align: left;
      cursor: pointer;
      transition: color 0.14s ease, background 0.14s ease;
    }
    /* Real ASCII L-branch & vertical trunk lines */
    .ai-tree-item::before {
      content: "";
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 1.5px;
      background: rgba(242, 237, 228, 0.28);
    }
    .ai-tree-item:last-child::before {
      bottom: 50%;
    }
    .ai-tree-item::after {
      content: "";
      position: absolute;
      left: 0;
      top: 50%;
      width: 13px;
      height: 1.5px;
      background: rgba(242, 237, 228, 0.28);
    }
    .ai-tree-item:hover {
      color: #fff;
      background: rgba(255, 255, 255, 0.05);
    }
    .ai-tree-item.active {
      color: #fff6ea;
      font-weight: 700;
      background: rgba(242, 166, 90, 0.12);
    }
    .ai-tree-item .t-hash {
      color: rgba(242, 166, 90, 0.6);
      flex: none;
    }
    .ai-tree-item.active .t-hash { color: #f2a65a; }
    .ai-tree-item .t-lbl {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ai-tree-item .t-badge {
      flex: none;
      min-width: 20px;
      height: 18px;
      padding: 0 6px;
      border-radius: 999px;
      background: #f2a65a;
      color: #0b0c12;
      font-size: 10.5px;
      font-weight: 700;
      display: inline-grid;
      place-items: center;
    }

    /* Spheres sub-tree at bottom of sidebar */
    .ai-tree-sphere {
      position: relative;
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 5px 6px 5px 20px;
      font-size: 11.5px;
      color: rgba(242, 237, 228, 0.62);
    }
    .ai-tree-sphere::before {
      content: "";
      position: absolute;
      left: 0; top: 0; bottom: 0;
      width: 1.5px;
      background: rgba(242, 237, 228, 0.22);
    }
    .ai-tree-sphere:last-child::before { bottom: 50%; }
    .ai-tree-sphere::after {
      content: "";
      position: absolute;
      left: 0; top: 50%;
      width: 13px; height: 1.5px;
      background: rgba(242, 237, 228, 0.22);
    }
    .sorb, .torb {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #fff 0%, var(--orb, #f2a65a) 55%, transparent 100%);
      box-shadow: 0 0 8px var(--orb, #f2a65a);
      flex: none;
    }

    /* Classic Retro Dithered Scrollbar Gutter Divider */
    .ai-win-gutter {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      border-left: 1.5px solid rgba(242, 237, 228, 0.24);
      border-right: 1.5px solid rgba(242, 237, 228, 0.24);
      background:
        repeating-conic-gradient(rgba(242, 237, 228, 0.14) 0% 25%, transparent 0% 50%) 50% / 4px 4px,
        #0a0b12;
      padding: 4px 0;
      user-select: none;
    }
    .ai-win-gutter span {
      font-size: 8px;
      line-height: 1;
      color: rgba(242, 237, 228, 0.58);
      background: #12141f;
      width: 100%;
      text-align: center;
      padding: 2px 0;
    }

    /* Right Pane: Thread Feed + Bottom Command Bar */
    .ai-win-right {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      background: #0b0c13;
    }

    /* Hide original .shead visually (kept in DOM so native click/rename/switch handlers stay 100% live) */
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
      position: static !important;
      width: auto !important;
      height: auto !important;
      clip-path: none !important;
      opacity: 1 !important;
      pointer-events: auto !important;
      padding: 10px 16px !important;
      background: #12141f !important;
      border-bottom: 1.5px solid rgba(242, 166, 90, 0.45) !important;
    }
    .shead.ai-renaming .stabs,
    .shead.ai-renaming .sabout,
    .shead.ai-renaming .smeta,
    .shead.ai-renaming .sbtns { display: none !important; }
    #sTitleIn {
      font: 700 15px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      color: #fff6ea !important;
      background: #0a0b12 !important;
      border: 1.5px solid #f2a65a !important;
      border-radius: 5px !important;
      padding: 6px 10px !important;
      width: min(380px, 100%) !important;
      outline: none !important;
    }

    /* Vertical Thread Feed (.stripwrap & .strip re-laid out vertically like reference) */
    .stripwrap {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-x: hidden !important;
      overflow-y: auto !important;
      -webkit-mask-image: none !important;
      mask-image: none !important;
      padding: 18px 22px 24px !important;
      display: block !important;
    }
    .strip {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 0 !important;
      padding: 0 !important;
      margin: 0 auto !important;
      max-width: 680px !important;
      width: 100% !important;
      min-height: auto !important;
      counter-reset: frame;
    }
    .strip::before { display: none !important; content: none !important; }

    .sitem.ai-filtered-out,
    .cut.ai-filtered-out {
      display: none !important;
    }

    /* Retro Thread Entry Card (.sitem) */
    .sitem {
      counter-increment: frame;
      width: 100% !important;
      min-height: 0 !important;
      max-height: none !important;
      padding: 0 !important;
      border: 0 !important;
      border-radius: 0 !important;
      background: transparent !important;
      box-shadow: none !important;
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 8px !important;
      overflow: visible !important;
      position: relative !important;
    }
    /* Thread author/meta header line (like "julia.klochok • 12:00   25,39 kb [icon]") */
    .tnode {
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      padding: 0 2px !important;
      border: 0 !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 11.5px !important;
      letter-spacing: 0.05em !important;
      color: rgba(242, 237, 228, 0.86) !important;
    }
    .tnode::before {
      content: "[" counter(frame, decimal-leading-zero) "]";
      color: #f2a65a;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    .tnode .tsphere {
      font-weight: 700;
      color: #f6f2ea;
      text-transform: lowercase;
    }
    .tnode .ai-t-size {
      margin-left: auto;
      font-size: 10.5px;
      color: rgba(242, 237, 228, 0.44);
      letter-spacing: 0.04em;
    }

    /* Framed Retro Specimen Box with Hard Offset Shadow (matches reference card frame) */
    .sitem .trace.mini {
      padding: 16px 18px !important;
      margin: 0 !important;
      border-radius: 6px !important;
      background: #121420 !important;
      border: 1.5px solid rgba(242, 237, 228, 0.34) !important;
      box-shadow: 4px 4px 0 rgba(242, 237, 228, 0.12) !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 9px !important;
      transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease !important;
    }
    .sitem:hover .trace.mini {
      border-color: rgba(242, 166, 90, 0.62) !important;
      box-shadow: 5px 5px 0 rgba(242, 166, 90, 0.22) !important;
      transform: translate(-1px, -1px);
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
    .sitem .trace.mini .source,
    .sitem .trace.mini .meta,
    .sitem .trace.mini .stamp,
    .sitem .trace.mini .film,
    .sitem .trace.mini .slug {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 11px !important;
      color: rgba(242, 237, 228, 0.5) !important;
      letter-spacing: 0.03em !important;
    }
    .sitem .trace.mini .residue,
    .sitem .trace.mini .res {
      border-left: 2px solid #f2a65a;
      padding-left: 10px;
      font-size: 13px !important;
      line-height: 1.45 !important;
      color: rgba(242, 237, 228, 0.74) !important;
    }

    /* Compact inline retro frame controls */
    .sitem .ctrl {
      display: flex !important;
      align-items: center !important;
      gap: 6px !important;
      margin: 0 !important;
      padding: 0 2px !important;
      border: 0 !important;
      opacity: 0.55;
      transition: opacity 0.16s ease;
    }
    .sitem:hover .ctrl,
    .sitem:focus-within .ctrl { opacity: 1; }
    .sitem .ctrl button {
      padding: 3px 9px !important;
      border-radius: 4px !important;
      border: 1px solid rgba(242, 237, 228, 0.24) !important;
      background: #12141f !important;
      color: rgba(242, 237, 228, 0.8) !important;
      font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      cursor: pointer !important;
      transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease !important;
    }
    .sitem .ctrl button:hover:not(:disabled) {
      border-color: #f2a65a !important;
      color: #f2a65a !important;
      background: rgba(242, 166, 90, 0.1) !important;
    }
    .sitem .ctrl button[data-rm] { margin-left: auto !important; }

    /* ── Vertical ASCII Cut Connector Between Traces ── */
    .cut {
      width: 100% !important;
      padding: 12px 0 12px 18px !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      justify-content: center !important;
      gap: 6px !important;
    }
    .cut.empty {
      width: 100% !important;
      padding: 8px 0 8px 18px !important;
    }
    /* Vertical ASCII pipe connector line */
    .cut::before {
      content: "" !important;
      position: absolute !important;
      left: 6px !important;
      top: 0 !important;
      bottom: 0 !important;
      right: auto !important;
      width: 1.5px !important;
      height: auto !important;
      transform: none !important;
      background: repeating-linear-gradient(180deg, rgba(242, 166, 90, 0.55) 0 4px, transparent 4px 8px) !important;
      box-shadow: none !important;
    }
    .cut .lab {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 10px !important;
      font-weight: 700 !important;
      letter-spacing: 0.1em !important;
      text-transform: uppercase !important;
      color: #f2a65a !important;
    }
    .cut.ai .lab { color: #5aa6f2 !important; }
    .cut .add {
      position: relative !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
      width: auto !important;
      height: auto !important;
      min-width: 0 !important;
      min-height: 0 !important;
      padding: 4px 10px !important;
      border-radius: 4px !important;
      border: 1px dashed rgba(242, 237, 228, 0.24) !important;
      background: transparent !important;
      color: rgba(242, 237, 228, 0.48) !important;
      font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      letter-spacing: 0.04em !important;
      cursor: pointer !important;
      transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease !important;
    }
    .cut .add::before, .cut .add::after { display: none !important; content: none !important; }
    .cut .add:hover {
      border-color: #f2a65a !important;
      color: #f2a65a !important;
      background: rgba(242, 166, 90, 0.08) !important;
    }
    .cut .note,
    .cut #cutEd {
      width: 100% !important;
      padding: 10px 13px !important;
      border-radius: 5px !important;
      border: 1.5px solid rgba(242, 166, 90, 0.42) !important;
      background: rgba(242, 166, 90, 0.07) !important;
      box-shadow: 3px 3px 0 rgba(0, 0, 0, 0.45) !important;
      color: #f6f2ea !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 13.5px !important;
      line-height: 1.5 !important;
      text-align: left !important;
      cursor: pointer;
    }
    .cut.ai .note {
      border-style: dashed !important;
      border-color: rgba(90, 166, 242, 0.56) !important;
      background: rgba(90, 166, 242, 0.07) !important;
    }
    .cut #cutEd {
      min-height: 76px !important;
      outline: none !important;
      resize: vertical !important;
      cursor: text !important;
      background: #0d0e16 !important;
    }
    .cut .aib, .pc .aib {
      display: flex !important;
      gap: 6px !important;
      margin-top: 2px !important;
    }
    .cut .aib .mini-btn, .pc .aib .mini-btn {
      padding: 4px 12px !important;
      border-radius: 4px !important;
      border: 1.5px solid rgba(242, 237, 228, 0.32) !important;
      background: #141622 !important;
      color: #f6f2ea !important;
      box-shadow: 2px 2px 0 rgba(0, 0, 0, 0.5) !important;
      font: 700 11px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      cursor: pointer !important;
    }
    .cut .aib .mini-btn[data-acc], .cut .aib #cutSave, .pc .aib .mini-btn[data-acc] {
      border-color: #f2a65a !important;
      background: #f2a65a !important;
      color: #0b0c12 !important;
    }

    /* 4. Bottom Command / Search Footer Bar ("Your message | [ Send ]" in reference) */
    .ai-win-footer {
      flex: none;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      background: #0f111a;
      border-top: 1.5px solid rgba(242, 237, 228, 0.26);
    }
    .ai-win-footer input {
      flex: 1 1 auto;
      min-width: 0;
      background: transparent;
      border: 0;
      outline: none;
      color: #f6f2ea;
      font: 400 13px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      padding: 4px 2px;
    }
    .ai-win-footer input::placeholder {
      color: rgba(242, 237, 228, 0.38);
    }
    .ai-win-send {
      appearance: none;
      flex: none;
      padding: 7px 16px;
      border-radius: 5px;
      border: 1.5px solid rgba(242, 237, 228, 0.55);
      background: #141622;
      color: #fff6ea;
      box-shadow: 3px 3px 0 rgba(242, 166, 90, 0.35);
      font: 700 12px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      letter-spacing: 0.04em;
      cursor: pointer;
      transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.14s ease, color 0.14s ease;
    }
    .ai-win-send:hover {
      border-color: #f2a65a;
      color: #f2a65a;
      transform: translate(-1px, -1px);
      box-shadow: 4px 4px 0 rgba(242, 166, 90, 0.45);
    }
    .ai-win-send:active {
      transform: translate(1px, 1px);
      box-shadow: 1px 1px 0 rgba(242, 166, 90, 0.35);
    }

    /* ── Publication / Page View inside the Retro ASCII Window ── */
    .print {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      padding: 26px 28px 48px !important;
      margin: 0 !important;
      background: transparent !important;
      border: 0 !important;
      box-shadow: none !important;
    }
    .print .ph {
      max-width: 640px;
      margin: 0 auto 24px !important;
      padding-bottom: 16px !important;
      border-bottom: 1.5px dashed rgba(242, 237, 228, 0.24) !important;
      text-align: left !important;
    }
    .print .ph h2 {
      font-family: var(--f-display, "Imbue", Georgia, serif) !important;
      font-size: clamp(32px, 4vw, 48px) !important;
      color: #fff6ea !important;
      margin: 0 0 6px !important;
    }
    .print .ph .smeta {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 11px !important;
      color: #f2a65a !important;
    }
    .print .pgrid {
      max-width: 640px;
      margin: 0 auto !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 14px !important;
    }
    .print .pi {
      padding: 18px 20px !important;
      border-radius: 6px !important;
      background: #121420 !important;
      border: 1.5px solid rgba(242, 237, 228, 0.3) !important;
      box-shadow: 4px 4px 0 rgba(242, 237, 228, 0.1) !important;
    }
    .print .pc {
      padding: 10px 14px !important;
      border-left: 2px solid #f2a65a !important;
      margin: 2px 0 2px 12px !important;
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

    /* ── Mobile Responsive Drawer (<= 760px) ── */
    @media (max-width: 760px) {
      .ai-win {
        border-radius: 10px;
        box-shadow: 4px 4px 0 rgba(0, 0, 0, 0.65);
      }
      .ai-win-toolbar {
        grid-template-columns: 1fr;
      }
      .ai-tb-left, .ai-tb-sep, .ai-win-gutter { display: none !important; }
      .ai-tb-right { padding: 0 10px; gap: 8px; }
      .ai-mob-drawer-btn {
        display: inline-grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border: 1.5px solid rgba(242, 237, 228, 0.34);
        border-radius: 4px;
        background: #141622;
        color: #f2a65a;
        font-size: 13px;
        cursor: pointer;
        flex: none;
      }
      .ai-win-body {
        grid-template-columns: 1fr;
        position: relative;
      }
      .ai-win-side {
        position: absolute;
        inset: 0 auto 0 0;
        width: min(260px, 82%);
        z-index: 20;
        border-right: 1.5px solid rgba(242, 237, 228, 0.36);
        box-shadow: 12px 0 36px rgba(0, 0, 0, 0.78);
        transform: translateX(-105%);
        transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ai-win.mob-side-open .ai-win-side {
        transform: translateX(0);
      }
      .stripwrap { padding: 14px 14px 20px !important; }
      .ai-win-footer { padding: 8px 10px; }
      .ai-win-send { padding: 7px 12px; font-size: 11px; }
    }
  `;

  // Crisp 13x13 pixel icons for window chrome
  const IC = {
    plus: '<svg viewBox="0 0 13 13" width="14" height="14" fill="currentColor" shape-rendering="crispEdges"><path d="M6 2h1v9H6zM2 6h9v1H2z"/></svg>',
    page: '<svg viewBox="0 0 13 13" width="14" height="14" fill="currentColor" shape-rendering="crispEdges"><path d="M2 1h6v1H2zM8 2h1v1H8zM9 3h1v1H9zM2 2h1v10H2zM10 4h1v8h-1zM2 11h9v1H2zM4 5h5v1H4zM4 7h5v1H4zM4 9h3v1H4z"/></svg>',
    share: '<svg viewBox="0 0 13 13" width="14" height="14" fill="currentColor" shape-rendering="crispEdges"><path d="M6 1h1v1H6zM5 2h3v1H5zM4 3h5v1H4zM6 4h1v5H6zM2 7h1v4H2zM10 7h1v4h-1zM2 11h9v1H2z"/></svg>',
    rename: '<svg viewBox="0 0 13 13" width="14" height="14" fill="currentColor" shape-rendering="crispEdges"><path d="M9 1h2v2H9zM8 2h1v2H8zM7 3h1v2H7zM6 4h1v2H6zM5 5h1v2H5zM4 6h1v2H4zM3 7h1v2H3zM2 8h2v2H2zM1 10h2v2H1z"/></svg>',
    folder: '<svg viewBox="0 0 13 13" width="14" height="14" fill="currentColor" shape-rendering="crispEdges"><path d="M1 2h4v1H1zM5 3h7v1H5zM1 3h1v8H1zM11 4h1v7h-1zM1 10h11v1H1z"/></svg>',
    cuts: '<svg viewBox="0 0 13 13" width="14" height="14" fill="currentColor" shape-rendering="crispEdges"><path d="M2 2h9v1H2zM1 3h1v5H1zM11 3h1v5h-1zM4 5h5v1H4zM2 8h2v1H2zM6 8h5v1H6zM3 9h2v1H3zM3 10h1v1H3z"/></svg>',
    star: '<svg viewBox="0 0 13 13" width="13" height="13" fill="currentColor" shape-rendering="crispEdges"><path d="M6 1h1v3H6zM5 4h3v1H5zM2 5h9v1H2zM4 6h5v2H4zM3 8h2v2H3zM8 8h2v2H8z"/></svg>',
  };

  function slugify(str) {
    const clean = String(str || 'trail').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return clean || 'untitled';
  }

  function bootTrailsAsciiWindow() {
    // Ensure any old generative ASCII canvas is removed
    document.getElementById('ai-trails-nano')?.remove();

    let enhancing = false;
    let searchQuery = '';
    let trailsOpen = true;
    let spheresOpen = true;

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

        // Skip if already wrapped for this render cycle
        if (root.querySelector('.ai-win')) return;

        const seqwrap = root.querySelector('.seqwrap');
        const printEl = root.querySelector('.print');
        const shead = root.querySelector('.shead');
        const stripwrap = root.querySelector('.stripwrap');
        const wrapper = seqwrap || printEl?.parentElement;
        if (!wrapper || !shead) return;
        if (isPrint) wrapper.classList.add('ai-print-shell');

        const isPrint = Boolean(printEl);
        const items = [...root.querySelectorAll('.sitem')];
        const cuts = [...root.querySelectorAll('.cut')];
        const nativeChips = [...shead.querySelectorAll('.stabs .chip')];
        const titleEl = shead.querySelector('.stitle') || root.querySelector('.ph h2');
        const trailTitle = (titleEl?.textContent || 'Living Synthesis').trim();
        const trailSlug = slugify(trailTitle);
        const writtenCuts = cuts.filter((c) => !c.classList.contains('empty')).length;
        const spheres = [...shead.querySelectorAll('.ssphere')].map((sp) => ({
          name: sp.textContent.trim(),
          orb: sp.querySelector('.sorb')?.style.getPropertyValue('--orb') || '#f2a65a',
        }));

        // Hide native header visually while keeping its buttons & inline rename inputs alive
        shead.classList.add('ai-native-hidden');

        // Build Retro OS ASCII Window
        const win = document.createElement('div');
        win.className = 'ai-win';

        // 1. Titlebar
        const titlebar = document.createElement('div');
        titlebar.className = 'ai-win-titlebar';
        titlebar.innerHTML = `
          <span class="ai-win-dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="ai-win-name">Afterimage</span>
          <span class="ai-win-meta-top">${isPrint ? 'PAGE VIEW' : 'TRAILS OS'}</span>
        `;

        // 2. Sub-toolbar
        const toolbar = document.createElement('div');
        toolbar.className = 'ai-win-toolbar';
        toolbar.innerHTML = `
          <div class="ai-tb-left">
            <button type="button" class="ai-tb-icon accent" data-act="suggest" title="Suggest a cut">${IC.plus}</button>
            <button type="button" class="ai-tb-icon" data-act="page" title="${isPrint ? 'Back to trails' : 'View as a page'}">${IC.page}</button>
            <button type="button" class="ai-tb-icon" data-act="rename" title="Rename trail">${IC.rename}</button>
            <button type="button" class="ai-tb-icon accent" data-act="share" title="Share trail card">${IC.share}</button>
          </div>
          <div class="ai-tb-sep" aria-hidden="true"></div>
          <div class="ai-tb-right">
            <div style="display:flex;align-items:center;gap:8px;min-width:0">
              <button type="button" class="ai-mob-drawer-btn" aria-label="Toggle trails sidebar">≡</button>
              <span class="ai-tb-channel" title="Click to rename trail"><span class="hash">#</span><span class="ch-name">${trailSlug}</span></span>
            </div>
            <div class="ai-tb-stats">
              <span>Traces: <b>[${isPrint ? root.querySelectorAll('.pi').length : items.length}]</b></span>
              ${isPrint ? '' : `<span>Cuts: <b>[${writtenCuts}]</b></span>`}
              <button type="button" class="ai-tb-icon" data-act="page" title="${isPrint ? 'Back to trails' : 'View as a page'}">${IC.page}</button>
              <button type="button" class="ai-tb-icon accent" data-act="share" title="Share trail">${IC.share}</button>
            </div>
          </div>
        `;

        // 3. Two-pane body
        const body = document.createElement('div');
        body.className = 'ai-win-body';

        // Left ASCII Tree Sidebar
        const side = document.createElement('aside');
        side.className = 'ai-win-side';

        const ws = document.createElement('div');
        ws.className = 'ai-ws-box';
        ws.innerHTML = `<span>MyCosmos</span><span class="ws-arrow">▼</span>`;
        side.appendChild(ws);

        const cutsRow = document.createElement('div');
        cutsRow.className = 'ai-side-row';
        cutsRow.innerHTML = `${IC.cuts}<span>Cuts</span><span class="cnt">[${writtenCuts}/${Math.max(0, items.length - 1)}]</span>`;
        side.appendChild(cutsRow);

        // Trails Tree ("[-] [folder] Trails")
        const treeSec = document.createElement('div');
        treeSec.className = 'ai-tree-sec';
        const treeHead = document.createElement('button');
        treeHead.type = 'button';
        treeHead.className = 'ai-tree-head';
        treeHead.innerHTML = `<span class="pm">${trailsOpen ? '−' : '+'}</span>${IC.folder}<span>Trails</span>`;
        const treeList = document.createElement('div');
        treeList.className = 'ai-tree-list';
        treeList.hidden = !trailsOpen;
        treeHead.addEventListener('click', () => {
          trailsOpen = !trailsOpen;
          treeList.hidden = !trailsOpen;
          treeHead.querySelector('.pm').textContent = trailsOpen ? '−' : '+';
        });

        if (nativeChips.length > 0) {
          nativeChips.forEach((chip) => {
            const isActive = chip.getAttribute('aria-pressed') === 'true';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `ai-tree-item${isActive ? ' active' : ''}`;
            btn.innerHTML = `<span class="t-hash">#</span><span class="t-lbl">${slugify(chip.textContent)}</span>${isActive ? `<span class="t-badge">${isPrint ? root.querySelectorAll('.pi').length : items.length}</span>` : ''}`;
            btn.addEventListener('click', () => {
              win.classList.remove('mob-side-open');
              chip.click();
            });
            treeList.appendChild(btn);
          });
        } else {
          const single = document.createElement('button');
          single.type = 'button';
          single.className = 'ai-tree-item active';
          single.innerHTML = `<span class="t-hash">#</span><span class="t-lbl">${trailSlug}</span><span class="t-badge">${isPrint ? root.querySelectorAll('.pi').length : items.length}</span>`;
          treeList.appendChild(single);
        }
        treeSec.append(treeHead, treeList);
        side.appendChild(treeSec);

        // Spheres Sub-Tree ("[-] [star] Spheres")
        if (spheres.length > 0) {
          const spSec = document.createElement('div');
          spSec.className = 'ai-tree-sec';
          const spHead = document.createElement('button');
          spHead.type = 'button';
          spHead.className = 'ai-tree-head';
          spHead.innerHTML = `<span class="pm">${spheresOpen ? '−' : '+'}</span>${IC.star}<span>Spheres</span>`;
          const spList = document.createElement('div');
          spList.className = 'ai-tree-list';
          spList.hidden = !spheresOpen;
          spHead.addEventListener('click', () => {
            spheresOpen = !spheresOpen;
            spList.hidden = !spheresOpen;
            spHead.querySelector('.pm').textContent = spheresOpen ? '−' : '+';
          });
          spheres.forEach((sp) => {
            const row = document.createElement('div');
            row.className = 'ai-tree-sphere';
            row.innerHTML = `<i class="sorb" style="--orb:${sp.orb}"></i><span>${sp.name}</span>`;
            spList.appendChild(row);
          });
          spSec.append(spHead, spList);
          side.appendChild(spSec);
        }

        // Classic dithered scrollbar gutter
        const gutter = document.createElement('div');
        gutter.className = 'ai-win-gutter';
        gutter.setAttribute('aria-hidden', 'true');
        gutter.innerHTML = '<span>▲</span><span>▼</span>';

        // Right Pane (Thread Feed + Footer)
        const right = document.createElement('div');
        right.className = 'ai-win-right';
        right.appendChild(shead);

        if (isPrint && printEl) {
          right.appendChild(printEl);
        } else if (stripwrap) {
          // Polish each Trace entry & Cut connector for vertical thread reading
          items.forEach((it) => {
            const tnode = it.querySelector('.tnode');
            const chars = (it.querySelector('.trace.mini')?.textContent || '').trim().length;
            if (tnode && !tnode.querySelector('.ai-t-size')) {
              const sz = document.createElement('span');
              sz.className = 'ai-t-size';
              sz.textContent = `${chars} ch`;
              tnode.appendChild(sz);
            }
            // Flip horizontal arrows to vertical arrows in vertical feed
            const mvUp = it.querySelector('[data-mv][data-d="-1"]');
            const mvDn = it.querySelector('[data-mv][data-d="1"]');
            if (mvUp) mvUp.textContent = '↑';
            if (mvDn) mvDn.textContent = '↓';
          });

          cuts.forEach((c, idx) => {
            const addBtn = c.querySelector('.add');
            if (addBtn) {
              addBtn.textContent = `+ Write cut [${String(idx + 1).padStart(2, '0')} → ${String(idx + 2).padStart(2, '0')}]`;
            }
          });

          right.appendChild(stripwrap);
        }

        // Bottom Filter / Suggest Bar ("Your message | [ Send ]" style)
        const footer = document.createElement('div');
        footer.className = 'ai-win-footer';
        footer.innerHTML = `
          <input type="search" id="aiWinFilter" placeholder="Filter traces in #${trailSlug}…" value="${searchQuery.replace(/"/g, '&quot;')}" autocomplete="off" />
          <button type="button" class="ai-win-send" id="aiWinAction">${searchQuery ? 'Clear' : 'Suggest cut'}</button>
        `;
        right.appendChild(footer);

        const filterInp = footer.querySelector('#aiWinFilter');
        const actionBtn = footer.querySelector('#aiWinAction');
        const applyFilter = (qRaw) => {
          searchQuery = String(qRaw || '');
          const q = searchQuery.trim().toLowerCase();
          actionBtn.textContent = q ? 'Clear' : 'Suggest cut';
          items.forEach((it) => {
            const hit = !q || it.textContent.toLowerCase().includes(q);
            it.classList.toggle('ai-filtered-out', !hit);
            const next = it.nextElementSibling;
            if (next && next.classList.contains('cut')) {
              next.classList.toggle('ai-filtered-out', Boolean(q));
            }
          });
        };
        if (searchQuery) applyFilter(searchQuery);
        filterInp.addEventListener('input', () => applyFilter(filterInp.value));
        filterInp.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Escape') { filterInp.value = ''; applyFilter(''); filterInp.blur(); }
        });
        actionBtn.addEventListener('click', () => {
          if (searchQuery.trim()) {
            filterInp.value = '';
            applyFilter('');
            filterInp.focus();
          } else {
            shead.querySelector('#sSuggest')?.click();
          }
        });

        // Wire toolbar actions to real native buttons
        const triggerRename = () => {
          shead.classList.remove('ai-native-hidden');
          shead.classList.add('ai-renaming');
          (shead.querySelector('.stitle') || shead.querySelector('#sRename'))?.click();
        };
        toolbar.querySelectorAll('[data-act]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const act = btn.dataset.act;
            if (act === 'suggest') shead.querySelector('#sSuggest')?.click();
            else if (act === 'page') shead.querySelector('#sView')?.click();
            else if (act === 'rename') triggerRename();
            else if (act === 'share') (shead.querySelector('#sShare') || document.getElementById('ai-header-share'))?.click();
          });
        });
        toolbar.querySelector('.ai-tb-channel')?.addEventListener('click', triggerRename);
        toolbar.querySelector('.ai-mob-drawer-btn')?.addEventListener('click', () => {
          win.classList.toggle('mob-side-open');
        });

        body.append(side, gutter, right);
        win.append(titlebar, toolbar, body);
        wrapper.replaceChildren(win);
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

    if (!attach()) {
      const retry = setInterval(() => {
        if (attach()) clearInterval(retry);
      }, 120);
    }
    new MutationObserver(attach).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootTrailsAsciiWindow);
  else bootTrailsAsciiWindow();
})();
