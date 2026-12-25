// Adapts data/synthesis.md (4-lens living synthesis file) into the exact window.__AI
// shape expected by the original Afterimage UI (../afterimage/app.html).
import { applyEssenceAffinityLayout } from './affinity.js';
import { stripInternalIds } from './slopFilter.js';

const cleanText = (s) => stripInternalIds(s);

const GLOWS = ['ember', 'rose', 'moss', 'lilac', 'tide', 'bone'];
const FORM_FROM_KEEP = (k) => {
  const kf = String(k.keep_form || '').toLowerCase().trim();
  if (['passage', 'scene', 'dialogue', 'moment', 'concept'].includes(kf)) return kf;
  const m = String(k.execution_signature?.medium || '').toLowerCase().trim();
  if (['passage', 'scene', 'dialogue', 'moment', 'concept'].includes(m)) return m;
  if (/dialogue|conversation|script|play/.test(m)) return 'dialogue';
  if (/film|cinema|scene|shot|movie/.test(m)) return 'scene';
  if (/quote|essay|book|poem|prose|novel|critique|aphorism/.test(m)) return 'passage';
  if (k.altitude === 'abstract') return 'concept';
  if (k.altitude === 'concrete' || k.is_real_example) return 'moment';
  return 'passage';
};

const clip = (s, n = 48) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};

function glowForKeep(k, idx) {
  const txt = `${k.raw_keep} ${k.feeling_tension} ${k.essence}`.toLowerCase();
  if (/water|sea|rain|river|drift/.test(txt)) return 'tide';
  if (/night|quiet|porch|veranda|dream|memory/.test(txt)) return 'lilac';
  if (/mother|maa|love|family|wealth|luxury|worth/.test(txt)) return 'rose';
  if (/street|city|garden|earth|home/.test(txt)) return 'moss';
  if (/film|scene|face|camera|watch/.test(txt)) return 'bone';
  return GLOWS[idx % GLOWS.length];
}

function makeKeepTrace(k, idx) {
  const form = FORM_FROM_KEEP(k);
  const glow = glowForKeep(k, idx);
  const sig = k.execution_signature || {};
  const regions = ['outside', 'slant', 'faces', 'senses'];
  const reg = regions[idx % regions.length];
  const regSpots = { outside: [22, 26], slant: [75, 24], faces: [72, 74], senses: [24, 72] };
  const [bx, by] = regSpots[reg];
  const angle = (idx * 67) * Math.PI / 180;
  const x = Math.round(Math.min(92, Math.max(8, bx + Math.cos(angle) * 9)));
  const y = Math.round(Math.min(90, Math.max(10, by + Math.sin(angle) * 8)));

  const createdMs = k.timestamp ? Date.parse(k.timestamp) : NaN;
  const base = {
    form,
    glow,
    glow2: 'bone',
    p: 0.88,
    mine: true,
    created: Number.isFinite(createdMs) ? createdMs : Date.now() - Math.max(0, (20 - idx)) * 86400000,
    reg,
    x,
    y,
    res: k.essence || '',
    title: clip(k.raw_keep, 48),
    meta: { image_query: k.image_query || '' },
    n: {},
    r: {},
  };

  if (form === 'dialogue') {
    const lines = String(k.raw_keep || '').split('\n').filter(Boolean).map((l) => {
      const m = l.match(/^([A-Z][A-Z .’'-]{1,24}):\s*(.*)$/);
      return m ? [m[1].trim(), m[2].trim()] : ['', l.trim()];
    });
    if (lines.length) lines[lines.length - 1].push(1);
    Object.assign(base, {
      lines,
      slug: k.source_attribution || `${sig.domain || 'Dialogue'} · ${sig.tone || 'keep'}`,
      act: k.essence || '',
      tag: '',
    });
  } else if (form === 'scene') {
    Object.assign(base, {
      film: k.source_attribution || `${sig.domain || 'Scene'} · ${sig.tone || 'note'}`,
      tc: '',
      frames: 'joan',
      bw: 0,
      rhythm: '1111111111111191111111111111111111111191111111111111',
      say: k.raw_keep,
    });
  } else if (form === 'moment') {
    const dt = k.timestamp ? new Date(k.timestamp) : new Date();
    Object.assign(base, {
      stamp: [
        dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        sig.domain || 'Kept',
        k.altitude || 'concrete',
      ],
      body: k.raw_keep,
    });
  } else if (form === 'concept') {
    Object.assign(base, {
      lit: k.raw_keep,
      src: k.source_attribution ? [k.source_attribution] : [sig.domain || 'Concept', sig.tone || ''].filter(Boolean),
    });
  } else {
    Object.assign(base, {
      lit: k.raw_keep,
      ctxA: '',
      src: k.source_attribution ? [k.source_attribution] : [sig.medium || 'Note', sig.domain || ''].filter(Boolean),
    });
  }
  return base;
}

const stripTicks = (s) => String(s || '').replace(/`/g, '').trim();

function splitPair(line) {
  const clean = stripTicks(line);
  const idx = clean.indexOf(' — ');
  if (idx < 0) return [clean, ''];
  return [clean.slice(0, idx).trim(), clean.slice(idx + 3).trim()];
}

/**
 * Apply post-synthesis converted formatting onto any native Afterimage trace card while
 * preserving real source attribution in src / film / stamp / slug.
 */
export function applyConvertedTrace(trace, conv, sourceLabel, metaSub = '') {
  if (!conv) return trace;
  trace.title = clip(conv.title || trace.title, 48);
  trace.lit = conv.text || trace.lit;
  if (conv.form === 'dialogue' && Array.isArray(conv.lines) && conv.lines.length) {
    trace.form = 'dialogue';
    trace.lines = conv.lines;
    trace.slug = [sourceLabel, metaSub].filter(Boolean).join(' · ') || 'Dialogue';
    trace.act = '';
    trace.tag = metaSub || 'Dialogue';
    delete trace.ctxA;
  } else if (conv.form === 'scene') {
    trace.form = 'scene';
    trace.film = sourceLabel || 'Scene';
    trace.tc = metaSub || 'External';
    trace.frames = 'joan';
    trace.bw = 0;
    trace.rhythm = '1111111111111191111111111111111111111191111111111111';
    trace.say = conv.text || trace.lit;
    delete trace.ctxA;
  } else if (conv.form === 'moment') {
    trace.form = 'moment';
    trace.stamp = [sourceLabel || 'External', metaSub].filter(Boolean);
    trace.body = conv.text || trace.lit;
    delete trace.ctxA;
  } else {
    trace.form = conv.form === 'concept' ? 'concept' : 'passage';
    trace.lit = conv.text || trace.lit;
    trace.src = [sourceLabel || 'External', metaSub].filter(Boolean);
  }
  return trace;
}

export function synthesisToUiState(doc, driftData = { nodes: {}, links: {}, converted: {} }) {
  const T = {};
  const ledger = doc.ledger || [];

  const REG = {
    outside: {
      name: doc.deeper?.[0]?.title || 'Unbuyable & Core Threads',
      x: 24, y: 26, g: 'ember',
    },
    slant: {
      name: doc.stranger?.[0]?.base ? clip(doc.stranger[0].base, 30) : 'Base Collisions',
      x: 74, y: 24, g: 'lilac',
    },
    faces: {
      name: doc.closer?.[0]?.title ? clip(doc.closer[0].title, 30) : 'Real Groundings',
      x: 72, y: 74, g: 'bone',
    },
    senses: {
      name: doc.kin?.[0]?.name ? clip(doc.kin[0].name, 30) : 'Feeling Constellations',
      x: 26, y: 72, g: 'moss',
    },
  };

  // 1. Add user Keeps
  ledger.forEach((k, idx) => {
    T[k.keep_id] = makeKeepTrace(k, idx);
  });

  // 2. Build external cultural silver nodes + wire 4 directions per Keep
  ledger.forEach((k, idx) => {
    const kid = k.keep_id;
    const tag = `[${kid}]`;
    const kt = T[kid];

    // Match sections for this keep
    const deeperThread = doc.deeper.find((d) => (d.evolution || []).some((e) => e.includes(tag))) || doc.deeper[idx];
    const closerBank = doc.closer.find((c) => [...(c.user_keeps || []), ...(c.needs_grounding || [])].some((e) => e.includes(tag))) || doc.closer[idx];
    const kinConst = doc.kin.find((c) => (c.user_keeps || []).some((e) => e.includes(tag))) || doc.kin[idx];
    const strangerBase = doc.stranger.find((b) => (b.user_collisions || []).some((e) => e.includes(tag))) || doc.stranger[idx];

    const links = k.previous_takes_diff?.links || [];
    const linkFor = (lens) => links.find((l) => l.lens === lens && T[l.keep_id]);

    const imgFlags = driftData?.stage1Images?.[kid] || {};
    const formFlags = driftData?.stage1Forms?.[kid] || {};
    const shapeExt = (base, chosenForm, mainText, subText, srcA, srcB) => {
      const f = ['passage', 'scene', 'dialogue', 'moment', 'concept'].includes(chosenForm) ? chosenForm : base.form;
      base.form = f;
      if (f === 'dialogue') {
        const rawLines = String(mainText || '').split(/\n|\s*\|\s*/).map((x) => x.trim()).filter(Boolean);
        const lines = rawLines.map((l) => {
          const m = l.match(/^([A-Za-z][A-Za-z .’'-]{0,22}):\s*(.*)$/);
          return m ? [m[1].trim(), m[2].trim()] : ['', l];
        });
        if (lines.length) lines[lines.length - 1].push(1);
        Object.assign(base, { lines, slug: srcA || 'Dialogue', act: subText || '', tag: srcB || '' });
      } else if (f === 'scene') {
        Object.assign(base, {
          film: srcA || 'Scene',
          tc: srcB || '',
          frames: 'joan',
          bw: 0,
          rhythm: '1111111111111191111111111111111111111191111111111111',
          say: subText ? `${mainText} — ${subText}` : mainText,
        });
      } else if (f === 'moment') {
        Object.assign(base, { stamp: [srcA, srcB].filter(Boolean), body: subText ? `${mainText} — ${subText}` : mainText });
      } else if (f === 'concept') {
        Object.assign(base, { lit: mainText, src: [srcA, srcB].filter(Boolean) });
      } else {
        Object.assign(base, { lit: mainText, ctxA: subText || '', src: [srcA, srcB].filter(Boolean) });
      }
      return base;
    };

    // External silver nodes for this keep (every external node can expand onward via /api/drift/expand)
    const extDeeperId = `ext_${kid}_deeper`;
    T[extDeeperId] = shapeExt({
      form: 'concept', glow: 'lilac', p: 0.72, mine: false, reg: 'outside', x: 20, y: 22, res: '',
      title: clip(deeperThread?.title || k.base_proposition, 48),
      n: {}, r: {}, x_open: true, show_image: Boolean(imgFlags.deeper),
      meta: {
        lens: 'deeper', root: kid, parent: kid, depth: 1,
        why: deeperThread?.what_about || k.base_proposition,
        base: k.base_proposition, feeling: k.feeling_tension, domain: k.execution_signature?.domain || '',
        source: deeperThread?.lineage || deeperThread?.title || '',
      },
    }, formFlags.deeper || 'concept', deeperThread?.what_about || k.base_proposition, '', clip(deeperThread?.lineage || '', 44), '');

    const pickForKeep = (items = [], refs = [], stride = 1) => {
      if (!items.length) return [];
      const refIdx = (refs || []).findIndex((e) => e.includes(tag));
      if (refIdx <= 0 || items.length <= stride) return items.slice(0, stride);
      const totalRefs = Math.max(1, (refs || []).length);
      if (refIdx === totalRefs - 1) return items.slice(-stride);
      const pos = Math.min(items.length - stride, Math.floor((refIdx / totalRefs) * items.length));
      const aligned = stride > 1 ? Math.floor(pos / stride) * stride : pos;
      return items.slice(aligned, aligned + stride);
    };

    const [clSpec, clProof] = splitPair(pickForKeep(closerBank?.external_examples, [...(closerBank?.user_keeps || []), ...(closerBank?.needs_grounding || [])], 1)[0] || k.essence);
    const clBody = clProof && clProof !== clSpec ? clProof : (clSpec || k.essence);
    const extCloserId = `ext_${kid}_closer`;
    T[extCloserId] = shapeExt({
      form: 'passage', glow: 'moss', p: 0.72, mine: false, reg: 'faces', x: 74, y: 74, res: '',
      title: clip(clSpec || 'Real-world specimen', 64),
      n: {}, r: {}, x_open: true, show_image: Boolean(imgFlags.closer),
      meta: {
        lens: 'closer', root: kid, parent: kid, depth: 1,
        why: clProof || clSpec || k.essence,
        base: k.base_proposition, feeling: k.feeling_tension, domain: k.execution_signature?.domain || '',
        source: clSpec || '',
      },
    }, formFlags.closer || 'passage', clBody, '', clSpec || '', '');

    const [kinWork, kinWhy] = splitPair(pickForKeep(kinConst?.external_touchstones, kinConst?.user_keeps, 1)[0] || k.feeling_tension);
    const kinBody = kinWhy && kinWhy !== kinWork ? kinWhy : (kinWork || k.feeling_tension);
    const extKinId = `ext_${kid}_kin`;
    T[extKinId] = shapeExt({
      form: 'passage', glow: 'ember', p: 0.72, mine: false, reg: 'senses', x: 26, y: 74, res: '',
      title: clip(kinWork || 'Cultural touchstone', 64),
      n: {}, r: {}, x_open: true, show_image: Boolean(imgFlags.kin),
      meta: {
        lens: 'kin', root: kid, parent: kid, depth: 1,
        why: kinWhy || kinConst?.feeling_tension || k.feeling_tension,
        base: k.base_proposition, feeling: kinConst?.feeling_tension || k.feeling_tension, domain: '',
        source: kinWork || '',
      },
    }, formFlags.kin || 'passage', kinBody, '', kinWork || clip(kinConst?.feeling_tension || '', 48), '');

    const strangerPair = pickForKeep(strangerBase?.external_executions, strangerBase?.user_collisions, 2);
    const rawExecLine = stripTicks(strangerPair[0] || '');
    const rawSurpriseLine = stripTicks(strangerPair[1] || '');
    const [execMeta, execText] = splitPair(rawExecLine.replace(/^Execution:\s*/i, ''));
    const strangerDomain = execMeta.split('|')[0]?.trim() || '';
    const cleanSurprise = rawSurpriseLine.replace(/^\*{0,2}Why It Surprises:\*{0,2}\s*/i, '').trim();
    const strangerWork = execText || rawExecLine || 'Contrasting work';
    const strangerBody = cleanSurprise && cleanSurprise !== strangerWork ? cleanSurprise : strangerWork;
    const extStrangerId = `ext_${kid}_stranger`;
    T[extStrangerId] = shapeExt({
      form: 'passage', glow: 'tide', p: 0.72, mine: false, reg: 'slant', x: 76, y: 24, res: '',
      title: clip(strangerWork, 64),
      n: {}, r: {}, x_open: true, show_image: Boolean(imgFlags.stranger),
      meta: {
        lens: 'stranger', root: kid, parent: kid, depth: 1,
        why: cleanSurprise || execText,
        base: k.base_proposition, feeling: k.feeling_tension, domain: strangerDomain,
        source: strangerWork,
      },
    }, formFlags.stranger || 'passage', strangerBody, '', strangerWork, '');

    // Always point Keep -> Stage 1 external directions so drifting moves forward into fresh external ideas;
    // Stage 2 previous-take echoes overlay cleanly in the reason text without redirecting away from Stage 1.
    const echo = (l) => (l ? ` · ↺ Echoes: ${l.reason}` : '');
    const withPrefix = (prefix, txt) => {
      const s = String(txt || '').trim();
      return s.toLowerCase().startsWith(prefix.toLowerCase()) ? s : `${prefix} ${s}`;
    };
    const prevDeeper = linkFor('deeper');
    kt.n.deeper = extDeeperId;
    kt.r.deeper = `${withPrefix('Underneath:', deeperThread?.what_about || k.base_proposition)}${deeperThread?.lineage ? ` (${deeperThread.lineage})` : ''}${echo(prevDeeper)}`;

    const prevCloser = linkFor('closer');
    kt.n.closer = extCloserId;
    kt.r.closer = `${withPrefix('An instance:', clProof || clSpec)}${echo(prevCloser)}`;

    const prevKin = linkFor('kin');
    kt.n.kin = extKinId;
    kt.r.kin = `${withPrefix('Both:', kinWhy || `${kinWork} (${kinConst?.feeling_tension || k.feeling_tension})`)}${echo(prevKin)}`;

    const prevStranger = linkFor('stranger');
    kt.n.stranger = extStrangerId;
    const strangerWhy = rawSurpriseLine.replace(/^\*{0,2}Why It Surprises:\*{0,2}\s*/i, '').trim();
    kt.r.stranger = `${withPrefix('A leap:', strangerWhy || execText || rawExecLine)}${echo(prevStranger)}`;

    // Do not point unexpanded external nodes back to user keeps (prevents keeps from re-appearing while drifting)
    T[extDeeperId].n = {};
    T[extDeeperId].r = {};
    T[extCloserId].n = {};
    T[extCloserId].r = {};
    T[extKinId].n = {};
    T[extKinId].r = {};
    T[extStrangerId].n = {};
    T[extStrangerId].r = {};

    // Apply post-synthesis converter formatting for this keep's external nodes (if present)
    const conv = driftData?.converted?.[kid];
    if (conv) {
      applyConvertedTrace(T[extDeeperId], conv.deeper, deeperThread?.lineage || '', '');
      applyConvertedTrace(T[extCloserId], conv.closer, clSpec || '', '');
      applyConvertedTrace(T[extKinId], conv.kin, kinWork || '', '');
      applyConvertedTrace(T[extStrangerId], conv.stranger, execMeta || '', '');
    }
  });

  // 3. Overlay persisted drift nodes + expanded links from data/drift.json
  for (const [nid, xnode] of Object.entries(driftData?.nodes || {})) {
    const parentCreated = xnode?.meta?.root && T[xnode.meta.root]?.created;
    const rawC = xnode.created ?? xnode.created_at ?? xnode.timestamp ?? xnode?.meta?.created ?? parentCreated;
    T[nid] = {
      ...xnode,
      created: rawC || Date.now(),
      n: { ...(xnode.n || {}) },
      r: { ...(xnode.r || {}) },
    };
  }
  for (const [id, link] of Object.entries(driftData?.links || {})) {
    if (!T[id]) continue;
    const cleanN = {};
    const cleanR = {};
    for (const [dir, targetId] of Object.entries(link.n || {})) {
      if (!targetId || /^k_/.test(targetId) || T[targetId]?.mine) continue;
      cleanN[dir] = targetId;
      if (link.r?.[dir]) cleanR[dir] = link.r[dir];
    }
    T[id].n = { ...(T[id].n || {}), ...cleanN };
    T[id].r = { ...(T[id].r || {}), ...cleanR };
    if (link.reading?.essence) T[id].res = link.reading.essence;
    const full4 = ['deeper', 'closer', 'kin', 'stranger'].every((d) => Boolean(T[id].n[d]));
    if (!/^k_/.test(id)) T[id].x_open = !full4;
  }

  const AFFINITY = applyEssenceAffinityLayout(T);

  // Scrub any internal keep/node IDs ("k_0019", "k 19", "[k_0019]") from every visible string before sending to UI
  for (const node of Object.values(T)) {
    if (!node || typeof node !== 'object') continue;
    for (const f of ['title', 'lit', 'say', 'body', 'res', 'ctxA', 'act', 'slug', 'film', 'tag', 'tc']) {
      if (typeof node[f] === 'string' && node[f]) node[f] = cleanText(node[f]);
    }
    if (Array.isArray(node.src)) node.src = node.src.map(cleanText).filter(Boolean);
    if (Array.isArray(node.stamp)) node.stamp = node.stamp.map(cleanText).filter(Boolean);
    if (Array.isArray(node.lines)) {
      node.lines = node.lines.map((ln) => Array.isArray(ln) ? ln.map((v, idx) => (idx < 2 && typeof v === 'string' ? cleanText(v) : v)) : ln);
    }
    if (node.meta && typeof node.meta === 'object') {
      for (const mf of ['why', 'source', 'base', 'feeling', 'domain']) {
        if (typeof node.meta[mf] === 'string' && node.meta[mf]) node.meta[mf] = cleanText(node.meta[mf]);
      }
    }
    if (node.r && typeof node.r === 'object') {
      for (const dir of Object.keys(node.r)) {
        if (typeof node.r[dir] === 'string' && node.r[dir]) node.r[dir] = cleanText(node.r[dir]);
      }
    }
  }
  for (const rg of Object.values(REG)) {
    if (rg && typeof rg.name === 'string') rg.name = cleanText(rg.name) || 'Cosmos';
  }

  const keepIds = ledger.map((k) => k.keep_id);
  const SEQ = keepIds.length
    ? [{
        title: doc.deeper?.[0]?.title || 'Living Synthesis',
        meta: `${keepIds.length} keep${keepIds.length === 1 ? '' : 's'} · data/synthesis.md`,
        items: keepIds,
        cuts: keepIds.map(() => ({ t: '' })),
      }]
    : [{
        title: 'Living Synthesis',
        meta: '0 keeps · start by keeping an idea',
        items: [],
        cuts: [],
      }];

  const latest = ledger[ledger.length - 1];
  const cameBack = latest
    ? { id: latest.keep_id, text: `Latest in synthesis.md: “${clip(latest.raw_keep, 64)}” (${latest.previous_takes_diff?.status || 'baseline'}).` }
    : { id: null, text: 'Keep your first idea to start building data/synthesis.md.' };

  return {
    version: ledger.length,
    T,
    REG,
    SEQ,
    AFFINITY,
    cameBack,
    keepIds,
    frontmatter: doc.frontmatter,
  };
}
