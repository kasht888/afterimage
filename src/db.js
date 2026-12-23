import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join } from 'node:path';

const require = createRequire(import.meta.url);

/**
 * Structured Auth Database (`users` + `email_verifications`).
 *
 * Uses Node's built-in `node:sqlite` (`DatabaseSync`, zero npm deps) on local/persistent disks,
 * and automatically falls back to a GCS-FUSE-safe structured JSON store (`auth-db.json`) on
 * Cloud Run `/data` buckets where POSIX file locks / SQLite WAL are unsupported.
 *
 * Automatically migrates any legacy `users.json` records on first boot.
 */
export function createAuthDB(rootDir) {
  const rawDataDir = (process.env.DATA_DIR || '').trim();
  const dataDir = rawDataDir
    ? (isAbsolute(rawDataDir) ? rawDataDir : join(rootDir, rawDataDir))
    : join(rootDir, 'data');

  const legacyUsersPath = join(dataDir, 'users.json');
  const sqlitePath = join(dataDir, 'afterimage.sqlite');
  const jsonDbPath = join(dataDir, 'auth-db.json');

  // Cloud Run mounts GCS FUSE at /data (K_SERVICE is always set on Cloud Run).
  // SQLite file locking fails on GCS FUSE, so default to json store there unless AUTH_DB_MODE=sqlite.
  const forcedMode = (process.env.AUTH_DB_MODE || '').trim().toLowerCase();
  const isCloudRunGcs = Boolean(process.env.K_SERVICE) && dataDir.startsWith('/data');
  const wantSqlite = forcedMode === 'sqlite' || (forcedMode !== 'json' && !isCloudRunGcs);

  let backend = null;
  if (wantSqlite) {
    try {
      const { DatabaseSync } = require('node:sqlite');
      mkdirSync(dataDir, { recursive: true });
      const db = new DatabaseSync(sqlitePath);
      db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS users (
          uid TEXT PRIMARY KEY,
          username TEXT NOT NULL,
          username_lower TEXT NOT NULL UNIQUE,
          email TEXT,
          email_lower TEXT UNIQUE,
          phone TEXT,
          firebase_uid TEXT UNIQUE,
          password_hash TEXT NOT NULL,
          avatar TEXT,
          email_verified INTEGER NOT NULL DEFAULT 0,
          verified_at TEXT,
          last_login_at TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS email_verifications (
          id TEXT PRIMARY KEY,
          uid TEXT NOT NULL,
          email_lower TEXT NOT NULL,
          code_hash TEXT NOT NULL,
          link_hash TEXT NOT NULL UNIQUE,
          attempts INTEGER NOT NULL DEFAULT 0,
          expires_at INTEGER NOT NULL,
          used_at INTEGER,
          created_at INTEGER NOT NULL,
          FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_ev_uid ON email_verifications(uid);
        CREATE INDEX IF NOT EXISTS idx_ev_email ON email_verifications(email_lower);
      `);
      // Safe schema migration for existing SQLite databases
      const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
      if (!cols.includes('phone')) db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
      if (!cols.includes('firebase_uid')) {
        db.exec('ALTER TABLE users ADD COLUMN firebase_uid TEXT');
        db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_fb_uid ON users(firebase_uid) WHERE firebase_uid IS NOT NULL');
      }
      if (!cols.includes('plan')) db.exec("ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free'");
      if (!cols.includes('swipes_month')) db.exec('ALTER TABLE users ADD COLUMN swipes_month TEXT');
      if (!cols.includes('swipes_used')) db.exec('ALTER TABLE users ADD COLUMN swipes_used INTEGER NOT NULL DEFAULT 0');
      if (!cols.includes('institute_id')) db.exec('ALTER TABLE users ADD COLUMN institute_id TEXT');
      backend = createSqliteBackend(db, sqlitePath);
    } catch (err) {
      console.warn('[db] SQLite unavailable, using structured JSON store:', err.message);
    }
  }

  if (!backend) {
    backend = createJsonBackend(jsonDbPath);
  }

  // One-time migration from legacy users.json
  migrateLegacyUsers(legacyUsersPath, backend);
  return backend;
}

function normUser(row) {
  if (!row) return null;
  return {
    uid: row.uid,
    username: row.username,
    email: row.email || null,
    phone: row.phone || null,
    firebase_uid: row.firebase_uid || null,
    password_hash: row.password_hash,
    avatar: row.avatar || null,
    email_verified: Boolean(row.email_verified),
    verified_at: row.verified_at || null,
    last_login_at: row.last_login_at || null,
    plan: ['free', 'pro', 'institute'].includes(row.plan) ? row.plan : 'free',
    swipes_month: row.swipes_month || null,
    swipes_used: Number(row.swipes_used || 0),
    institute_id: row.institute_id || null,
    created_at: row.created_at,
  };
}

function createSqliteBackend(db, filePath) {
  const stmts = {
    byUsername: db.prepare('SELECT * FROM users WHERE username_lower = ? LIMIT 1'),
    byEmail: db.prepare('SELECT * FROM users WHERE email_lower = ? LIMIT 1'),
    byPhone: db.prepare('SELECT * FROM users WHERE phone = ? LIMIT 1'),
    byFirebaseUid: db.prepare('SELECT * FROM users WHERE firebase_uid = ? LIMIT 1'),
    byUid: db.prepare('SELECT * FROM users WHERE uid = ? LIMIT 1'),
    insertUser: db.prepare(`
      INSERT INTO users (uid, username, username_lower, email, email_lower, phone, firebase_uid, password_hash, avatar, email_verified, verified_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    linkFirebase: db.prepare('UPDATE users SET firebase_uid = COALESCE(firebase_uid, ?), phone = COALESCE(phone, ?), email_verified = 1, verified_at = COALESCE(verified_at, ?) WHERE uid = ?'),
    verifyUser: db.prepare('UPDATE users SET email_verified = 1, verified_at = ? WHERE uid = ?'),
    setAvatar: db.prepare('UPDATE users SET avatar = ? WHERE uid = ?'),
    setSwipes: db.prepare('UPDATE users SET swipes_month = ?, swipes_used = ? WHERE uid = ?'),
    setPlan: db.prepare('UPDATE users SET plan = ?, institute_id = COALESCE(?, institute_id) WHERE uid = ?'),
    touchLogin: db.prepare('UPDATE users SET last_login_at = ? WHERE uid = ?'),
    deleteUser: db.prepare('DELETE FROM users WHERE uid = ?'),
    countUsers: db.prepare('SELECT COUNT(*) AS n FROM users'),
    listUsers: db.prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT 200'),
    invalidatePending: db.prepare('UPDATE email_verifications SET used_at = ? WHERE uid = ? AND used_at IS NULL'),
    insertVerif: db.prepare(`
      INSERT INTO email_verifications (id, uid, email_lower, code_hash, link_hash, attempts, expires_at, used_at, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?, NULL, ?)
    `),
    latestVerifByEmail: db.prepare(`
      SELECT * FROM email_verifications
      WHERE email_lower = ? AND used_at IS NULL
      ORDER BY created_at DESC LIMIT 1
    `),
    verifByLink: db.prepare('SELECT * FROM email_verifications WHERE link_hash = ? AND used_at IS NULL LIMIT 1'),
    bumpAttempts: db.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?'),
    markUsed: db.prepare('UPDATE email_verifications SET used_at = ? WHERE id = ?'),
    pruneOld: db.prepare('DELETE FROM email_verifications WHERE expires_at < ?'),
  };

  return {
    engine: 'sqlite',
    path: filePath,
    findUserByUsername: (username) => normUser(stmts.byUsername.get(String(username || '').trim().toLowerCase())),
    findUserByEmail: (email) => normUser(stmts.byEmail.get(String(email || '').trim().toLowerCase())),
    findUserByPhone: (phone) => normUser(stmts.byPhone.get(String(phone || '').trim())),
    findUserByFirebaseUid: (fbUid) => normUser(stmts.byFirebaseUid.get(String(fbUid || '').trim())),
    findUserByUid: (uid) => normUser(stmts.byUid.get(String(uid || ''))),
    createUser({ uid, username, email = null, phone = null, firebase_uid = null, password_hash, avatar = null, email_verified = false, verified_at = null, created_at = new Date().toISOString() }) {
      const cleanUser = String(username).trim();
      const cleanEmail = email ? String(email).trim() : null;
      const cleanPhone = phone ? String(phone).trim() : null;
      const cleanFb = firebase_uid ? String(firebase_uid).trim() : null;
      stmts.insertUser.run(
        uid,
        cleanUser,
        cleanUser.toLowerCase(),
        cleanEmail,
        cleanEmail ? cleanEmail.toLowerCase() : null,
        cleanPhone,
        cleanFb,
        password_hash,
        avatar || null,
        email_verified ? 1 : 0,
        verified_at,
        created_at
      );
      return this.findUserByUid(uid);
    },
    linkFirebaseAccount(uid, { firebase_uid = null, phone = null, at = new Date().toISOString() }) {
      stmts.linkFirebase.run(firebase_uid, phone, at, uid);
      return this.findUserByUid(uid);
    },
    markEmailVerified(uid, at = new Date().toISOString()) {
      stmts.verifyUser.run(at, uid);
      return this.findUserByUid(uid);
    },
    updateAvatar(uid, avatar) {
      stmts.setAvatar.run(avatar, uid);
      return this.findUserByUid(uid);
    },
    recordSwipe(uid, monthKey) {
      const u = this.findUserByUid(uid);
      if (!u) return null;
      const nextUsed = u.swipes_month === monthKey ? (u.swipes_used + 1) : 1;
      stmts.setSwipes.run(monthKey, nextUsed, uid);
      return this.findUserByUid(uid);
    },
    updatePlan(uid, plan, instituteId = null) {
      const p = ['free', 'pro', 'institute'].includes(plan) ? plan : 'free';
      stmts.setPlan.run(p, instituteId, uid);
      return this.findUserByUid(uid);
    },
    touchLastLogin(uid, at = new Date().toISOString()) {
      stmts.touchLogin.run(at, uid);
    },
    deleteUser(uid) {
      const info = stmts.deleteUser.run(String(uid || ''));
      return Number(info?.changes || 0) > 0;
    },
    countUsers: () => Number(stmts.countUsers.get()?.n || 0),
    listUsers: () => stmts.listUsers.all().map(normUser),
    createVerification({ id, uid, email, code_hash, link_hash, expires_at, created_at = Date.now() }) {
      stmts.pruneOld.run(created_at - 86400000);
      stmts.invalidatePending.run(created_at, uid);
      stmts.insertVerif.run(id, uid, String(email).trim().toLowerCase(), code_hash, link_hash, expires_at, created_at);
    },
    getLatestVerificationByEmail: (email) => stmts.latestVerifByEmail.get(String(email || '').trim().toLowerCase()) || null,
    getVerificationByLinkHash: (linkHash) => stmts.verifByLink.get(String(linkHash || '')) || null,
    incrementVerificationAttempts: (id) => { stmts.bumpAttempts.run(id); },
    consumeVerification: (id, at = Date.now()) => { stmts.markUsed.run(at, id); },
  };
}

function createJsonBackend(filePath) {
  let cache = null;

  function load() {
    if (cache) return cache;
    if (existsSync(filePath)) {
      try {
        const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          cache = {
            version: 1,
            users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
            verifications: Array.isArray(parsed.verifications) ? parsed.verifications : [],
          };
          return cache;
        }
      } catch {}
    }
    cache = { version: 1, users: {}, verifications: [] };
    return cache;
  }

  function save(db) {
    cache = db;
    const payload = JSON.stringify(db, null, 2);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, payload, 'utf8');
        return;
      } catch (e) {
        if (attempt === 1) console.error('[db] write warning:', e.message);
      }
    }
  }

  return {
    engine: 'json',
    path: filePath,
    findUserByUsername(username) {
      const k = String(username || '').trim().toLowerCase();
      for (const u of Object.values(load().users)) {
        if (String(u.username || '').toLowerCase() === k) return normUser(u);
      }
      return null;
    },
    findUserByEmail(email) {
      const k = String(email || '').trim().toLowerCase();
      if (!k) return null;
      for (const u of Object.values(load().users)) {
        if (u.email && String(u.email).toLowerCase() === k) return normUser(u);
      }
      return null;
    },
    findUserByPhone(phone) {
      const k = String(phone || '').trim();
      if (!k) return null;
      for (const u of Object.values(load().users)) {
        if (u.phone && String(u.phone).trim() === k) return normUser(u);
      }
      return null;
    },
    findUserByFirebaseUid(fbUid) {
      const k = String(fbUid || '').trim();
      if (!k) return null;
      for (const u of Object.values(load().users)) {
        if (u.firebase_uid && String(u.firebase_uid) === k) return normUser(u);
      }
      return null;
    },
    findUserByUid(uid) {
      return normUser(load().users[String(uid || '')] || null);
    },
    createUser({ uid, username, email = null, phone = null, firebase_uid = null, password_hash, avatar = null, email_verified = false, verified_at = null, created_at = new Date().toISOString() }) {
      const db = load();
      db.users[uid] = {
        uid,
        username: String(username).trim(),
        email: email ? String(email).trim() : null,
        phone: phone ? String(phone).trim() : null,
        firebase_uid: firebase_uid ? String(firebase_uid).trim() : null,
        password_hash,
        avatar: avatar || null,
        email_verified: Boolean(email_verified),
        verified_at,
        last_login_at: null,
        created_at,
      };
      save(db);
      return normUser(db.users[uid]);
    },
    linkFirebaseAccount(uid, { firebase_uid = null, phone = null, at = new Date().toISOString() }) {
      const db = load();
      if (!db.users[uid]) return null;
      if (firebase_uid && !db.users[uid].firebase_uid) db.users[uid].firebase_uid = firebase_uid;
      if (phone && !db.users[uid].phone) db.users[uid].phone = phone;
      db.users[uid].email_verified = true;
      if (!db.users[uid].verified_at) db.users[uid].verified_at = at;
      save(db);
      return normUser(db.users[uid]);
    },
    markEmailVerified(uid, at = new Date().toISOString()) {
      const db = load();
      if (!db.users[uid]) return null;
      db.users[uid].email_verified = true;
      db.users[uid].verified_at = at;
      save(db);
      return normUser(db.users[uid]);
    },
    updateAvatar(uid, avatar) {
      const db = load();
      if (!db.users[uid]) return null;
      db.users[uid].avatar = avatar;
      save(db);
      return normUser(db.users[uid]);
    },
    recordSwipe(uid, monthKey) {
      const db = load();
      const u = db.users[uid];
      if (!u) return null;
      u.swipes_used = u.swipes_month === monthKey ? (Number(u.swipes_used || 0) + 1) : 1;
      u.swipes_month = monthKey;
      save(db);
      return normUser(u);
    },
    updatePlan(uid, plan, instituteId = null) {
      const db = load();
      const u = db.users[uid];
      if (!u) return null;
      u.plan = ['free', 'pro', 'institute'].includes(plan) ? plan : 'free';
      if (instituteId !== null) u.institute_id = instituteId;
      save(db);
      return normUser(u);
    },
    touchLastLogin(uid, at = new Date().toISOString()) {
      const db = load();
      if (!db.users[uid]) return;
      db.users[uid].last_login_at = at;
      save(db);
    },
    deleteUser(uid) {
      const db = load();
      const k = String(uid || '');
      if (!db.users[k]) return false;
      delete db.users[k];
      db.verifications = db.verifications.filter((v) => v.uid !== k);
      save(db);
      return true;
    },
    countUsers: () => Object.keys(load().users).length,
    listUsers: () => Object.values(load().users)
      .map(normUser)
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, 200),
    createVerification({ id, uid, email, code_hash, link_hash, expires_at, created_at = Date.now() }) {
      const db = load();
      db.verifications = db.verifications.filter((v) => v.expires_at >= created_at - 86400000);
      for (const v of db.verifications) {
        if (v.uid === uid && !v.used_at) v.used_at = created_at;
      }
      db.verifications.push({
        id,
        uid,
        email_lower: String(email).trim().toLowerCase(),
        code_hash,
        link_hash,
        attempts: 0,
        expires_at,
        used_at: null,
        created_at,
      });
      save(db);
    },
    getLatestVerificationByEmail(email) {
      const k = String(email || '').trim().toLowerCase();
      const list = load().verifications.filter((v) => v.email_lower === k && !v.used_at);
      if (!list.length) return null;
      list.sort((a, b) => b.created_at - a.created_at);
      return list[0];
    },
    getVerificationByLinkHash(linkHash) {
      return load().verifications.find((v) => v.link_hash === linkHash && !v.used_at) || null;
    },
    incrementVerificationAttempts(id) {
      const db = load();
      const v = db.verifications.find((x) => x.id === id);
      if (v) { v.attempts += 1; save(db); }
    },
    consumeVerification(id, at = Date.now()) {
      const db = load();
      const v = db.verifications.find((x) => x.id === id);
      if (v) { v.used_at = at; save(db); }
    },
  };
}

function migrateLegacyUsers(legacyUsersPath, backend) {
  if (!existsSync(legacyUsersPath)) return;
  try {
    const raw = JSON.parse(readFileSync(legacyUsersPath, 'utf8'));
    if (!raw || typeof raw !== 'object') return;
    let migrated = 0;
    for (const [key, rec] of Object.entries(raw)) {
      if (!rec || !rec.uid || !rec.password_hash) continue;
      if (backend.findUserByUid(rec.uid)) continue;
      backend.createUser({
        uid: rec.uid,
        username: rec.username || key,
        email: rec.email || null,
        password_hash: rec.password_hash,
        avatar: rec.avatar || null,
        // Existing pre-verification accounts stay verified so nobody is locked out
        email_verified: true,
        verified_at: rec.created_at || new Date().toISOString(),
        created_at: rec.created_at || new Date().toISOString(),
      });
      migrated++;
    }
    if (migrated > 0) console.log(`[db] Migrated ${migrated} legacy user(s) into ${backend.engine} (${backend.path})`);
  } catch (err) {
    console.warn('[db] Legacy users.json migration skipped:', err.message);
  }
}
