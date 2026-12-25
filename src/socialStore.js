import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { essenceSimilarity } from './affinity.js';
import { parseSynthesis } from './synthesisStore.js';

function cleanStr(s, max = 220) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function readUserSessionTrails(dataDir, user) {
  const sessDir = join(dataDir, 'sessions', `u_${user.uid}`);
  if (!existsSync(sessDir)) return [];

  const synthPath = join(sessDir, 'synthesis.md');
  const driftPath = join(sessDir, 'drift.json');
  const trailsPath = join(sessDir, 'trails.json');

  // Build node lookup from synthesis.md ledger + drift.json
  const nodeMap = new Map();
  let ledger = [];
  let latestMtime = user.last_login_at || user.created_at || new Date().toISOString();

  if (existsSync(synthPath)) {
    try {
      const st = statSync(synthPath);
      if (st.mtime) latestMtime = st.mtime.toISOString();
      const doc = parseSynthesis(readFileSync(synthPath, 'utf8'));
      ledger = Array.isArray(doc.ledger) ? doc.ledger : [];
      for (const k of ledger) {
        if (!k?.keep_id) continue;
        const title = cleanStr(k.raw_keep || k.essence || k.base_proposition, 90);
        const text = cleanStr(k.raw_keep || k.base_proposition || k.essence, 260);
        const essence = cleanStr(`${k.essence || ''} ${k.feeling_tension || ''} ${k.base_proposition || ''}`, 360);
        nodeMap.set(k.keep_id, {
          title,
          form: cleanStr(k.keep_form || 'passage', 20),
          text,
          essence,
          created_at: k.created_at || latestMtime,
        });
      }
    } catch {}
  }

  if (existsSync(driftPath)) {
    try {
      const parsed = JSON.parse(readFileSync(driftPath, 'utf8'));
      const nodes = parsed?.nodes && typeof parsed.nodes === 'object' ? parsed.nodes : {};
      for (const [id, n] of Object.entries(nodes)) {
        if (!n) continue;
        nodeMap.set(id, {
          title: cleanStr(n.title || n.raw_keep || id, 90),
          form: cleanStr(n.form || 'passage', 20),
          text: cleanStr(n.text || n.lit || n.body || '', 260),
          essence: cleanStr(`${n.title || ''} ${n.text || ''}`, 300),
          created_at: n.created_at || latestMtime,
        });
      }
    } catch {}
  }

  const results = [];

  // 1. Read user's real saved trails (trails.json)
  if (existsSync(trailsPath)) {
    try {
      const raw = JSON.parse(readFileSync(trailsPath, 'utf8'));
      const list = Array.isArray(raw) ? raw : [];
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s?.visibility === 'private') continue;
        const items = Array.isArray(s?.items) ? s.items : [];
        if (!items.length) continue;
        const traces = [];
        const essenceParts = [];
        for (const nid of items.slice(0, 12)) {
          const hit = nodeMap.get(nid);
          if (hit && (hit.title || hit.text)) {
            traces.push({ title: hit.title, form: hit.form, text: hit.text });
            if (hit.essence) essenceParts.push(hit.essence);
          }
        }
        if (!traces.length) continue;
        const title = cleanStr(s.title || traces[0].title || 'Untitled trail', 80);
        const summary = cleanStr(
          traces.map((t) => t.title || t.text).filter(Boolean).slice(0, 3).join(' → '),
          220
        );
        const essence = cleanStr(
          `${title} ${essenceParts.join(' ')} ${traces.map((t) => `${t.title} ${t.text}`).join(' ')}`,
          600
        );
        const createdAt = s.at ? new Date(Number(s.at) || s.at).toISOString() : latestMtime;
        results.push({
          id: `usr_${user.uid}_${Buffer.from(`${title}:${i}`).toString('hex').slice(0, 10)}`,
          uid: user.uid,
          username: user.username,
          avatar: user.avatar || null,
          title,
          summary,
          essence,
          traces,
          published: false,
          created_at: createdAt,
        });
      }
    } catch {}
  }

  // Fallback: if user has real keeps in synthesis.md but no synced trails.json yet,
  // group their recent real keeps into a live trail so real accounts still appear.
  // If trails.json exists and every trail inside it was explicitly marked private, respect that privacy.
  let hasExplicitTrailsFile = false;
  if (existsSync(trailsPath)) {
    try {
      const raw = JSON.parse(readFileSync(trailsPath, 'utf8'));
      if (Array.isArray(raw) && raw.length > 0) hasExplicitTrailsFile = true;
    } catch {}
  }
  if (!results.length && !hasExplicitTrailsFile && ledger.length > 0) {
    const recent = ledger.slice(-6).reverse();
    const traces = recent.map((k) => ({
      title: cleanStr(k.raw_keep || k.essence || 'Thought', 90),
      form: cleanStr(k.keep_form || 'passage', 20),
      text: cleanStr(k.base_proposition || k.essence || k.raw_keep || '', 260),
    })).filter((t) => t.title || t.text);
    if (traces.length) {
      const lead = recent[0];
      const title = cleanStr(lead.raw_keep || lead.essence || 'Recent thoughts', 80);
      const summary = cleanStr(
        recent.map((k) => k.essence || k.raw_keep).filter(Boolean).slice(0, 2).join(' · '),
        220
      );
      const essence = cleanStr(
        recent.map((k) => `${k.essence || ''} ${k.feeling_tension || ''} ${k.base_proposition || ''} ${k.raw_keep || ''}`).join(' '),
        600
      );
      results.push({
        id: `usr_${user.uid}_keeps`,
        uid: user.uid,
        username: user.username,
        avatar: user.avatar || null,
        title,
        summary,
        essence,
        traces,
        published: false,
        created_at: lead.created_at || latestMtime,
      });
    }
  }

  return results;
}

export function createSocialStore(rootDir, { auth = null } = {}) {
  const rawDataDir = (process.env.DATA_DIR || '').trim();
  const dataDir = rawDataDir
    ? (isAbsolute(rawDataDir) ? rawDataDir : join(rootDir, rawDataDir))
    : join(rootDir, 'data');
  const filePath = join(dataDir, 'social-trails.json');

  let cache = null;
  let sessionScanCache = { at: 0, trails: [] };

  function load() {
    if (cache) return cache;
    if (existsSync(filePath)) {
      try {
        const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          cache = {
            version: 2,
            trails: Array.isArray(parsed.trails) ? parsed.trails : [],
            follows: parsed.follows && typeof parsed.follows === 'object' ? parsed.follows : {},
            saveCounts: parsed.saveCounts && typeof parsed.saveCounts === 'object' ? parsed.saveCounts : {},
          };
          return cache;
        }
      } catch {}
    }
    cache = { version: 2, trails: [], follows: {}, saveCounts: {} };
    return cache;
  }

  function save(data) {
    cache = data;
    try {
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
      console.error('[socialStore] write warning:', e.message);
    }
  }

  function invalidateScan() {
    sessionScanCache = { at: 0, trails: [] };
  }

  function scanRealUserTrails(users) {
    const now = Date.now();
    if (now - sessionScanCache.at < 20_000) return sessionScanCache.trails;
    const out = [];
    for (const u of users) {
      if (!u?.uid || !u?.username) continue;
      const list = readUserSessionTrails(dataDir, u);
      for (const tr of list) out.push(tr);
    }
    sessionScanCache = { at: now, trails: out };
    return out;
  }

  function publishTrail({ uid, username, avatar = null, title, summary = '', traces = [], essence = '' }) {
    const db = load();
    const cleanTitle = cleanStr(title || 'Untitled trail', 80);
    const cleanTraces = Array.isArray(traces)
      ? traces.slice(0, 12).map((t) => ({
          title: cleanStr(t?.title || '', 90),
          form: cleanStr(t?.form || 'passage', 20),
          text: cleanStr(t?.text || '', 260),
        })).filter((t) => t.title || t.text)
      : [];
    const autoSummary = cleanStr(summary || cleanTraces.map((t) => t.title || t.text).slice(0, 3).join(' → '), 220);
    const autoEssence = cleanStr(essence || `${cleanTitle} ${autoSummary} ${cleanTraces.map((t) => t.text).join(' ')}`, 600);
    const id = `pub_${uid}_${Buffer.from(cleanTitle).toString('hex').slice(0, 10)}`;
    const existingIdx = db.trails.findIndex((t) => t.id === id);
    const rec = {
      id,
      uid,
      username,
      avatar,
      title: cleanTitle,
      summary: autoSummary,
      essence: autoEssence,
      traces: cleanTraces,
      published: true,
      saves: existingIdx >= 0 ? Number(db.trails[existingIdx].saves || 0) : Number(db.saveCounts[id] || 0),
      created_at: existingIdx >= 0 ? db.trails[existingIdx].created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (existingIdx >= 0) db.trails[existingIdx] = rec;
    else db.trails.unshift(rec);
    db.trails = db.trails.slice(0, 300);
    save(db);
    invalidateScan();
    return rec;
  }

  function unpublishTrail(uid, trailId) {
    const db = load();
    const before = db.trails.length;
    db.trails = db.trails.filter((t) => !(t.id === trailId && t.uid === uid));
    if (db.trails.length !== before) {
      save(db);
      invalidateScan();
      return true;
    }
    return false;
  }

  function syncVisibility(uid, trailsList) {
    if (!uid || !Array.isArray(trailsList)) return;
    const privateTitles = new Set(
      trailsList
        .filter((t) => t?.visibility === 'private' && t?.title)
        .map((t) => String(t.title).trim().toLowerCase())
    );
    if (privateTitles.size > 0) {
      const db = load();
      const before = db.trails.length;
      db.trails = db.trails.filter(
        (t) => !(t.uid === uid && privateTitles.has(String(t.title || '').trim().toLowerCase()))
      );
      if (db.trails.length !== before) save(db);
    }
    invalidateScan();
  }

  function removeUser(uid) {
    const db = load();
    db.trails = db.trails.filter((t) => t.uid !== uid);
    delete db.follows[uid];
    for (const [k, list] of Object.entries(db.follows)) {
      if (Array.isArray(list)) db.follows[k] = list.filter((x) => x !== uid);
    }
    save(db);
    invalidateScan();
  }

  function toggleFollow(uid, targetUid) {
    if (!uid || !targetUid || uid === targetUid) return { following: false, count: 0 };
    const db = load();
    const list = Array.isArray(db.follows[uid]) ? db.follows[uid] : [];
    const idx = list.indexOf(targetUid);
    let following = false;
    if (idx >= 0) {
      list.splice(idx, 1);
      following = false;
    } else {
      list.push(targetUid);
      following = true;
    }
    db.follows[uid] = list;
    save(db);
    return { following, count: list.length };
  }

  function recordSave(trailId) {
    const db = load();
    const hit = db.trails.find((t) => t.id === trailId);
    if (hit) {
      hit.saves = Number(hit.saves || 0) + 1;
      db.saveCounts[trailId] = hit.saves;
      save(db);
      return hit.saves;
    }
    const next = Number(db.saveCounts[trailId] || 0) + 1;
    db.saveCounts[trailId] = next;
    save(db);
    return next;
  }

  function getSocialCosmos({ uid = null, dailyEssence = '', userEssence = '', userTraces = [] } = {}) {
    const db = load();
    const realUsers = auth?.listPublicUsers ? auth.listPublicUsers() : [];
    const userMap = new Map(realUsers.map((u) => [u.uid, u]));

    // 1. Explicitly published trails hydrated with live user profile (skip deleted users & current user's own trails)
    const merged = [];
    const seenKeys = new Set();
    for (const tr of db.trails) {
      if (uid && tr.uid === uid) continue;
      const liveUser = userMap.get(tr.uid);
      if (userMap.size > 0 && !liveUser) continue;
      const key = `${tr.uid}::${String(tr.title || '').trim().toLowerCase()}`;
      seenKeys.add(key);
      merged.push({
        ...tr,
        username: liveUser?.username || tr.username,
        avatar: liveUser?.avatar ?? tr.avatar ?? null,
        published: true,
        saves: Math.max(Number(tr.saves || 0), Number(db.saveCounts[tr.id] || 0)),
      });
    }

    // 2. Real registered users' trails from their sessions/u_<uid>/ directories (skips private & current user's own trails)
    const sessionTrails = scanRealUserTrails(realUsers);
    for (const tr of sessionTrails) {
      if (uid && tr.uid === uid) continue;
      const key = `${tr.uid}::${String(tr.title || '').trim().toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      merged.push({
        ...tr,
        saves: Number(db.saveCounts[tr.id] || 0),
      });
    }

    const following = uid && Array.isArray(db.follows[uid]) ? db.follows[uid] : [];
    const myPublicIds = uid ? db.trails.filter((t) => t.uid === uid).map((t) => t.id) : [];

    // Deterministic angle hash for stable starfield placement
    const hashAngle = (str) => {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return ((h >>> 0) % 3600) / 3600 * Math.PI * 2;
    };

    // Rank other people's trails by daily/recent activity alignment + essence resonance
    const scored = merged.map((tr) => {
      const trEss = `${tr.title} ${tr.summary} ${tr.essence}`;
      const dailySim = dailyEssence ? essenceSimilarity(dailyEssence, trEss) : 0;
      const overallSim = userEssence ? essenceSimilarity(userEssence, trEss) : 0.18;
      let anchorId = null;
      let anchorTitle = '';
      let topTraceSim = 0;
      const nearby = [];
      if (Array.isArray(userTraces) && userTraces.length) {
        let bestTrace = -1;
        for (let idx = 0; idx < userTraces.length; idx++) {
          const ut = userTraces[idx];
          const recencyWeight = 0.72 + 0.38 * ((idx + 1) / userTraces.length);
          const s = essenceSimilarity(`${ut.title || ''} ${ut.essence || ''} ${ut.text || ''}`, trEss) * recencyWeight;
          if (ut.id && s > 0.04) nearby.push({ id: ut.id, sim: Number(s.toFixed(3)) });
          if (s > bestTrace) {
            bestTrace = s;
            anchorId = ut.id || null;
            anchorTitle = cleanStr(ut.title || ut.text || '', 68);
          }
        }
        topTraceSim = Math.max(0, bestTrace);
      }
      const blendedSim = dailyEssence
        ? Math.max(dailySim * 0.68 + overallSim * 0.32, topTraceSim * 0.8)
        : Math.max(overallSim, topTraceSim);

      let resonance = 0;
      for (const other of merged) {
        if (other.id === tr.id) continue;
        resonance += essenceSimilarity(tr.essence, other.essence);
      }
      const gravity = Math.min(1, 0.32 + resonance * 0.22 + Math.min(0.35, Number(tr.saves || 0) * 0.03));
      return {
        id: tr.id,
        uid: tr.uid,
        username: tr.username,
        avatar: tr.avatar || null,
        title: tr.title,
        summary: tr.summary,
        traces: tr.traces || [],
        trace_count: (tr.traces || []).length,
        saves: Number(tr.saves || 0),
        is_following: following.includes(tr.uid),
        is_mine: false,
        published: Boolean(tr.published),
        anchor_id: anchorId,
        anchor_title: anchorTitle,
        anchors: nearby.sort((a, b) => b.sim - a.sim).slice(0, 3),
        angle: Number(hashAngle(tr.id).toFixed(3)),
        _rawSim: blendedSim,
        match: Number(Math.min(0.99, Math.max(0.12, blendedSim * 1.65)).toFixed(2)),
        proximity: 0.5,
        gravity: Number(gravity.toFixed(2)),
        created_at: tr.created_at,
      };
    });

    scored.sort((a, b) => {
      const scoreA = a._rawSim * 0.78 + a.gravity * 0.18 + (a.published ? 0.04 : 0);
      const scoreB = b._rawSim * 0.78 + b.gravity * 0.18 + (b.published ? 0.04 : 0);
      return scoreB - scoreA || String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });

    // Spread proximity cleanly across [0.16, 0.96] combining absolute alignment + relative rank
    // so thoughts closest to your daily activity orbit near your center dot and divergent ones sit far out.
    const total = scored.length;
    scored.forEach((item, idx) => {
      const rankNorm = total > 1 ? idx / (total - 1) : 0.22;
      const absDist = Math.max(0.14, Math.min(0.96, 1 - item._rawSim * 1.45));
      const prox = Math.max(0.16, Math.min(0.96, absDist * 0.55 + (0.16 + rankNorm * 0.8) * 0.45));
      item.proximity = Number(prox.toFixed(2));
      delete item._rawSim;
    });

    const activeUids = new Set(scored.map((t) => t.uid));
    return {
      trails: scored.slice(0, 60),
      following,
      myPublicIds,
      stats: {
        users: realUsers.length,
        explorers: activeUids.size,
        trails: scored.length,
      },
    };
  }

  return { publishTrail, unpublishTrail, syncVisibility, removeUser, toggleFollow, recordSave, getSocialCosmos, invalidateScan };
}
