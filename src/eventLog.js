import { createHash, timingSafeEqual } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';

const MAX_MEM = 500;
const ADMIN_COOKIE = 'ai_admin';

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (!ba.length || ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function tokenFor(secret) {
  return createHash('sha256').update(`afterimage-admin-v1:${secret}`).digest('hex');
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function csvCell(v) {
  const s = typeof v === 'string' ? v : JSON.stringify(v ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * Append-only JSONL research log for studying user prompts, AI readings, form overrides, and drift paths.
 * Stored at <DATA_DIR>/logs/events.jsonl and optionally forwarded to LOG_WEBHOOK_URL.
 */
export function createEventLogger(rootDir) {
  const rawDataDir = (process.env.DATA_DIR || '').trim();
  const dataDir = rawDataDir
    ? (isAbsolute(rawDataDir) ? rawDataDir : join(rootDir, rawDataDir))
    : join(rootDir, 'data');
  const filePath = join(dataDir, 'logs', 'events.jsonl');
  const webhookUrl = (process.env.LOG_WEBHOOK_URL || '').trim();

  const mem = [];
  if (existsSync(filePath)) {
    try {
      const lines = readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
      for (const line of lines.slice(-MAX_MEM)) {
        try { mem.push(JSON.parse(line)); } catch {}
      }
    } catch {}
  }

  function record(event) {
    const entry = { ts: new Date().toISOString(), ...event };
    mem.push(entry);
    if (mem.length > MAX_MEM) mem.shift();

    try {
      mkdirSync(dirname(filePath), { recursive: true });
      appendFileSync(filePath, `${JSON.stringify(entry)}\n`, 'utf8');
    } catch (e) {
      console.error('[eventLog] write failed:', e.message);
    }

    if (webhookUrl) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        signal: AbortSignal.timeout(4000),
      }).catch(() => {});
    }
    return entry;
  }

  function readAll(limit = 500) {
    if (existsSync(filePath)) {
      try {
        const lines = readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
        return lines.slice(-limit).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
      } catch {}
    }
    return mem.slice(-limit);
  }

  function readRawJsonl() {
    if (existsSync(filePath)) {
      try { return readFileSync(filePath, 'utf8'); } catch {}
    }
    return mem.map((e) => JSON.stringify(e)).join('\n') + (mem.length ? '\n' : '');
  }

  function summaryData(limit = 500) {
    const events = readAll(limit).reverse();
    const keeps = events.filter((e) => e.type === 'keep');
    const dirs = events.filter((e) => e.type === 'direction');
    const drifts = events.filter((e) => e.type === 'drift_expand' && !e.prefetch);
    const strangers = events.filter((e) => e.type === 'stranger_dial');
    const overrides = events.filter((e) => e.type === 'form_change');
    const visitors = new Set(events.map((e) => e.sid).filter(Boolean)).size;
    const avgKeepMs = keeps.length ? Math.round(keeps.reduce((a, b) => a + (b.ms || 0), 0) / keeps.length) : 0;
    const dirCounts = { deeper: 0, closer: 0, kin: 0, stranger: 0 };
    for (const d of dirs) {
      if (d.dir && d.dir in dirCounts) dirCounts[d.dir]++;
    }
    return {
      updated_at: new Date().toISOString(),
      stats: {
        total: events.length,
        visitors,
        keeps: keeps.length,
        directions: dirs.length,
        dir_counts: dirCounts,
        drifts: drifts.length,
        strangers: strangers.length,
        overrides: overrides.length,
        avg_keep_ms: avgKeepMs,
      },
      events,
    };
  }

  function toCsv() {
    const rows = readAll(5000);
    const cols = ['ts', 'type', 'sid', 'ip', 'device', 'model', 'keep_id', 'raw_keep', 'keep_form', 'source_attribution', 'essence', 'feeling_tension', 'base_proposition', 'deeper_title', 'closer_title', 'kin_title', 'stranger_title', 'dir', 'from_title', 'to_title', 'node_id', 'far', 'ms', 'detail'];
    const header = cols.join(',');
    const body = rows.map((r) => cols.map((c) => {
      if (c === 'detail') {
        if (r.type === 'direction') return csvCell(`${r.dir}: ${r.from_title || ''} -> ${r.to_title || ''}`);
        if (r.type === 'drift_expand') return csvCell((r.outputs || []).map((o) => `${o.lens}(${o.form}): ${o.title}`).join(' | '));
        if (r.type === 'stranger_dial') return csvCell(`${r.form || ''}: ${r.title || ''}`);
        if (r.type === 'form_change') return csvCell(`changed -> ${r.new_form}`);
        if (r.type === 'error') return csvCell(`${r.route} ${r.status}: ${r.message}`);
        return csvCell('');
      }
      return csvCell(r[c] ?? '');
    }).join(','));
    return [header, ...body].join('\n');
  }

  function adminSecret() {
    return (process.env.ADMIN_LOG_KEY || '').trim();
  }

  function isAuthorized(req, url) {
    const secret = adminSecret();
    if (!secret) return { ok: false, configured: false, status: 404, error: 'Not found.' };
    const cookies = parseCookies(req.headers?.cookie);
    const mAdm = String(cookies.__session || '').match(/(?:^|\.)a\.([a-f0-9]{64})(?:\.|$)/);
    const tok = (mAdm && mAdm[1]) || cookies[ADMIN_COOKIE] || '';
    if (tok && safeEqual(tok, tokenFor(secret))) {
      return { ok: true, configured: true };
    }
    const provided = url.searchParams.get('key') || req.headers['x-admin-key'] || '';
    if (provided && safeEqual(provided, secret)) {
      return { ok: true, configured: true };
    }
    return { ok: false, configured: true, status: 401, error: 'Unauthorized.' };
  }

  function verifyPassword(password, req) {
    const secret = adminSecret();
    if (!secret || !safeEqual(password, secret)) return null;
    const cookies = parseCookies(req.headers?.cookie);
    const mSid = String(cookies.__session || '').match(/(?:^|\.)s\.([a-f0-9]{16,32})(?:\.|$)/);
    const sidPart = mSid ? `s.${mSid[1]}.` : '';
    const isHttps = String(req.headers?.['x-forwarded-proto'] || '').includes('https') || process.env.FORCE_SECURE_COOKIE === '1';
    return `__session=${sidPart}a.${tokenFor(secret)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${isHttps ? '; Secure' : ''}`;
  }

  function clearCookieHeader() {
    return `__session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
  }

  function renderLoginHtml(errMsg = '') {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Afterimage · Research Logs</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#09090e;color:#ece7df;font:400 14px/1.5 system-ui,-apple-system,sans-serif;padding:24px}
  .card{width:100%;max-width:360px;background:#11111a;border:1px solid #222130;border-radius:14px;padding:28px 24px}
  h1{margin:0 0 6px;font-size:20px;font-weight:500}
  p{margin:0 0 18px;color:#85829a;font-size:13px}
  input{width:100%;background:#09090e;border:1px solid #2c2b38;color:#ece7df;padding:10px 12px;border-radius:8px;font:inherit;margin-bottom:12px}
  input:focus{outline:none;border-color:#6fc3d9}
  button{width:100%;background:#ece7df;color:#09090e;border:0;padding:10px 14px;border-radius:8px;font:500 14px system-ui,sans-serif;cursor:pointer}
  button:hover{opacity:.92}
  .err{color:#ff6b6b;font-size:12.5px;margin-bottom:12px}
</style>
</head>
<body>
  <form class="card" method="POST" action="/admin/logs/login" id="f">
    <h1>Afterimage · Research Logs</h1>
    <p>Enter the password to view live user prompts and takes.</p>
    ${errMsg ? `<div class="err">${escHtml(errMsg)}</div>` : '<div class="err" id="err" hidden></div>'}
    <input type="password" name="password" id="pw" placeholder="Password" autocomplete="current-password" autofocus required />
    <button type="submit">Unlock</button>
  </form>
  <script>
    document.getElementById('f').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = document.getElementById('pw').value;
      const err = document.getElementById('err');
      const r = await fetch('/admin/logs/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
      if (r.ok) { location.href = '/admin/logs'; return; }
      if (err) { err.textContent = 'Incorrect password.'; err.hidden = false; }
    });
  </script>
</body>
</html>`;
  }

  function renderAdminHtml() {
    const initial = summaryData(500);
    const jsonBoot = JSON.stringify(initial).replace(/</g, '\\u003c');
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Afterimage · Live Prompt & Take Logs</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#09090e;color:#ece7df;font:400 14px/1.5 system-ui,-apple-system,sans-serif;padding:24px}
  .wrap{max-width:1040px;margin:0 auto}
  header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px}
  h1{margin:0;font-size:22px;font-weight:500}
  .live-meta{font-size:12px;color:#85829a;margin-top:2px}
  .live-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#4ade80;margin-right:6px;vertical-align:middle}
  .btns{display:flex;gap:8px;flex-wrap:wrap}
  a.btn,button.btn{background:#161622;border:1px solid #2c2b38;color:#ece7df;padding:7px 13px;border-radius:8px;text-decoration:none;font:inherit;font-size:13px;cursor:pointer}
  a.btn:hover,button.btn:hover{border-color:#85829a}
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:20px}
  .stat{background:#11111a;border:1px solid #222130;border-radius:10px;padding:12px 14px}
  .stat b{display:block;font-size:22px;font-weight:500;color:#fff}
  .stat span{font-size:12px;color:#85829a}
  .filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;align-items:center}
  .filters button{background:#11111a;border:1px solid #2c2b38;color:#a8a5b4;padding:5px 12px;border-radius:99px;cursor:pointer;font-size:12.5px}
  .filters button.on{background:#ece7df;color:#09090e;border-color:#ece7df}
  .filters input{margin-left:auto;background:#11111a;border:1px solid #2c2b38;color:#ece7df;padding:6px 12px;border-radius:8px;min-width:220px}
  .row{background:#11111a;border:1px solid #1f1e2c;border-radius:10px;padding:14px 16px;margin-bottom:10px}
  .row-top{display:flex;gap:10px;align-items:center;font-size:12px;color:#85829a;margin-bottom:6px}
  .badge{padding:2px 8px;border-radius:99px;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
  .badge.keep{background:#2d2215;color:#f2a65a}
  .badge.direction{background:#182b24;color:#4ade80}
  .badge.drift_expand{background:#142830;color:#6fc3d9}
  .badge.stranger_dial{background:#261a30;color:#cf7dff}
  .badge.form_change{background:#1a2b20;color:#7ed99b}
  .badge.error{background:#32171b;color:#ff6b6b}
  .sid-btn{background:#191926;border:1px solid #2b2a3a;color:#c9c4bc;border-radius:6px;padding:1px 7px;font-size:11.5px;cursor:pointer}
  .sid-btn:hover{border-color:#85829a;color:#fff}
  .uinfo{color:#8e8ba3;font-size:11.5px}
  .prompt{font-family:Georgia,serif;font-size:17px;color:#fff;margin-bottom:6px}
  .meta{font-size:12.5px;color:#a8a5b4;margin-bottom:4px}
  .sub{font-size:13px;color:#c9c4bc;margin-bottom:3px}
  .lenses{font-size:12.5px;color:#85829a;margin-top:4px}
  .empty{color:#85829a;padding:40px 0;text-align:center}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>Afterimage · Live Prompt &amp; Take Logs</h1>
      <div class="live-meta"><span class="live-dot" id="dot"></span><span id="sync">Auto-updating every 10s</span></div>
    </div>
    <div class="btns">
      <button class="btn" id="liveToggle">Live: On</button>
      <a class="btn" href="/admin/logs.csv">Download CSV</a>
      <a class="btn" href="/admin/logs.jsonl">Download JSONL</a>
      <button class="btn" id="logoutBtn">Log out</button>
    </div>
  </header>
  <section class="stats" id="stats"></section>
  <div class="filters" id="filters">
    <button class="on" data-f="all">All</button>
    <button data-f="keep">Keeps</button>
    <button data-f="direction">Directions</button>
    <button data-f="drift_expand">Drifts</button>
    <button data-f="stranger_dial">Stranger Dial</button>
    <button data-f="form_change">Form Overrides</button>
    <button data-f="error">Errors</button>
    <input id="q" type="search" placeholder="Filter prompts, visitors, directions, IP..." />
  </div>
  <main id="list"></main>
</div>
<script>
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  let data = ${jsonBoot};
  let curFilter = 'all';
  let live = true;

  function render() {
    const s = data.stats || {};
    const dc = s.dir_counts || {};
    const dirSummary = '↑' + (dc.deeper || 0) + ' ↓' + (dc.closer || 0) + ' ←' + (dc.kin || 0) + ' →' + (dc.stranger || 0);
    document.getElementById('stats').innerHTML =
      '<div class="stat"><b>' + (s.visitors || 0) + '</b><span>Unique Visitors</span></div>' +
      '<div class="stat"><b>' + (s.keeps || 0) + '</b><span>Prompts Kept</span></div>' +
      '<div class="stat"><b>' + (s.directions || 0) + '</b><span>Direction Clicks (' + dirSummary + ')</span></div>' +
      '<div class="stat"><b>' + (s.drifts || 0) + '</b><span>Drift Expands</span></div>' +
      '<div class="stat"><b>' + (s.strangers || 0) + '</b><span>How Far Adjustments</span></div>' +
      '<div class="stat"><b>' + (s.avg_keep_ms ? (s.avg_keep_ms / 1000).toFixed(1) + 's' : '—') + '</b><span>Avg Keep Time</span></div>';

    const q = (document.getElementById('q').value || '').toLowerCase();
    const filtered = (data.events || []).filter((e) => {
      if (e.prefetch && curFilter === 'all') return false;
      if (curFilter !== 'all' && e.type !== curFilter) return false;
      if (!q) return true;
      return JSON.stringify(e).toLowerCase().includes(q);
    });

    const ARROWS = { deeper: '↑ Deeper', closer: '↓ Closer', kin: '← Kin', stranger: '→ Stranger' };
    document.getElementById('list').innerHTML = filtered.length ? filtered.map((e) => {
      let body = '';
      if (e.type === 'keep') {
        body = '<div class="prompt">“' + esc(e.raw_keep) + '”</div>' +
          '<div class="meta">Form: <b>' + esc(e.keep_form) + '</b>' + (e.source_attribution ? ' · Source: <b>' + esc(e.source_attribution) + '</b>' : '') + (e.model ? ' · Model: ' + esc(e.model) : '') + ' · ' + (e.ms || 0) + 'ms</div>' +
          '<div class="sub"><b>Essence:</b> ' + esc(e.essence) + '</div>' +
          '<div class="sub"><b>Feeling:</b> ' + esc(e.feeling_tension) + ' · <b>Base:</b> ' + esc(e.base_proposition) + '</div>' +
          '<div class="lenses">↑ ' + esc(e.deeper_title) + ' · ↓ ' + esc(e.closer_title) + ' · ← ' + esc(e.kin_title) + ' · → ' + esc(e.stranger_title) + '</div>';
      } else if (e.type === 'direction') {
        body = '<div class="sub"><b>' + esc(ARROWS[e.dir] || e.dir || '') + '</b> · “' + esc(e.from_title || e.from_id) + '” → <b>“' + esc(e.to_title || e.to_id) + '”</b></div>' +
          '<div class="meta">Trail step ' + (e.trail_len || 1) + ' · How far: ' + (e.far || 4) + '/5' + (e.model ? ' · Model: ' + esc(e.model) : '') + '</div>';
      } else if (e.type === 'drift_expand') {
        const outs = (e.outputs || []).map((o) => esc(o.lens) + '(' + esc(o.form) + '): ' + esc(o.title)).join(' · ');
        body = '<div class="meta">From <b>' + esc(e.node_id) + '</b> (via ' + esc(e.came_from || 'direct') + ', trail=' + (e.trail_len || 1) + ', far=' + (e.far || 4) + (e.force ? ', refresh' : '') + (e.prefetch ? ', bg-prefetch' : '') + (e.model ? ', ' + esc(e.model) : '') + ') · ' + (e.ms || 0) + 'ms</div><div class="lenses">' + outs + '</div>';
      } else if (e.type === 'stranger_dial') {
        body = '<div class="meta">Node <b>' + esc(e.node_id) + '</b> · How far: <b>' + e.far + '/5</b>' + (e.model ? ' · ' + esc(e.model) : '') + ' · ' + (e.ms || 0) + 'ms</div><div class="lenses">→ ' + esc(e.form) + ': ' + esc(e.title) + '</div>';
      } else if (e.type === 'form_change') {
        body = '<div class="meta">User overrode <b>' + esc(e.keep_id) + '</b> → <b>' + esc(e.new_form) + '</b></div>';
      } else {
        body = '<div class="meta">' + esc(e.route || '') + ' (' + esc(e.status || '') + '): ' + esc(e.message || '') + '</div>';
      }
      const sidShort = (e.sid || '').slice(0, 8);
      const uinfo = [e.device, e.ip, e.country].filter(Boolean).join(' · ');
      return '<article class="row"><div class="row-top"><span class="badge ' + esc(e.type) + '">' + esc(e.type) + '</span>' +
        (sidShort ? '<button class="sid-btn" data-sid="' + esc(sidShort) + '" title="Filter this visitor">' + esc(sidShort) + '</button>' : '') +
        (uinfo ? '<span class="uinfo">' + esc(uinfo) + '</span>' : '') +
        '<time>' + esc(new Date(e.ts).toLocaleString()) + '</time></div>' + body + '</article>';
    }).join('') : '<p class="empty">No matching events yet.</p>';
    document.querySelectorAll('.sid-btn').forEach((b) => b.addEventListener('click', () => {
      document.getElementById('q').value = b.dataset.sid;
      render();
    }));
  }

  async function poll() {
    if (!live || document.hidden) return;
    try {
      const r = await fetch('/admin/logs.json', { cache: 'no-store' });
      if (r.status === 401) { location.reload(); return; }
      if (!r.ok) return;
      data = await r.json();
      render();
      document.getElementById('sync').textContent = 'Updated ' + new Date().toLocaleTimeString();
    } catch {}
  }

  document.querySelectorAll('#filters button').forEach((b) => b.addEventListener('click', () => {
    curFilter = b.dataset.f;
    document.querySelectorAll('#filters button').forEach((x) => x.classList.toggle('on', x === b));
    render();
  }));
  document.getElementById('q').addEventListener('input', render);
  document.getElementById('liveToggle').addEventListener('click', (e) => {
    live = !live;
    e.target.textContent = live ? 'Live: On' : 'Live: Paused';
    document.getElementById('dot').style.background = live ? '#4ade80' : '#85829a';
    if (live) poll();
  });
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await fetch('/admin/logs/logout', { method: 'POST' });
    location.reload();
  });

  render();
  setInterval(poll, 10000);
</script>
</body>
</html>`;
  }

  return { filePath, record, readAll, readRawJsonl, summaryData, toCsv, isAuthorized, verifyPassword, clearCookieHeader, renderLoginHtml, renderAdminHtml };
}
