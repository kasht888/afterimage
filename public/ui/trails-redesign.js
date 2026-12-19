// Afterimage Trails — From-Scratch Darkroom Montage Studio & Self-Reformatting Nano-Mech ASCII Engine
// Preserves 100% of Trails functionality (saved trails, directional pair cuts, AI cut suggestions,
// drag/button reorder, inline rename, quick search, Share holo-card, and View as a page monograph).
(() => {
  const STYLE_ID = 'ai-trails-studio-style';

  const STUDIO_CSS = `
    #sAdd, #sAdd2, #sRename, #sSearch, .endcap, .sabout .sdesc, .sabout .ssep,
    .aglow, .sglow, .trace .aglow, .sitem .aglow {
      display: none !important;
      opacity: 0 !important;
      visibility: hidden !important;
    }

    *, :host {
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      box-sizing: border-box;
    }
    *::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }

    /* ── Master Workspace Shell ── */
    .seqwrap {
      -webkit-mask-image: none !important;
      mask-image: none !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 12px !important;
      height: 100% !important;
      max-height: 100% !important;
      min-height: 0 !important;
      padding: 0 4px !important;
    }

    /* ── Zone 1: Architectural Command Masthead ── */
    .shead {
      display: grid !important;
      grid-template-columns: minmax(0, 1fr) auto !important;
      align-items: end !important;
      gap: 10px 24px !important;
      padding: 4px 6px 14px !important;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
      position: relative !important;
      flex: none !important;
      text-align: left !important;
    }
    .shead > div:first-child {
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 6px !important;
      min-width: 0 !important;
    }

    /* Saved Trails Switcher Ribbon */
    .stabs {
      display: flex !important;
      flex-wrap: nowrap !important;
      align-items: center !important;
      gap: 7px !important;
      max-width: 100% !important;
      overflow-x: auto !important;
      padding: 2px 2px 6px !important;
      margin: 0 !important;
    }
    .stabs .chip {
      flex: none !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 7px !important;
      padding: 6px 13px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      background: rgba(12, 13, 20, 0.68) !important;
      color: rgba(232, 228, 220, 0.62) !important;
      font: 400 12px/1.1 var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      letter-spacing: 0.02em !important;
      cursor: pointer !important;
      -webkit-backdrop-filter: blur(14px) !important;
      backdrop-filter: blur(14px) !important;
      transition: color 0.18s ease, border-color 0.2s ease, background 0.2s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease !important;
    }
    .stabs .chip::before {
      content: "";
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.32);
      flex: none;
      transition: background 0.2s ease, box-shadow 0.2s ease;
    }
    .stabs .chip:hover {
      color: #fff6ea !important;
      border-color: rgba(255, 255, 255, 0.22) !important;
      background: rgba(22, 24, 35, 0.82) !important;
      transform: translateY(-1px) !important;
    }
    .stabs .chip[aria-pressed="true"] {
      color: #fff6ea !important;
      border-color: rgba(242, 166, 90, 0.5) !important;
      background: linear-gradient(135deg, rgba(242, 166, 90, 0.22) 0%, rgba(16, 18, 28, 0.88) 58%, rgba(90, 166, 242, 0.16) 100%) !important;
      box-shadow: inset 0 1px 0 rgba(255, 240, 220, 0.22), 0 0 18px rgba(242, 166, 90, 0.18) !important;
    }
    .stabs .chip[aria-pressed="true"]::before {
      background: #f2a65a;
      box-shadow: 0 0 8px rgba(242, 166, 90, 0.95);
    }

    /* Editorial Display Title */
    .stitle, .ph h2 {
      cursor: text;
      font-family: var(--f-display, "Imbue", Georgia, serif) !important;
      font-weight: 260 !important;
      font-size: clamp(32px, 4.2vw, 52px) !important;
      line-height: 0.94 !important;
      letter-spacing: -0.015em !important;
      background: linear-gradient(180deg, #ffffff 0%, #f3ece1 58%, rgba(242, 166, 90, 0.86) 100%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent !important;
      margin: 0 !important;
      transition: opacity 0.2s ease;
    }
    .stitle:hover, .ph h2:hover { opacity: 0.86; }
    #sTitleIn {
      font: inherit;
      color: #fff6ea;
      background: rgba(14, 15, 24, 0.88);
      border: 1px solid rgba(242, 166, 90, 0.58);
      border-radius: 12px;
      padding: 4px 12px;
      width: min(440px, 76vw);
      outline: none;
    }

    /* Live Nano-Mech Telemetry Strip + Constellation Orbs */
    .ai-t-subrow {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 10px;
      margin-top: 2px;
    }
    .ai-nano-hud {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10.5px;
      letter-spacing: 0.11em;
      text-transform: uppercase;
      color: rgba(242, 166, 90, 0.86);
      padding: 5px 10px;
      border-radius: 8px;
      background: rgba(10, 11, 18, 0.78);
      border: 1px solid rgba(242, 166, 90, 0.26);
      cursor: pointer;
      transition: border-color 0.18s ease, background 0.18s ease, transform 0.16s ease;
    }
    .ai-nano-hud:hover {
      border-color: rgba(242, 166, 90, 0.56);
      background: rgba(242, 166, 90, 0.12);
      transform: translateY(-1px);
    }
    .ai-nano-hud .nano-glyphs {
      color: rgba(90, 166, 242, 0.92);
      letter-spacing: 0.06em;
    }
    .ai-nano-hud .nano-counts {
      color: rgba(232, 228, 220, 0.56);
      border-left: 1px solid rgba(255, 255, 255, 0.12);
      padding-left: 9px;
    }
    .smeta {
      display: none !important;
    }
    .sabout {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin: 0;
    }
    .sspheres {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 7px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: rgba(238, 234, 226, 0.78);
    }
    .ssphere {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 9px 4px 7px;
      border-radius: 999px;
      background: rgba(14, 15, 23, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .sorb, .torb {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #fff 0%, var(--orb, #f2a65a) 55%, transparent 100%);
      box-shadow: 0 0 10px var(--orb, #f2a65a);
      flex: none;
    }

    /* Right-Hand Action Cluster (Search + Glass Pill Controls) */
    .ai-t-right {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
    }
    .ssearch-bar {
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      width: min(296px, 100%) !important;
      padding: 7px 13px !important;
      margin: 0 !important;
      border-radius: 999px !important;
      background: rgba(12, 13, 20, 0.74) !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09) !important;
      -webkit-backdrop-filter: blur(16px) !important;
      backdrop-filter: blur(16px) !important;
      transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease !important;
    }
    .ssearch-bar:focus-within {
      border-color: rgba(242, 166, 90, 0.54) !important;
      background: rgba(16, 18, 28, 0.9) !important;
      box-shadow: 0 0 0 3px rgba(242, 166, 90, 0.11) !important;
    }
    .ssearch-bar svg {
      width: 13.5px;
      height: 13.5px;
      flex: none;
      color: rgba(226, 224, 235, 0.5);
    }
    #sQuickSearch {
      width: 100%;
      border: 0;
      background: transparent;
      color: #f6f3ee;
      font: 400 13px/1.2 var(--f-ui, system-ui, sans-serif);
      outline: none;
    }
    #sQuickSearch::placeholder { color: rgba(226, 224, 235, 0.38); }
    .sbtns {
      display: flex !important;
      flex-wrap: wrap !important;
      align-items: center !important;
      justify-content: flex-end !important;
      gap: 8px !important;
      margin: 0 !important;
      width: auto !important;
    }
    .sbtns button, .sbtns .act {
      padding: 7px 14px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.13) !important;
      background: linear-gradient(165deg, rgba(255, 255, 255, 0.08) 0%, rgba(14, 15, 24, 0.74) 100%) !important;
      color: rgba(240, 236, 228, 0.86) !important;
      font: 400 12.5px/1.1 var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
      text-decoration: none !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 6px 16px rgba(0, 0, 0, 0.32) !important;
      -webkit-backdrop-filter: blur(16px) !important;
      backdrop-filter: blur(16px) !important;
      cursor: pointer !important;
      transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1) !important;
    }
    .sbtns button.primary, .sbtns #sView {
      border-color: rgba(242, 166, 90, 0.36) !important;
      background: linear-gradient(135deg, rgba(242, 166, 90, 0.18) 0%, rgba(16, 17, 27, 0.82) 55%, rgba(90, 166, 242, 0.16) 100%) !important;
      color: #fff6ea !important;
    }
    .sbtns button:hover, .sbtns .act:hover {
      color: #fff !important;
      border-color: rgba(242, 166, 90, 0.56) !important;
      background: linear-gradient(135deg, rgba(242, 166, 90, 0.24) 0%, rgba(20, 22, 34, 0.86) 60%, rgba(90, 166, 242, 0.18) 100%) !important;
      transform: translateY(-1px) !important;
    }
    .sbtns button:active, .sbtns .act:active { transform: scale(0.96) !important; }

    /* ── Zone 2: Live Interactive Nano-Mech ASCII Montage Scrubber ── */
    .ai-t-scrubber {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 14px;
      border-radius: 14px;
      background: linear-gradient(165deg, rgba(16, 17, 26, 0.78) 0%, rgba(9, 10, 16, 0.88) 100%);
      border: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 10px 28px rgba(0, 0, 0, 0.38);
      -webkit-backdrop-filter: blur(18px);
      backdrop-filter: blur(18px);
    }
    .ai-t-scrub-track {
      display: flex;
      align-items: center;
      gap: 2px;
      overflow-x: auto;
      min-width: 0;
      flex: 1 1 auto;
      padding: 2px 0;
    }
    .ai-scrub-node {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid transparent;
      background: transparent;
      color: rgba(232, 228, 220, 0.56);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10.5px;
      letter-spacing: 0.06em;
      cursor: pointer;
      transition: color 0.16s ease, background 0.18s ease, border-color 0.18s ease, transform 0.16s ease;
    }
    .ai-scrub-node:hover {
      color: #fff6ea;
      background: rgba(255, 255, 255, 0.07);
    }
    .ai-scrub-node.active {
      color: #fff6ea;
      background: rgba(242, 166, 90, 0.14);
      border-color: rgba(242, 166, 90, 0.38);
    }
    .ai-scrub-node i {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--orb, #f2a65a);
      box-shadow: 0 0 9px var(--orb, #f2a65a);
      flex: none;
    }
    .ai-scrub-node .sn-txt {
      max-width: 92px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--f-ui, "Familjen Grotesk", system-ui, sans-serif);
      font-size: 11.5px;
      letter-spacing: 0.01em;
    }
    .ai-scrub-cut {
      flex: none;
      border: 0;
      background: transparent;
      padding: 3px 5px;
      border-radius: 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10.5px;
      letter-spacing: 0.04em;
      color: rgba(232, 228, 220, 0.28);
      cursor: pointer;
      transition: color 0.18s ease, background 0.18s ease, text-shadow 0.18s ease;
    }
    .ai-scrub-cut:hover {
      background: rgba(255, 255, 255, 0.07);
      color: #fff;
    }
    .ai-scrub-cut.written {
      color: rgba(242, 166, 90, 0.92);
      text-shadow: 0 0 10px rgba(242, 166, 90, 0.65);
    }
    .ai-scrub-cut.ai {
      color: rgba(90, 166, 242, 0.92);
      text-shadow: 0 0 10px rgba(90, 166, 242, 0.65);
    }
    .ai-t-scrub-nav {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      flex: none;
    }
    .ai-t-scrub-nav button {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: rgba(240, 236, 228, 0.78);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      display: grid;
      place-items: center;
      cursor: pointer;
      transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
    }
    .ai-t-scrub-nav button:hover {
      border-color: rgba(242, 166, 90, 0.48);
      background: rgba(242, 166, 90, 0.14);
      color: #fff;
    }

    /* ── Zone 3: Sculptural Darkroom Montage Stage ── */
    .stripwrap {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-x: auto !important;
      overflow-y: hidden !important;
      display: flex !important;
      align-items: center !important;
      scroll-snap-type: x proximity;
      -webkit-mask-image: linear-gradient(to right, transparent 0, #000 18px, #000 calc(100% - 56px), transparent 100%) !important;
      mask-image: linear-gradient(to right, transparent 0, #000 18px, #000 calc(100% - 56px), transparent 100%) !important;
      position: relative;
    }
    .strip {
      display: flex !important;
      align-items: stretch !important;
      gap: 0 !important;
      margin: 0 !important;
      padding: 26px 56px 26px 14px !important;
      min-height: auto !important;
      counter-reset: frame;
      position: relative;
    }
    .strip::before {
      content: "╠══[::FRAME_SEQ::]══╬══[::NANO_CONDUIT::]══╬══[::CUT_SYNTH::]══╬══[::OPTIC_GRID::]══╬══[::FRAME_SEQ::]══╬══[::NANO_CONDUIT::]══╣";
      position: absolute;
      left: 14px;
      right: 56px;
      top: 4px;
      height: 14px;
      overflow: hidden;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9px;
      letter-spacing: 0.15em;
      color: rgba(242, 166, 90, 0.30);
      pointer-events: none;
      user-select: none;
    }

    .sitem.ai-filtered-out,
    .cut.ai-filtered-out {
      display: none !important;
    }

    /* Darkroom Glass Specimen Plate */
    .sitem {
      counter-increment: frame;
      scroll-snap-align: center;
      width: min(352px, 84vw) !important;
      min-height: 332px !important;
      max-height: min(440px, 56vh) !important;
      padding: 20px 22px 16px !important;
      border-radius: 18px !important;
      background:
        radial-gradient(ellipse 80% 50% at 14% 0%, rgba(242, 166, 90, 0.085) 0%, transparent 64%),
        radial-gradient(ellipse 75% 50% at 90% 100%, rgba(90, 166, 242, 0.085) 0%, transparent 64%),
        linear-gradient(168deg, rgba(16, 17, 25, 0.84) 0%, rgba(8, 9, 14, 0.92) 100%) !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.14),
        0 20px 46px rgba(0, 0, 0, 0.56) !important;
      -webkit-backdrop-filter: blur(18px) saturate(140%) !important;
      backdrop-filter: blur(18px) saturate(140%) !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      gap: 14px !important;
      overflow: hidden !important;
      position: relative !important;
      transition:
        transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
        border-color 0.24s ease,
        box-shadow 0.3s ease,
        opacity 0.2s ease !important;
    }
    .sitem:hover {
      transform: translateY(-6px) !important;
      border-color: rgba(242, 166, 90, 0.44) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 240, 220, 0.24),
        0 28px 60px rgba(0, 0, 0, 0.68),
        0 0 32px rgba(242, 166, 90, 0.13) !important;
    }
    /* Optical Viewfinder ASCII Reticle Corners */
    .ai-reticle {
      position: absolute;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      line-height: 1;
      color: rgba(90, 166, 242, 0.32);
      pointer-events: none;
      user-select: none;
      transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), color 0.22s ease;
      z-index: 3;
    }
    .ai-reticle.tl { top: 7px; left: 9px; }
    .ai-reticle.tr { top: 7px; right: 9px; }
    .ai-reticle.bl { bottom: 7px; left: 9px; }
    .ai-reticle.br { bottom: 7px; right: 9px; }
    .sitem:hover .ai-reticle { color: rgba(242, 166, 90, 0.85); }
    .sitem:hover .ai-reticle.tl { transform: translate(-2px, -2px); }
    .sitem:hover .ai-reticle.tr { transform: translate(2px, -2px); }
    .sitem:hover .ai-reticle.bl { transform: translate(-2px, 2px); }
    .sitem:hover .ai-reticle.br { transform: translate(2px, 2px); }

    .tnode {
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      padding-bottom: 11px !important;
      border-bottom: 1px dashed rgba(255, 255, 255, 0.12) !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 10px !important;
      letter-spacing: 0.11em !important;
      text-transform: uppercase !important;
      color: rgba(235, 232, 242, 0.62) !important;
      position: relative;
      z-index: 2;
    }
    .tnode::before {
      content: "[" counter(frame, decimal-leading-zero) "]";
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      color: rgba(242, 166, 90, 0.92);
      letter-spacing: 0.08em;
      padding: 2px 6px;
      border-radius: 5px;
      background: rgba(242, 166, 90, 0.12);
      border: 1px solid rgba(242, 166, 90, 0.28);
    }
    .tnode .ai-gauge {
      margin-left: auto;
      font-size: 9.5px;
      letter-spacing: 0.08em;
      color: rgba(90, 166, 242, 0.56);
    }
    .sitem .trace.mini {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 10px !important;
      padding: 2px 0 !important;
      margin: 0 !important;
      position: relative;
      z-index: 1;
    }
    .sitem .trace.mini blockquote,
    .sitem .trace.mini .quote,
    .sitem .trace.mini .lit,
    .sitem .trace.mini .say,
    .sitem .trace.mini .body {
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 16px !important;
      line-height: 1.56 !important;
      color: #f5f0e8 !important;
    }
    .sitem .trace.mini .residue,
    .sitem .trace.mini .res {
      border-left: 2px solid rgba(242, 166, 90, 0.45);
      padding-left: 10px;
      color: rgba(235, 230, 222, 0.72) !important;
      font-size: 13px !important;
      line-height: 1.45 !important;
    }
    .sitem .ctrl {
      margin-top: auto !important;
      padding-top: 10px !important;
      border-top: 1px solid rgba(255, 255, 255, 0.08) !important;
      position: relative;
      z-index: 2;
      display: flex !important;
      align-items: center !important;
      gap: 6px !important;
      opacity: 0.62;
      transition: opacity 0.2s ease;
    }
    .sitem:hover .ctrl,
    .sitem:focus-within .ctrl { opacity: 1; }
    .sitem .ctrl button {
      padding: 4px 10px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      background: rgba(255, 255, 255, 0.045) !important;
      color: rgba(238, 234, 226, 0.8) !important;
      font: 400 11.5px/1.1 var(--f-ui, system-ui, sans-serif) !important;
      cursor: pointer !important;
      transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease !important;
    }
    .sitem .ctrl button:hover:not(:disabled) {
      background: rgba(242, 166, 90, 0.16) !important;
      border-color: rgba(242, 166, 90, 0.45) !important;
      color: #fff6ea !important;
    }
    .sitem .ctrl button[data-rm] {
      margin-left: auto !important;
    }

    /* ── Sculptural Nano-Mech ASCII Cut Conduits ── */
    .cut {
      width: 204px !important;
      padding: 0 14px !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 6px !important;
      transition: transform .26s cubic-bezier(0.22, 1, 0.36, 1), width .24s ease;
      will-change: transform;
    }
    .cut.empty {
      width: 78px !important;
      padding: 0 6px !important;
    }
    .cut::before {
      content: attr(data-ascii) !important;
      position: absolute !important;
      left: 0 !important;
      right: 0 !important;
      top: 50% !important;
      bottom: auto !important;
      width: auto !important;
      height: auto !important;
      transform: translateY(-50%) !important;
      background: none !important;
      box-shadow: none !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 10px !important;
      letter-spacing: 0.08em !important;
      text-align: center !important;
      white-space: nowrap !important;
      overflow: hidden !important;
      color: rgba(242, 166, 90, 0.48) !important;
      text-shadow: 0 0 10px rgba(90, 166, 242, 0.38) !important;
      pointer-events: none !important;
    }
    .cut:hover::before {
      color: rgba(242, 166, 90, 0.88) !important;
    }
    .cut .lab {
      position: relative;
      z-index: 2;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 9.5px !important;
      letter-spacing: 0.12em !important;
      text-transform: uppercase !important;
      color: rgba(242, 166, 90, 0.86) !important;
      padding: 3px 8px !important;
      border-radius: 999px !important;
      background: rgba(12, 13, 21, 0.92) !important;
      border: 1px solid rgba(242, 166, 90, 0.3) !important;
    }
    .cut.ai .lab {
      color: rgba(120, 190, 255, 0.92) !important;
      border-color: rgba(90, 166, 242, 0.42) !important;
    }
    .cut .add {
      position: relative !important;
      top: auto !important;
      bottom: auto !important;
      z-index: 2;
      background: radial-gradient(circle at 35% 30%, rgba(36, 38, 54, 0.94), rgba(11, 12, 20, 0.96)) !important;
      border: 1px solid rgba(255, 255, 255, 0.2) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 8px 20px rgba(0, 0, 0, 0.5) !important;
      border-radius: 50% !important;
      width: 34px !important;
      height: 34px !important;
      min-width: 34px !important;
      min-height: 34px !important;
      padding: 0 !important;
      margin: 0 !important;
      font-size: 0 !important;
      color: transparent !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      cursor: pointer !important;
      transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease !important;
    }
    .cut .add:hover {
      transform: scale(1.18) !important;
      border-color: rgba(242, 166, 90, 0.72) !important;
      box-shadow: 0 0 22px rgba(242, 166, 90, 0.48), inset 0 1px 0 rgba(255, 240, 220, 0.32) !important;
    }
    .cut .add::before,
    .cut .add::after {
      content: "";
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(242, 238, 232, 0.88);
      border-radius: 1px;
      pointer-events: none;
    }
    .cut .add::before { width: 11px; height: 1.5px; }
    .cut .add::after { width: 1.5px; height: 11px; }
    .cut .add:hover::before,
    .cut .add:hover::after { background: #ffbe78; }
    .ai-cut-tag {
      position: relative;
      z-index: 2;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 8.5px;
      letter-spacing: 0.1em;
      color: rgba(232, 228, 220, 0.36);
      background: rgba(10, 11, 17, 0.86);
      padding: 2px 6px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      pointer-events: none;
    }

    .cut .note,
    .cut #cutEd {
      position: relative;
      z-index: 2;
      width: 100%;
      background: linear-gradient(165deg, rgba(20, 21, 31, 0.92), rgba(10, 11, 17, 0.96)) !important;
      padding: 12px 13px !important;
      border-radius: 14px !important;
      border: 1px solid rgba(242, 166, 90, 0.32) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 14px 32px rgba(0, 0, 0, 0.56) !important;
      -webkit-backdrop-filter: blur(18px) !important;
      backdrop-filter: blur(18px) !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 13px !important;
      line-height: 1.48 !important;
      color: #f4efe7 !important;
      text-align: left !important;
      cursor: pointer;
    }
    .cut.ai .note {
      border-style: dashed !important;
      border-color: rgba(90, 166, 242, 0.52) !important;
    }
    .cut #cutEd {
      min-height: 86px !important;
      outline: none !important;
      resize: none !important;
      cursor: text !important;
      border-color: rgba(242, 166, 90, 0.62) !important;
    }
    .cut .aib {
      position: relative;
      z-index: 2;
      display: flex !important;
      gap: 6px !important;
      margin-top: 2px !important;
    }
    .cut .aib .mini-btn, .pc .aib .mini-btn {
      padding: 5px 11px !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.14) !important;
      background: rgba(16, 18, 28, 0.88) !important;
      color: rgba(242, 238, 232, 0.86) !important;
      font: 400 11.5px/1.1 var(--f-ui, system-ui, sans-serif) !important;
      cursor: pointer !important;
      transition: border-color 0.18s ease, background 0.18s ease, color 0.18s ease !important;
    }
    .cut .aib .mini-btn[data-acc], .cut .aib #cutSave, .pc .aib .mini-btn[data-acc] {
      border-color: rgba(242, 166, 90, 0.45) !important;
      background: rgba(242, 166, 90, 0.18) !important;
      color: #fff6ea !important;
    }
    .cut .aib .mini-btn:hover, .pc .aib .mini-btn:hover {
      border-color: rgba(242, 166, 90, 0.7) !important;
      color: #fff !important;
    }

    /* Drag-to-reorder affordances */
    .sitem[draggable="true"] { cursor: grab; will-change: transform; }
    .sitem[draggable="true"]:active { cursor: grabbing; }
    .sitem.dragging {
      opacity: 0.24;
      border-style: dashed !important;
      border-color: rgba(242, 166, 90, 0.65) !important;
    }
    .sitem.drop-before::before,
    .sitem.drop-after::after {
      content: "";
      position: absolute;
      top: 12px;
      bottom: 12px;
      width: 2.5px;
      border-radius: 2px;
      background: linear-gradient(180deg, #5AA6F2, #F2A65A);
      box-shadow: 0 0 14px rgba(242, 166, 90, 0.65);
      pointer-events: none;
    }
    .sitem.drop-before::before { left: -10px; }
    .sitem.drop-after::after { right: -10px; }

    /* ── Redesigned Publication / Monograph View (View as a page) ── */
    .print {
      max-width: 760px !important;
      width: 100% !important;
      margin: 8px auto 0 !important;
      padding: 28px 26px 72px !important;
      border-radius: 22px !important;
      background: linear-gradient(170deg, rgba(16, 17, 25, 0.84) 0%, rgba(9, 10, 16, 0.92) 100%) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 24px 60px rgba(0, 0, 0, 0.56) !important;
      -webkit-backdrop-filter: blur(20px) !important;
      backdrop-filter: blur(20px) !important;
      overflow-y: auto !important;
      max-height: calc(100vh - 230px) !important;
    }
    .print .ph {
      text-align: center !important;
      padding-bottom: 22px !important;
      margin-bottom: 28px !important;
      border-bottom: 1px dashed rgba(255, 255, 255, 0.14) !important;
    }
    .print .ph .smeta {
      display: block !important;
      margin-top: 10px !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
      font-size: 11px !important;
      letter-spacing: 0.12em !important;
      color: rgba(242, 166, 90, 0.72) !important;
    }
    .print .pgrid {
      display: flex !important;
      flex-direction: column !important;
      gap: 20px !important;
    }
    .print .pi {
      padding: 22px 24px !important;
      border-radius: 16px !important;
      background: rgba(255, 255, 255, 0.03) !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
    }
    .print .pc {
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      gap: 8px !important;
      padding: 16px 20px !important;
      margin: 4px auto !important;
      max-width: 580px !important;
      text-align: center !important;
      border-left: 0 !important;
      position: relative;
    }
    .print .pc::before {
      content: "═══ ◈ ═══";
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      letter-spacing: 0.2em;
      color: rgba(242, 166, 90, 0.48);
    }
    .print .pc .note {
      background: transparent !important;
      border: 0 !important;
      color: #f4efe7 !important;
      font-family: var(--f-read, "Literata", Georgia, serif) !important;
      font-size: 17px !important;
      line-height: 1.55 !important;
      cursor: pointer;
    }

    @media (max-width: 760px) {
      .shead {
        grid-template-columns: 1fr !important;
        gap: 10px !important;
        padding: 2px 2px 10px !important;
      }
      .ai-t-right {
        align-items: stretch !important;
        width: 100% !important;
      }
      .ssearch-bar { width: 100% !important; }
      .sbtns { justify-content: flex-start !important; }
      .stitle, .ph h2 { font-size: clamp(28px, 7.6vw, 38px) !important; }
      .ai-t-scrubber { padding: 6px 10px; }
      .ai-scrub-node .sn-txt { display: none; }
      .sitem {
        min-height: 274px !important;
        max-height: min(370px, 50vh) !important;
        padding: 16px 18px 14px !important;
      }
      .sitem .ctrl { opacity: 0.92; }
      .print { padding: 18px 16px 48px !important; }
    }
  `;

  // ── 7 Self-Reformatting Nano-Mech ASCII Formations ──
  const RAMP = ' .·:-=+*#%@░▒▓◈';
  const SHAPES = [
    {
      name: 'GYRO_CORE',
      fn: (nx, ny, t) => {
        const r = Math.hypot(nx, ny);
        const a = Math.atan2(ny, nx);
        const ring1 = Math.exp(-Math.pow((r - 0.58 - Math.sin(t * 0.9) * 0.05) * 10, 2));
        const ring2 = Math.exp(-Math.pow((r - 0.32 + Math.cos(t * 1.15) * 0.04) * 12, 2));
        const ring3 = Math.exp(-Math.pow((r - 0.84) * 8, 2)) * 0.55;
        const spokes = Math.pow(Math.max(0, Math.cos(a * 6 + t * 0.65)), 10) * (r < 0.78 ? 0.85 : 0);
        const core = Math.exp(-r * r * 20) * (0.7 + 0.3 * Math.sin(t * 2.4));
        return Math.min(1, ring1 * 0.9 + ring2 * 0.85 + ring3 + spokes * 0.75 + core);
      },
    },
    {
      name: 'NANO_HEX',
      fn: (nx, ny, t) => {
        const sx = nx * 4.4 + Math.sin(t * 0.35) * 0.55;
        const sy = ny * 4.4 + Math.cos(t * 0.28) * 0.55;
        const qx = Math.abs(((sx % 1) + 1) % 1 - 0.5);
        const qy = Math.abs(((sy % 1) + 1) % 1 - 0.5);
        const hex = Math.max(qx * 0.866 + qy * 0.5, qy);
        const edge = Math.exp(-Math.pow((hex - 0.38) * 15, 2));
        const wave = 0.45 + 0.55 * Math.sin(Math.hypot(nx, ny) * 6.5 - t * 2.1);
        return Math.min(1, edge * wave);
      },
    },
    {
      name: 'HELIX_SWARM',
      fn: (nx, ny, t) => {
        const y1 = Math.sin(nx * 4.6 + t * 1.35) * 0.38;
        const y2 = Math.sin(nx * 4.6 + t * 1.35 + Math.PI) * 0.38;
        const s1 = Math.exp(-Math.pow((ny - y1) * 10.5, 2));
        const s2 = Math.exp(-Math.pow((ny - y2) * 10.5, 2));
        const rung = Math.abs(Math.sin(nx * 13.8 + t * 1.35)) > 0.91 && Math.abs(ny) < Math.abs(y1) + 0.05 ? 0.7 : 0;
        return Math.min(1, s1 * 0.95 + s2 * 0.9 + rung);
      },
    },
    {
      name: 'IRIS_APERTURE',
      fn: (nx, ny, t) => {
        const rot = t * 0.44;
        const rx = nx * Math.cos(rot) - ny * Math.sin(rot);
        const ry = nx * Math.sin(rot) + ny * Math.cos(rot);
        const d = Math.abs(rx) + Math.abs(ry);
        const pulse = 0.54 + Math.sin(t * 1.15) * 0.14;
        const b1 = Math.exp(-Math.pow((d - pulse) * 11, 2));
        const b2 = Math.exp(-Math.pow((d - pulse * 0.5) * 13, 2));
        const b3 = Math.exp(-Math.pow((d - pulse * 1.46) * 9, 2)) * 0.72;
        return Math.min(1, b1 + b2 * 0.85 + b3);
      },
    },
    {
      name: 'MECH_LATTICE',
      fn: (nx, ny, t) => {
        const gx = Math.abs(Math.sin(nx * 5.2 + t * 0.55));
        const gy = Math.abs(Math.sin(ny * 5.2 - t * 0.45));
        const grid = Math.pow(gx, 14) + Math.pow(gy, 14);
        const node = Math.pow(gx * gy, 6) * (0.7 + 0.3 * Math.sin(t * 2.6 + nx * 3 + ny * 3));
        const sweep = Math.exp(-Math.pow((nx + ny - Math.sin(t * 0.72) * 1.15) * 5.2, 2)) * 0.6;
        return Math.min(1, grid * 0.65 + node * 1.1 + sweep);
      },
    },
    {
      name: 'ORBIT_ARRAY',
      fn: (nx, ny, t) => {
        let v = 0;
        for (let k = 0; k < 3; k++) {
          const ang = k * 1.047 + t * (0.28 + k * 0.08);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const ux = nx * ca - ny * sa;
          const uy = (nx * sa + ny * ca) * 2.4;
          const r = Math.hypot(ux, uy);
          v += Math.exp(-Math.pow((r - 0.68) * 11, 2)) * 0.65;
          const px = Math.cos(t * (1.2 + k * 0.4) + k * 2) * 0.68;
          const py = Math.sin(t * (1.2 + k * 0.4) + k * 2) * 0.68;
          v += Math.exp(-((ux - px) ** 2 + (uy - py) ** 2) * 42) * 0.95;
        }
        return Math.min(1, v);
      },
    },
    {
      name: 'QUANTUM_WEAVE',
      fn: (nx, ny, t) => {
        const w1 = Math.sin(nx * 7.5 + ny * 3.2 + t * 1.1);
        const w2 = Math.sin(nx * 3.4 - ny * 7.2 - t * 0.9);
        const w3 = Math.cos(Math.hypot(nx, ny) * 8.5 - t * 1.5);
        const m = (w1 * w2 + w3) * 0.5;
        return m > 0.32 ? Math.min(1, (m - 0.32) * 1.55) : 0;
      },
    },
  ];

  // Shared live state between Nano-Mech canvas & Trails Shadow DOM studio
  const state = {
    shapeOffset: 0,
    activeShapeName: SHAPES[0].name,
    hoverRect: null,
    hoverColor: '#f2a65a',
    conduitTick: 0,
  };

  function bootTrailsNanoCanvas() {
    let canvas = document.getElementById('ai-trails-nano');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'ai-trails-nano';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.prepend(canvas);
    }
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1, cols = 0, rows = 0;
    const CELL_X = 13, CELL_Y = 18;
    let mx = -9999, my = -9999;
    let scrollPhase = 0;
    let running = false, rafId = 0, lastFrame = 0;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      cols = Math.ceil(W / CELL_X) + 1;
      rows = Math.ceil(H / CELL_Y) + 1;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    window.addEventListener('pointerleave', () => { mx = -9999; my = -9999; }, { passive: true });

    const CONDUIT_FRAMES = [
      '═·:+=◈=+·:══·:+=◈=+·:═',
      '·:+=◈=+·:══·:+=◈=+·:══',
      ':+=◈=+·:══·:+=◈=+·:══·',
      '+=◈=+·:══·:+=◈=+·:══·:',
      '=◈=+·:══·:+=◈=+·:══·:+',
      '◈=+·:══·:+=◈=+·:══·:+=',
    ];

    const syncHudAndConduits = (shapeName, t) => {
      const root = document.getElementById('trails')?.shadowRoot;
      if (!root) return;
      const lbl = root.querySelector('.ai-nano-hud .nano-label');
      if (lbl && lbl.textContent !== `◈ NANO::${shapeName}`) {
        lbl.textContent = `◈ NANO::${shapeName}`;
      }
      const g = root.querySelector('.ai-nano-hud .nano-glyphs');
      if (g) {
        const bars = '░▒▓◈▓▒░';
        const shift = Math.floor(t * 4.5) % bars.length;
        g.textContent = bars.slice(shift) + bars.slice(0, shift);
      }
      // Subtle animated ASCII flow along Cut conduits (~6Hz)
      const ct = Math.floor(t * 6);
      if (ct !== state.conduitTick) {
        state.conduitTick = ct;
        const pattern = CONDUIT_FRAMES[ct % CONDUIT_FRAMES.length];
        root.querySelectorAll('.cut').forEach((c) => {
          c.setAttribute('data-ascii', pattern);
        });
      }
    };

    const draw = (now) => {
      if (!running) { rafId = 0; return; }
      rafId = requestAnimationFrame(draw);
      if (document.hidden || now - lastFrame < 56) return;
      lastFrame = now;

      const t = now * 0.001;
      const cycle = t / 5.4 + state.shapeOffset;
      const idxA = ((Math.floor(cycle) % SHAPES.length) + SHAPES.length) % SHAPES.length;
      const idxB = (idxA + 1) % SHAPES.length;
      const frac = cycle - Math.floor(cycle);
      // Hold formation for 60% of cycle, then sweep a travelling nano-wavefront across the grid
      const waveProg = frac > 0.60 ? (frac - 0.60) / 0.40 : 0;

      const stripWrap = document.getElementById('trails')?.shadowRoot?.querySelector('.stripwrap');
      if (stripWrap) scrollPhase += ((stripWrap.scrollLeft * 0.0016) - scrollPhase) * 0.14;

      const activeName = waveProg > 0.5 ? SHAPES[idxB].name : SHAPES[idxA].name;
      state.activeShapeName = activeName;
      syncHudAndConduits(activeName, t);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const aspect = W / Math.max(1, H);
      const sA = SHAPES[idxA].fn;
      const sB = SHAPES[idxB].fn;
      const hr = state.hoverRect;

      for (let r = 0; r < rows; r++) {
        const py = r * CELL_Y + CELL_Y * 0.5;
        const ny = (py / H) * 2 - 1;
        for (let c = 0; c < cols; c++) {
          const px = c * CELL_X + CELL_X * 0.5;
          const nx = ((px / W) * 2 - 1) * Math.min(1.65, aspect) + scrollPhase * 0.32;

          // Travelling diagonal nano-wavefront reassembly
          let localMix = 0;
          let waveSpark = 0;
          if (waveProg > 0) {
            const diag = (c / Math.max(1, cols) + r / Math.max(1, rows)) * 0.5;
            const dWave = (waveProg * 1.45 - 0.22) - diag;
            localMix = Math.max(0, Math.min(1, (dWave + 0.18) / 0.36));
            localMix = localMix * localMix * (3 - 2 * localMix);
            waveSpark = Math.exp(-Math.pow(dWave * 9.5, 2)) * 0.55;
          }

          const jitter = Math.sin(r * 13.1 + c * 29.7 + t * 11) * localMix * (1 - localMix) * 0.36;
          const vA = sA(nx + jitter, ny - jitter, t);
          const vB = sB(nx - jitter, ny + jitter, t);
          let v = vA * (1 - localMix) + vB * localMix + waveSpark;

          // Magnetic halo around currently hovered Trace card or Cut
          let halo = 0;
          if (hr) {
            const dx = Math.max(hr.left - px, 0, px - hr.right);
            const dy = Math.max(hr.top - py, 0, py - hr.bottom);
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < 56) halo = Math.pow(1 - dist / 56, 2) * 0.72;
          }

          // Cursor nano-swarm ripple
          const md = Math.hypot(px - mx, py - my);
          const hoverBoost = md < 145 ? Math.pow(1 - md / 145, 2) * 0.82 : 0;
          v = Math.min(1, v + hoverBoost + halo);

          if (v < 0.14) continue;
          const gi = Math.min(RAMP.length - 1, Math.floor(v * (RAMP.length - 1)));
          const ch = RAMP[gi];
          if (ch === ' ') continue;

          const warm = Math.min(1, Math.max(0, 0.5 + 0.5 * Math.sin(nx * 2.0 - ny * 1.5 + t * 0.6) + halo * 0.5 + waveSpark * 0.4));
          const cr = Math.round(90 + (242 - 90) * warm);
          const cg = 166;
          const cb = Math.round(242 + (90 - 242) * warm);
          const alpha = Math.min(0.76, (v - 0.1) * 0.48 + hoverBoost * 0.42 + halo * 0.36 + waveSpark * 0.35);

          ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(2)})`;
          ctx.fillText(ch, px, py);
        }
      }
    };

    const syncRunning = () => {
      const want = document.body.dataset.view === 'trails';
      if (want && !running) {
        running = true;
        lastFrame = 0;
        rafId = requestAnimationFrame(draw);
      } else if (!want && running) {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
        state.hoverRect = null;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
      }
    };

    syncRunning();
    new MutationObserver(syncRunning).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  function bootTrailsStudio() {
    let enhancing = false;

    const enhance = () => {
      if (enhancing) return;
      const host = document.getElementById('trails');
      const root = host?.shadowRoot;
      if (!root) return;

      enhancing = true;
      try {
        // 1. Inject / refresh studio stylesheet
        let st = root.getElementById(STYLE_ID);
        if (!st) {
          st = document.createElement('style');
          st.id = STYLE_ID;
          st.textContent = STUDIO_CSS;
          root.appendChild(st);
        }

        const shead = root.querySelector('.shead');
        const seqwrap = root.querySelector('.seqwrap');
        const stripwrap = root.querySelector('.stripwrap');
        const items = [...root.querySelectorAll('.sitem')];
        const cuts = [...root.querySelectorAll('.cut')];

        // 2. Group Search Bar + Action Buttons cleanly on the right of .shead
        if (shead) {
          const sbtns = shead.querySelector('.sbtns');
          const ssearch = shead.querySelector('.ssearch-bar');
          if (sbtns && !shead.querySelector('.ai-t-right')) {
            const right = document.createElement('div');
            right.className = 'ai-t-right';
            shead.appendChild(right);
            if (ssearch) right.appendChild(ssearch);
            right.appendChild(sbtns);
          } else if (ssearch && shead.querySelector('.ai-t-right') && !shead.querySelector('.ai-t-right .ssearch-bar')) {
            shead.querySelector('.ai-t-right').prepend(ssearch);
          }

          // Inject interactive Nano-Mech HUD chip + frame/cut counts into left side of masthead
          const leftCol = shead.querySelector(':scope > div:first-child');
          if (leftCol && !leftCol.querySelector('.ai-t-subrow')) {
            const subrow = document.createElement('div');
            subrow.className = 'ai-t-subrow';
            const writtenCuts = cuts.filter((c) => !c.classList.contains('empty')).length;
            const hud = document.createElement('button');
            hud.type = 'button';
            hud.className = 'ai-nano-hud';
            hud.title = 'Click to morph Nano-Mech ASCII formation';
            hud.innerHTML = `<span class="nano-label">◈ NANO::${state.activeShapeName}</span><span class="nano-glyphs">░▒▓◈▓▒░</span><span class="nano-counts">${String(items.length).padStart(2, '0')} FRAMES · ${String(writtenCuts).padStart(2, '0')} CUTS</span>`;
            hud.addEventListener('click', () => {
              state.shapeOffset += 1;
            });
            subrow.appendChild(hud);
            const sabout = leftCol.querySelector('.sabout');
            if (sabout) subrow.appendChild(sabout);
            leftCol.appendChild(subrow);
          }
        }

        // 3. Build Zone 2: Live Interactive Nano-Mech ASCII Montage Scrubber
        if (seqwrap && stripwrap && items.length > 0 && !seqwrap.querySelector('.ai-t-scrubber')) {
          const scrubber = document.createElement('div');
          scrubber.className = 'ai-t-scrubber';
          scrubber.setAttribute('aria-label', 'Trail montage scrubber');

          const track = document.createElement('div');
          track.className = 'ai-t-scrub-track';

          const scrubNodes = [];
          items.forEach((it, idx) => {
            const orb = it.querySelector('.torb')?.style.getPropertyValue('--orb') || '#f2a65a';
            const rawText = (it.querySelector('blockquote, .quote, .lit, .say, .body, p')?.textContent || '').replace(/\s+/g, ' ').trim();
            const shortTxt = rawText.split(/\s+/).slice(0, 3).join(' ') || `Frame ${idx + 1}`;
            const nb = document.createElement('button');
            nb.type = 'button';
            nb.className = `ai-scrub-node${idx === 0 ? ' active' : ''}`;
            nb.innerHTML = `<i style="--orb:${orb}"></i><span>${String(idx + 1).padStart(2, '0')}</span><span class="sn-txt">${shortTxt}</span>`;
            nb.addEventListener('click', () => {
              it.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              scrubNodes.forEach((x, j) => x.classList.toggle('active', j === idx));
            });
            track.appendChild(nb);
            scrubNodes.push(nb);

            if (idx < items.length - 1 && cuts[idx]) {
              const cutEl = cuts[idx];
              const isEmpty = cutEl.classList.contains('empty');
              const isAi = cutEl.classList.contains('ai');
              const cb = document.createElement('button');
              cb.type = 'button';
              cb.className = `ai-scrub-cut${isAi ? ' ai' : !isEmpty ? ' written' : ''}`;
              cb.textContent = isAi ? '═◇═' : !isEmpty ? '═◈═' : '─+─';
              cb.setAttribute('aria-label', isEmpty ? `Add cut between ${idx + 1} and ${idx + 2}` : `Jump to cut ${idx + 1}`);
              cb.addEventListener('click', () => {
                cutEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                if (isEmpty) setTimeout(() => cutEl.querySelector('.add')?.click(), 260);
              });
              track.appendChild(cb);
            }
          });

          const nav = document.createElement('div');
          nav.className = 'ai-t-scrub-nav';
          nav.innerHTML = '<button type="button" data-step="-1" aria-label="Scroll left">←</button><button type="button" data-step="1" aria-label="Scroll right">→</button>';
          nav.querySelectorAll('button').forEach((b) => {
            b.addEventListener('click', () => {
              stripwrap.scrollBy({ left: Number(b.dataset.step) * 380, behavior: 'smooth' });
            });
          });

          scrubber.append(track, nav);
          seqwrap.insertBefore(scrubber, stripwrap);

          // Live scroll sync: highlight whichever frame sits closest to center
          let scrollRaf = 0;
          stripwrap.addEventListener('scroll', () => {
            if (scrollRaf) return;
            scrollRaf = requestAnimationFrame(() => {
              scrollRaf = 0;
              const sr = stripwrap.getBoundingClientRect();
              const mid = sr.left + sr.width * 0.5;
              let bestIdx = 0, bestDist = Infinity;
              items.forEach((it, j) => {
                const r = it.getBoundingClientRect();
                const d = Math.abs((r.left + r.width * 0.5) - mid);
                if (d < bestDist) { bestDist = d; bestIdx = j; }
              });
              scrubNodes.forEach((x, j) => x.classList.toggle('active', j === bestIdx));
            });
          }, { passive: true });
        }

        // 4. Enhance each Trace Plate with Optical Viewfinder ASCII Reticles, Density Gauge & Magnetic Halo
        const GAUGES = ['▓▓▓░', '▓▓░░', '▓▓▓▓', '▓▒░░', '▓▓▒░'];
        items.forEach((it, idx) => {
          if (!it.querySelector('.ai-reticle')) {
            const reticles = [['tl', '┌'], ['tr', '┐'], ['bl', '└'], ['br', '┘']];
            for (const [pos, ch] of reticles) {
              const sp = document.createElement('span');
              sp.className = `ai-reticle ${pos}`;
              sp.setAttribute('aria-hidden', 'true');
              sp.textContent = ch;
              it.appendChild(sp);
            }
            const tnode = it.querySelector('.tnode');
            if (tnode && !tnode.querySelector('.ai-gauge')) {
              const g = document.createElement('span');
              g.className = 'ai-gauge';
              g.textContent = GAUGES[idx % GAUGES.length];
              tnode.appendChild(g);
            }
            it.addEventListener('pointerenter', () => {
              state.hoverRect = it.getBoundingClientRect();
            });
            it.addEventListener('pointerleave', () => {
              state.hoverRect = null;
            });
          }
        });

        // 5. Enhance Cuts with live ASCII conduit seed + directional splice micro-tag
        cuts.forEach((c, idx) => {
          if (!c.hasAttribute('data-ascii')) {
            c.setAttribute('data-ascii', '═·:+=◈=+·:══·:+=◈=+·:═');
          }
          if (c.classList.contains('empty') && !c.querySelector('.ai-cut-tag')) {
            const tag = document.createElement('span');
            tag.className = 'ai-cut-tag';
            tag.textContent = `${String(idx + 1).padStart(2, '0')}→${String(idx + 2).padStart(2, '0')}`;
            c.appendChild(tag);
          }
          if (!c.__aiHalo) {
            c.__aiHalo = true;
            c.addEventListener('pointerenter', () => { state.hoverRect = c.getBoundingClientRect(); });
            c.addEventListener('pointerleave', () => { state.hoverRect = null; });
          }
        });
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

  function boot() {
    bootTrailsNanoCanvas();
    bootTrailsStudio();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
