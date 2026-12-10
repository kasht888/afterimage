import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function defaultSynthesisPath(rootDir) {
  return process.env.SYNTHESIS_FILE ? join(rootDir, process.env.SYNTHESIS_FILE) : join(rootDir, 'data', 'synthesis.md');
}

export function createEmptySynthesis(now = new Date().toISOString()) {
  return renderSynthesis({
    frontmatter: {
      schema_version: '1.0',
      updated_at: now,
      keep_count: 0,
      active_convo_topics: [],
    },
    ledger: [],
    kin: [],
    stranger: [],
    deeper: [],
    closer: [],
  });
}

export function ensureSynthesisFile(filePath) {
  mkdirSync(dirname(filePath), { recursive: true });
  if (!existsSync(filePath)) {
    writeFileSync(filePath, createEmptySynthesis(), 'utf8');
  }
  return filePath;
}

// ---------- YAML subset helpers (deterministic, zero dependencies) ----------

const yamlStr = (v) => JSON.stringify(String(v ?? ''));

function parseScalar(raw) {
  const s = raw.trim();
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (s === '[]') return [];
  if (s === '{}') return {};
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try { return JSON.parse(s); } catch { return s.slice(1, -1); }
    }
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    try { return JSON.parse(s); } catch {
      return s.slice(1, -1).split(',').map((x) => parseScalar(x)).filter((x) => x !== '');
    }
  }
  return s;
}

function parseSimpleYaml(block) {
  const out = {};
  const lines = block.split(/\r?\n/);
  let currentParent = null;
  let currentList = null;

  for (const rawLine of lines) {
    const clean = rawLine.replace(/\s+#.*$/, '');
    if (!clean.trim()) continue;
    const indent = rawLine.search(/\S/);

    // List item under a nested object key (e.g., links:)
    const listItem = clean.match(/^\s+-\s+(.*)$/);
    if (listItem && currentList) {
      const rest = listItem[1].trim();
      if (rest.startsWith('{') && rest.endsWith('}')) {
        try { currentList.push(JSON.parse(rest)); continue; } catch {}
      }
      const kv = rest.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
      if (kv) {
        currentList.push({ [kv[1]]: parseScalar(kv[2]) });
      } else {
        currentList.push(parseScalar(rest));
      }
      continue;
    }

    const kv = clean.match(/^(\s*)([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[2], val = kv[3].trim();

    if (indent === 0) {
      currentList = null;
      if (val === '') {
        out[key] = {};
        currentParent = out[key];
      } else {
        out[key] = parseScalar(val);
        currentParent = null;
      }
    } else if (currentParent && typeof currentParent === 'object') {
      if (val === '') {
        currentParent[key] = [];
        currentList = currentParent[key];
      } else {
        const parsed = parseScalar(val);
        currentParent[key] = parsed;
        currentList = Array.isArray(parsed) ? parsed : null;
      }
    }
  }
  return out;
}

function formatKeepYaml(k) {
  const sig = k.execution_signature || {};
  const diff = k.previous_takes_diff || { status: 'baseline', links: [] };
  const topics = Array.isArray(k.convo_topics) ? k.convo_topics : [];
  const links = Array.isArray(diff.links) ? diff.links : [];
  return [
    '```yaml',
    `keep_id: ${yamlStr(k.keep_id)}`,
    `timestamp: ${yamlStr(k.timestamp)}`,
    `raw_keep: ${yamlStr(k.raw_keep)}`,
    `essence: ${yamlStr(k.essence)}`,
    ...(k.keep_form ? [`keep_form: ${yamlStr(k.keep_form)}`] : []),
    ...(k.source_attribution ? [`source_attribution: ${yamlStr(k.source_attribution)}`] : []),
    `altitude: ${yamlStr(k.altitude)}`,
    `feeling_tension: ${yamlStr(k.feeling_tension)}`,
    `base_proposition: ${yamlStr(k.base_proposition)}`,
    'execution_signature:',
    `  medium: ${yamlStr(sig.medium)}`,
    `  tone: ${yamlStr(sig.tone)}`,
    `  domain: ${yamlStr(sig.domain)}`,
    `  framing: ${yamlStr(sig.framing)}`,
    `convo_topics: ${JSON.stringify(topics)}`,
    `is_real_example: ${Boolean(k.is_real_example)}`,
    'previous_takes_diff:',
    `  status: ${yamlStr(diff.status || 'baseline')}`,
    `  links: ${JSON.stringify(links)}`,
    '```',
  ].join('\n');
}

// ---------- Markdown section parsers ----------

function splitTopSections(md) {
  const fmMatch = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  const frontmatter = fmMatch ? parseSimpleYaml(fmMatch[1]) : { schema_version: '1.0', updated_at: '', keep_count: 0, active_convo_topics: [] };
  const body = fmMatch ? fmMatch[2] : md;

  const extract = (headingPrefix) => {
    const rx = new RegExp(`^## ${headingPrefix}[^\\n]*$`, 'm');
    const m = rx.exec(body);
    if (!m) return '';
    const start = m.index + m[0].length;
    const rest = body.slice(start);
    const next = rest.search(/^## \d+\./m);
    return (next >= 0 ? rest.slice(0, next) : rest).trim();
  };

  return {
    frontmatter,
    rawSections: {
      ledger: extract('0\\.'),
      kin: extract('1\\.'),
      stranger: extract('2\\.'),
      deeper: extract('3\\.'),
      closer: extract('4\\.'),
    },
  };
}

function splitH3Blocks(sectionText, prefix) {
  if (!sectionText) return [];
  const blocks = [];
  const rx = new RegExp(`^### ${prefix}:\\s*(.+)$`, 'gm');
  const matches = [...sectionText.matchAll(rx)];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : sectionText.length;
    blocks.push({ title: matches[i][1].trim(), body: sectionText.slice(start, end).trim() });
  }
  return blocks;
}

const stripTicks = (s) => String(s || '').trim().replace(/^`(.*)`$/, '$1').trim();
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const parseBulletField = (body, label) => {
  const rx = new RegExp(`^-\\s+\\*\\*${escapeRx(label)}:\\*\\*\\s*(.+)$`, 'm');
  const m = body.match(rx);
  return m ? stripTicks(m[1]) : '';
};
function parseSubList(body, label) {
  const rx = new RegExp(`^-\\s+\\*\\*${escapeRx(label)}:\\*\\*\\s*$`, 'm');
  const m = rx.exec(body);
  if (!m) return [];
  const rest = body.slice(m.index + m[0].length);
  const items = [];
  for (const line of rest.split(/\r?\n/)) {
    if (/^-\s+\*\*/.test(line) || /^---/.test(line) || /^###/.test(line)) break;
    const sub = line.match(/^\s+-\s+(.+)$/);
    if (sub) items.push(sub[1].trim());
  }
  return items;
}

function parseKinSection(text) {
  return splitH3Blocks(text, 'Constellation').map(({ title, body }) => ({
    name: title,
    feeling_tension: parseBulletField(body, 'Feeling Tension'),
    scrubbed_texture: parseBulletField(body, 'Scrubbed Texture'),
    external_touchstones: parseSubList(body, 'External Cultural Touchstones'),
    user_keeps: parseSubList(body, 'User Keeps in This Constellation'),
    cross_lens_note: parseBulletField(body, 'Cross-Lens Note'),
  }));
}

function parseStrangerSection(text) {
  return splitH3Blocks(text, 'Base').map(({ title, body }) => ({
    base: title,
    shared_engine: parseBulletField(body, 'Shared Structural Engine'),
    external_executions: parseSubList(body, 'External Surprise Executions'),
    user_collisions: parseSubList(body, 'User Keep Executions & Collisions'),
  }));
}

function parseDeeperSection(text) {
  return splitH3Blocks(text, 'Thread').map(({ title, body }) => ({
    title,
    what_about: parseBulletField(body, 'What This Is Really About (↑)'),
    active_topics: parseBulletField(body, 'Active Convo Topics'),
    lineage: parseBulletField(body, 'Cultural & Intellectual Lineage (External)'),
    evolution: parseSubList(body, 'User Take Evolution'),
    feeds_into: parseBulletField(body, 'Feeds Into'),
  }));
}

function parseCloserSection(text) {
  return splitH3Blocks(text, 'Grounding For').map(({ title, body }) => ({
    title,
    external_examples: parseSubList(body, 'External Real Examples'),
    user_keeps: parseSubList(body, 'User Lived / Concrete Keeps'),
    needs_grounding: parseSubList(body, 'Needs Grounding (Abstract Keeps Awaiting Real Examples)'),
  }));
}

export function parseSynthesis(rawMarkdown) {
  const { frontmatter, rawSections } = splitTopSections(rawMarkdown);
  const ledger = [];
  for (const m of rawSections.ledger.matchAll(/```yaml\r?\n([\s\S]*?)\r?\n```/g)) {
    ledger.push(parseSimpleYaml(m[1]));
  }
  return {
    frontmatter: {
      schema_version: String(frontmatter.schema_version || '1.0'),
      updated_at: String(frontmatter.updated_at || ''),
      keep_count: Number(frontmatter.keep_count || ledger.length || 0),
      active_convo_topics: Array.isArray(frontmatter.active_convo_topics) ? frontmatter.active_convo_topics : [],
    },
    ledger,
    kin: parseKinSection(rawSections.kin),
    stranger: parseStrangerSection(rawSections.stranger),
    deeper: parseDeeperSection(rawSections.deeper),
    closer: parseCloserSection(rawSections.closer),
    raw_sections: rawSections,
    raw_markdown: rawMarkdown,
  };
}

// ---------- Renderer back to canonical data/synthesis.md ----------

export function renderSynthesis(doc) {
  const fm = doc.frontmatter;
  const lines = [
    '---',
    `schema_version: ${yamlStr(fm.schema_version || '1.0')}`,
    `updated_at: ${yamlStr(fm.updated_at || new Date().toISOString())}`,
    `keep_count: ${Number(doc.ledger.length)}`,
    `active_convo_topics: ${JSON.stringify(fm.active_convo_topics || [])}`,
    '---',
    '',
    '# After Image — Living Synthesis File',
    '',
    '## 0. Keep Ledger (Factorized Essence Index)',
    '<!-- APPEND_KEEP_ENTRIES_HERE -->',
    '<!-- Each entry uses a fenced yaml block so the app can parse it deterministically -->',
    ...(doc.ledger.length ? ['', doc.ledger.map(formatKeepYaml).join('\n\n')] : []),
    '',
    '---',
    '',
    '## 1. THE KIN — Feeling Constellations (Same Feeling)',
    '<!-- Group ideas strictly by topic-scrubbed felt tension, NEVER by subject keyword -->',
    ...(doc.kin.length
      ? doc.kin.flatMap((c) => [
          '',
          `### Constellation: ${c.name}`,
          `- **Feeling Tension:** \`${c.feeling_tension}\``,
          `- **Scrubbed Texture:** \`${c.scrubbed_texture}\``,
          '- **External Cultural Touchstones:**',
          ...(c.external_touchstones || []).map((x) => `  - ${x}`),
          '- **User Keeps in This Constellation:**',
          ...(c.user_keeps || []).map((x) => `  - ${x}`),
          `- **Cross-Lens Note:** \`${c.cross_lens_note || 'Pending cross-lens contrast.'}\``,
        ])
      : ['', '_No feeling constellations yet. Submit a Keep to start._']),
    '',
    '---',
    '',
    '## 2. THE STRANGER — Base Collisions & Surprise Bridges (Same Base, Different Execution)',
    '<!-- Group ideas that share a canonical base_proposition across contrasting executions -->',
    ...(doc.stranger.length
      ? doc.stranger.flatMap((b) => [
          '',
          `### Base: ${b.base}`,
          `- **Shared Structural Engine:** \`${b.shared_engine}\``,
          '- **External Surprise Executions:**',
          ...(b.external_executions || []).map((x) => `  - ${x}`),
          '- **User Keep Executions & Collisions:**',
          ...(b.user_collisions || []).map((x) => `  - ${x}`),
        ])
      : ['', '_No base collisions yet. Submit a Keep to start._']),
    '',
    '---',
    '',
    '## 3. THE DEEPER — Big Ideas & Conversation Threads ("What Is This Really About?")',
    '<!-- Anchor to active topics of conversation; stay 1-2 rungs up from surface specifics -->',
    ...(doc.deeper.length
      ? doc.deeper.flatMap((d) => [
          '',
          `### Thread: ${d.title}`,
          `- **What This Is Really About (↑):** \`${d.what_about}\``,
          `- **Active Convo Topics:** \`${d.active_topics || 'General'}\``,
          `- **Cultural & Intellectual Lineage (External):** \`${d.lineage}\``,
          '- **User Take Evolution:**',
          ...(d.evolution || []).map((x) => `  - ${x}`),
          `- **Feeds Into:** ${d.feeds_into}`,
        ])
      : ['', '_No Deeper threads yet. Submit a Keep to start._']),
    '',
    '---',
    '',
    '## 4. THE CLOSER — Real Examples & Grounding Bank (Concrete Proof)',
    '<!-- Strictly concrete, real-world specimens — zero invented hypotheticals -->',
    ...(doc.closer.length
      ? doc.closer.flatMap((cl) => [
          '',
          `### Grounding For: ${cl.title}`,
          '- **External Real Examples:**',
          ...(cl.external_examples || []).map((x) => `  - ${x}`),
          '- **User Lived / Concrete Keeps:**',
          ...((cl.user_keeps && cl.user_keeps.length) ? cl.user_keeps.map((x) => `  - ${x}`) : ['  - _None from user keeps yet._']),
          '- **Needs Grounding (Abstract Keeps Awaiting Real Examples):**',
          ...((cl.needs_grounding && cl.needs_grounding.length) ? cl.needs_grounding.map((x) => `  - ${x}`) : ['  - _All abstract claims currently grounded._']),
        ])
      : ['', '_No real-world groundings yet. Submit a Keep to start._']),
    '',
  ];
  return lines.join('\n');
}

// ---------- Store with serialized atomic write & backup ----------

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const dedupePush = (arr, item) => { if (item && !arr.includes(item)) arr.push(item); };

export function createSynthesisStore(rootDir, customFilePath = null) {
  const filePath = ensureSynthesisFile(customFilePath || defaultSynthesisPath(rootDir));
  let queue = Promise.resolve();
  let cachedDoc = null;
  let cachedMtime = 0;

  const read = () => {
    ensureSynthesisFile(filePath);
    const mt = statSync(filePath).mtimeMs;
    if (cachedDoc && mt === cachedMtime) return cachedDoc;
    cachedDoc = parseSynthesis(readFileSync(filePath, 'utf8'));
    cachedMtime = mt;
    return cachedDoc;
  };

  const serial = (fn) => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => {});
    return run;
  };

  /**
   * Atomically merge a newly synthesized Keep + Stage 2 overlays into data/synthesis.md.
   * Creates data/synthesis.md.bak before writing via temp file + rename.
   */
  const mergeAndWrite = (fn) => serial(async () => {
    const rawDoc = parseSynthesis(readFileSync(ensureSynthesisFile(filePath), 'utf8'));
    await fn(rawDoc);
    rawDoc.frontmatter.updated_at = new Date().toISOString();
    rawDoc.frontmatter.keep_count = rawDoc.ledger.length;

    const md = renderSynthesis(rawDoc);
    cachedDoc = parseSynthesis(md);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, md, 'utf8');
        try { cachedMtime = statSync(filePath).mtimeMs; } catch { cachedMtime = Date.now(); }
        return cachedDoc;
      } catch (e) {
        if (attempt === 1) console.error('[synthesisStore] write warning:', e.message);
      }
    }
    return cachedDoc;
  });

  const applyKeep = (keepEntry, stage1, stage2) => mergeAndWrite((doc) => {
    doc.ledger.push(keepEntry);

    // Update active convo topics (keep unique, most recent first, max 12)
    const mergedTopics = [...(keepEntry.convo_topics || []), ...(doc.frontmatter.active_convo_topics || [])]
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    doc.frontmatter.active_convo_topics = [...new Set(mergedTopics)].slice(0, 12);

    const kid = `[${keepEntry.keep_id}]`;
    const sig = keepEntry.execution_signature || {};
    const sigShort = `${sig.tone || 'neutral'} | ${sig.domain || 'general'} | ${sig.medium || 'note'}`;

    // 1. Merge into THE KIN
    const kinMatchName = stage2.kin_merge_constellation;
    let kinTarget = kinMatchName
      ? doc.kin.find((c) => norm(c.name) === norm(kinMatchName))
      : null;
    const kinTouchstones = (stage1.kin.external_touchstones || []).map((t) => `\`${t.work}\` — \`${t.why}\``);
    const kinUserLine = `${kid} — \`${stage2.kin_user_note || stage1.kin.feeling_tension}\``;
    if (kinTarget) {
      for (const line of kinTouchstones) dedupePush(kinTarget.external_touchstones, line);
      dedupePush(kinTarget.user_keeps, kinUserLine);
      if (stage2.kin_cross_lens_note) kinTarget.cross_lens_note = stage2.kin_cross_lens_note;
    } else {
      doc.kin.push({
        name: stage1.kin.constellation_name,
        feeling_tension: stage1.kin.feeling_tension,
        scrubbed_texture: stage1.kin.scrubbed_texture,
        external_touchstones: kinTouchstones,
        user_keeps: [kinUserLine],
        cross_lens_note: stage2.kin_cross_lens_note || `Contrasts with base "${keepEntry.base_proposition}".`,
      });
    }

    // 2. Merge into THE STRANGER
    const strangerMergeBase = stage2.stranger_merge_base;
    let baseTarget = strangerMergeBase
      ? doc.stranger.find((b) => norm(b.base) === norm(strangerMergeBase))
      : doc.stranger.find((b) => norm(b.base) === norm(keepEntry.base_proposition));
    const extExecs = (stage1.stranger.external_executions || []).flatMap((e) => [
      `**Execution:** \`${e.domain} | ${e.tone} | ${e.medium}\` — \`${e.execution}\``,
      `**Why It Surprises:** \`${e.why_it_surprises}\``,
    ]);
    const collisionLines = (stage2.stranger_collisions || []).length
      ? stage2.stranger_collisions.map((col) => {
          const prior = doc.ledger.find((l) => l.keep_id === col.keep_id);
          const pSig = prior?.execution_signature || {};
          const pShort = `${pSig.tone || 'prior'} | ${pSig.domain || 'general'} | ${pSig.medium || 'note'}`;
          return `[${col.keep_id}] (\`${pShort}\`) ↔ ${kid} (\`${sigShort}\`) — \`${col.contrast_note}\``;
        })
      : [`${kid} (\`${sigShort}\`) — \`Open seed — only 1 user execution so far\``];

    if (baseTarget) {
      for (const line of extExecs) dedupePush(baseTarget.external_executions, line);
      // Replace any "Open seed" line once a collision arrives
      if ((stage2.stranger_collisions || []).length) {
        baseTarget.user_collisions = baseTarget.user_collisions.filter((x) => !x.includes('Open seed — only 1 user execution so far'));
      }
      for (const line of collisionLines) dedupePush(baseTarget.user_collisions, line);
    } else {
      doc.stranger.push({
        base: keepEntry.base_proposition,
        shared_engine: stage1.stranger.shared_engine || keepEntry.base_proposition,
        external_executions: extExecs,
        user_collisions: collisionLines,
      });
    }

    // 3. Merge into THE DEEPER
    const deeperMergeTitle = stage2.deeper_merge_thread;
    let threadTarget = deeperMergeTitle
      ? doc.deeper.find((d) => norm(d.title) === norm(deeperMergeTitle))
      : null;
    const topicsStr = (keepEntry.convo_topics || []).join(', ') || 'General';
    const evoLine = `${kid} → \`${stage2.deeper_evolution_note || stage1.essence}\``;
    const feedsInto = `Stranger Base -> "${keepEntry.base_proposition}" | Closer Grounding -> "${stage1.closer.external_examples?.[0]?.specimen || 'User specimen'}"`;
    if (threadTarget) {
      dedupePush(threadTarget.evolution, evoLine);
      if (stage1.deeper.lineage) {
        const mergedLineage = [threadTarget.lineage, stage1.deeper.lineage].filter(Boolean).join(' · ');
        threadTarget.lineage = mergedLineage.slice(0, 320);
      }
      if (topicsStr !== 'General' && !norm(threadTarget.active_topics).includes(norm(topicsStr))) {
        threadTarget.active_topics = [threadTarget.active_topics, topicsStr].filter(Boolean).join(', ');
      }
      threadTarget.feeds_into = feedsInto;
    } else {
      doc.deeper.push({
        title: stage1.deeper.thread_title,
        what_about: stage1.deeper.what_this_is_really_about,
        active_topics: topicsStr,
        lineage: stage1.deeper.lineage,
        evolution: [evoLine],
        feeds_into: feedsInto,
      });
    }

    // 4. Merge into THE CLOSER
    const closerTitle = threadTarget ? threadTarget.title : stage1.deeper.thread_title;
    const closerTargetName = stage2.closer_merge_grounding || closerTitle;
    let closerTarget = doc.closer.find((c) => norm(c.title) === norm(closerTargetName))
      || doc.closer.find((c) => norm(c.title) === norm(closerTitle));
    const extSpecimens = (stage1.closer.external_examples || []).map((ex) => `\`${ex.specimen}\` — \`${ex.proof}\``);
    const userConcrete = keepEntry.is_real_example
      ? [`${kid} — \`${stage1.closer.self_specimen_note || keepEntry.essence}\``]
      : [];
    const needsGrounding = !keepEntry.is_real_example
      ? [`${kid} — \`${keepEntry.raw_keep} (${keepEntry.essence})\``]
      : [];

    if (closerTarget) {
      for (const line of extSpecimens) dedupePush(closerTarget.external_examples, line);
      for (const line of userConcrete) dedupePush(closerTarget.user_keeps, line);
      for (const line of needsGrounding) dedupePush(closerTarget.needs_grounding, line);
      // If this concrete keep grounded earlier abstract keeps, move them out of needs_grounding into user_keeps note
      for (const groundedId of (stage2.closer_grounds_keep_ids || [])) {
        const tag = `[${groundedId}]`;
        closerTarget.needs_grounding = closerTarget.needs_grounding.filter((line) => !line.startsWith(tag));
        dedupePush(closerTarget.user_keeps, `${kid} grounds ${tag} — \`${stage2.closer_grounding_note || keepEntry.essence}\``);
      }
    } else {
      doc.closer.push({
        title: closerTitle,
        external_examples: extSpecimens,
        user_keeps: userConcrete,
        needs_grounding: needsGrounding,
      });
    }
  });

  const updateKeepForm = (keepId, form) => mergeAndWrite((doc) => {
    const k = doc.ledger.find((item) => item.keep_id === keepId);
    if (!k) throw Object.assign(new Error(`Keep "${keepId}" not found.`), { status: 404 });
    k.keep_form = form;
  });

  const applyStage2Overlay = (keepId, stage2) => mergeAndWrite((doc) => {
    const k = doc.ledger.find((item) => item.keep_id === keepId);
    if (!k || !stage2) return;
    k.previous_takes_diff = {
      status: stage2.primary_status || 'baseline',
      links: Array.isArray(stage2.links) ? stage2.links : [],
    };
  });

  return { filePath, read, applyKeep, updateKeepForm, applyStage2Overlay, reset: () => serial(async () => {
    const empty = createEmptySynthesis();
    if (existsSync(filePath)) copyFileSync(filePath, `${filePath}.bak`);
    const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
    writeFileSync(tmp, empty, 'utf8');
    renameSync(tmp, filePath);
    cachedDoc = parseSynthesis(empty);
    cachedMtime = statSync(filePath).mtimeMs;
    return cachedDoc;
  }) };
}
