import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { rmSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { createAuthDB } from './db.js';
import { getFirebasePublicConfig, verifyFirebaseIdToken } from './firebaseAuth.js';
import { createMailer } from './mailer.js';

const USER_RE = /^[a-zA-Z0-9._-]{2,40}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const AVATAR_RE = /^pb1\.[0-9a-z]{6,20}\.[0-9a-f]{6}$/i;
const VERIF_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 45 * 1000;
const MAX_VERIF_ATTEMPTS = 5;

function cleanAvatar(code) {
  const s = String(code || '').trim();
  return AVATAR_RE.test(s) ? s : null;
}

function sha256(s) {
  return createHash('sha256').update(String(s)).digest('hex');
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return '';
  const show = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${show}***@${domain}`;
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

function baseOrigin(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, '');
  const proto = String(req.headers?.['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

/**
 * Auth manager backed by structured DB (`src/db.js`: SQLite or GCS-FUSE-safe JSON)
 * + transactional email verification (`src/mailer.js`: Resend, SMTP, or dev preview).
 */
export function createAuthManager(rootDir) {
  const db = createAuthDB(rootDir);
  const mailer = createMailer();
  const signingSecret = (process.env.AUTH_SECRET || process.env.ADMIN_LOG_KEY || 'afterimage-auth-secret-v1').trim();
  const resendAt = new Map(); // email_lower -> timestamp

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

  function publicUser(u) {
    if (!u) return null;
    const monthKey = new Date().toISOString().slice(0, 7);
    const plan = u.plan || 'free';
    const swipesUsed = u.swipes_month === monthKey ? Number(u.swipes_used || 0) : 0;
    const swipesLimit = plan === 'free' ? 50 : null;
    return {
      username: u.username,
      email: u.email || null,
      phone: u.phone || null,
      email_verified: Boolean(u.email_verified),
      uid: u.uid,
      sid: `u_${u.uid}`,
      avatar: u.avatar || null,
      plan,
      swipes_used: swipesUsed,
      swipes_limit: swipesLimit,
      institute_id: u.institute_id || null,
    };
  }

  function getUser(req) {
    const { uid } = readSessionParts(req);
    if (!uid) return null;
    const rec = db.findUserByUid(uid);
    if (!rec) return null;
    // If an account has an unverified email, do not treat cookie as logged in
    if (rec.email && !rec.email_verified) return null;
    return publicUser(rec);
  }

  async function issueAndSendVerification(req, user) {
    const code = String(randomInt(100000, 1000000));
    const linkToken = randomBytes(24).toString('hex');
    const now = Date.now();
    db.createVerification({
      id: randomBytes(10).toString('hex'),
      uid: user.uid,
      email: user.email,
      code_hash: sha256(`${user.uid}:${code}`),
      link_hash: sha256(linkToken),
      expires_at: now + VERIF_TTL_MS,
      created_at: now,
    });
    resendAt.set(user.email.toLowerCase(), now);
    const verifyUrl = `${baseOrigin(req)}/verify-email?token=${encodeURIComponent(linkToken)}`;
    const sent = await mailer.sendVerificationEmail({
      to: user.email,
      username: user.username,
      code,
      verifyUrl,
    });
    return {
      requires_verification: true,
      email: user.email,
      masked_email: maskEmail(user.email),
      delivery: sent.delivery,
      ...(sent.dev_code ? { dev_code: sent.dev_code } : {}),
    };
  }

  async function signup(req, username, password, email = '', avatar = null) {
    const cleanUser = String(username || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const pass = String(password || '');

    if (!USER_RE.test(cleanUser)) {
      throw Object.assign(new Error('Username must be 2–40 characters (letters, numbers, ., _, -).'), { status: 400 });
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      throw Object.assign(new Error('Enter a valid email address.'), { status: 400 });
    }
    if (pass.length < 6 || pass.length > 128) {
      throw Object.assign(new Error('Password must be at least 6 characters.'), { status: 400 });
    }
    if (db.findUserByUsername(cleanUser)) {
      throw Object.assign(new Error('That username is already taken.'), { status: 409 });
    }
    if (db.findUserByEmail(cleanEmail)) {
      throw Object.assign(new Error('An account with that email already exists.'), { status: 409 });
    }

    const uid = randomBytes(8).toString('hex');
    const safeAvatar = cleanAvatar(avatar);
    const created = db.createUser({
      uid,
      username: cleanUser,
      email: cleanEmail,
      password_hash: hashPassword(pass),
      avatar: safeAvatar,
      email_verified: false,
      created_at: new Date().toISOString(),
    });

    const verif = await issueAndSendVerification(req, created);
    return {
      ok: true,
      ...verif,
    };
  }

  function verifyCode(req, email, code) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanCode = String(code || '').replace(/\s+/g, '');
    if (!EMAIL_RE.test(cleanEmail) || !/^\d{6}$/.test(cleanCode)) {
      throw Object.assign(new Error('Enter the 6-digit verification code.'), { status: 400 });
    }
    const user = db.findUserByEmail(cleanEmail);
    if (!user) throw Object.assign(new Error('Account not found.'), { status: 404 });

    if (user.email_verified) {
      const { adm } = readSessionParts(req);
      const sid = `u_${user.uid}`;
      return {
        ok: true,
        user: publicUser(user),
        setCookie: buildSessionCookie(req, { sid, adm, uid: user.uid }),
      };
    }

    const verif = db.getLatestVerificationByEmail(cleanEmail);
    if (!verif) {
      throw Object.assign(new Error('No active verification code. Click Resend code.'), { status: 400 });
    }
    if (Date.now() > verif.expires_at) {
      db.consumeVerification(verif.id);
      throw Object.assign(new Error('That code expired. Click Resend code for a fresh one.'), { status: 400 });
    }
    if (verif.attempts >= MAX_VERIF_ATTEMPTS) {
      db.consumeVerification(verif.id);
      throw Object.assign(new Error('Too many wrong tries. Click Resend code for a new one.'), { status: 429 });
    }

    const expected = Buffer.from(verif.code_hash, 'hex');
    const actual = Buffer.from(sha256(`${user.uid}:${cleanCode}`), 'hex');
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      db.incrementVerificationAttempts(verif.id);
      const left = Math.max(0, MAX_VERIF_ATTEMPTS - (verif.attempts + 1));
      throw Object.assign(new Error(left > 0 ? `Incorrect code (${left} tries left).` : 'Incorrect code. Request a new code.'), { status: 400 });
    }

    db.consumeVerification(verif.id);
    const verified = db.markEmailVerified(user.uid);
    db.touchLastLogin(user.uid);
    const { adm } = readSessionParts(req);
    const sid = `u_${user.uid}`;
    return {
      ok: true,
      user: publicUser(verified),
      setCookie: buildSessionCookie(req, { sid, adm, uid: user.uid }),
    };
  }

  function verifyLinkToken(req, token) {
    const clean = String(token || '').trim();
    if (!/^[a-f0-9]{32,96}$/i.test(clean)) {
      throw Object.assign(new Error('Invalid verification link.'), { status: 400 });
    }
    const verif = db.getVerificationByLinkHash(sha256(clean));
    if (!verif || Date.now() > verif.expires_at) {
      throw Object.assign(new Error('This verification link has expired. Request a fresh code from the login screen.'), { status: 400 });
    }
    const user = db.findUserByUid(verif.uid);
    if (!user) throw Object.assign(new Error('Account not found.'), { status: 404 });

    db.consumeVerification(verif.id);
    const verified = db.markEmailVerified(user.uid);
    db.touchLastLogin(user.uid);
    const { adm } = readSessionParts(req);
    const sid = `u_${user.uid}`;
    return {
      ok: true,
      user: publicUser(verified),
      setCookie: buildSessionCookie(req, { sid, adm, uid: user.uid }),
    };
  }

  async function resendVerification(req, email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      throw Object.assign(new Error('Enter a valid email address.'), { status: 400 });
    }
    const user = db.findUserByEmail(cleanEmail);
    if (!user) throw Object.assign(new Error('No account found for that email.'), { status: 404 });
    if (user.email_verified) {
      return { ok: true, already_verified: true };
    }
    const last = resendAt.get(cleanEmail) || 0;
    const waitMs = RESEND_COOLDOWN_MS - (Date.now() - last);
    if (waitMs > 0) {
      throw Object.assign(new Error(`Wait ${Math.ceil(waitMs / 1000)}s before resending.`), { status: 429 });
    }
    const verif = await issueAndSendVerification(req, user);
    return { ok: true, ...verif };
  }

  function login(req, identifier, password) {
    const clean = String(identifier || '').trim();
    const pass = String(password || '');
    const rec = clean.includes('@') ? db.findUserByEmail(clean) : db.findUserByUsername(clean);
    if (!rec || !verifyPasswordHash(pass, rec.password_hash)) {
      throw Object.assign(new Error('Invalid username/email or password.'), { status: 401 });
    }
    if (rec.email && !rec.email_verified) {
      throw Object.assign(new Error('Please verify your email before logging in.'), {
        status: 403,
        requires_verification: true,
        email: rec.email,
        masked_email: maskEmail(rec.email),
      });
    }
    db.touchLastLogin(rec.uid);
    const { adm } = readSessionParts(req);
    const sid = `u_${rec.uid}`;
    return {
      user: publicUser(rec),
      setCookie: buildSessionCookie(req, { sid, adm, uid: rec.uid }),
    };
  }

  function pickUniqueUsername(preferred) {
    const base = String(preferred || '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '')
      .replace(/^[._-]+|[._-]+$/g, '')
      .slice(0, 24) || 'wanderer';
    let candidate = base.length >= 2 ? base : `user_${base}`;
    if (!db.findUserByUsername(candidate)) return candidate;
    for (let i = 0; i < 12; i++) {
      const next = `${candidate.slice(0, 20)}_${randomInt(100, 9999)}`;
      if (!db.findUserByUsername(next)) return next;
    }
    return `u_${randomBytes(4).toString('hex')}`;
  }

  async function loginWithFirebase(req, idToken, { avatar = null, username = '' } = {}) {
    const info = await verifyFirebaseIdToken(idToken);
    if (info.provider === 'password' && !info.email_verified) {
      throw Object.assign(new Error('Please verify your email before logging in.'), {
        status: 403,
        requires_verification: true,
        email: info.email,
        masked_email: maskEmail(info.email),
      });
    }
    const safeAvatar = cleanAvatar(avatar);
    let rec = db.findUserByFirebaseUid(info.firebase_uid);
    if (!rec && info.email) rec = db.findUserByEmail(info.email);
    if (!rec && info.phone) rec = db.findUserByPhone(info.phone);

    if (rec) {
      rec = db.linkFirebaseAccount(rec.uid, { firebase_uid: info.firebase_uid, phone: info.phone }) || rec;
      if (safeAvatar && !rec.avatar) {
        rec = db.updateAvatar(rec.uid, safeAvatar) || rec;
      }
    } else {
      const rawHint = username
        || (info.name ? info.name.split(/\s+/)[0] : '')
        || (info.email ? info.email.split('@')[0] : '')
        || (info.phone ? `user${info.phone.replace(/\D+/g, '').slice(-4)}` : 'wanderer');
      const finalUsername = pickUniqueUsername(rawHint);
      const uid = randomBytes(8).toString('hex');
      const nowIso = new Date().toISOString();
      rec = db.createUser({
        uid,
        username: finalUsername,
        email: info.email,
        phone: info.phone,
        firebase_uid: info.firebase_uid,
        password_hash: hashPassword(randomBytes(24).toString('hex')),
        avatar: safeAvatar,
        email_verified: true,
        verified_at: nowIso,
        created_at: nowIso,
      });
    }

    db.touchLastLogin(rec.uid);
    const { adm } = readSessionParts(req);
    const sid = `u_${rec.uid}`;
    return {
      ok: true,
      user: publicUser(rec),
      setCookie: buildSessionCookie(req, { sid, adm, uid: rec.uid }),
    };
  }

  function checkAndRecordSwipe(req) {
    const { uid } = readSessionParts(req);
    const monthKey = new Date().toISOString().slice(0, 7);
    const enforce = process.env.ENFORCE_SWIPE_LIMIT === '1';
    if (!uid) return { plan: 'free', swipes_used: 0, swipes_limit: 50, enforced: enforce };
    const u = db.findUserByUid(uid);
    if (!u) return { plan: 'free', swipes_used: 0, swipes_limit: 50, enforced: enforce };
    const plan = u.plan || 'free';
    const usedNow = u.swipes_month === monthKey ? Number(u.swipes_used || 0) : 0;
    if (enforce && plan === 'free' && usedNow >= 50) {
      throw Object.assign(new Error('You have used all 50 free drifts this month. Upgrade to Afterimage Pro for unlimited drifts.'), {
        status: 402,
        quota_exceeded: true,
        plan,
        swipes_used: usedNow,
        swipes_limit: 50,
      });
    }
    const updated = db.recordSwipe(uid, monthKey);
    return {
      plan,
      swipes_used: updated?.swipes_used ?? (usedNow + 1),
      swipes_limit: plan === 'free' ? 50 : null,
      enforced: enforce,
    };
  }

  function setAvatar(req, avatarCode) {
    const { uid } = readSessionParts(req);
    if (!uid) throw Object.assign(new Error('Sign in to save your avatar.'), { status: 401 });
    const safeAvatar = cleanAvatar(avatarCode);
    if (!safeAvatar) throw Object.assign(new Error('Invalid avatar code.'), { status: 400 });
    const updated = db.updateAvatar(uid, safeAvatar);
    if (!updated) throw Object.assign(new Error('Account not found.'), { status: 404 });
    return { ok: true, avatar: safeAvatar };
  }

  function logout(req) {
    const { adm } = readSessionParts(req);
    const freshGuestSid = randomBytes(12).toString('hex');
    return {
      setCookie: buildSessionCookie(req, { sid: freshGuestSid, adm, uid: null }),
    };
  }

  function deleteAccount(req) {
    const { uid, adm } = readSessionParts(req);
    if (!uid) throw Object.assign(new Error('Sign in to delete your account.'), { status: 401 });
    const existing = db.findUserByUid(uid);
    if (!existing) throw Object.assign(new Error('Account not found.'), { status: 404 });

    db.deleteUser(uid);

    // Wipe user's persisted session directory (keeps, drifts, feedback)
    const rawDataDir = (process.env.DATA_DIR || '').trim();
    const dataDir = rawDataDir
      ? (isAbsolute(rawDataDir) ? rawDataDir : join(rootDir, rawDataDir))
      : join(rootDir, 'data');
    try {
      rmSync(join(dataDir, 'sessions', `u_${uid}`), { recursive: true, force: true });
    } catch (e) {
      console.warn('[auth] session cleanup warning:', e.message);
    }

    const freshGuestSid = randomBytes(12).toString('hex');
    return {
      ok: true,
      deleted_uid: uid,
      username: existing.username,
      setCookie: buildSessionCookie(req, { sid: freshGuestSid, adm, uid: null }),
    };
  }

  function listPublicUsers() {
    return (db.listUsers?.() || []).map((u) => ({
      uid: u.uid,
      username: u.username,
      avatar: u.avatar || null,
      created_at: u.created_at || null,
      last_login_at: u.last_login_at || null,
    }));
  }

  return {
    dbEngine: db.engine,
    mailProvider: mailer.provider,
    firebaseConfig: () => ({ ...getFirebasePublicConfig(), hasMailer: mailer.provider !== 'none' }),
    getUser,
    listPublicUsers,
    signup,
    login,
    loginWithFirebase,
    verifyCode,
    verifyLinkToken,
    resendVerification,
    logout,
    deleteAccount,
    setAvatar,
    checkAndRecordSwipe,
  };
}
