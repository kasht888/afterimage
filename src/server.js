import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createAuthManager } from './auth.js';
import { convertSource } from './converter.js';
import { createEventLogger } from './eventLog.js';
import { createLLMClient, loadEnv } from './llmClient.js';
import { createMediaFetcher } from './mediaFetch.js';
import { fetchReaderContent } from './reader.js';
import { createSessionManager } from './sessions.js';
import { createSocialStore } from './socialStore.js';
import { loadSkills } from './skillLoader.js';
import { synthesisToUiState } from './uiAdapter.js';
import { webSearchProvider } from './webSearch.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UI_DIR = resolve(ROOT, 'public', 'ui');
const cliPort = process.env.PORT;
loadEnv(ROOT);

const PORT = Number(cliPort || process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

const llm = createLLMClient(ROOT);
const media = createMediaFetcher(ROOT);
const sessions = createSessionManager(ROOT, llm, media);
const eventLog = createEventLogger(ROOT);
const auth = createAuthManager(ROOT);
const social = createSocialStore(ROOT, { auth });

const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);
const inlineJSON = (v) => JSON.stringify(v).replace(/</g, '\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
};

const uiIndexTemplate = readFileSync(join(UI_DIR, 'index.html'), 'utf8');
const BOOT_VER = Date.now().toString(36);
const staticCache = new Map();

function serveStatic(req, res, urlPath) {
  const clean = normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const full = resolve(UI_DIR, clean.replace(/^[/\\]+/, ''));
  if (!full.startsWith(UI_DIR) || !existsSync(full) || !statSync(full).isFile()) return false;
  const ext = extname(full).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  let entry = staticCache.get(full);
  if (!entry) {
    const raw = readFileSync(full);
    const compressible = /\.(css|js|mjs|svg|txt|json|html)$/i.test(ext) && raw.length > 1024;
    entry = { raw, gz: compressible ? gzipSync(raw, { level: 6 }) : null };
    staticCache.set(full, entry);
  }
  const acceptsGz = entry.gz && /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
  const cacheCtl = ext === '.woff2' || ext === '.svg' ? 'public, max-age=86400' : 'public, max-age=60';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheCtl,
    'X-Content-Type-Options': 'nosniff',
    ...(acceptsGz ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
  });
  res.end(acceptsGz ? entry.gz : entry.raw);
  return true;
}

function send(req, res, status, body, contentType = 'application/json; charset=utf-8', cache = 'no-store', extraHeaders = {}) {
  const raw = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const useGzip = raw.length > 1024 && /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
  const payload = useGzip ? gzipSync(raw, { level: 6 }) : raw;
  res.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
    ...(useGzip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
    ...extraHeaders,
  });
  res.end(payload);
}

async function readJSON(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 256 * 1024) throw Object.assign(new Error('Request too large.'), { status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body.'), { status: 400 });
  }
}

function parseDevice(ua = '') {
  const s = String(ua);
  const os = /Android/i.test(s) ? 'Android' : /iPhone|iPad|iPod/i.test(s) ? 'iOS' : /Windows/i.test(s) ? 'Windows' : /Mac OS X/i.test(s) ? 'macOS' : /Linux/i.test(s) ? 'Linux' : 'Other';
  const br = /Edg\//i.test(s) ? 'Edge' : /OPR\//i.test(s) ? 'Opera' : /Firefox\//i.test(s) ? 'Firefox' : /Chrome\//i.test(s) ? 'Chrome' : /Safari\//i.test(s) ? 'Safari' : 'Browser';
  return `${os} · ${br}`;
}

function reqMeta(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = xff || req.socket?.remoteAddress || '';
  const device = parseDevice(req.headers['user-agent'] || '');
  const country = String(req.headers['cf-ipcountry'] || req.headers['x-appengine-country'] || '').trim();
  return { ip, device, ...(country && country !== 'ZZ' ? { country } : {}) };
}

function synthesisResponse(doc, driftStore) {
  return {
    raw_markdown: doc.raw_markdown,
    ui: synthesisToUiState(doc, driftStore.read()),
    sections: {
      frontmatter: doc.frontmatter,
      ledger: doc.ledger,
      kin: doc.kin,
      stranger: doc.stranger,
      deeper: doc.deeper,
      closer: doc.closer,
    },
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `127.0.0.1:${PORT}`}`);
  const path = url.pathname;

  try {
    if (req.method === 'GET' && path === '/health') {
      return send(req, res, 200, {
        ok: true,
        provider: llm.config.provider,
        model: llm.config.model,
        vertex: Boolean(llm.config.vertex),
        vertex_location: llm.config.vertex?.location || null,
        cerebras: Boolean(llm.config.cerebrasApiKey),
        groq_backup: Boolean(llm.config.groqBackupKey),
        web_search: webSearchProvider(),
        auth_db: auth.dbEngine,
        mail_provider: auth.mailProvider,
        uptime_s: Math.round(process.uptime()),
      });
    }

    if (req.method === 'POST' && path === '/admin/logs/login') {
      const body = await readJSON(req);
      const cookie = eventLog.verifyPassword(body.password || '', req);
      if (!cookie) return send(req, res, 401, { error: 'Incorrect password.' });
      return send(req, res, 200, { ok: true }, 'application/json; charset=utf-8', 'no-store', { 'Set-Cookie': cookie });
    }

    if (req.method === 'POST' && path === '/admin/logs/logout') {
      return send(req, res, 200, { ok: true }, 'application/json; charset=utf-8', 'no-store', { 'Set-Cookie': eventLog.clearCookieHeader() });
    }

    if (req.method === 'GET' && (path === '/admin/logs' || path === '/admin/logs.json' || path === '/admin/logs.jsonl' || path === '/admin/logs.csv')) {
      const auth = eventLog.isAuthorized(req, url);
      if (!auth.ok) {
        if (path === '/admin/logs' && auth.configured) {
          return send(req, res, 200, eventLog.renderLoginHtml(), 'text/html; charset=utf-8', 'no-store');
        }
        return send(req, res, auth.status, { error: auth.error });
      }
      if (path === '/admin/logs.json') {
        return send(req, res, 200, eventLog.summaryData(500), 'application/json; charset=utf-8', 'no-store');
      }
      if (path === '/admin/logs.jsonl') {
        return send(req, res, 200, eventLog.readRawJsonl(), 'application/x-ndjson; charset=utf-8', 'no-store', {
          'Content-Disposition': 'attachment; filename="afterimage-logs.jsonl"',
        });
      }
      if (path === '/admin/logs.csv') {
        return send(req, res, 200, eventLog.toCsv(), 'text/csv; charset=utf-8', 'no-store', {
          'Content-Disposition': 'attachment; filename="afterimage-logs.csv"',
        });
      }
      return send(req, res, 200, eventLog.renderAdminHtml(), 'text/html; charset=utf-8', 'no-store');
    }

    if (req.method === 'GET' && (path.startsWith('/assets/') || path.startsWith('/scenes/') || path.startsWith('/icons/') || path.startsWith('/css/') || path.startsWith('/js/') || path === '/manifest.webmanifest' || path === '/sw.js' || path === '/licenses.txt' || path === '/trees.mp4' || path === '/bot-studio.html' || path === '/bot-avatar.js' || path === '/live-extras.js' || path === '/trails-redesign.js' || path === '/holo-share.js' || path === '/cosmos-constellation.js' || path === '/social-cosmos.js' || path === '/social-cosmos.css' || path === '/live-overrides.css' || path === '/mobile-overrides.css' || path === '/mobile-ux.js')) {
      if (serveStatic(req, res, path)) return;
      return send(req, res, 404, { error: 'Asset not found.' });
    }

    if (req.method === 'GET' && path === '/api/auth/me') {
      const user = auth.getUser(req);
      return send(req, res, 200, { user: user ? { username: user.username, email: user.email || null, email_verified: Boolean(user.email_verified), avatar: user.avatar || null } : null });
    }

    if (req.method === 'POST' && path === '/api/auth/signup') {
      const body = await readJSON(req);
      const out = await auth.signup(req, body.username, body.password, body.email, body.avatar || null);
      return send(req, res, 200, out, 'application/json; charset=utf-8', 'no-store');
    }

    if (req.method === 'POST' && path === '/api/auth/verify') {
      const body = await readJSON(req);
      const out = auth.verifyCode(req, body.email, body.code);
      return send(req, res, 200, { ok: true, user: { username: out.user.username, email: out.user.email, email_verified: true, avatar: out.user.avatar || null } }, 'application/json; charset=utf-8', 'no-store', { 'Set-Cookie': out.setCookie });
    }

    if (req.method === 'POST' && path === '/api/auth/resend-verification') {
      const body = await readJSON(req);
      const out = await auth.resendVerification(req, body.email);
      return send(req, res, 200, out, 'application/json; charset=utf-8', 'no-store');
    }

    if (req.method === 'GET' && path === '/verify-email') {
      const token = url.searchParams.get('token') || '';
      try {
        const out = auth.verifyLinkToken(req, token);
        res.writeHead(302, {
          Location: '/?verified=1',
          'Set-Cookie': out.setCookie,
          'Cache-Control': 'no-store',
        });
        return res.end();
      } catch (err) {
        const html = `<!doctype html><html><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#09090e;color:#ece7df;font-family:system-ui,sans-serif;padding:24px;"><div style="max-width:420px;text-align:center;"><h1 style="font-weight:400;margin:0 0 10px;">Verification link invalid</h1><p style="color:#a8a5b4;margin:0 0 20px;">${String(err.message || 'Expired or invalid link.').replace(/[<>&]/g, '')}</p><a href="/" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#f2a65a;color:#141008;text-decoration:none;font-weight:500;">Back to Afterimage</a></div></body></html>`;
        return send(req, res, 400, html, 'text/html; charset=utf-8', 'no-store');
      }
    }

    if (req.method === 'POST' && path === '/api/auth/login') {
      const body = await readJSON(req);
      try {
        const out = auth.login(req, body.username, body.password);
        return send(req, res, 200, { ok: true, user: { username: out.user.username, email: out.user.email || null, email_verified: Boolean(out.user.email_verified), avatar: out.user.avatar || null } }, 'application/json; charset=utf-8', 'no-store', { 'Set-Cookie': out.setCookie });
      } catch (err) {
        if (err.requires_verification) {
          return send(req, res, 403, {
            error: err.message,
            requires_verification: true,
            email: err.email,
            masked_email: err.masked_email,
          }, 'application/json; charset=utf-8', 'no-store');
        }
        throw err;
      }
    }

    if (req.method === 'GET' && path === '/api/auth/firebase-config') {
      return send(req, res, 200, auth.firebaseConfig(), 'application/json; charset=utf-8', 'no-store');
    }

    if (req.method === 'POST' && path === '/api/auth/firebase') {
      const body = await readJSON(req);
      const out = await auth.loginWithFirebase(req, body.idToken, {
        avatar: body.avatar || null,
        username: body.username || '',
      });
      return send(
        req,
        res,
        200,
        { ok: true, user: { username: out.user.username, email: out.user.email || null, phone: out.user.phone || null, email_verified: Boolean(out.user.email_verified), avatar: out.user.avatar || null } },
        'application/json; charset=utf-8',
        'no-store',
        { 'Set-Cookie': out.setCookie }
      );
    }

    if (req.method === 'POST' && path === '/api/auth/avatar') {
      const body = await readJSON(req);
      const out = auth.setAvatar(req, body.avatar);
      return send(req, res, 200, out);
    }

    if (req.method === 'POST' && path === '/api/auth/logout') {
      const out = auth.logout(req);
      return send(req, res, 200, { ok: true }, 'application/json; charset=utf-8', 'no-store', { 'Set-Cookie': out.setCookie });
    }

    if ((req.method === 'POST' && path === '/api/auth/delete-account') || (req.method === 'DELETE' && path === '/api/auth/account')) {
      const out = auth.deleteAccount(req);
      social.removeUser(out.deleted_uid);
      eventLog.record({ type: 'delete_account', sid: `u_${out.deleted_uid}`, username: out.username, ...reqMeta(req) });
      return send(req, res, 200, { ok: true }, 'application/json; charset=utf-8', 'no-store', { 'Set-Cookie': out.setCookie });
    }

    if (req.method === 'GET' && path === '/api/models') {
      return send(req, res, 200, { models: llm.listModels() });
    }

    if (req.method === 'GET' && path === '/api/skills') {
      return send(req, res, 200, { skills: loadSkills(ROOT) });
    }

    if (req.method === 'GET' && path === '/api/image') {
      return send(req, res, 200, { url: null }, 'application/json; charset=utf-8', 'public, max-age=3600');
    }

    if (req.method === 'GET' && path === '/api/reader') {
      const targetUrl = url.searchParams.get('url') || '';
      const q = url.searchParams.get('q') || '';
      const src = url.searchParams.get('src') || '';
      const form = url.searchParams.get('form') || '';
      const filter = url.searchParams.get('filter') || 'open';
      const data = await fetchReaderContent(targetUrl, { q, src, form, filter, fallbackLookup: media.lookupSource });
      const cacheHdr = data.ok && data.mode === 'article' && !data.recoveredFrom ? 'public, max-age=1800' : 'no-store';
      return send(req, res, data.ok ? 200 : 400, data, 'application/json; charset=utf-8', cacheHdr);
    }

    if (req.method === 'GET' && path === '/api/source') {
      const q = url.searchParams.get('q') || '';
      const src = url.searchParams.get('src') || '';
      const form = url.searchParams.get('form') || '';
      const filter = url.searchParams.get('filter') || 'open';
      const info = await media.lookupSource({ title: q, source: src, form, filter });
      const cacheHdr = info?.verified && info?.url ? 'public, max-age=3600' : 'no-store';
      return send(req, res, 200, info, 'application/json; charset=utf-8', cacheHdr);
    }

    if (req.method === 'POST' && path === '/api/convert') {
      const body = await readJSON(req);
      if (!body.prompt || !body.source_text) {
        return send(req, res, 400, { error: 'prompt and source_text are required.' });
      }
      const out = await convertSource({
        llm,
        prompt: body.prompt,
        sourceText: body.source_text,
        sourceAttribution: body.source_attribution || '',
      });
      return send(req, res, 200, out);
    }

    // ---- Session-scoped routes (private per-visitor field via HttpOnly cookie) ----
    const ctx = sessions.forRequest(req);
    const cookieHdr = ctx.setCookie ? { 'Set-Cookie': ctx.setCookie } : {};

    if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
      const uiState = synthesisToUiState(ctx.store.read(), ctx.driftStore.read());
      uiState.models = llm.listModels();
      uiState.savedTrails = ctx.readTrails();
      const curUser = auth.getUser(req);
      uiState.user = curUser
        ? { username: curUser.username, avatar: curUser.avatar || null, plan: curUser.plan || 'free', swipes_used: curUser.swipes_used || 0, swipes_limit: curUser.swipes_limit ?? 50 }
        : null;
      const stateJson = inlineJSON(uiState);
      const html = uiIndexTemplate.includes('/*STATE*/null')
        ? uiIndexTemplate.replace('/*STATE*/null', stateJson)
        : uiIndexTemplate
            .replace(/<script\s+type="module"/i, `<script>window.__AI = ${stateJson};</script>\n  <script src="/bot-avatar.js?v=${BOOT_VER}"></script>\n  <script src="/holo-share.js?v=${BOOT_VER}"></script>\n  <script src="/cosmos-constellation.js?v=${BOOT_VER}"></script>\n  <script src="/live-extras.js?v=${BOOT_VER}"></script>\n  <script src="/social-cosmos.js?v=${BOOT_VER}"></script>\n  <script src="/trails-redesign.js?v=${BOOT_VER}"></script>\n  <script src="/mobile-ux.js?v=${BOOT_VER}"></script>\n  <script type="module"`)
            .replace(/<\/head>/i, `  <link rel="stylesheet" href="/live-overrides.css?v=${BOOT_VER}" />\n  <link rel="stylesheet" href="/social-cosmos.css?v=${BOOT_VER}" />\n  <link rel="stylesheet" href="/mobile-overrides.css?v=${BOOT_VER}" />\n</head>`);
      return send(req, res, 200, html, 'text/html; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'GET' && path === '/synthesis') {
      if (process.env.ALLOW_PUBLIC_SYNTHESIS !== '1') {
        return send(req, res, 404, { error: 'Not found.' });
      }
      const doc = ctx.store.read();
      return send(req, res, 200, doc.raw_markdown, 'text/plain; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'GET' && path === '/api/social/cosmos') {
      const curUser = auth.getUser(req);
      const doc = ctx.store.read();
      const ledger = doc.ledger || [];
      const dayAgo = Date.now() - 36 * 60 * 60 * 1000;
      const dailyItems = ledger.filter((k) => {
        const ts = Date.parse(k.timestamp || k.created_at || '');
        return Number.isFinite(ts) && ts >= dayAgo;
      });
      const recentSlice = dailyItems.length ? dailyItems.slice(-8) : ledger.slice(-4);
      const dailyEssence = recentSlice
        .map((k) => `${k.raw_keep || ''} ${k.essence || ''} ${k.feeling_tension || ''} ${k.base_proposition || ''}`)
        .join(' ');
      const userEssence = ledger.slice(-16)
        .map((k) => `${k.essence || ''} ${k.feeling_tension || ''} ${k.base_proposition || ''}`)
        .join(' ');
      const userTraces = ledger.slice(-30).map((k) => ({
        id: k.keep_id,
        title: k.raw_keep || k.essence || '',
        essence: `${k.essence || ''} ${k.feeling_tension || ''} ${k.base_proposition || ''}`,
        text: k.raw_keep || '',
      }));
      const data = social.getSocialCosmos({ uid: curUser?.uid || null, dailyEssence, userEssence, userTraces });
      return send(req, res, 200, { ok: true, ...data }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/social/publish') {
      const curUser = auth.getUser(req);
      if (!curUser) return send(req, res, 401, { error: 'Sign in to share a trail publicly.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      const body = await readJSON(req);
      const rec = social.publishTrail({
        uid: curUser.uid,
        username: curUser.username,
        avatar: curUser.avatar || null,
        title: body.title,
        summary: body.summary,
        traces: body.traces,
        essence: body.essence,
      });
      return send(req, res, 200, { ok: true, trail: rec }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/social/unpublish') {
      const curUser = auth.getUser(req);
      if (!curUser) return send(req, res, 401, { error: 'Sign in required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      const body = await readJSON(req);
      const removed = social.unpublishTrail(curUser.uid, String(body.trail_id || ''));
      return send(req, res, 200, { ok: true, removed }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'GET' && path === '/api/social/profile') {
      const curUser = auth.getUser(req);
      const targetUid = String(url.searchParams.get('uid') || '').trim();
      const username = String(url.searchParams.get('username') || '').trim();
      if (!targetUid && !username) {
        return send(req, res, 400, { error: 'uid or username is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      const profile = social.getUserProfile({ viewerUid: curUser?.uid || null, targetUid, username });
      if (!profile) {
        return send(req, res, 404, { error: 'Profile not found.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      return send(req, res, 200, { ok: true, profile }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/social/follow') {
      const curUser = auth.getUser(req);
      if (!curUser) return send(req, res, 401, { error: 'Sign in to follow creators.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      const body = await readJSON(req);
      if (!body.target_uid) return send(req, res, 400, { error: 'target_uid is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      const out = social.toggleFollow(curUser.uid, String(body.target_uid));
      return send(req, res, 200, { ok: true, ...out }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/social/save') {
      const body = await readJSON(req);
      if (!body.trail_id) return send(req, res, 400, { error: 'trail_id is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      const saves = social.recordSave(String(body.trail_id));
      return send(req, res, 200, { ok: true, saves }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'GET' && path === '/api/trails') {
      return send(req, res, 200, { trails: ctx.readTrails() }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/trails') {
      const body = await readJSON(req);
      if (!Array.isArray(body.trails)) {
        return send(req, res, 400, { error: 'trails array is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      const saved = ctx.writeTrails(body.trails);
      const curUser = auth.getUser(req);
      if (curUser) social.syncVisibility(curUser.uid, saved);
      else social.invalidateScan();
      return send(req, res, 200, { ok: true, count: saved.length }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'GET' && path === '/api/synthesis') {
      return send(req, res, 200, synthesisResponse(ctx.store.read(), ctx.driftStore), 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/keeps') {
      const body = await readJSON(req);
      if (!body.raw_keep || !String(body.raw_keep).trim()) {
        return send(req, res, 400, { error: 'raw_keep is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      ctx.checkLimit('keep');
      const t0 = Date.now();
      const out = await ctx.pipeline.ingestKeep({
        raw_keep: body.raw_keep,
        convo_topic: body.convo_topic || '',
        convert: body.convert !== undefined ? Boolean(body.convert) : true,
        model: body.model || '',
        keep_form: body.keep_form || '',
      });
      const ui = synthesisToUiState(out.synthesis, ctx.driftStore.read());
      const kid = out.keep.keep_id;
      eventLog.record({
        type: 'keep',
        sid: ctx.sid,
        ...reqMeta(req),
        model: body.model || llm.config.model || '',
        keep_id: kid,
        raw_keep: out.keep.raw_keep,
        keep_form: out.keep.keep_form,
        reference_medium: out.keep.reference_medium || '',
        source_attribution: out.keep.source_attribution || '',
        essence: out.keep.essence,
        feeling_tension: out.keep.feeling_tension,
        base_proposition: out.keep.base_proposition,
        deeper_title: ui.T[`ext_${kid}_deeper`]?.title || '',
        closer_title: ui.T[`ext_${kid}_closer`]?.title || '',
        kin_title: ui.T[`ext_${kid}_kin`]?.title || '',
        stranger_title: ui.T[`ext_${kid}_stranger`]?.title || '',
        converted: Boolean(out.converted),
        ms: Date.now() - t0,
      });
      return send(req, res, 200, {
        keep: out.keep,
        ui,
      }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/keeps/form') {
      const body = await readJSON(req);
      const validForms = ['passage', 'scene', 'dialogue', 'moment', 'concept'];
      if (!body.keep_id || !validForms.includes(body.form)) {
        return send(req, res, 400, { error: 'Valid keep_id and form are required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      const doc = await ctx.store.updateKeepForm(String(body.keep_id), String(body.form));
      eventLog.record({ type: 'form_change', sid: ctx.sid, ...reqMeta(req), keep_id: String(body.keep_id), new_form: String(body.form) });
      return send(req, res, 200, { ok: true, ui: synthesisToUiState(doc, ctx.driftStore.read()) }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/interpret') {
      const body = await readJSON(req);
      if (!body.input || !String(body.input).trim()) {
        return send(req, res, 400, { error: 'input is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      ctx.checkLimit('drift');
      const validModes = ['full_4_lens', 'conversational', 'deeper', 'closer', 'kin', 'stranger'];
      const mode = validModes.includes(body.mode) ? body.mode : 'full_4_lens';
      const result = await ctx.pipeline.interpret({ input: body.input, mode });
      return send(req, res, 200, result, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/drift/expand') {
      const body = await readJSON(req);
      if (!body.node_id || !String(body.node_id).trim()) {
        return send(req, res, 400, { error: 'node_id is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      const isPrefetch = Boolean(body.prefetch);
      let quota = null;
      if (!isPrefetch) {
        ctx.checkLimit('drift');
        quota = auth.checkAndRecordSwipe(req);
      }
      const t0 = Date.now();
      const out = await ctx.drift.expand({
        node_id: body.node_id,
        node_snapshot: body.node_snapshot || null,
        trail: Array.isArray(body.trail) ? body.trail : [],
        far: Number(body.far || 2),
        convert: body.convert !== undefined ? Boolean(body.convert) : true,
        force: Boolean(body.force),
        model: body.model || '',
        prefetch: isPrefetch,
        filter: body.filter || 'open',
      });
      if (quota) out.quota = quota;
      if (!out.already) {
        eventLog.record({
          type: 'drift_expand',
          sid: ctx.sid,
          ...reqMeta(req),
          prefetch: isPrefetch,
          node_id: String(body.node_id),
          trail_len: Array.isArray(body.trail) ? body.trail.length : 0,
          far: Number(body.far || 2),
          force: Boolean(body.force),
          came_from: out.came_from || '',
          model: out.model || '',
          outputs: Object.values(out.nodes || {}).map((n) => ({ lens: n.meta?.lens || '', form: n.form || '', title: n.title || '' })),
          ms: Date.now() - t0,
        });
      }
      return send(req, res, 200, out, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/drift/stranger') {
      const body = await readJSON(req);
      if (!body.node_id || !String(body.node_id).trim()) {
        return send(req, res, 400, { error: 'node_id is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      ctx.checkLimit('drift');
      const quota = auth.checkAndRecordSwipe(req);
      const t0 = Date.now();
      const out = await ctx.drift.resynthStranger({
        node_id: body.node_id,
        node_snapshot: body.node_snapshot || null,
        trail: Array.isArray(body.trail) ? body.trail : [],
        far: Number(body.far || 2),
        convert: body.convert !== undefined ? Boolean(body.convert) : true,
        model: body.model || '',
      });
      if (quota) out.quota = quota;
      eventLog.record({
        type: 'stranger_dial',
        sid: ctx.sid,
        ...reqMeta(req),
        node_id: String(body.node_id),
        far: Number(body.far || 2),
        model: out.model || '',
        form: out.node?.form || '',
        title: out.node?.title || '',
        ms: Date.now() - t0,
      });
      return send(req, res, 200, out, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'GET' && path === '/api/feedback') {
      const nodeId = url.searchParams.get('node_id') || '';
      const comments = nodeId ? ctx.feedbackStore.forNode(nodeId) : ctx.feedbackStore.listAll(20);
      return send(req, res, 200, { ok: true, filters: ctx.feedbackStore.filters, comments }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/feedback') {
      const body = await readJSON(req);
      const nodeId = String(body.node_id || '').trim();
      if (!nodeId) {
        return send(req, res, 400, { error: 'node_id is required.' }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
      }
      const entry = ctx.feedbackStore.add({
        node_id: nodeId,
        node_title: body.node_title || body.node_snapshot?.title || '',
        node_text: body.node_text || body.node_snapshot?.lit || '',
        filter: body.filter || 'note',
        comment: body.comment || '',
        trail_context: Array.isArray(body.trail_titles) ? body.trail_titles : [],
      });

      const t0 = Date.now();
      let refined = null;
      let refinedSummary = '';
      if (body.synthesise !== false) {
        try {
          ctx.checkLimit('drift');
          refined = await ctx.drift.expand({
            node_id: nodeId,
            node_snapshot: body.node_snapshot || null,
            trail: Array.isArray(body.trail) ? body.trail : [],
            far: Number(body.far || 2),
            convert: true,
            force: true,
            model: body.model || '',
            feedback_entry: entry,
          });
          refinedSummary = refined?.reading?.essence || '';
          if (refinedSummary) ctx.feedbackStore.updateSummary(entry.id, refinedSummary);
        } catch (err) {
          console.error('[feedback] synthesis refine warning:', err.message);
        }
      }

      eventLog.record({
        type: 'feedback',
        sid: ctx.sid,
        ...reqMeta(req),
        node_id: nodeId,
        node_title: entry.node_title,
        filter: entry.filter,
        comment: entry.comment,
        refined_summary: refinedSummary,
        ms: Date.now() - t0,
      });

      return send(req, res, 200, {
        ok: true,
        entry: { ...entry, refined_summary: refinedSummary },
        comments: ctx.feedbackStore.forNode(nodeId),
        refined_summary: refinedSummary,
        id: refined?.id || nodeId,
        node: refined?.node || null,
        nodes: refined?.nodes || null,
      }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/event') {
      const body = await readJSON(req);
      const validDirs = new Set(['deeper', 'closer', 'kin', 'stranger']);
      if (body.type === 'direction' && validDirs.has(body.dir)) {
        eventLog.record({
          type: 'direction',
          sid: ctx.sid,
          ...reqMeta(req),
          dir: body.dir,
          from_id: String(body.from_id || '').slice(0, 60),
          from_title: String(body.from_title || '').slice(0, 120),
          to_id: String(body.to_id || '').slice(0, 60),
          to_title: String(body.to_title || '').slice(0, 120),
          trail_len: Number(body.trail_len || 1),
          far: Number(body.far || 2),
          model: String(body.model || '').slice(0, 60),
        });
      }
      return send(req, res, 200, { ok: true }, 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    if (req.method === 'POST' && path === '/api/reset') {
      ctx.driftStore.reset();
      const doc = await ctx.store.reset();
      return send(req, res, 200, synthesisResponse(doc, ctx.driftStore), 'application/json; charset=utf-8', 'no-store', cookieHdr);
    }

    return send(req, res, 404, { error: 'Not found.' });
  } catch (err) {
    const status = err.status || 500;
    console.error(`[${req.method} ${path}]`, err.message);
    if (path.startsWith('/api/')) {
      eventLog.record({ type: 'error', route: `${req.method} ${path}`, status, message: err.message || 'Internal server error.' });
    }
    return send(req, res, status, { error: err.message || 'Internal server error.' });
  }
});

server.requestTimeout = 0;
server.headersTimeout = 65000;
server.listen(PORT, HOST, () => {
  console.log(`After Image running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`  model: ${llm.config.model} (${llm.config.baseUrl})`);
  console.log(`  sessions: ${sessions.singleUser ? 'single-user' : `per-visitor cookie (${sessions.dataDir}/sessions)`}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
