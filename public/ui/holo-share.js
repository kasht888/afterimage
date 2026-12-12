// Holo Flip Share Badge for Afterimage (faithful vanilla port of Originkit HoloFlipBadge)
// Spring-physics hanging card on curved wire, 3D click-to-flip, hover tilt, holographic foil back,
// live Keep/Trail data, Copy Share Link, and Download PNG card.
(() => {
  const ADV = {
    hover: 65,
    autoPlay: true,
    cycleMs: 6500,
    holdMs: 1800,
    flipStiffness: 60,
    flipDamping: 16,
    swingStiffness: 48,
    swingDamping: 20,
    swingKick: 70,
    idleSway: 25,
    restAngle: 1,
    tiltMax: 12,
    tiltStiffness: 170,
    tiltDamping: 22,
    perspective: 1000,
    sheenOpacity: 45,
    glare: 35,
    lineY: 16,
    lineWidth: 74,
    lineSag: 14,
    stringLength: 48,
    wireColor: '#9A9DA0',
    cardRadius: 14,
    shadowOpacity: 18,
    skyTop: '#0B1230',
    skyBottom: '#2E4A6E',
    textColor: '#1E1B22',
    mutedColor: '#6A6670',
    holoMint: '#CFF1E3',
    holoBlue: '#C6DDF6',
    holoPink: '#EFC6E9',
    holoYellow: '#F1EEC0',
    holoTint: '#D8CBF3',
  };

  const CARD_W = 260;
  const CARD_H = 364;
  const TAU = Math.PI * 2;
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const clip = (s, n) => {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? `${t.slice(0, n - 1)}…` : t;
  };

  // Fixed aurora starfield
  const STARS = (() => {
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    return Array.from({ length: 46 }, () => ({ x: rnd() * 236, y: rnd() * 110, r: 0.3 + rnd() * 0.8, o: 0.3 + rnd() * 0.6 }));
  })();

  // Bayer 4x4 ordered dithering matrix for crisp pixel-art aurora artwork
  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ].map((r) => r.map((v) => v / 16));

  function paintPixelAurora(canvas) {
    const PW = 58, PH = 44;
    canvas.width = PW;
    canvas.height = PH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(PW, PH);
    const d = img.data;

    // 10-stop pixel-art palette: deep night -> indigo -> teal/emerald aurora -> white-hot wisp
    const SKY_PAL = [
      [11, 18, 48],
      [18, 29, 66],
      [28, 46, 88],
      [42, 72, 112],
    ];
    const AUR_PAL = [
      [78, 156, 242],
      [111, 208, 232],
      [111, 242, 194],
      [217, 255, 241],
      [255, 255, 255],
    ];

    const ridge1 = (x) => 33 + Math.round(Math.sin(x * 0.24) * 2.5 + Math.cos(x * 0.51) * 1.5);
    const ridge2 = (x) => 37 + Math.round(Math.cos(x * 0.21 + 1.2) * 2.0 + Math.sin(x * 0.44) * 1.2);

    for (let y = 0; y < PH; y++) {
      for (let x = 0; x < PW; x++) {
        const bVal = BAYER4[y & 3][x & 3];
        const off = (y * PW + x) * 4;

        // 1. Dithered night sky gradient
        const skyT = (y / PH) * (SKY_PAL.length - 1);
        const si = Math.min(SKY_PAL.length - 2, Math.floor(skyT));
        const sc = SKY_PAL[si + ((skyT - si) > bVal ? 1 : 0)];
        let r = sc[0], g = sc[1], b = sc[2];

        // 2. Pixelated aurora ribbon
        const bandY = 14 + Math.sin(x * 0.14) * 4.5 + Math.cos(x * 0.08 + 1) * 2.5;
        const ad = Math.abs(y - bandY);
        if (ad < 8) {
          const av = (1 - ad / 8) * 0.78;
          if (av > bVal * 0.85) {
            const ai = Math.min(AUR_PAL.length - 2, Math.floor(av * 3.2));
            const ac = AUR_PAL[ai];
            r = Math.round(r * 0.35 + ac[0] * 0.65);
            g = Math.round(g * 0.35 + ac[1] * 0.65);
            b = Math.round(b * 0.35 + ac[2] * 0.65);
          }
        }

        // 3. Glowing pixel wisp + comet tail at (38, 18)
        const wd = Math.hypot(x - 38, y - 18);
        if (wd < 11) {
          const wv = Math.pow(1 - wd / 11, 1.35);
          if (wv > bVal * 0.75) {
            const wi = Math.min(AUR_PAL.length - 1, Math.floor(wv * AUR_PAL.length));
            const wc = AUR_PAL[wi];
            r = wc[0]; g = wc[1]; b = wc[2];
          }
        }
        // Pixel comet tail
        if (x >= 18 && x < 38) {
          const ty = 18 + (38 - x) * 0.42 + Math.sin(x * 0.3) * 1.1;
          if (Math.abs(y - ty) < 1.1 && ((x - 18) / 20) > bVal * 0.7) {
            r = 210; g = 250; b = 236;
          }
        }

        // 4. Stepped pixel mountain ridges
        if (y >= ridge1(x)) { r = 22; g = 33; b = 63; }
        if (y >= ridge2(x)) { r = 12; g = 19; b = 40; }

        d[off] = r; d[off + 1] = g; d[off + 2] = b; d[off + 3] = 255;
      }
    }

    // Crisp 1px stars
    for (const s of STARS) {
      const sx = Math.floor((s.x / 236) * PW);
      const sy = Math.floor((s.y / 170) * PH);
      if (sx >= 0 && sx < PW && sy >= 0 && sy < 29) {
        const off = (sy * PW + sx) * 4;
        if (s.o > 0.55) { d[off] = 255; d[off + 1] = 255; d[off + 2] = 255; }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function auroraSvg(quoteText = '') {
    return `
      <canvas class="hfb-px-art" aria-hidden="true"></canvas>
      ${quoteText ? `<div class="hfb-art-quote">“${esc(clip(quoteText, 92))}”</div>` : ''}
    `;
  }

  function setGlyphSvg(size, color) {
    return `<svg viewBox="0 0 9 9" width="${size}" height="${size}" shape-rendering="crispEdges" style="display:block"><path fill="${color}" d="M4 0h1v1H4zM3 1h1v1H3zM5 1h1v1H5zM2 2h1v1H2zM6 2h1v1H6zM1 3h1v1H1zM4 3h1v3H4zM7 3h1v1H7zM0 4h1v1H0zM3 4h3v1H3zM8 4h1v1H8zM1 5h1v1H1zM7 5h1v1H7zM2 6h1v1H2zM6 6h1v1H6zM3 7h1v1H3zM5 7h1v1H5zM4 8h1v1H4z"/></svg>`;
  }

  function emblemSvg(size, color) {
    return `<svg viewBox="0 0 21 21" width="${size}" height="${size}" shape-rendering="crispEdges" style="display:block">
      <path fill="${color}" fill-opacity="0.45" d="M7 0h7v1H7zM4 1h3v1H4zM14 1h3v1h-3zM2 2h2v1H2zM17 2h2v1h-2zM1 4h1v3H1zM19 4h1v3h-1zM0 7h1v7H0zM20 7h1v7h-1zM1 14h1v3H1zM19 14h1v3h-1zM2 18h2v1H2zM17 18h2v1h-2zM4 19h3v1H4zM14 19h3v1h-3zM7 20h7v1H7z"/>
      <path fill="${color}" fill-opacity="0.72" d="M10 3h1v1h-1zM9 4h1v1H9zM11 4h1v1h-1zM8 5h1v1H8zM12 5h1v1h-1zM7 6h1v1H7zM13 6h1v1h-1zM6 7h1v1H6zM14 7h1v1h-1zM5 8h1v1H5zM15 8h1v1h-1zM4 9h1v1H4zM16 9h1v1h-1zM3 10h1v1H3zM17 10h1v1h-1zM4 11h1v1H4zM16 11h1v1h-1zM5 12h1v1H5zM15 12h1v1h-1zM6 13h1v1H6zM14 13h1v1h-1zM7 14h1v1H7zM13 14h1v1h-1zM8 15h1v1H8zM12 15h1v1h-1zM9 16h1v1H9zM11 16h1v1h-1zM10 17h1v1h-1z"/>
      <path fill="${color}" d="M10 6h1v9h-1zM6 10h9v1H6zM9 8h3v5H9zM8 9h5v3H8z"/>
    </svg>`;
  }

  function buildLatticePath(w, h, step) {
    const s = Math.max(4, step) * Math.SQRT2;
    let d = '';
    for (let c = s / 2; c < w + h; c += s) {
      d += `M${c.toFixed(1)} 0 L${(c - h).toFixed(1)} ${h}`;
      d += `M${(w - c).toFixed(1)} 0 L${(w - c + h).toFixed(1)} ${h}`;
    }
    return d;
  }

  function buildShareData(opts = {}) {
    const nowStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toLowerCase();
    const user = window.__AI?.user?.username || 'kasht888';
    const allNodes = Object.keys(window.__AI?.T || {});
    const totalKeeps = allNodes.filter((k) => window.__AI.T[k]?.mine).length || 1;

    if (opts.kind === 'trail') {
      const count = Math.max(1, Number(opts.count || 3));
      const cuts = Math.max(0, Number(opts.cuts || 0));
      return {
        cardName: clip(opts.title || 'afterimage', 22),
        cardType: clip(opts.subtitle || `TRAIL · ${count} TRACES`, 26),
        cardNumber: nowStr,
        illustrator: user,
        rarity: 5,
        quote: opts.quote || opts.subtitle || 'A connected trail of afterimages.',
        flavour: clip(opts.flavour || opts.subtitle || 'Seen only on the coldest nights, where the whole sky burns green.', 110),
        setName: 'trailmaxxing',
        edition: '1st Edition',
        rarityLabel: 'Ultra Rare',
        stats: [
          { label: 'Traces', value: Math.min(100, 35 + count * 12) },
          { label: 'Depth', value: Math.min(100, 58 + cuts * 14) },
          { label: 'Resonance', value: 91 },
        ],
        shareText: `✦ afterimage · ${opts.title || 'Trail'}\n${opts.subtitle || `${count} connected traces`}\n${window.location.href}`,
      };
    }

    const title = opts.title || 'afterimage';
    const form = String(opts.form || 'PASSAGE').toUpperCase();
    const source = opts.source || 'FEELS LIKE AFTERIMAGE';
    const text = opts.text || '';
    const essence = opts.essence || 'Seen only on the coldest nights, where the whole sky burns green.';
    return {
      cardName: 'afterimage',
      cardType: clip(source || form, 26),
      cardNumber: nowStr,
      illustrator: user,
      rarity: 5,
      quote: text || title,
      flavour: clip(essence || title, 110),
      setName: 'trailmaxxing',
      edition: '1st Edition',
      rarityLabel: 'Ultra Rare',
      stats: [
        { label: 'Depth', value: Math.min(98, 72 + (totalKeeps % 24)) },
        { label: 'Clarity', value: 84 },
        { label: 'Spirit', value: 93 },
      ],
      shareText: `✦ afterimage · "${clip(text || title, 120)}"${source ? ` — ${source}` : ''}\n${window.location.href}`,
    };
  }

  function renderCardPng(data) {
    const scale = 3;
    const W = CARD_W * scale;
    const H = CARD_H * scale;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const r = 14 * scale;
    ctx.fillStyle = '#F2F1EC';
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, r);
    ctx.fill();

    // Inner keyline
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.roundRect(6 * scale, 6 * scale, W - 12 * scale, H - 12 * scale, 8 * scale);
    ctx.stroke();

    // Title
    ctx.fillStyle = ADV.textColor;
    ctx.font = `600 ${15 * scale}px Inter, system-ui, sans-serif`;
    ctx.fillText(data.cardName, 16 * scale, 29 * scale);

    // Stars
    ctx.fillStyle = ADV.textColor;
    ctx.font = `${10 * scale}px system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('★'.repeat(data.rarity), W - 16 * scale, 28 * scale);
    ctx.textAlign = 'left';

    // Artwork box
    const ax = 14 * scale, ay = 40 * scale, aw = 232 * scale, ah = 174 * scale;
    const grad = ctx.createLinearGradient(0, ay, 0, ay + ah);
    grad.addColorStop(0, ADV.skyTop);
    grad.addColorStop(1, ADV.skyBottom);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ax, ay, aw, ah, 8 * scale);
    ctx.clip();
    ctx.fillStyle = grad;
    ctx.fillRect(ax, ay, aw, ah);
    // Subtle stars + glow
    const rad = ctx.createRadialGradient(ax + aw * 0.65, ay + ah * 0.42, 2, ax + aw * 0.65, ay + ah * 0.42, aw * 0.28);
    rad.addColorStop(0, 'rgba(255,255,255,0.95)');
    rad.addColorStop(0.35, 'rgba(111,242,194,0.35)');
    rad.addColorStop(1, 'rgba(111,242,194,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(ax, ay, aw, ah);
    // Quote text inside artwork
    ctx.fillStyle = 'rgba(246, 243, 238, 0.94)';
    ctx.font = `italic ${11 * scale}px Georgia, serif`;
    const words = (`“${clip(data.quote, 110)}”`).split(' ');
    let line = '', ly = ay + ah * 0.56;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > aw - 28 * scale) {
        ctx.fillText(line, ax + 14 * scale, ly);
        line = w;
        ly += 15 * scale;
        if (ly > ay + ah - 12 * scale) break;
      } else {
        line = test;
      }
    }
    if (line && ly <= ay + ah - 10 * scale) ctx.fillText(line, ax + 14 * scale, ly);
    ctx.restore();

    // Type pill
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.beginPath();
    ctx.roundRect(14 * scale, 222 * scale, 232 * scale, 22 * scale, 6 * scale);
    ctx.fill();
    ctx.fillStyle = ADV.textColor;
    ctx.font = `600 ${7.5 * scale}px Inter, system-ui, sans-serif`;
    ctx.fillText(data.cardType.toUpperCase(), 22 * scale, 235.5 * scale);

    // Stats
    data.stats.forEach((s, i) => {
      const y = (258 + i * 20) * scale;
      ctx.fillStyle = ADV.mutedColor;
      ctx.font = `600 ${7 * scale}px Inter, system-ui, sans-serif`;
      ctx.fillText(s.label.toUpperCase(), 16 * scale, y + 6 * scale);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.beginPath();
      ctx.roundRect(66 * scale, y + 1 * scale, 150 * scale, 4 * scale, 2 * scale);
      ctx.fill();
      ctx.fillStyle = ADV.textColor;
      ctx.beginPath();
      ctx.roundRect(66 * scale, y + 1 * scale, (150 * s.value / 100) * scale, 4 * scale, 2 * scale);
      ctx.fill();
      ctx.textAlign = 'right';
      ctx.font = `600 ${8.5 * scale}px Inter, system-ui, sans-serif`;
      ctx.fillText(String(s.value), W - 16 * scale, y + 6 * scale);
      ctx.textAlign = 'left';
    });

    // Footer rule & credit
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(16 * scale, 326 * scale, W - 32 * scale, 2 * scale);
    ctx.fillStyle = ADV.textColor;
    ctx.font = `600 ${7 * scale}px Inter, system-ui, sans-serif`;
    ctx.fillText(data.cardNumber.toUpperCase(), 16 * scale, 344 * scale);
    ctx.fillStyle = ADV.mutedColor;
    ctx.textAlign = 'right';
    ctx.fillText(`Illus. ${data.illustrator}`, W - 16 * scale, 344 * scale);

    const a = document.createElement('a');
    a.download = `afterimage-${Date.now()}.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
  }

  let modal = null;
  let rafId = 0;
  let cleanupFns = [];

  function closeShareModal() {
    if (!modal) return;
    modal.dataset.open = 'false';
    modal.setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(rafId);
    rafId = 0;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
  }

  function openHoloShare(opts = {}) {
    closeShareModal();
    const data = buildShareData(opts);

    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-holo-share';
      modal.className = 'hfb-backdrop';
      modal.setAttribute('aria-hidden', 'true');
      document.body.appendChild(modal);
    }

    const holoGrad = `linear-gradient(125deg, ${ADV.holoPink} 0%, ${ADV.holoBlue} 18%, ${ADV.holoMint} 34%, #FFFFFF 48%, ${ADV.holoYellow} 60%, ${ADV.holoTint} 78%, ${ADV.holoPink} 100%)`;
    const glareGrad = `linear-gradient(115deg, rgba(255,255,255,0) 38%, rgba(255,255,255,0.8) 50%, rgba(255,255,255,0) 62%)`;
    const starsHtml = Array.from({ length: 5 }, (_, i) => `<svg viewBox="0 0 7 7" width="9" height="9" shape-rendering="crispEdges" style="display:block"><path fill="${i < data.rarity ? ADV.textColor : 'rgba(0,0,0,0.14)'}" d="M3 0h1v2H3zM0 2h7v1H0zM1 3h5v1H1zM2 4h3v1H2zM1 5h2v1H1zM4 5h2v1H4zM1 6h1v1H1zM5 6h1v1H5z"/></svg>`).join('');
    const statsHtml = data.stats.map((s, i) => `
      <div class="hfb-stat-row" style="top:${258 + i * 20}px">
        <span class="hfb-stat-lab">${esc(s.label)}</span>
        <span class="hfb-stat-track"><span class="hfb-stat-fill" data-fill style="width:${s.value}%"></span></span>
        <span class="hfb-stat-val">${s.value}</span>
      </div>
    `).join('');
    const lattice = buildLatticePath(CARD_W - 12, CARD_H - 12, 12);

    modal.innerHTML = `
      <div class="hfb-stage" id="hfb-stage">
        <button type="button" class="hfb-close" id="hfb-close" aria-label="Close">×</button>
        <svg class="hfb-wire-svg" id="hfb-wire-svg" aria-hidden="true"></svg>
        <div class="hfb-swing" id="hfb-swing">
          <div class="hfb-string" id="hfb-string"></div>
          <div class="hfb-persp" id="hfb-persp">
            <div class="hfb-card" id="hfb-card">
              <!-- FRONT -->
              <div class="hfb-face hfb-front">
                <div class="hfb-keyline"></div>
                <div class="hfb-name">${esc(data.cardName)}</div>
                <div class="hfb-stars">${starsHtml}</div>
                <div class="hfb-art">${auroraSvg(data.quote)}</div>
                <div class="hfb-type-pill">
                  <span>${esc(data.cardType)}</span>
                  ${setGlyphSvg(11, ADV.textColor)}
                </div>
                <div class="hfb-stats" id="hfb-stats">${statsHtml}</div>
                <div class="hfb-rule" style="top:326px"></div>
                <div class="hfb-num">${esc(data.cardNumber)}</div>
                <div class="hfb-illus">Illus. ${esc(data.illustrator)}</div>
                <div class="hfb-sheen" id="hfb-sheen" style="background:${holoGrad};background-size:250% 250%"></div>
                <div class="hfb-glare" id="hfb-glare-f" style="background:${glareGrad};background-size:250% 250%"></div>
              </div>
              <!-- BACK -->
              <div class="hfb-face hfb-back">
                <div class="hfb-holo" id="hfb-holo" style="background:${holoGrad};background-size:250% 250%"></div>
                <div class="hfb-holo-wash"></div>
                <div class="hfb-lattice"><svg width="100%" height="100%" style="display:block"><path d="${lattice}" stroke="rgba(0,0,0,0.07)" stroke-width="1" fill="none"/></svg></div>
                <div class="hfb-keyline"></div>
                <div class="hfb-back-set">${esc(data.setName)}</div>
                <div class="hfb-back-ed">${esc(data.edition)}</div>
                <div class="hfb-emblem">${emblemSvg(108, ADV.textColor)}</div>
                <div class="hfb-rarity-pill">✦ ${esc(data.rarityLabel)} ✦</div>
                <div class="hfb-flavour">“${esc(data.flavour)}”</div>
                <div class="hfb-rule" style="top:306px"></div>
                <div class="hfb-back-num">${esc(data.cardNumber)}</div>
                <div class="hfb-back-cap">Card No.</div>
                <div class="hfb-back-glyph">${setGlyphSvg(24, ADV.textColor)}</div>
                <div class="hfb-glare" id="hfb-glare-b" style="background:${glareGrad};background-size:250% 250%"></div>
              </div>
              <!-- 3D Metal Clip (front + back halves) -->
              <div class="hfb-clip" style="transform:translateZ(0.5px)"><i></i></div>
              <div class="hfb-clip" style="transform:rotateY(180deg) translateZ(0.5px)"><i></i></div>
            </div>
          </div>
        </div>
        <div class="hfb-actions">
          <button type="button" class="hfb-act" id="hfb-copy">Copy share link</button>
          <button type="button" class="hfb-act" id="hfb-png">Download card</button>
          <button type="button" class="hfb-act" id="hfb-flip-btn">Flip</button>
        </div>
        <p class="hfb-hint">Click either side of the card to flip</p>
      </div>
    `;

    modal.dataset.open = 'true';
    modal.setAttribute('aria-hidden', 'false');

    const pxArt = modal.querySelector('.hfb-px-art');
    if (pxArt) paintPixelAurora(pxArt);

    const stage = modal.querySelector('#hfb-stage');
    const wireSvg = modal.querySelector('#hfb-wire-svg');
    const swingEl = modal.querySelector('#hfb-swing');
    const stringEl = modal.querySelector('#hfb-string');
    const perspEl = modal.querySelector('#hfb-persp');
    const cardEl = modal.querySelector('#hfb-card');
    const sheenEl = modal.querySelector('#hfb-sheen');
    const glareF = modal.querySelector('#hfb-glare-f');
    const holoEl = modal.querySelector('#hfb-holo');
    const glareB = modal.querySelector('#hfb-glare-b');
    const statsEl = modal.querySelector('#hfb-stats');
    const closeBtn = modal.querySelector('#hfb-close');
    const copyBtn = modal.querySelector('#hfb-copy');
    const pngBtn = modal.querySelector('#hfb-png');
    const flipBtn = modal.querySelector('#hfb-flip-btn');

    let layout = { cx: 0, beadY: 0, cardOffset: 54, left: 0, top: 0, w: CARD_W, h: CARD_H };

    function updateLayout() {
      const w = stage.clientWidth || window.innerWidth;
      const h = stage.clientHeight || window.innerHeight;
      const cx = w / 2;
      const lineY = Math.max(54, Math.min(110, h * 0.14));
      const sag = ADV.lineSag;
      const beadY = lineY + sag;
      const lineHalf = (w * ADV.lineWidth) / 200;
      const x0 = cx - lineHalf;
      const x1 = cx + lineHalf;
      const scale = Math.min(1.08, Math.max(0.72, Math.min((h - beadY - 170) / (ADV.stringLength + CARD_H), (w * 0.86) / CARD_W)));
      const cardOffset = ADV.stringLength * scale + 6;
      layout = { cx, beadY, cardOffset, scale, left: cx - (CARD_W * scale) / 2, top: beadY + cardOffset, w: CARD_W * scale, h: CARD_H * scale };

      wireSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      wireSvg.innerHTML = `
        <path d="M ${x0} ${lineY} Q ${cx} ${lineY + 2 * sag} ${x1} ${lineY}" stroke="${ADV.wireColor}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <circle cx="${x0}" cy="${lineY}" r="2.6" fill="${ADV.wireColor}"/>
        <circle cx="${x1}" cy="${lineY}" r="2.6" fill="${ADV.wireColor}"/>
        <circle cx="${cx}" cy="${beadY}" r="3.4" fill="${ADV.wireColor}"/>
      `;
      swingEl.style.left = `${cx}px`;
      swingEl.style.top = `${beadY}px`;
      stringEl.style.height = `${cardOffset + 24}px`;
      perspEl.style.top = `${cardOffset}px`;
      perspEl.style.transform = `translateX(-50%) scale(${scale})`;
    }
    updateLayout();

    const st = { flip: 0, flipV: 0, flipT: 0, sw: ADV.restAngle, swV: 0, tx: 0, txV: 0, ty: 0, tyV: 0, over: 0, autoT: 0, idleT: 0, wasAuto: false, wasOver: false, front: true, last: -1 };
    const ptr = { x: -9999, y: -9999, vx: 0, inside: false, down: false, lastMove: -1e9 };

    const inCard = (x, y, pad = 0) => x >= layout.left - pad && x <= layout.left + layout.w + pad && y >= layout.top - pad && y <= layout.top + layout.h + pad;
    const showingBack = () => Math.round(st.flipT / 180) % 2 !== 0;

    function replayStats() {
      statsEl.querySelectorAll('[data-fill]').forEach((f, i) => {
        f.style.transition = 'none';
        f.style.transform = 'scaleX(0)';
        void f.offsetWidth;
        f.style.transition = `transform 900ms cubic-bezier(0.2, 0.8, 0.2, 1) ${120 + i * 90}ms`;
        f.style.transform = 'scaleX(1)';
      });
    }
    setTimeout(replayStats, 60);

    const onMove = (e) => {
      const r = stage.getBoundingClientRect();
      const nx = e.clientX - r.left;
      const ny = e.clientY - r.top;
      ptr.vx = nx - ptr.x;
      ptr.x = nx;
      ptr.y = ny;
      ptr.inside = true;
      ptr.lastMove = performance.now();
    };
    const onDown = (e) => {
      if (e.target.closest('button')) return;
      onMove(e);
      ptr.down = true;
      if (inCard(ptr.x, ptr.y)) {
        const sign = ptr.x >= layout.left + layout.w / 2 ? 1 : -1;
        st.flipT += 180 * sign;
        st.swV += ADV.swingKick * sign;
      } else {
        closeShareModal();
      }
    };
    const onUp = () => { ptr.down = false; };
    const onLeave = () => { ptr.inside = false; ptr.down = false; };
    const onKey = (e) => { if (e.key === 'Escape') closeShareModal(); };

    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('resize', updateLayout);
    window.addEventListener('keydown', onKey);

    closeBtn.addEventListener('click', closeShareModal);
    flipBtn.addEventListener('click', () => { st.flipT += 180; st.swV += ADV.swingKick; });
    pngBtn.addEventListener('click', () => renderCardPng(data));
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(data.shareText);
        copyBtn.textContent = 'Copied ✓';
        setTimeout(() => { copyBtn.textContent = 'Copy share link'; }, 1800);
      } catch {
        copyBtn.textContent = 'Copy failed';
      }
    });

    cleanupFns.push(() => {
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', updateLayout);
      window.removeEventListener('keydown', onKey);
    });

    function tick(now) {
      rafId = requestAnimationFrame(tick);
      let dt = st.last < 0 ? 0 : (now - st.last) / 1000;
      st.last = now;
      dt = Math.min(Math.max(dt, 0), 1 / 20);
      const hov = ADV.hover / 50;
      const ccx = layout.left + layout.w / 2;
      const ccy = layout.top + layout.h / 2;

      st.idleT += dt;
      const overCard = ptr.inside && inCard(ptr.x, ptr.y, layout.w * 0.05);
      const userActive = ptr.inside && (now - ptr.lastMove < 2500 || overCard || ptr.down);
      const auto = !userActive && ADV.autoPlay;

      let overT = 0, u = 0, v = 0;
      if (auto) {
        if (!st.wasAuto) st.autoT = 0;
        const hold = ADV.holdMs / 1000;
        const e1 = 1.4;
        const e2 = e1 + 0.7 + hold;
        const T = Math.max(ADV.cycleMs / 1000, e2 + 1.4);
        let prev = st.autoT;
        st.autoT += dt;
        if (st.autoT >= T) { st.autoT -= T; prev -= T; }
        const cross = (tm) => prev < tm && st.autoT >= tm;
        if (cross(e1) && !showingBack()) { st.swV += ADV.swingKick; st.flipT += 180; }
        if (cross(e2) && showingBack()) { st.swV -= ADV.swingKick; st.flipT -= 180; }
        const s0 = e1 + 0.45, s1 = e2 - 0.05;
        if (st.autoT > s0 && st.autoT < s1) {
          const f = (st.autoT - s0) / (s1 - s0);
          overT = Math.sin(Math.PI * f);
          u = -0.7 + 1.4 * f;
          v = -0.3 + 0.4 * Math.sin(Math.PI * f);
        }
      } else if (userActive && overCard) {
        overT = 1;
        u = Math.max(-1, Math.min(1, (ptr.x - ccx) / (layout.w / 2)));
        v = Math.max(-1, Math.min(1, (ptr.y - ccy) / (layout.h / 2)));
        if (!st.wasOver) {
          const sign = ptr.vx !== 0 ? Math.sign(ptr.vx) : Math.sign(u) || 1;
          st.swV += ADV.swingKick * 0.4 * hov * sign;
        }
      }
      st.wasAuto = auto;
      st.wasOver = overT > 0.5;
      overT *= Math.min(1, hov);

      const idle = ADV.idleSway / 10;
      const t = st.idleT;
      const swayT = ADV.restAngle + idle * (0.65 * Math.sin((t * TAU) / 3.3) + 0.35 * Math.sin((t * TAU) / 5.1 + 1.3));
      const yawI = idle * 1.6 * Math.sin((t * TAU) / 4.3 + 0.7);
      const pitchI = idle * 0.5 * Math.sin((t * TAU) / 3.7 + 2.1);
      const tyT = yawI + u * ADV.tiltMax * hov * overT;
      const txT = pitchI - v * ADV.tiltMax * hov * overT;

      const wrap = Math.round(st.flipT / 360) * 360;
      if (wrap !== 0) { st.flipT -= wrap; st.flip -= wrap; }

      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        st.flipV += (-ADV.flipStiffness * (st.flip - st.flipT) - ADV.flipDamping * st.flipV) * h;
        st.flip += st.flipV * h;
        st.swV += (-ADV.swingStiffness * (st.sw - swayT) - (ADV.swingDamping / 10) * st.swV) * h;
        st.sw += st.swV * h;
        st.txV += (-ADV.tiltStiffness * (st.tx - txT) - ADV.tiltDamping * st.txV) * h;
        st.tx += st.txV * h;
        st.tyV += (-ADV.tiltStiffness * (st.ty - tyT) - ADV.tiltDamping * st.tyV) * h;
        st.ty += st.tyV * h;
      }
      st.over += (overT - st.over) * (1 - Math.exp(-dt * 8));

      const front = Math.cos(((st.flip + st.ty) * Math.PI) / 180) > 0;
      if (front && !st.front) replayStats();
      st.front = front;

      swingEl.style.transform = `rotate(${st.sw.toFixed(3)}deg)`;
      cardEl.style.transform = `rotateX(${st.tx.toFixed(3)}deg) rotateY(${(st.flip + st.ty).toFixed(3)}deg)`;

      const nu = st.ty / ADV.tiltMax;
      const nv = st.tx / ADV.tiltMax;
      const fs = Math.sin((st.flip * Math.PI) / 180);
      const drift = 10 * Math.sin(t * 0.9) + 6 * Math.sin(t * 0.53 + 1.1);
      const pos = Math.max(0, Math.min(100, 50 + nu * 35 + fs * 30 + drift));
      const posY = Math.max(0, Math.min(100, 50 - nv * 25 + drift * 0.5));
      const gpos = Math.max(0, Math.min(100, 50 + nu * 45 + fs * 40));

      sheenEl.style.opacity = String((st.over * ADV.sheenOpacity) / 100);
      sheenEl.style.backgroundPosition = `${pos}% ${posY}%`;
      glareF.style.opacity = String((st.over * ADV.glare) / 100);
      glareF.style.backgroundPosition = `${gpos}% ${posY}%`;
      holoEl.style.backgroundPosition = `${pos}% ${posY}%`;
      glareB.style.opacity = String(((0.35 + 0.65 * st.over) * ADV.glare) / 100);
      glareB.style.backgroundPosition = `${100 - gpos}% ${posY}%`;
    }
    rafId = requestAnimationFrame(tick);
  }

  window.__AI_OPEN_SHARE = openHoloShare;
})();
