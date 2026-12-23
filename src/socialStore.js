import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { essenceSimilarity } from './affinity.js';

// Seed public trails so early testers immediately experience the Social Cosmos layer
// alongside real community-published trails.
const SEED_PUBLIC_TRAILS = [
  {
    id: 'pub_seed_nonplaces',
    uid: 'seed_ira',
    username: 'ira_ldn',
    avatar: 'pb1.0001038001.5aa6f2',
    city: 'London',
    title: 'Stations after midnight',
    summary: 'Waiting in transit spaces where nobody belongs yet everyone shares the same quiet fluorescent hush.',
    essence: 'isolation against fluorescent stillness transit non-places night platform waiting solitude',
    traces: [
      { title: 'Non-Places, Marc Augé (1992)', form: 'concept', text: 'Transit zones strip away personal history and turn travelers into temporary silhouettes.' },
      { title: 'Nighthawks, Edward Hopper (1942)', form: 'scene', text: 'Four strangers lit behind glass with no visible door to enter or leave.' },
      { title: 'Chungking Express, Wong Kar-wai (1994)', form: 'scene', text: 'Midnight convenience stores as sanctuaries for people who cannot go home yet.' },
    ],
    saves: 14,
    created_at: '2026-12-10T22:15:00.000Z',
  },
  {
    id: 'pub_seed_memory',
    uid: 'seed_dev',
    username: 'dev_reads',
    avatar: 'pb1.2102038001.f2a65a',
    city: 'Mumbai',
    title: 'Rooms that remember voices',
    summary: 'How childhood houses hold two languages, quiet kitchens, and sentences you only understand ten years later.',
    essence: 'family memory bilingual home nostalgia childhood kitchen longing time passing',
    traces: [
      { title: 'The Poetics of Space, Gaston Bachelard (1958)', form: 'concept', text: 'A house is not geometry; it is the first universe that shelters daydreaming.' },
      { title: 'In the Mood for Love, Wong Kar-wai (2000)', form: 'scene', text: 'Narrow corridors where brushing shoulders carries everything left unsaid.' },
      { title: 'Invisible Cities, Italo Calvino (1972)', form: 'passage', text: 'Memory trades places with desire until you cannot tell which city you visited.' },
    ],
    saves: 19,
    created_at: '2026-12-12T18:40:00.000Z',
  },
  {
    id: 'pub_seed_craft',
    uid: 'seed_clara',
    username: 'clara_film',
    avatar: 'pb1.4210038001.b8a1f0',
    city: 'London',
    title: 'Holding the shot too long',
    summary: 'What happens when a director refuses to cut away and lets awkward silence turn into honesty.',
    essence: 'cinema duration silence gaze face endurance discomfort honesty restraint',
    traces: [
      { title: 'The Passion of Joan of Arc, Carl Theodor Dreyer (1928)', form: 'scene', text: 'Close-ups held until the face becomes a landscape of doubt and resolve.' },
      { title: 'Sculpting in Time, Andrei Tarkovsky (1986)', form: 'concept', text: 'Cinema is not montage of symbols; it is pressure of time flowing inside the shot.' },
      { title: '4′33″, John Cage (1952)', form: 'moment', text: 'Removing the intended sound forces the room itself to become the composition.' },
    ],
    saves: 11,
    created_at: '2026-12-15T14:20:00.000Z',
  },
  {
    id: 'pub_seed_drift',
    uid: 'seed_kabir',
    username: 'kabir_notes',
    avatar: 'pb1.1303038001.6fd08c',
    city: 'Delhi',
    title: 'Walking without a destination',
    summary: 'Why wandering a city on foot unlocks thoughts that sitting at a desk refuses to surface.',
    essence: 'walking city flaneur wandering attention drift movement urban curiosity',
    traces: [
      { title: 'Theory of the Dérive, Guy Debord (1956)', form: 'concept', text: 'Letting the emotional terrain of streets pull you instead of errands or maps.' },
      { title: 'Wanderlust, Rebecca Solnit (2000)', form: 'passage', text: 'The mind works at three miles an hour, the exact pace of a human stride.' },
      { title: 'Austerlitz, W.G. Sebald (2001)', form: 'passage', text: 'Walking through European train stations until forgotten architecture speaks.' },
    ],
    saves: 9,
    created_at: '2026-12-18T09:10:00.000Z',
  },
];

export function createSocialStore(rootDir) {
  const rawDataDir = (process.env.DATA_DIR || '').trim();
  const dataDir = rawDataDir
    ? (isAbsolute(rawDataDir) ? rawDataDir : join(rootDir, rawDataDir))
    : join(rootDir, 'data');
  const filePath = join(dataDir, 'social-trails.json');

  let cache = null;

  function load() {
    if (cache) return cache;
    if (existsSync(filePath)) {
      try {
        const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          cache = {
            version: 1,
            trails: Array.isArray(parsed.trails) ? parsed.trails : [],
            follows: parsed.follows && typeof parsed.follows === 'object' ? parsed.follows : {},
          };
          return cache;
        }
      } catch {}
    }
    cache = { version: 1, trails: [], follows: {} };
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

  function publishTrail({ uid, username, avatar = null, title, summary = '', traces = [], essence = '' }) {
    const db = load();
    const cleanTitle = String(title || 'Untitled trail').trim().slice(0, 80);
    const cleanTraces = Array.isArray(traces)
      ? traces.slice(0, 12).map((t) => ({
          title: String(t?.title || '').slice(0, 90),
          form: String(t?.form || 'passage').slice(0, 20),
          text: String(t?.text || '').slice(0, 260),
        })).filter((t) => t.title || t.text)
      : [];
    const autoSummary = String(summary || cleanTraces.map((t) => t.title).slice(0, 3).join(' → ')).slice(0, 220);
    const autoEssence = String(essence || `${cleanTitle} ${autoSummary} ${cleanTraces.map((t) => t.text).join(' ')}`).slice(0, 600);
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
      saves: existingIdx >= 0 ? Number(db.trails[existingIdx].saves || 0) : 0,
      created_at: existingIdx >= 0 ? db.trails[existingIdx].created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (existingIdx >= 0) db.trails[existingIdx] = rec;
    else db.trails.unshift(rec);
    db.trails = db.trails.slice(0, 300);
    save(db);
    return rec;
  }

  function toggleFollow(uid, targetUid) {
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
      save(db);
      return hit.saves;
    }
    return 1;
  }

  function getSocialCosmos({ uid = null, userEssence = '' } = {}) {
    const db = load();
    const all = [...db.trails, ...SEED_PUBLIC_TRAILS];
    const following = uid && Array.isArray(db.follows[uid]) ? db.follows[uid] : [];
    const myPublicIds = uid ? db.trails.filter((t) => t.uid === uid).map((t) => t.id) : [];

    // Spiraling Trail-to-Trail essence matching: proximity = closeness of idea match,
    // star size/glow = shared gravity across the social ecosystem.
    const scored = all.map((tr) => {
      const sim = userEssence ? essenceSimilarity(userEssence, `${tr.title} ${tr.summary} ${tr.essence}`) : 0.25;
      // Compute collective gravity (how many other public trails resonate with this one)
      let resonance = 0;
      for (const other of all) {
        if (other.id === tr.id) continue;
        resonance += essenceSimilarity(tr.essence, other.essence);
      }
      const proximity = Math.max(0.14, Math.min(0.95, 1 - sim * 1.4));
      const gravity = Math.min(1, 0.35 + resonance * 0.22 + Math.min(0.35, Number(tr.saves || 0) * 0.015));
      return {
        id: tr.id,
        uid: tr.uid,
        username: tr.username,
        avatar: tr.avatar || null,
        city: tr.city || '',
        title: tr.title,
        summary: tr.summary,
        traces: tr.traces || [],
        saves: Number(tr.saves || 0),
        is_following: following.includes(tr.uid),
        is_mine: Boolean(uid && tr.uid === uid),
        match: Number(Math.min(0.99, Math.max(0.12, sim * 1.6)).toFixed(2)),
        proximity: Number(proximity.toFixed(2)),
        gravity: Number(gravity.toFixed(2)),
        created_at: tr.created_at,
      };
    });

    scored.sort((a, b) => b.match - a.match || b.gravity - a.gravity);
    return {
      trails: scored.slice(0, 40),
      following,
      myPublicIds,
    };
  }

  return { publishTrail, toggleFollow, recordSave, getSocialCosmos };
}
