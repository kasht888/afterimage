/* Afterimage Bot Avatar Engine + Shared Studio Modal
   Exact vector mascot library + WebGL2/CPU pixel shader from Bot Studio,
   plus lightweight SVG badge rendering and the embedded Bot Studio modal. */
(function (root) {
  'use strict';

  var M = { body: '#ff0000', ink: '#00ff00', detail: '#ffff00', accent: '#0000ff', deep: '#ff00ff', glow: '#00ffff', white: '#ffffff' };
  var CARD = 128, PAD = 14;
  var cache = {};
  function P(d) { return cache[d] || (cache[d] = new Path2D(d)); }
  function fill(c, d, m) { c.fillStyle = M[m]; c.fill(P(d)); }
  function circle(c, x, y, r, m) { c.fillStyle = M[m]; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
  function ellipse(c, x, y, rx, ry, m, rot) { c.fillStyle = M[m]; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 6.2832); c.fill(); }
  function rrect(c, x, y, w, h, r, m) { c.fillStyle = M[m]; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
  function pen(c, m, w) { c.strokeStyle = M[m]; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; }
  function stroke(c, d, m, w) { pen(c, m, w); c.stroke(P(d)); }

  function starPath(cx, cy, ro, ri, n, rot) {
    var d = '';
    for (var i = 0; i < n * 2; i++) {
      var r = i % 2 ? ri : ro, a = rot + i * Math.PI / n;
      d += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2);
    }
    return d + 'Z';
  }
  var STAR = starPath(50, 58, 36, 17, 5, -Math.PI / 2);

  var BOTS = [
    { id: 'orb', name: 'Orb', colour: '#FF6B4A', face: [50, 58, 1], top: [50, 28, 1], side: [20, 80, 56], shine: [36, 42, 3.4],
      body: 'M20 58a30 30 0 1 1 60 0a30 30 0 1 1-60 0Z' },
    { id: 'blob', name: 'Blob', colour: '#F2A65A', face: [50, 60, 1], top: [50, 24, 1], side: [18, 82, 58], shine: [33, 40, 3],
      body: 'M50 24C69 24 82 40 82 60C82 78 69 88 50 88C31 88 18 78 18 60C18 40 31 24 50 24Z' },
    { id: 'ghost', name: 'Ghost', colour: '#EDE9F6', face: [50, 52, 1], top: [50, 22, 1], side: [20, 80, 52],
      body: 'M20 54C20 35 33 22 50 22C67 22 80 35 80 54V84Q75 91 70 85Q65 80 60 85Q55 91 50 85Q45 80 40 85Q35 91 30 85Q25 80 20 84Z' },
    { id: 'cat', name: 'Cat', colour: '#F7931E', face: [50, 61, 1], top: [50, 27, 1], side: [22, 78, 58],
      body: 'M22 52C22 45 23 39 26 34L23 17C22.5 14.5 24.5 13 26.5 14.5L40 26C46 24.8 54 24.8 60 26L73.5 14.5C75.5 13 77.5 14.5 77 17L74 34C77 39 78 45 78 52V62C78 78 66 88 50 88C34 88 22 78 22 62Z',
      parts: [['accent', 'M27.5 20.5L36 28.2C33 29.5 30.6 31.2 28.8 33.2Z'], ['accent', 'M72.5 20.5L64 28.2C67 29.5 69.4 31.2 71.2 33.2Z']] },
    { id: 'bunny', name: 'Bunny', colour: '#FF8FB1', face: [50, 65, 0.92], top: [50, 41, 0.9], side: [24, 76, 63],
      body: 'M24 65C24 50 36 41 50 41C64 41 76 50 76 65C76 79 65 88 50 88C35 88 24 79 24 65Z M33 44C29 31 30 9 38 7C46 5 46 28 44.5 43Z M67 44C71 31 70 9 62 7C54 5 54 28 55.5 43Z',
      parts: [['accent', 'M35.5 39C33.5 29 34 14 38 12.5C42 11 41.5 28 41 39Z'], ['accent', 'M64.5 39C66.5 29 66 14 62 12.5C58 11 58.5 28 59 39Z']] },
    { id: 'bear', name: 'Bear', colour: '#B9774B', face: [50, 63, 1], top: [50, 34, 1], side: [21, 79, 61],
      body: 'M21 62a29 27 0 1 1 58 0a29 27 0 1 1-58 0Z M17 38a11 11 0 1 1 22 0a11 11 0 1 1-22 0Z M61 38a11 11 0 1 1 22 0a11 11 0 1 1-22 0Z',
      parts: [['deep', 'M22.5 39a5.5 5.5 0 1 1 11 0a5.5 5.5 0 1 1-11 0Z'], ['deep', 'M66.5 39a5.5 5.5 0 1 1 11 0a5.5 5.5 0 1 1-11 0Z']] },
    { id: 'cloud', name: 'Cloud', colour: '#8EC5FF', face: [52, 64, 1], top: [47, 33, 1], side: [12, 90, 64],
      body: 'M27 85C17 85 11 78 11 69C11 61 17 55 25 54C25 42 35 33 47 33C56 33 63 38 66 45C68 44.5 70 44 72 44C82 44 89 51 89 61C93 64 94 68 94 72C94 79 88 85 80 85Z' },
    { id: 'bubble', name: 'Chat', colour: '#8C6CF0', face: [50, 48, 1], top: [50, 22, 1], side: [12, 88, 46],
      body: 'M26 22H74C82 22 88 28 88 36V60C88 68 82 74 74 74H47L32 87C29.5 89 26.5 87.5 27.5 84.5L30.5 74H26C18 74 12 68 12 60V36C12 28 18 22 26 22Z' },
    { id: 'star', name: 'Star', colour: '#FFD23F', face: [50, 60, 0.82], top: [50, 26, 0.8], side: [15, 85, 50],
      body: STAR, round: 9 },
    { id: 'planet', name: 'Planet', colour: '#5AA6F2', detail: '#F2A65A', face: [50, 50, 0.84], top: [50, 31, 0.9], side: [26, 74, 52], shine: [40, 40, 2.6],
      draw: function (c) {
        var ring = function () { c.beginPath(); c.ellipse(50, 60, 41, 10.5, -0.22, 0, 6.2832); };
        c.strokeStyle = M.detail; c.lineWidth = 6.5; ring(); c.stroke();
        fill(c, 'M26 55a24 24 0 1 1 48 0a24 24 0 1 1-48 0Z', 'body');
        c.save(); c.translate(50, 60); c.rotate(-0.22); c.beginPath(); c.rect(-60, 0, 120, 30); c.clip();
        c.rotate(0.22); c.translate(-50, -60); c.strokeStyle = M.detail; c.lineWidth = 6.5; ring(); c.stroke(); c.restore();
      } },
    { id: 'comet', name: 'Comet', colour: '#4FD1C5', detail: '#D9FFF9', face: [59, 63, 0.92], top: [59, 39, 0.85], side: [35, 83, 62],
      body: 'M59 39a24 24 0 1 1 0 48a24 24 0 1 1 0-48Z M41 47C31 40 21 31 12 17C26 24 38 31 49 39Z',
      parts: [['detail', 'M29 37C23 33 18 28 14 22C20 25 26 29 32 33Z'], ['detail', 'M36 53C30 51 24 48 19 44C25 45 31 47 37 49Z']] },
    { id: 'drop', name: 'Drop', colour: '#3BB0CB', face: [50, 64, 1], top: [50, 17, 0.7], side: [21, 79, 64], shine: [35, 58, 2.6],
      body: 'M50 15C52.5 18.5 79 46 79 62C79 78 66 88 50 88C34 88 21 78 21 62C21 46 47.5 18.5 50 15Z' },
    { id: 'flame', name: 'Flame', colour: '#FF5A3C', detail: '#FFD866', face: [50, 67, 0.95], top: [50, 13, 0.7], side: [24, 76, 65], sway: 0.05,
      body: 'M50 10C57 24 76 34 76 58C76 76 64 88 50 88C36 88 24 76 24 58C24 47 29 40 34 34C35 42 39 47 44 49C41 36 43 22 50 10Z',
      parts: [['detail', 'M50 52C55 60 62 64 62 73C62 81 57 86 50 86C43 86 38 81 38 73C38 67 41 64 44 61C45 65 47 67 49 67C47 62 47 57 50 52Z']] },
    { id: 'sprout', name: 'Sprout', colour: '#6FD08C', detail: '#3E9E5C', face: [50, 64, 1], top: [50, 35, 1], side: [20, 80, 63], sway: 0.015,
      body: 'M50 35C68 35 80 48 80 64C80 80 67 88 50 88C33 88 20 80 20 64C20 48 32 35 50 35Z',
      parts: [['detail', 'M48.6 36V22H51.4V36Z'], ['detail', 'M50 23C44 13 33 12 27 17C32 25 43 27 50 23Z'], ['detail', 'M50 21C56 11 67 9 74 14C69 23 58 25 50 21Z']] },
    { id: 'mushroom', name: 'Mushroom', colour: '#E5484D', face: [50, 74, 0.6], top: [50, 18, 1], side: [14, 86, 52],
      body: 'M14 56C14 33 30 18 50 18C70 18 86 33 86 56C86 60 83 62 79 62H21C17 62 14 60 14 56Z',
      parts: [['white', 'M37 62H63C64 72 65 82 60 87C57 89 43 89 40 87C35 82 36 72 37 62Z'], ['white', 'M27 40a5 5 0 1 1 10 0a5 5 0 1 1-10 0Z'],
              ['white', 'M47 29a4 4 0 1 1 8 0a4 4 0 1 1-8 0Z'], ['white', 'M62 43a6 6 0 1 1 12 0a6 6 0 1 1-12 0Z']] },
    { id: 'bulb', name: 'Idea', colour: '#FFE27A', face: [50, 42, 0.95], top: [50, 14, 1], side: [22, 78, 42], shine: [35, 30, 2.6],
      body: 'M50 14C66 14 78 26 78 42C78 53 72 60 66 66C63 69 62 72 62 75H38C38 72 37 69 34 66C28 60 22 53 22 42C22 26 34 14 50 14Z',
      parts: [['deep', 'M37 75H63V82C63 84.5 61 86 59 86H41C39 86 37 84.5 37 82Z'], ['white', 'M37 78H63V79.8H37Z'], ['white', 'M37 81.6H63V83.2H37Z'],
              ['deep', 'M44 86H56C55 88.8 53 89.6 50 89.6C47 89.6 45 88.8 44 86Z']] },
    { id: 'jelly', name: 'Jelly', colour: '#F884B4', face: [50, 45, 0.95], top: [50, 22, 1], side: [18, 82, 46], sway: 1,
      body: 'M18 54C18 35 32 22 50 22C68 22 82 35 82 54C82 58 79 60 75 60H25C21 60 18 58 18 54Z',
      tentacles: [30, 43, 57, 70] },
    { id: 'tv', name: 'Robot', colour: '#A3ABBD', face: [50, 57, 0.95], top: [50, 30, 1], side: [12, 88, 56], eyeMat: 'glow',
      body: 'M22 30H78C84 30 88 34 88 40V74C88 80 84 84 78 84H22C16 84 12 80 12 74V40C12 34 16 30 22 30Z',
      parts: [['ink', 'M25 38H75C78 38 80 40 80 43V70C80 73 78 76 75 76H25C22 76 20 73 20 70V43C20 40 22 38 25 38Z'],
              ['deep', 'M28 84H38V88.5H28Z'], ['deep', 'M62 84H72V88.5H62Z']] },
    { id: 'ufo', name: 'UFO', colour: '#6FD19A', face: [50, 45, 0.7], top: [50, 30, 0.9], side: [10, 90, 62],
      parts0: [['white', 'M30 55C30 40 39 30 50 30C61 30 70 40 70 55Z']],
      body: 'M10 63C10 56 28 51 50 51C72 51 90 56 90 63C90 70 72 75 50 75C28 75 10 70 10 63Z',
      parts: [['accent', 'M21 64a3 3 0 1 1 6 0a3 3 0 1 1-6 0Z'], ['accent', 'M37 68a3 3 0 1 1 6 0a3 3 0 1 1-6 0Z'],
              ['accent', 'M57 68a3 3 0 1 1 6 0a3 3 0 1 1-6 0Z'], ['accent', 'M73 64a3 3 0 1 1 6 0a3 3 0 1 1-6 0Z'], ['deep', 'M38 75H62L58 80H42Z']] },
    { id: 'sun', name: 'Sun', colour: '#FFB21F', detail: '#FFE07A', face: [50, 56, 0.9], top: [50, 31, 0.85], side: [26, 74, 54], spin: 1,
      body: 'M26 56a24 24 0 1 1 48 0a24 24 0 1 1-48 0Z' }
  ];

  var EYES = [
    { id: 'capsule', name: 'Capsule', w: 8, h: 14 },
    { id: 'dot', name: 'Dot', w: 9, h: 9 },
    { id: 'wide', name: 'Wide', w: 12, h: 14, glint: 1 },
    { id: 'pixel', name: 'Square', w: 9.5, h: 10.5, r: 1.2 },
    { id: 'sharp', name: 'Sharp', w: 8, h: 13.5, tilt: 0.36 },
    { id: 'sleepy', name: 'Sleepy', w: 12, h: 7, lid: 1 },
    { id: 'visor', name: 'Visor', w: 33, h: 8.5, single: 1 },
    { id: 'mono', name: 'Cyclops', w: 14, h: 16, single: 1, glint: 1 }
  ];
  var MOUTHS = [['none', 'None'], ['smile', 'Smile'], ['grin', 'Grin'], ['cat', 'Cat'], ['blep', 'Blep'], ['oh', 'Oh']];
  var TOPS = [['none', 'None'], ['antenna', 'Antenna'], ['halo', 'Halo'], ['crown', 'Crown'], ['cap', 'Cap'], ['beanie', 'Beanie'],
              ['party', 'Party hat'], ['bow', 'Bow'], ['flower', 'Flower'], ['phones', 'Headphones'], ['horns', 'Horns']];
  var FACES = [['none', 'None'], ['blush', 'Blush'], ['freckles', 'Freckles'], ['glasses', 'Glasses'], ['shades', 'Shades'], ['sparkle', 'Sparkles']];

  function byId(list, id) { for (var i = 0; i < list.length; i++) if ((list[i].id || list[i][0]) === id) return list[i]; return list[0]; }

  function drawEyes(c, bot, st, a) {
    var F = bot.face, s = F[2], E = byId(EYES, st.eyes), m = bot.eyeMat || 'ink';
    var lx = (a.lookX || 0) * 3.4 * s, ly = (a.lookY || 0) * 2.6 * s;
    var gap = 12.5 * s, happy = a.happy || 0;
    var spots = E.single ? [[F[0], F[1]]] : [[F[0] - gap, F[1]], [F[0] + gap, F[1]]];
    for (var i = 0; i < spots.length; i++) {
      var x = spots[i][0] + lx, y = spots[i][1] + ly;
      if (happy > 0.5) {
        var g = Math.min(1, (happy - 0.5) * 2.2), hw = (E.single ? 8.5 : 6.8) * s * (0.6 + 0.4 * g), hh = 5.6 * s * g;
        c.beginPath(); c.moveTo(x - hw, y + hh * 0.45); c.lineTo(x, y - hh * 0.55); c.lineTo(x + hw, y + hh * 0.45);
        pen(c, m, 4 * s); c.stroke();
        continue;
      }
      var open = Math.max(0.12, (a.open == null ? 1 : a.open) * (1 - happy * 1.8));
      if (a.squint && i === (a.squintEye || 0)) open *= 1 - a.squint;
      var ew = E.w * s, eh = Math.max(ew * 0.2, E.h * s * open);
      c.save(); c.translate(x, y);
      if (E.tilt) c.rotate(i === 0 ? E.tilt : -E.tilt);
      if (E.lid) {
        c.fillStyle = M[m]; c.beginPath(); c.moveTo(-ew / 2, -eh * 0.35); c.lineTo(ew / 2, -eh * 0.35);
        c.ellipse(0, -eh * 0.35, ew / 2, eh, 0, 0, Math.PI); c.fill();
      } else {
        var r = E.r != null ? E.r * s : Math.min(ew, eh) / 2;
        rrect(c, -ew / 2, -eh / 2, ew, eh, r, m);
        if (E.glint && open > 0.45) circle(c, -ew * 0.2, -eh * 0.2, Math.min(ew, eh) * 0.17, m === 'ink' ? 'white' : 'ink');
      }
      c.restore();
    }
  }

  function drawMouth(c, bot, st, a) {
    var id = st.mouth;
    if ((a.happy || 0) > 0.55) id = 'grin';
    else if ((a.think || 0) > 0.55 && id === 'none') id = 'oh';
    if (id === 'none') return;
    var F = bot.face, s = F[2], m = bot.eyeMat === 'glow' ? 'glow' : 'ink';
    if ((a.happy || 0) > 0.5) id = 'grin';
    else if (a.think > 0.5) id = 'oh';
    var x = F[0] + (a.lookX || 0) * 2 * s + (a.think > 0.5 ? 3 * s : 0), y = F[1] + 11 * s + (a.lookY || 0) * 1.4 * s;
    var w = 5 * s;
    switch (id) {
      case 'smile': c.beginPath(); c.moveTo(x - w, y - 1 * s); c.quadraticCurveTo(x, y + 4.2 * s, x + w, y - 1 * s); pen(c, m, 2.4 * s); c.stroke(); break;
      case 'grin':
        c.fillStyle = M[m]; c.beginPath(); c.moveTo(x - 6 * s, y - 2 * s); c.lineTo(x + 6 * s, y - 2 * s); c.quadraticCurveTo(x + 6 * s, y + 6.5 * s, x, y + 6.5 * s);
        c.quadraticCurveTo(x - 6 * s, y + 6.5 * s, x - 6 * s, y - 2 * s); c.fill();
        ellipse(c, x, y + 4.2 * s, 3.4 * s, 2 * s, 'accent'); break;
      case 'cat': c.beginPath(); c.moveTo(x - 6 * s, y - 1 * s); c.quadraticCurveTo(x - 3 * s, y + 3.6 * s, x, y); c.quadraticCurveTo(x + 3 * s, y + 3.6 * s, x + 6 * s, y - 1 * s);
        pen(c, m, 2.2 * s); c.stroke(); break;
      case 'blep': c.beginPath(); c.moveTo(x - w, y - 1 * s); c.quadraticCurveTo(x, y + 3 * s, x + w, y - 1 * s); pen(c, m, 2.4 * s); c.stroke();
        rrect(c, x + 0.5 * s, y + 0.6 * s, 4 * s, 5 * s, 2 * s, 'accent'); break;
      case 'oh': c.beginPath(); c.ellipse(x, y + 1 * s, 2.6 * s, 3.2 * s, 0, 0, 6.2832); pen(c, m, 2.2 * s); c.stroke(); break;
    }
  }

  function drawFaceExtra(c, bot, st, a) {
    var F = bot.face, s = F[2], id = st.faceX, gap = 12.5 * s, x = F[0], y = F[1];
    var lx = (a.lookX || 0) * 3.4 * s * 0.85, ly = (a.lookY || 0) * 2.6 * s * 0.85;
    switch (id) {
      case 'blush': ellipse(c, x - 18 * s, y + 8 * s, 4.6 * s, 2.5 * s, 'accent'); ellipse(c, x + 18 * s, y + 8 * s, 4.6 * s, 2.5 * s, 'accent'); break;
      case 'freckles':
        [[-19, 7], [-15.5, 9.5], [-21.5, 10], [19, 7], [15.5, 9.5], [21.5, 10]].forEach(function (p) { circle(c, x + p[0] * s, y + p[1] * s, 1.15 * s, 'deep'); });
        break;
      case 'glasses':
        c.strokeStyle = M.ink; c.lineWidth = 2.3 * s;
        c.beginPath(); c.arc(x - gap + lx, y + ly, 8.4 * s, 0, 6.2832); c.stroke();
        c.beginPath(); c.arc(x + gap + lx, y + ly, 8.4 * s, 0, 6.2832); c.stroke();
        c.beginPath(); c.moveTo(x - gap + 8.4 * s + lx, y + ly - 1 * s); c.lineTo(x + gap - 8.4 * s + lx, y + ly - 1 * s); c.stroke(); break;
      case 'shades':
        c.fillStyle = M.ink; c.beginPath(); c.roundRect(x - gap - 9 * s + lx, y - 6.5 * s + ly, 18 * s, 12.5 * s, [2 * s, 2 * s, 7 * s, 7 * s]); c.fill();
        c.beginPath(); c.roundRect(x + gap - 9 * s + lx, y - 6.5 * s + ly, 18 * s, 12.5 * s, [2 * s, 2 * s, 7 * s, 7 * s]); c.fill();
        c.fillRect(x - gap + lx, y - 6.5 * s + ly, gap * 2, 2.6 * s);
        rrect(c, x - gap - 5.5 * s + lx, y - 3.5 * s + ly, 4.5 * s, 2 * s, 1 * s, 'white'); rrect(c, x + gap - 5.5 * s + lx, y - 3.5 * s + ly, 4.5 * s, 2 * s, 1 * s, 'white'); break;
      case 'sparkle':
        fill(c, starPath(x - 20 * s, y + 8 * s, 4.4 * s, 1.3 * s, 4, 0), 'glow'); fill(c, starPath(x + 20 * s, y + 8 * s, 4.4 * s, 1.3 * s, 4, 0), 'glow'); break;
    }
  }

  function drawTop(c, bot, st, a) {
    var T = bot.top, x = T[0], y = T[1], k = T[2], id = st.top;
    if (id === 'none') return;
    c.save(); c.translate(x, y); c.scale(k, k);
    switch (id) {
      case 'antenna':
        stroke(c, 'M0 1V-11', 'ink', 2.6);
        circle(c, (a.antX || 0) * 3, -13.5 + (a.antY || 0) * 2, 4.2, 'glow'); break;
      case 'halo': c.strokeStyle = M.glow; c.lineWidth = 3.2; c.beginPath(); c.ellipse(0, -10 + Math.sin((a.t || 0) * 2.4) * 1, 14, 3.8, 0, 0, 6.2832); c.stroke(); break;
      case 'crown':
        c.fillStyle = M.glow; c.lineJoin = 'round'; c.strokeStyle = M.glow; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(-12, 2); c.lineTo(-12, -9); c.lineTo(-6, -3.5); c.lineTo(0, -12); c.lineTo(6, -3.5); c.lineTo(12, -9); c.lineTo(12, 2); c.closePath(); c.fill(); c.stroke();
        circle(c, 0, -3, 2, 'accent'); break;
      case 'cap':
        fill(c, 'M-20 3C-20 -14 20 -14 20 3Z', 'ink'); fill(c, 'M4 1H31C31 5 28 7 23 7H4Z', 'ink');
        circle(c, -1, -6, 2.2, 'white'); break;
      case 'beanie':
        fill(c, 'M-20 2C-20 -18 20 -18 20 2Z', 'accent'); rrect(c, -22, -3, 44, 8, 3, 'white'); circle(c, 0, -17, 4.6, 'white'); break;
      case 'party':
        fill(c, 'M-11 2L0 -24L11 2Z', 'accent'); fill(c, 'M-7.4 -6.5L7.4 -6.5L9 -2.6L-9 -2.6Z', 'white'); fill(c, 'M-3.6 -15.5H3.6L5.1 -12H-5.1Z', 'white');
        circle(c, 0, -25, 3.4, 'glow'); break;
      case 'bow':
        c.save(); c.translate(13, 1);
        fill(c, 'M0 0L-10 -7C-12 -8 -13 -6 -13 -5V5C-13 6 -12 8 -10 7Z', 'accent'); fill(c, 'M0 0L10 -7C12 -8 13 -6 13 -5V5C13 6 12 8 10 7Z', 'accent');
        circle(c, 0, 0, 3.4, 'accent'); circle(c, 0, 0, 1.6, 'white'); c.restore(); break;
      case 'flower':
        c.save(); c.translate(15, 2); c.rotate((a.t || 0) * 0.4);
        for (var i = 0; i < 5; i++) { var an = i * 1.2566; circle(c, Math.cos(an) * 4.6, Math.sin(an) * 4.6, 3.6, 'accent'); }
        circle(c, 0, 0, 2.8, 'glow'); c.restore(); break;
      case 'phones':
        c.restore(); c.save();
        var S = bot.side, yy = S[2];
        c.strokeStyle = M.ink; c.lineWidth = 3.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(S[0] - 1, yy - 4); c.bezierCurveTo(S[0] - 2, y - 22, S[1] + 2, y - 22, S[1] + 1, yy - 4); c.stroke();
        rrect(c, S[0] - 6, yy - 9, 9.5, 18, 4, 'ink'); rrect(c, S[1] - 3.5, yy - 9, 9.5, 18, 4, 'ink');
        rrect(c, S[0] - 4.5, yy - 5, 3, 10, 1.5, 'accent'); rrect(c, S[1] + 1.5, yy - 5, 3, 10, 1.5, 'accent');
        break;
      case 'horns':
        fill(c, 'M-17 3C-20 -5 -17 -12 -11 -15C-12 -9 -11 -4 -7 1Z', 'deep'); fill(c, 'M17 3C20 -5 17 -12 11 -15C12 -9 11 -4 7 1Z', 'deep'); break;
    }
    c.restore();
  }

  function drawScene(c, S, st, a) {
    a = a || {};
    var bot = byId(BOTS, st.shape), k = S / CARD;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
    c.setTransform(k, 0, 0, k, PAD * k, PAD * k);
    var t = a.t || 0;
    if (bot.sway) {
      var sk = bot.id === 'flame' ? Math.sin(t * 7) * 0.035 + Math.sin(t * 11.3) * 0.02 : Math.sin(t * 1.6) * bot.sway * 0.02;
      c.translate(50, 88); c.transform(1, 0, sk, 1, 0, 0); c.translate(-50, -88);
    }
    if (bot.parts0) bot.parts0.forEach(function (p) { fill(c, p[1], p[0]); });
    if (bot.spin) {
      c.save(); c.translate(50, 56); c.rotate(t * 0.35);
      for (var i = 0; i < 8; i++) { c.rotate(Math.PI / 4); fill(c, 'M-5 -29L0 -40L5 -29Z', 'detail'); stroke(c, 'M-5 -29L0 -40L5 -29Z', 'detail', 3); }
      c.restore();
    }
    if (bot.tentacles) {
      bot.tentacles.forEach(function (tx, j) {
        c.beginPath(); c.moveTo(tx, 56);
        for (var yy = 60; yy <= 88; yy += 4) c.lineTo(tx + Math.sin(yy * 0.22 - t * 3 + j * 1.7) * 2.6, yy);
        pen(c, 'body', 5); c.stroke();
      });
    }
    if (bot.draw) bot.draw(c, a);
    else {
      fill(c, bot.body, 'body');
      if (bot.round) stroke(c, bot.body, 'body', bot.round);
    }
    if (bot.parts) bot.parts.forEach(function (p) { fill(c, p[1], p[0]); });
    if (bot.shine) circle(c, bot.shine[0], bot.shine[1], bot.shine[2], 'white');
    drawEyes(c, bot, st, a);
    drawMouth(c, bot, st, a);
    drawFaceExtra(c, bot, st, a);
    drawTop(c, bot, st, a);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  root.Bots = { BOTS: BOTS, EYES: EYES, MOUTHS: MOUTHS, TOPS: TOPS, FACES: FACES, CARD: CARD, PAD: PAD, M: M, byId: byId, drawScene: drawScene };

  /* ── Pixel shader & CPU sprite renderer ── */
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var LOOKS = [['pixel', 'Pixel'], ['dither', 'Dither'], ['paper', 'Paper'], ['led', 'LED']];
  var GROUNDS = [['matrix', 'Matrix'], ['none', 'None'], ['night', 'Night'], ['tint', 'Tint']];
  var PAPER = { ground: '#DFF8D0', ink: '#071820', pink: '#F884B4' };

  function rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function lum(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function hex(c) { return '#' + c.map(function (v) { var s = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }

  function palette(st, look, opt) {
    opt = opt || {};
    var bot = byId(BOTS, st.shape), body = rgb(st.colour || bot.colour);
    var dark = lum(body) < 0.2;
    var ink = dark ? rgb('#F4F1EA') : rgb('#15121D');
    var p = [body, mix(body, [1, 1, 1], 0.36), mix(body, rgb('#1B1033'), 0.36), ink,
      bot.detail ? rgb(bot.detail) : mix(body, [1, 1, 1], 0.55), rgb('#FF7FAE'), mix(body, [0, 0, 0], 0.42),
      rgb('#FFD866'), rgb('#F6F2EA'), rgb('#0A0910'), opt.day ? mix(rgb('#ECEBF0'), [0, 0, 0], 0.22) : mix(body, [0, 0, 0], 0.72)];
    if (look === 'paper') {
      var pk = rgb(PAPER.pink), mn = rgb(PAPER.ground), ik = rgb(PAPER.ink);
      var b2 = lum(body) > 0.72 ? mn : pk, other = b2 === mn ? pk : mn;
      p = [b2, b2, ik, ik, other, pk, ik, mn, mn, ik, ik];
    } else if (look === 'led') {
      p[3] = rgb('#1C1B24'); p[9] = [0, 0, 0];
    }
    return p;
  }

  var sceneCanvas = null;
  function sceneCtx(S) {
    if (!sceneCanvas) sceneCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : document.createElement('canvas');
    if (sceneCanvas.width !== S) { sceneCanvas.width = S; sceneCanvas.height = S; }
    return sceneCanvas.getContext('2d', { willReadFrequently: true });
  }
  function lightOf(st) { var b = byId(BOTS, st.shape), f = b.face; return [(f[0] - 16 + PAD) / CARD, (f[1] - 22 + PAD) / CARD, 0.5]; }
  function shadeBody(look, P, t, b, rimShade, rimLight) {
    if (look === 'pixel') return rimShade ? P[2] : P[0];
    if (look === 'paper') return rimShade || (t > 0.72 && b < (t - 0.72) * 2.2) ? P[2] : P[0];
    if (look === 'led') { var k = rimShade ? 0.55 : rimLight ? 1.12 : 1.1 - 0.48 * t; return [P[0][0] * k, P[0][1] * k, P[0][2] * k]; }
    if (rimShade) return P[2];
    if (rimLight) return P[1];
    var a1 = Math.min(1, Math.max(0, (t - 0.26) / 0.12)), a2 = Math.min(1, Math.max(0, (t - 0.7) / 0.14));
    var lv = a1 < b ? 0 : 1;
    if (lv === 1 && a2 > b) lv = 2;
    return lv === 0 ? P[1] : lv === 1 ? P[0] : P[2];
  }
  function matColour(m, P) { return m === 2 ? P[3] : m === 3 ? P[4] : m === 4 ? P[5] : m === 5 ? P[6] : m === 6 ? P[7] : P[8]; }

  function sprite(st, o) {
    o = o || {};
    var N = o.cells || 32, look = o.look || st.look || 'pixel', card = o.card || 0.92;
    var S = Math.max(128, N * 6), ctx = sceneCtx(S);
    drawScene(ctx, S, st, o.anim || {});
    var data = ctx.getImageData(0, 0, S, S).data;
    function matUV(u, v) {
      if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0;
      var k = ((v * S | 0) * S + (u * S | 0)) * 4;
      return (data[k] > 127 ? 1 : 0) | (data[k + 1] > 127 ? 2 : 0) | (data[k + 2] > 127 ? 4 : 0);
    }
    var cu = o.center ? o.center[0] : 0.5, cv = o.center ? o.center[1] : 0.5;
    function uvOf(x, y) {
      var px = (x + 0.5) / N * 2 - 1, py = (y + 0.5) / N * 2 - 1;
      return [px / (2 * card) + cu, cv - py / (2 * card)];
    }
    var grid = new Uint8Array(N * N);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var c = uvOf(x, y), m = matUV(c[0], c[1]);
      if (m <= 1) {
        var cs = 0.27 / N / card;
        var subs = [matUV(c[0] - cs, c[1] - cs), matUV(c[0] + cs, c[1] - cs), matUV(c[0] - cs, c[1] + cs), matUV(c[0] + cs, c[1] + cs)];
        for (var s = 0; s < 4; s++) if (subs[s] > 1) { m = subs[s]; break; }
      }
      grid[y * N + x] = m;
    }
    var pal = palette(st, look, o), outline = o.outline !== false && look !== 'led';
    var L = lightOf(st), rgba = new Uint8ClampedArray(N * N * 4), lit = new Uint8Array(N * N);
    var at = function (x, y) { return x < 0 || y < 0 || x >= N || y >= N ? 0 : grid[y * N + x]; };
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var mm = grid[y * N + x], col = null;
      var bay = (BAYER[(x & 3) + 4 * (y & 3)] + 0.5) / 16;
      if (mm) {
        if (mm === 1) {
          var uv = uvOf(x, y), t = Math.min(1, Math.hypot(uv[0] - L[0], uv[1] - L[1]) / L[2]);
          col = shadeBody(look, pal, t, bay, at(x + 1, y - 1) === 0, at(x - 1, y + 1) === 0);
        } else col = matColour(mm, pal);
        lit[y * N + x] = 1;
      } else if (outline && (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1))) { col = pal[9]; lit[y * N + x] = 1; }
      if (col) {
        var row = N - 1 - y, k = (row * N + x) * 4;
        rgba[k] = col[0] * 255; rgba[k + 1] = col[1] * 255; rgba[k + 2] = col[2] * 255; rgba[k + 3] = 255;
      }
    }
    return { cells: N, rgba: rgba, lit: lit };
  }

  function spriteSVG(sp, size, ground, opts) {
    opts = opts || {};
    var N = sp.cells, groups = {}, k, x, y, isLed = Boolean(opts.led);
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      k = (y * N + x) * 4;
      if (!sp.rgba[k + 3]) continue;
      var key = hex([sp.rgba[k] / 255, sp.rgba[k + 1] / 255, sp.rgba[k + 2] / 255]);
      (groups[key] = groups[key] || []).push(x, y);
    }
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + N + ' ' + N + '" width="' + size + '" height="' + size + '" shape-rendering="' + (isLed ? 'geometricPrecision' : 'crispEdges') + '">';
    if (ground) s += '<rect width="' + N + '" height="' + N + '" fill="' + ground + '"/>';
    for (var c in groups) {
      var d = '', g = groups[c];
      if (isLed) {
        for (var i = 0; i < g.length; i += 2) {
          d += 'M' + (g[i] + 0.12) + ' ' + (g[i + 1] + 0.5) + 'a0.38 0.38 0 1 0 0.76 0a0.38 0.38 0 1 0 -0.76 0';
        }
      } else {
        for (var j = 0; j < g.length; j += 2) d += 'M' + g[j] + ' ' + g[j + 1] + 'h1v1h-1z';
      }
      s += '<path fill="' + c + '" d="' + d + '"/>';
    }
    return s + '</svg>';
  }

  /* WebGL2 Renderer (used by Bot Studio) */
  var VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS1 = '#version 300 es\nprecision highp float;precision highp int;\n' +
    'uniform sampler2D u_scene;uniform float u_n;uniform mat3 u_rot;uniform vec3 u_pos;uniform vec2 u_scale;uniform vec2 u_pivot;\n' +
    'uniform float u_card;uniform float u_focal;uniform int u_look;uniform vec3 u_pal[11];uniform float u_outline;uniform vec4 u_parts[12];\n' +
    'uniform vec4 u_shadow;uniform vec3 u_light;uniform float u_reveal;out vec4 o;\n' +
    'const float BY[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);\n' +
    'float bayer(vec2 c){ivec2 i=ivec2(mod(c,4.));return (BY[i.x+i.y*4]+.5)/16.;}\n' +
    'vec2 toCard(vec2 p){vec3 C=vec3(0.,0.,u_focal);vec3 d=vec3(p,-u_focal);vec3 n=u_rot*vec3(0.,0.,1.);' +
    'float t=dot(n,u_pos-C)/dot(n,d);vec3 X=C+t*d;vec3 L=transpose(u_rot)*(X-u_pos);vec2 q=(L.xy-u_pivot)/u_scale+u_pivot;' +
    'return vec2(q.x/(2.*u_card)+.5,.5-q.y/(2.*u_card));}\n' +
    'int matUV(vec2 uv){if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return 0;vec3 c=texture(u_scene,uv).rgb;' +
    'return int(c.r>.5)|(int(c.g>.5)<<1)|(int(c.b>.5)<<2);}\n' +
    'vec2 ndc(vec2 cell){return (cell+.5)/u_n*2.-1.;}\n' +
    'int matCell(vec2 cell){if(any(lessThan(cell,vec2(0.)))||any(greaterThanEqual(cell,vec2(u_n))))return 0;return matUV(toCard(ndc(cell)));}\n' +
    'vec3 matColour(int m){return m==2?u_pal[3]:m==3?u_pal[4]:m==4?u_pal[5]:m==5?u_pal[6]:m==6?u_pal[7]:u_pal[8];}\n' +
    'vec3 shadeBody(float t,float b,bool rs,bool rl){\n' +
    ' if(u_look==0)return rs?u_pal[2]:u_pal[0];\n' +
    ' if(u_look==2)return (rs||(t>.72&&b<(t-.72)*2.2))?u_pal[2]:u_pal[0];\n' +
    ' if(u_look==3){float k=rs?.55:(rl?1.12:1.1-.48*t);return u_pal[0]*k;}\n' +
    ' if(rs)return u_pal[2];if(rl)return u_pal[1];\n' +
    ' float a1=clamp((t-.26)/.12,0.,1.),a2=clamp((t-.7)/.14,0.,1.);float lv=a1<b?0.:1.;if(lv>.5&&a2>b)lv=2.;\n' +
    ' return lv<.5?u_pal[1]:(lv<1.5?u_pal[0]:u_pal[2]);}\n' +
    'void main(){vec2 cell=floor(gl_FragCoord.xy);vec2 p=ndc(cell);vec2 uv=toCard(p);int m=matUV(uv);\n' +
    ' vec2 du=vec2(dFdx(uv.x),dFdy(uv.x)),dv=vec2(dFdx(uv.y),dFdy(uv.y));\n' +
    ' if(m<=1){float e=.27;\n' +
    '  for(int i=0;i<4;i++){vec2 s=vec2(i==0||i==2?-e:e,i<2?-e:e);int k=matUV(uv+vec2(dot(du,s),dot(dv,s)));if(k>1){m=k;break;}}}\n' +
    ' float b=bayer(cell);vec3 col=vec3(0.);float a=0.;\n' +
    ' if(m!=0){if(m==1){float t=clamp(distance(uv,u_light.xy)/u_light.z,0.,1.);col=shadeBody(t,b,matCell(cell+vec2(1.,-1.))==0,matCell(cell+vec2(-1.,1.))==0);}else col=matColour(m);a=1.;}\n' +
    ' else{if(u_outline>.5&&(matCell(cell+vec2(1.,0.))!=0||matCell(cell-vec2(1.,0.))!=0||matCell(cell+vec2(0.,1.))!=0||matCell(cell-vec2(0.,1.))!=0)){col=u_pal[9];a=1.;}\n' +
    '  else if(u_shadow.z>0.){vec2 q=(p-u_shadow.xy)/u_shadow.zw;float r=dot(q,q);if(r<1.&&b<.5*(1.-r*r)+.12){col=u_pal[10];a=.995;}}}\n' +
    ' for(int i=0;i<12;i++){vec4 P=u_parts[i];if(P.w<.5)continue;vec2 d=(p-P.xy)*u_n*.5;float r=P.z;\n' +
    '  bool behind=a<.99;\n' +
    '  if(P.w<1.5){if(behind&&((abs(d.x)<.5&&abs(d.y)<r)||(abs(d.y)<.5&&abs(d.x)<r))){col=u_pal[7];a=1.;}}\n' +
    '  else if(P.w<2.5){if(dot(d,d)<r*r){col=u_pal[5];a=1.;}}else{if(behind&&dot(d,d)<r*r){col=u_pal[8];a=1.;}}}\n' +
    ' if(u_reveal<1.&&b*.92+.04>u_reveal)a=0.;\n' +
    ' o=vec4(col,a);}';
  var FS2 = '#version 300 es\nprecision highp float;precision highp int;\n' +
    'uniform sampler2D u_cells;uniform float u_n;uniform vec2 u_res;uniform int u_look;uniform int u_ground;uniform vec3 u_bg;uniform vec3 u_dim;uniform float u_dimA;out vec4 o;\n' +
    'void main(){vec2 fc=gl_FragCoord.xy;float cs=floor(min(u_res.x,u_res.y)/u_n);vec2 off=floor((u_res-cs*u_n)*.5);vec2 g=(fc-off)/cs;\n' +
    ' bool solid=u_ground>=2;bool dots=u_ground==0||u_ground==2||u_ground==3;vec4 base=solid?vec4(u_bg,1.):vec4(0.);\n' +
    ' if(any(lessThan(g,vec2(0.)))||any(greaterThanEqual(g,vec2(u_n)))){o=base;return;}\n' +
    ' vec2 id=floor(g);vec2 f=fract(g)-.5;vec4 c=texelFetch(u_cells,ivec2(id),0);bool lit=c.a>.5;\n' +
    ' if(u_look==3){float dm=smoothstep(.47,.33,length(f));vec3 glow=vec3(0.);\n' +
    '  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec4 n=texelFetch(u_cells,ivec2(id)+ivec2(x,y),0);if(n.a<.5)continue;vec2 dd=f-vec2(x,y);glow+=n.rgb*exp(-dot(dd,dd)*3.2);}\n' +
    '  vec3 add=(lit?c.rgb*dm:vec3(0.))+glow*.16;float offA=(!lit&&dots)?u_dimA*dm*smoothstep(1.02,.5,length((id+.5)/u_n*2.-1.)):0.;\n' +
    '  if(solid){o=vec4(u_bg*(lit?1.-dm:1.)+add+u_dim*offA,1.);return;}\n' +
    '  vec3 e=add+u_dim*offA;float al=clamp(max(max(e.r,e.g),e.b)*1.25,0.,1.);o=vec4(min(e,vec3(al)),al);return;}\n' +
    ' if(lit){o=vec4(c.rgb,1.);return;}\n' +
    ' if(dots){float v=smoothstep(1.02,.5,length((id+.5)/u_n*2.-1.));float d=step(length(f),.11)*u_dimA*v;o=solid?vec4(mix(u_bg,u_dim,d),1.):vec4(u_dim*d,d);return;}\n' +
    ' o=base;}';

  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(gl, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i), name = info.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p: p, u: u };
  }
  function tex(gl) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function rotation(r) {
    var cx = Math.cos(r[0]), sx = Math.sin(r[0]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cz = Math.cos(r[2]), sz = Math.sin(r[2]);
    return new Float32Array([cy * cz, cy * sz, -sy, sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy, cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy]);
  }
  function Renderer(canvas) {
    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl; this.canvas = canvas;
    this.p1 = program(gl, FS1); this.p2 = program(gl, FS2);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.scene = document.createElement('canvas'); this.scene.width = this.scene.height = 320;
    this.sctx = this.scene.getContext('2d');
    this.sceneTex = tex(gl); this.cellTex = tex(gl); this.fbo = gl.createFramebuffer(); this.cellN = 0;
  }
  Renderer.prototype.drawScene = function (st, anim) {
    drawScene(this.sctx, this.scene.width, st, anim);
    var gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.scene);
  };
  Renderer.prototype.render = function (f, w, h, target) {
    var gl = this.gl, N = Math.max(4, Math.round(f.cells));
    if (this.cellN !== N) {
      gl.bindTexture(gl.TEXTURE_2D, this.cellTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cellTex, 0);
      this.cellN = N;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, N, N);
    var u = this.p1.u; gl.useProgram(this.p1.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex); gl.uniform1i(u.u_scene, 0);
    gl.uniform1f(u.u_n, N);
    gl.uniformMatrix3fv(u.u_rot, false, rotation(f.rot));
    gl.uniform3fv(u.u_pos, f.pos); gl.uniform2fv(u.u_scale, f.scale); gl.uniform2fv(u.u_pivot, [0, -(PAD + 88 - CARD / 2) / CARD * 2 * f.card]);
    gl.uniform1f(u.u_card, f.card); gl.uniform1f(u.u_focal, 3.4);
    gl.uniform1i(u.u_look, ['pixel', 'dither', 'paper', 'led'].indexOf(f.look));
    gl.uniform3fv(u.u_pal, [].concat.apply([], f.pal));
    gl.uniform1f(u.u_outline, f.outline ? 1 : 0);
    var parts = new Float32Array(48);
    (f.parts || []).slice(0, 12).forEach(function (q, i) { parts.set(q, i * 4); });
    gl.uniform4fv(u.u_parts, parts);
    gl.uniform4fv(u.u_shadow, f.shadow || [0, 0, 0, 0]);
    gl.uniform3fv(u.u_light, f.light); gl.uniform1f(u.u_reveal, f.reveal == null ? 1 : f.reveal);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, target || null); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    u = this.p2.u; gl.useProgram(this.p2.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.cellTex); gl.uniform1i(u.u_cells, 0);
    gl.uniform1f(u.u_n, N); gl.uniform2f(u.u_res, w, h);
    gl.uniform1i(u.u_look, ['pixel', 'dither', 'paper', 'led'].indexOf(f.look));
    gl.uniform1i(u.u_ground, f.groundCode);
    gl.uniform3fv(u.u_bg, f.bg); gl.uniform3fv(u.u_dim, f.dim); gl.uniform1f(u.u_dimA, f.dimA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  Renderer.prototype.snapshot = function (f, size) {
    var gl = this.gl, t = tex(gl), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    this.render(f, size, size, fb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    var px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
    var out = new Uint8ClampedArray(size * size * 4), row = size * 4;
    for (var y = 0; y < size; y++) out.set(px.subarray((size - 1 - y) * row, (size - y) * row), y * row);
    for (var i = 0; i < out.length; i += 4) { var al = out[i + 3]; if (al && al < 255) { out[i] = out[i] * 255 / al; out[i + 1] = out[i + 1] * 255 / al; out[i + 2] = out[i + 2] * 255 / al; } }
    return new ImageData(out, size, size);
  };

  root.Pixel = { LOOKS: LOOKS, GROUNDS: GROUNDS, PAPER: PAPER, palette: palette, sprite: sprite, spriteSVG: spriteSVG, lightOf: lightOf,
    Renderer: Renderer, rgb: rgb, hex: hex, mix: mix, lum: lum };

  /* ── High-level AfterimageAvatar API ── */
  var CELLS = [24, 28, 32, 36, 40, 44, 48, 56, 64, 72, 80, 88, 96];
  var MOODS = [['idle', 'Idle'], ['think', 'Thinking'], ['happy', 'Happy']];
  var FIELDS = [
    ['shape', BOTS.map(function (b) { return b.id; })],
    ['eyes', EYES.map(function (e) { return e.id; })],
    ['mouth', MOUTHS.map(function (m) { return m[0]; })],
    ['top', TOPS.map(function (m) { return m[0]; })],
    ['faceX', FACES.map(function (m) { return m[0]; })],
    ['look', LOOKS.map(function (m) { return m[0]; })],
    ['cells', CELLS.map(String)],
    ['ground', GROUNDS.map(function (m) { return m[0]; })],
    ['mood', MOODS.map(function (m) { return m[0]; })],
    ['outline', ['1', '0']],
  ];
  var DEFAULT = { shape: 'blob', colour: '#F2A65A', eyes: 'capsule', mouth: 'none', top: 'antenna', faceX: 'none', look: 'pixel', cells: 64, ground: 'matrix', outline: true, mood: 'idle' };
  var CODE_RE = /^pb1\.([0-9a-z]{6,})\.([0-9a-f]{6})$/i;
  var SWATCH_HEX = ['#F4F1EA', '#B9774B', '#E5484D', '#FF6B4A', '#F2A65A', '#FFD23F', '#6FD08C', '#2DB5A8', '#5AA6F2', '#3D6BFF', '#8C6CF0', '#FF8FB1'];

  function encode(s) {
    return 'pb1.' + FIELDS.map(function (f) {
      var k = f[0], list = f[1];
      return Math.max(0, list.indexOf(String(k === 'outline' ? (s.outline ? 1 : 0) : s[k]))).toString(36);
    }).join('') + '.' + String(s.colour || '#F2A65A').replace('#', '').toLowerCase();
  }

  function decode(c) {
    var m = CODE_RE.exec(String(c || '').trim());
    if (!m) return null;
    var s = Object.assign({}, DEFAULT), d = m[1].toLowerCase();
    FIELDS.forEach(function (f, i) {
      var k = f[0], list = f[1], v = list[parseInt(d[i] || '0', 36)];
      if (v == null) return;
      s[k] = k === 'cells' ? +v : k === 'outline' ? v === '1' : v;
    });
    s.colour = '#' + m[2].toUpperCase();
    return s;
  }

  function isValidCode(c) { return CODE_RE.test(String(c || '').trim()); }

  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function randomCode() {
    var b = pick(BOTS);
    return encode(Object.assign({}, DEFAULT, {
      shape: b.id,
      colour: Math.random() < 0.6 ? b.colour : pick(SWATCH_HEX),
      eyes: pick(EYES).id,
      mouth: Math.random() < 0.55 ? 'none' : pick(MOUTHS)[0],
      top: Math.random() < 0.4 ? 'none' : pick(TOPS)[0],
      faceX: Math.random() < 0.65 ? 'none' : pick(FACES)[0],
      look: 'pixel',
      cells: 48,
      ground: 'matrix',
      outline: true,
    }));
  }

  var svgCache = new Map();
  function renderSVG(code, size, opts) {
    opts = opts || {};
    var safeCode = isValidCode(code) ? String(code).trim() : encode(DEFAULT);
    var sz = size || 64;
    var st = decode(safeCode) || DEFAULT;
    var useLook = opts.look || st.look || 'pixel';
    var isLed = useLook === 'led';
    var useOutline = opts.outline != null ? opts.outline : (isLed ? false : st.outline !== false);
    var key = opts.anim ? '' : (safeCode + '|' + sz + '|' + (opts.withGround ? 1 : 0) + '|' + useLook + '|' + (useOutline ? 1 : 0));
    if (key && svgCache.has(key)) return svgCache.get(key);
    var cells = Math.min(34, Math.max(20, opts.cells || st.cells || 32));
    var out = sprite(st, { cells: cells, look: useLook, card: 0.92, outline: useOutline, anim: opts.anim });
    var g = null;
    if (opts.withGround) {
      g = useLook === 'paper' ? PAPER.ground : st.ground === 'night' ? '#0D0D13' : st.ground === 'tint' ? hex(mix(rgb(st.colour), [0, 0, 0], 0.82)) : null;
    }
    var svg = spriteSVG(out, sz, g, { led: isLed });
    if (key) {
      svgCache.set(key, svg);
      if (svgCache.size > 80) svgCache.delete(svgCache.keys().next().value);
    }
    return svg;
  }

  /* Lightweight reactive live character renderer for header / mobile dock (0% CPU at rest) */
  function mountLive(container, initialCode, opts) {
    if (!container) return null;
    opts = opts || {};
    var size = opts.size || 48;
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    var reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var canvas = document.createElement('canvas');
    canvas.className = 'ai-live-bot';
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.setAttribute('aria-hidden', 'true');
    container.replaceChildren(canvas);
    var ctx = canvas.getContext('2d');

    var code = isValidCode(initialCode) ? initialCode : getStoredCode();
    var st = decode(code) || DEFAULT;
    if (st.colour) container.style.setProperty('--bot-col', st.colour);

    var mood = 'idle';
    var moodUntil = 0;
    var moodStart = 0;
    var dirLook = { x: 0, y: 0 };
    var ptrLook = { x: 0, y: 0, last: 0 };
    var boopedAt = -9;
    var blinkUntil = 0;
    var nextBlinkAt = 0;
    var glance = { until: 0, x: 0, y: 0 };
    var bits = [];
    var raf = 0;
    var blinkTimer = 0;
    var destroyed = false;
    var lastFrame = performance.now();
    var lastDraw = 0;
    var t = 0;

    // Springs matching Bot Studio feel
    function mkS(x, k, d) { return { x: x, v: 0, t: x, k: k, d: d }; }
    var sp = {
      sx: mkS(1, 480, 18),
      sy: mkS(1, 480, 17),
      jump: mkS(0, 260, 20),
      rz: mkS(0, 180, 16),
      lx: mkS(0, 180, 20),
      ly: mkS(0, 180, 20),
      happy: mkS(0, 280, 24),
      think: mkS(0, 220, 22),
      open: mkS(1, 950, 38),
      ax: mkS(0, 110, 8),
      ay: mkS(0, 130, 9),
    };

    var tmpC = document.createElement('canvas');
    var tmpCtx = tmpC.getContext('2d');
    var lastSpriteKey = '';
    var lastSprite = null;

    function drawFrame() {
      var W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      var useLook = st.look || 'pixel';
      var isLed = useLook === 'led';
      var cells = Math.min(30, Math.max(22, st.cells ? Math.round(st.cells * 0.45) : 26));
      var useOutline = isLed ? false : st.outline !== false;
      var tm = Math.max(0, t - moodStart);
      var squint = mood === 'think' ? 0.36 * sp.think.x : 0;
      var anim = {
        t: t,
        open: sp.open.x,
        happy: sp.happy.x,
        think: sp.think.x,
        lookX: sp.lx.x,
        lookY: sp.ly.x,
        squint: squint,
        squintEye: Math.floor(tm / 0.9) % 2,
        antX: sp.ax.x,
        antY: sp.ay.x,
      };
      var bot = byId(BOTS, st.shape);
      var moving = bot.sway || bot.spin || bot.tentacles || st.top === 'halo' || st.top === 'flower';
      var sKey = code + '|' + cells + '|' + [anim.open, anim.happy, anim.think, anim.lookX, anim.lookY, anim.squint, anim.antX, anim.antY].map(function (v) { return (Math.round(v * 14) / 14).toFixed(2); }).join(',') + (moving ? '|' + ((t * 12) | 0) : '');
      if (sKey !== lastSpriteKey || !lastSprite) {
        lastSprite = sprite(st, { cells: cells, look: useLook, card: 0.88, outline: useOutline, anim: anim });
        lastSpriteKey = sKey;
      }

      var pad = W * 0.08;
      var drawSize = W - pad * 2;
      var jumpPx = sp.jump.x * W * 0.45;
      ctx.save();
      ctx.translate(W * 0.5, H * 0.86 - jumpPx);
      ctx.rotate(sp.rz.x);
      ctx.scale(sp.sx.x, sp.sy.x);
      ctx.translate(-drawSize * 0.5, -drawSize * 0.86);

      if (isLed) {
        var N = lastSprite.cells, rgba = lastSprite.rgba, step = drawSize / N, rad = step * 0.38;
        for (var y = 0; y < N; y++) {
          for (var x = 0; x < N; x++) {
            var k = (y * N + x) * 4;
            if (!rgba[k + 3]) continue;
            ctx.fillStyle = 'rgb(' + rgba[k] + ',' + rgba[k + 1] + ',' + rgba[k + 2] + ')';
            ctx.beginPath();
            ctx.arc((x + 0.5) * step, (y + 0.5) * step, rad, 0, 6.2832);
            ctx.fill();
          }
        }
      } else {
        if (tmpC.width !== lastSprite.cells) { tmpC.width = tmpC.height = lastSprite.cells; }
        tmpCtx.putImageData(new ImageData(lastSprite.rgba, lastSprite.cells, lastSprite.cells), 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmpC, 0, 0, drawSize, drawSize);
      }
      ctx.restore();

      // Pixel sparkles (happy / boop) + orbiting thought dots (think)
      if (!reduce) {
        var pxUnit = Math.max(1.5, W / 28);
        for (var i = 0; i < bits.length; i++) {
          var b = bits[i];
          var alpha = Math.min(1, b.life * 3.2);
          ctx.fillStyle = b.color || 'rgba(255,216,102,' + alpha.toFixed(2) + ')';
          ctx.globalAlpha = alpha;
          var bx = W * 0.5 + b.x * W * 0.45;
          var by = H * 0.46 - b.y * H * 0.45;
          var arm = pxUnit * (b.r || 1.2);
          ctx.fillRect(Math.round(bx - arm), Math.round(by - pxUnit * 0.5), Math.round(arm * 2), Math.round(pxUnit));
          ctx.fillRect(Math.round(bx - pxUnit * 0.5), Math.round(by - arm), Math.round(pxUnit), Math.round(arm * 2));
        }
        ctx.globalAlpha = 1;

        if (sp.think.x > 0.25) {
          var hy = H * 0.14 - jumpPx * 0.4;
          for (var j = 0; j < 3; j++) {
            var a = t * 3.6 + j * 2.094;
            var dx = W * 0.5 + Math.cos(a) * W * 0.19;
            var dy = hy + Math.sin(a) * H * 0.045;
            var dotR = pxUnit * (0.75 + 0.35 * Math.sin(a)) * sp.think.x;
            ctx.fillStyle = j === 1 ? '#FFD866' : '#FF8FB1';
            ctx.globalAlpha = 0.88 * sp.think.x;
            ctx.fillRect(Math.round(dx - dotR), Math.round(dy - dotR), Math.max(2, Math.round(dotR * 2)), Math.max(2, Math.round(dotR * 2)));
          }
          ctx.globalAlpha = 1;
        }
      }
    }

    function settled() {
      for (var k in sp) {
        if (Math.abs(sp[k].x - sp[k].t) > 0.004 || Math.abs(sp[k].v) > 0.02) return false;
      }
      return true;
    }

    function scheduleNextBlink() {
      clearTimeout(blinkTimer);
      if (destroyed || reduce) return;
      blinkTimer = setTimeout(function () {
        if (destroyed || document.hidden || !canvas.isConnected) return;
        if (canvas.offsetParent === null) { scheduleNextBlink(); return; }
        blinkUntil = t + 0.13;
        wake();
      }, 2800 + Math.random() * 3200);
    }

    function step(now) {
      raf = 0;
      if (destroyed || !canvas.isConnected) { destroy(); return; }
      if (document.hidden || canvas.offsetParent === null) return;
      var elapsed = now - lastDraw;
      if (elapsed < 34) { raf = requestAnimationFrame(step); return; } // ~28fps crisp pixel rhythm
      var dt = Math.min(0.05, Math.max(0.008, (now - lastFrame) / 1000));
      lastFrame = now;
      lastDraw = now;
      t += dt;

      if (mood !== 'idle' && moodUntil > 0 && now >= moodUntil) {
        mood = 'idle';
        moodUntil = 0;
        dirLook.x = 0;
        dirLook.y = 0;
      }

      var tm = t - moodStart;
      var lookX = 0, lookY = 0;
      if (mood === 'think') {
        if (dirLook.x || dirLook.y) {
          lookX = dirLook.x;
          lookY = dirLook.y;
        } else {
          lookX = (Math.floor(tm / 0.85) % 2 ? -0.8 : 0.85);
          lookY = -0.85;
        }
      } else if (now - ptrLook.last < 1800) {
        lookX = ptrLook.x;
        lookY = ptrLook.y;
      } else if (t < glance.until) {
        lookX = glance.x;
        lookY = glance.y;
      }

      sp.think.t = mood === 'think' ? 1 : 0;
      sp.happy.t = (mood === 'happy' || (t - boopedAt < 0.72)) ? 1 : 0;
      sp.lx.t = reduce ? 0 : lookX;
      sp.ly.t = reduce ? 0 : lookY;
      sp.rz.t = reduce ? 0 : (mood === 'think' ? Math.sin(t * 2.4) * 0.09 + (dirLook.x * 0.08) : (mood === 'happy' ? Math.sin(t * 5.2) * 0.06 : 0));
      sp.open.t = (!reduce && t < blinkUntil && sp.happy.x < 0.3) ? 0 : 1;

      var hopSx = 1, hopSy = 1;
      sp.jump.t = 0;
      if (mood === 'happy' && !reduce) {
        var ph = (tm % 1.05) / 1.05;
        if (ph < 0.16) { hopSy = 0.84; hopSx = 1.12; }
        else if (ph < 0.48) { sp.jump.t = 0.18; hopSy = 1.1; hopSx = 0.92; }
        if (Math.random() < dt * 4.5 && bits.length < 10) {
          var ang = Math.random() * 6.2832;
          bits.push({ x: Math.cos(ang) * 0.72, y: 0.15 + Math.sin(ang) * 0.62, vx: Math.cos(ang) * 0.25, vy: 0.35 + Math.random() * 0.35, life: 0.55, r: 1.15, color: Math.random() < 0.5 ? '#FFD866' : '#FFF4E2' });
        }
      }
      var breath = (reduce || mood !== 'idle') ? 0 : Math.sin(t * 2.2) * 0.015;
      sp.sx.t = hopSx * (1 - breath * 0.5);
      sp.sy.t = hopSy * (1 + breath);

      for (var k in sp) {
        var s = sp[k];
        for (var sub = 0; sub < 2; sub++) {
          var h = dt * 0.5, acc = -s.k * (s.x - s.t) - s.d * s.v;
          s.v += acc * h;
          s.x += s.v * h;
        }
      }
      sp.ax.t = -sp.rz.v * 0.35;
      sp.ay.t = -sp.jump.v * 0.3;

      for (var bi = bits.length - 1; bi >= 0; bi--) {
        var bp = bits[bi];
        bp.life -= dt;
        if (bp.life <= 0) { bits.splice(bi, 1); continue; }
        bp.x += bp.vx * dt;
        bp.y += bp.vy * dt;
        bp.vy -= 1.4 * dt;
      }

      drawFrame();

      var active = mood !== 'idle' || bits.length > 0 || !settled() || t < blinkUntil + 0.15 || (t - boopedAt < 0.8) || (now - ptrLook.last < 1600);
      if (active) {
        raf = requestAnimationFrame(step);
      } else {
        scheduleNextBlink();
      }
    }

    function wake() {
      if (destroyed || document.hidden || !canvas.isConnected) return;
      if (!raf) {
        lastFrame = performance.now();
        lastDraw = 0;
        raf = requestAnimationFrame(step);
      }
    }

    function setMood(nextMood, opt) {
      opt = opt || {};
      var m = (nextMood === 'happy' || nextMood === 'think' || nextMood === 'boop') ? nextMood : 'idle';
      if (m === 'boop') {
        if (!reduce) {
          sp.sy.x = 0.72;
          sp.sx.x = 1.24;
          sp.jump.v += 2.1;
          sp.ay.v -= 8;
          for (var i = 0; i < 6; i++) {
            var a = -Math.PI * 0.5 + (i - 2.5) * 0.46;
            bits.push({ x: 0, y: 0.2, vx: Math.cos(a) * 0.85, vy: -Math.sin(a) * 0.95, life: 0.65, r: 1.3, color: i % 2 ? '#FFD866' : '#FF8FB1' });
          }
        }
        boopedAt = t;
        wake();
        return;
      }
      var was = mood;
      mood = m;
      if (was !== m) moodStart = t;
      moodUntil = (m !== 'idle' && opt.duration) ? (performance.now() + opt.duration) : 0;
      if (opt.dir) {
        var dMap = { deeper: [0, -1], closer: [0, 1], kin: [-1, 0], stranger: [1, 0] };
        var dv = dMap[opt.dir] || [0, 0];
        dirLook.x = dv[0];
        dirLook.y = dv[1];
      } else if (m !== 'think') {
        dirLook.x = 0;
        dirLook.y = 0;
      }
      if (m === 'happy' && !reduce) {
        sp.sy.x = 0.78;
        sp.sx.x = 1.18;
        sp.jump.v += 1.9;
        for (var k = 0; k < 5; k++) {
          var ag = -Math.PI * 0.5 + (k - 2) * 0.5;
          bits.push({ x: Math.cos(ag) * 0.25, y: 0.22, vx: Math.cos(ag) * 0.7, vy: -Math.sin(ag) * 0.85, life: 0.68, r: 1.25, color: k % 2 ? '#FFD866' : '#FFF4E2' });
        }
      }
      if (reduce) {
        sp.happy.x = sp.happy.t = m === 'happy' ? 1 : 0;
        sp.think.x = sp.think.t = m === 'think' ? 1 : 0;
        drawFrame();
      } else {
        wake();
      }
    }

    function setCode(nextCode) {
      if (!isValidCode(nextCode)) return;
      code = nextCode;
      st = decode(code) || DEFAULT;
      lastSpriteKey = '';
      if (st.colour) container.style.setProperty('--bot-col', st.colour);
      drawFrame();
      wake();
    }

    function lookAt(nx, ny) {
      if (reduce || mood !== 'idle') return;
      ptrLook.x = Math.max(-1, Math.min(1, nx));
      ptrLook.y = Math.max(-1, Math.min(1, ny));
      ptrLook.last = performance.now();
      wake();
    }

    function onVis() { if (!document.hidden) wake(); }
    document.addEventListener('visibilitychange', onVis);

    function destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(blinkTimer);
      document.removeEventListener('visibilitychange', onVis);
    }

    drawFrame();
    scheduleNextBlink();
    return { setMood: setMood, setCode: setCode, lookAt: lookAt, wake: wake, destroy: destroy };
  }

  function getStoredCode() {
    try {
      var u = root.__AI && root.__AI.user && root.__AI.user.avatar;
      if (isValidCode(u)) return u;
      var saved = localStorage.getItem('pb-bot');
      if (isValidCode(saved)) return saved;
    } catch (e) {}
    return encode(DEFAULT);
  }

  function setStoredCode(code) {
    if (!isValidCode(code)) return;
    try { localStorage.setItem('pb-bot', code); } catch (e) {}
    if (root.__AI && root.__AI.user) root.__AI.user.avatar = code;
  }

  /* Full-screen glass overlay modal hosting /bot-studio.html */
  var studioModal = null;
  var activeSaveCb = null;

  function closeStudio() {
    if (!studioModal) return;
    studioModal.dataset.open = 'false';
    studioModal.setAttribute('aria-hidden', 'true');
    var frame = studioModal.querySelector('iframe');
    if (frame) setTimeout(function () { if (studioModal.dataset.open !== 'true') frame.src = 'about:blank'; }, 220);
    activeSaveCb = null;
  }

  function ensureStudioModal() {
    if (studioModal) return studioModal;
    studioModal = document.createElement('div');
    studioModal.id = 'ai-bot-studio-modal';
    studioModal.className = 'bot-studio-backdrop';
    studioModal.dataset.open = 'false';
    studioModal.setAttribute('aria-hidden', 'true');
    studioModal.innerHTML = '<div class="bot-studio-shell" role="dialog" aria-modal="true" aria-label="Bot studio"><iframe title="Afterimage Bot Studio" allow="clipboard-write"></iframe></div>';
    document.body.appendChild(studioModal);

    studioModal.addEventListener('click', function (ev) {
      if (ev.target === studioModal) closeStudio();
    });
    root.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && studioModal && studioModal.dataset.open === 'true') {
        ev.stopPropagation();
        closeStudio();
      }
    }, true);
    root.addEventListener('message', function (ev) {
      if (ev.origin !== location.origin || !ev.data || typeof ev.data !== 'object') return;
      if (ev.data.type === 'afterimage:avatar-close') {
        closeStudio();
      } else if (ev.data.type === 'afterimage:avatar-save' && isValidCode(ev.data.code)) {
        var code = ev.data.code;
        setStoredCode(code);
        var cb = activeSaveCb;
        root.dispatchEvent(new CustomEvent('ai:avatar-updated', { detail: { code: code } }));
        if (typeof cb === 'function') cb(code);
        setTimeout(closeStudio, 260);
      }
    });
    return studioModal;
  }

  function openStudio(opts) {
    opts = opts || {};
    var modal = ensureStudioModal();
    var code = isValidCode(opts.code) ? opts.code : getStoredCode();
    activeSaveCb = typeof opts.onSave === 'function' ? opts.onSave : null;
    var frame = modal.querySelector('iframe');
    frame.src = '/bot-studio.html?embedded=1&v=3&code=' + encodeURIComponent(code);
    modal.dataset.open = 'true';
    modal.setAttribute('aria-hidden', 'false');
  }

  root.AfterimageAvatar = {
    DEFAULT: DEFAULT,
    DEFAULT_CODE: encode(DEFAULT),
    encode: encode,
    decode: decode,
    isValidCode: isValidCode,
    randomCode: randomCode,
    renderSVG: renderSVG,
    mountLive: mountLive,
    getStoredCode: getStoredCode,
    setStoredCode: setStoredCode,
    openStudio: openStudio,
    closeStudio: closeStudio,
  };
})(typeof window !== 'undefined' ? window : globalThis);
