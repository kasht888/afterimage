import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';

const USER_RE = /^[a-zA-Z0-9._@-]{2,40}$/;
const AVATAR_RE = /^pb1\.[0-9a-z]{6,20}\.[0-9a-f]{6}$/i;
function cleanAvatar(code) {
  const s = String(code || '').trim();
  return AVATAR_RE.test(s) ? s : null;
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

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const derived = scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = scryptSync(String(password), salt, 32);
  const expBuf = Buffer.from(expected, 'hex');
  if (actual.length !== expBuf.length) return false;
  return timingSafeEqual(actual, expBuf);
}

/**
 * Zero-dependency user credential store (<DATA_DIR>/users.json, gcsfuse-safe).
 * Each user owns a permanent session id (`u_<16hex>`) persisted in the Firebase-safe `__session` cookie.
 */
export function createAuthManager(rootDir) {
  const rawDataDir = (process.env.DATA_DIR || '').trim();
  const dataDir = rawDataDir
    ? (isAbsolute(rawDataDir) ? rawDataDir : join(rootDir, rawDataDir))
    : join(rootDir, 'data');
  const usersPath = join(dataDir, 'users.json');
  const signingSecret = (process.env.AUTH_SECRET || process.env.ADMIN_LOG_KEY || 'afterimage-auth-secret-v1').trim();

  let cache = null;

  function loadUsers() {
    if (cache) return cache;
    if (existsSync(usersPath)) {
      try {
        const parsed = JSON.parse(readFileSync(usersPath, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          cache = parsed;
          return cache;
        }
      } catch {}
    }
    cache = {};
    return cache;
  }

  function saveUsers(db) {
    cache = db;
    const payload = JSON.stringify(db, null, 2);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        mkdirSync(dirname(usersPath), { recursive: true });
        writeFileSync(usersPath, payload, 'utf8');
        return;
      } catch (e) {
        if (attempt === 1) console.error('[auth] write warning:', e.message);
      }
    }
  }

  function signUid(uid) {
    return createHmac('sha256', signingSecret).update(`u:${uid}`).digest('hex').slice(0, 16);
  }

  function readSessionParts(req) {
    const cookies = parseCookies(req.headers?.cookie);
    const raw = String(cookies.__session || '');
    const mSid = raw.match(/(?:^|\.)s\.([a-z0-9_]{16,32})(?:\.|$)/);
    const mAdm = raw.match(/(?:^|\.)a\.([a-f0-9]{64})(?:\.|$)/);
    const mUsr = raw.match(/(?:^|\.)u\.([a-f0-9]{16})\.([a-f0-9]{16})(?:\.|$)/);
    return {
      sid: mSid ? mSid[1] : null,
      adm: mAdm ? mAdm[1] : null,
      uid: mUsr && mUsr[2] === signUid(mUsr[1]) ? mUsr[1] : null,
    };
  }

  function buildSessionCookie(req, { sid, adm, uid }) {
    const isHttps = String(req.headers?.['x-forwarded-proto'] || '').includes('https') || process.env.FORCE_SECURE_COOKIE === '1';
    const parts = [];
    if (sid) parts.push(`s.${sid}`);
    if (uid) parts.push(`u.${uid}.${signUid(uid)}`);
    if (adm) parts.push(`a.${adm}`);
    return `__session=${parts.join('.')}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${isHttps ? '; Secure' : ''}`;
  }

  function getUser(req) {
    const { uid } = readSessionParts(req);
    if (!uid) return null;
    const db = loadUsers();
    for (const [key, rec] of Object.entries(db)) {
      if (rec.uid === uid) return { username: rec.username || key, uid: rec.uid, sid: `u_${rec.uid}`, avatar: rec.avatar || null };
    }
    return null;
  }

  function signup(req, username, password, avatar = null) {
    const clean = String(username || '').trim();
    const pass = String(password || '');
    if (!USER_RE.test(clean)) {
      throw Object.assign(new Error('Username must be 2–40 characters (letters, numbers, ., _, @, -).'), { status: 400 });
    }
    if (pass.length < 4 || pass.length > 128) {
      throw Object.assign(new Error('Password must be at least 4 characters.'), { status: 400 });
    }
    const db = loadUsers();
    const key = clean.toLowerCase();
    if (db[key]) {
      throw Object.assign(new Error('An account with that username already exists.'), { status: 409 });
    }
    const uid = randomBytes(8).toString('hex');
    const safeAvatar = cleanAvatar(avatar);
    db[key] = {
      uid,
      username: clean,
      password_hash: hashPassword(pass),
      ...(safeAvatar ? { avatar: safeAvatar } : {}),
      created_at: new Date().toISOString(),
    };
    saveUsers(db);
    const { adm } = readSessionParts(req);
    const sid = `u_${uid}`;
    return {
      user: { username: clean, uid, sid, avatar: safeAvatar },
      setCookie: buildSessionCookie(req, { sid, adm, uid }),
    };
  }

  function login(req, username, password) {
    const clean = String(username || '').trim();
    const pass = String(password || '');
    const db = loadUsers();
    const rec = db[clean.toLowerCase()];
    if (!rec || !verifyPasswordHash(pass, rec.password_hash)) {
      throw Object.assign(new Error('Invalid username or password.'), { status: 401 });
    }
    const { adm } = readSessionParts(req);
    const sid = `u_${rec.uid}`;
    return {
      user: { username: rec.username, uid: rec.uid, sid, avatar: rec.avatar || null },
      setCookie: buildSessionCookie(req, { sid, adm, uid: rec.uid }),
    };
  }

  function setAvatar(req, avatarCode) {
    const { uid } = readSessionParts(req);
    if (!uid) throw Object.assign(new Error('Sign in to save your avatar.'), { status: 401 });
    const safeAvatar = cleanAvatar(avatarCode);
    if (!safeAvatar) throw Object.assign(new Error('Invalid avatar code.'), { status: 400 });
    const db = loadUsers();
    for (const rec of Object.values(db)) {
      if (rec.uid === uid) {
        rec.avatar = safeAvatar;
        saveUsers(db);
        return { ok: true, avatar: safeAvatar };
      }
    }
    throw Object.assign(new Error('Account not found.'), { status: 404 });
  }

  function logout(req) {
    const { adm } = readSessionParts(req);
    const freshGuestSid = randomBytes(12).toString('hex');
    return {
      setCookie: buildSessionCookie(req, { sid: freshGuestSid, adm, uid: null }),
    };
  }

  return { getUser, signup, login, logout, setAvatar };
}
