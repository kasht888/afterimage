import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { createDrift, createDriftStore } from './drift.js';
import { createFeedbackStore } from './feedbackStore.js';
import { createPipeline } from './pipeline.js';
import { createSynthesisStore } from './synthesisStore.js';

const COOKIE_NAME = 'ai_sid';
const SID_RE = /^(?:u_)?[a-f0-9]{16,32}$/;
const MAX_CACHED_SESSIONS = 120;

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

function utcDay() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Per-visitor cookie-isolated session manager.
 * Each browser receives an HttpOnly cookie (`ai_sid`) backed by its own:
 *   <DATA_DIR>/sessions/<sid>/synthesis.md
 *   <DATA_DIR>/sessions/<sid>/drift.json
 */
export function createSessionManager(rootDir, llm, media = null) {
  const rawDataDir = (process.env.DATA_DIR || '').trim();
  const dataDir = rawDataDir
    ? (isAbsolute(rawDataDir) ? rawDataDir : join(rootDir, rawDataDir))
    : join(rootDir, 'data');

  const dailyKeepsLimit = Math.max(0, Number(process.env.DAILY_KEEPS_LIMIT ?? 30));
  const dailyDriftLimit = Math.max(0, Number(process.env.DAILY_DRIFT_LIMIT ?? 60));
  const singleUser = process.env.SINGLE_USER_MODE === '1';

  const cache = new Map(); // sid -> ctx
  const usage = new Map(); // `${sid}:${utcDay}` -> { keeps, drifts }

  function buildContext(sid) {
    const synthPath = singleUser ? null : join(dataDir, 'sessions', sid, 'synthesis.md');
    const driftPath = singleUser ? null : join(dataDir, 'sessions', sid, 'drift.json');
    const feedbackPath = singleUser ? join(dataDir, 'feedback.json') : join(dataDir, 'sessions', sid, 'feedback.json');
    const trailsPath = singleUser ? join(dataDir, 'trails.json') : join(dataDir, 'sessions', sid, 'trails.json');
    const store = createSynthesisStore(rootDir, synthPath);
    const driftStore = createDriftStore(rootDir, driftPath);
    const feedbackStore = createFeedbackStore(feedbackPath);
    const pipeline = createPipeline(rootDir, store, llm, driftStore, media, feedbackStore);
    const drift = createDrift(rootDir, store, driftStore, llm, feedbackStore);
    const readTrails = () => {
      try {
        if (!existsSync(trailsPath)) return [];
        const parsed = JSON.parse(readFileSync(trailsPath, 'utf8'));
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };
    const writeTrails = (list) => {
      const clean = Array.isArray(list) ? list.slice(0, 120) : [];
      try {
        mkdirSync(dirname(trailsPath), { recursive: true });
        writeFileSync(trailsPath, JSON.stringify(clean), 'utf8');
      } catch {}
      return clean;
    };
    return { sid, store, driftStore, feedbackStore, pipeline, drift, readTrails, writeTrails };
  }

  function getContext(sid) {
    if (cache.has(sid)) {
      const ctx = cache.get(sid);
      cache.delete(sid);
      cache.set(sid, ctx);
      return ctx;
    }
    const ctx = buildContext(sid);
    cache.set(sid, ctx);
    if (cache.size > MAX_CACHED_SESSIONS) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
    return ctx;
  }

  function checkLimit(sid, kind) {
    const limit = kind === 'keep' ? dailyKeepsLimit : dailyDriftLimit;
    if (!limit) return;
    const day = utcDay();
    const key = `${sid}:${day}`;
    // Prune stale days occasionally
    if (usage.size > 500) {
      for (const k of usage.keys()) {
        if (!k.endsWith(`:${day}`)) usage.delete(k);
      }
    }
    const bucket = usage.get(key) || { keeps: 0, drifts: 0 };
    const field = kind === 'keep' ? 'keeps' : 'drifts';
    if (bucket[field] >= limit) {
      const label = kind === 'keep' ? 'keeps' : 'drift syntheses';
      throw Object.assign(
        new Error(`Daily limit reached (${limit} ${label} per day). Resets at 00:00 UTC.`),
        { status: 429 }
      );
    }
    bucket[field]++;
    usage.set(key, bucket);
  }

  function forRequest(req) {
    if (singleUser) {
      const ctx = getContext('default');
      return { ...ctx, setCookie: null, checkLimit: (kind) => checkLimit('default', kind) };
    }
    const cookies = parseCookies(req.headers?.cookie);
    const sessRaw = String(cookies.__session || '');
    const mSid = sessRaw.match(/(?:^|\.)s\.((?:u_)?[a-f0-9]{16,32})(?:\.|$)/);
    const mUsr = sessRaw.match(/(?:^|\.)u\.([a-f0-9]{16}\.[a-f0-9]{16})(?:\.|$)/);
    const mAdm = sessRaw.match(/(?:^|\.)a\.([a-f0-9]{64})(?:\.|$)/);
    let sid = (mSid && mSid[1]) || cookies[COOKIE_NAME];
    let minted = false;
    if (!sid || !SID_RE.test(sid)) {
      sid = randomBytes(12).toString('hex');
      minted = true;
    }
    const isHttps = String(req.headers?.['x-forwarded-proto'] || '').includes('https') || process.env.FORCE_SECURE_COOKIE === '1';
    const nextVal = `s.${sid}${mUsr ? `.u.${mUsr[1]}` : ''}${mAdm ? `.a.${mAdm[1]}` : ''}`;
    const setCookie = (minted || !mSid)
      ? `__session=${nextVal}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${isHttps ? '; Secure' : ''}`
      : null;
    const ctx = getContext(sid);
    return { ...ctx, setCookie, checkLimit: (kind) => checkLimit(sid, kind) };
  }

  return { dataDir, singleUser, forRequest };
}
