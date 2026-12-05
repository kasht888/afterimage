import { convertLensCards } from './converter.js';
import { loadSkills } from './skillLoader.js';

const obj = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
const str = { type: 'string' };
const bool = { type: 'boolean' };
const arr = (items) => ({ type: 'array', items });

const ALTITUDES = ['concrete', 'mixed', 'abstract'];
const KEEP_FORMS = ['passage', 'scene', 'dialogue', 'moment', 'concept'];
const DIFF_STATUSES = ['kin_echo', 'stranger_collision', 'deeper_evolution', 'closer_grounding', 'baseline'];
const LENSES = ['kin', 'stranger', 'deeper', 'closer'];

// ---------- Strict Structured Schemas ----------

const STEP_1A_SCHEMA = obj({
  essence: str,
  altitude: { type: 'string', enum: ALTITUDES },
  is_real_example: bool,
  convo_topics: arr(str),
  execution_signature: obj({ medium: str, tone: str, domain: str, framing: str }),
  deeper: obj({
    thread_title: str,
    what_this_is_really_about: str,
    base_proposition: str,
    lineage: str,
  }),
});

const STEP_1B_CLOSER_SCHEMA = obj({
  self_specimen_note: str,
  external_examples: arr(obj({ specimen: str, proof: str, show_image: bool })),
});

const STEP_1B_KIN_SCHEMA = obj({
  constellation_name: str,
  feeling_tension: str,
  scrubbed_texture: str,
  external_touchstones: arr(obj({ work: str, why: str, show_image: bool })),
});

const STEP_1B_STRANGER_SCHEMA = obj({
  shared_engine: str,
  external_executions: arr(obj({
    domain: str,
    tone: str,
    medium: str,
    framing: str,
    execution: str,
    why_it_surprises: str,
    divergent_axes: arr(str),
    show_image: bool,
  })),
});

const STAGE_1_UNIFIED_SCHEMA = obj({
  essence: str,
  keep_form: { type: 'string', enum: KEEP_FORMS },
  is_personal_moment: bool,
  source_attribution: str,
  altitude: { type: 'string', enum: ALTITUDES },
  is_real_example: bool,
  convo_topics: arr(str),
  execution_signature: obj({ medium: str, tone: str, domain: str, framing: str }),
  deeper: obj({
    thread_title: str,
    what_this_is_really_about: str,
    base_proposition: str,
    lineage: str,
    show_image: bool,
  }),
  closer: STEP_1B_CLOSER_SCHEMA,
  kin: STEP_1B_KIN_SCHEMA,
  stranger: STEP_1B_STRANGER_SCHEMA,
});

const STAGE_2_SCHEMA = obj({
  primary_status: { type: 'string', enum: DIFF_STATUSES },
  links: arr(obj({
    keep_id: str,
    lens: { type: 'string', enum: LENSES },
    reason: str,
  })),
  kin_merge_constellation: str,
  kin_user_note: str,
  kin_cross_lens_note: str,
  stranger_merge_base: str,
  stranger_collisions: arr(obj({
    keep_id: str,
    contrast_note: str,
    divergent_axes: arr(str),
  })),
  deeper_merge_thread: str,
  deeper_evolution_note: str,
  closer_merge_grounding: str,
  closer_grounds_keep_ids: arr(str),
  closer_grounding_note: str,
});

const ROUTE_SCHEMA = obj({
  chosen_lenses: arr({ type: 'string', enum: LENSES }),
  why_these_lenses: str,
});

const INTERPRET_LENS_SCHEMA = obj({
  headline: str,
  external_synthesis: str,
  previous_takes_connection: str,
  referenced_keep_ids: arr(str),
});

// ---------- Helpers ----------

function nextKeepId(ledger) {
  let max = 0;
  for (const item of ledger) {
    const m = String(item.keep_id || '').match(/^k_(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `k_${String(max + 1).padStart(3, '0')}`;
}

function summarizeSynthesis(doc) {
  const clip = (s, n = 120) => { const t = String(s || ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
  const ledgerBrief = doc.ledger.slice(-12).map((k) => ({
    keep_id: k.keep_id,
    raw_keep: clip(k.raw_keep, 110),
    essence: clip(k.essence, 110),
    altitude: k.altitude,
    is_real_example: k.is_real_example,
    feeling_tension: k.feeling_tension,
    base_proposition: k.base_proposition,
    execution_signature: k.execution_signature,
  }));
  return {
    active_convo_topics: doc.frontmatter.active_convo_topics.slice(0, 8),
    ledger: ledgerBrief,
    kin_constellations: doc.kin.slice(-8).map((c) => ({ name: c.name, feeling_tension: c.feeling_tension, scrubbed_texture: clip(c.scrubbed_texture, 120), user_keeps: c.user_keeps.slice(-4) })),
    stranger_bases: doc.stranger.slice(-8).map((b) => ({ base: b.base })),
    deeper_threads: doc.deeper.slice(-8).map((d) => ({ title: d.title, what_about: clip(d.what_about, 100) })),
    closer_groundings: doc.closer.slice(-8).map((c) => ({ title: c.title, needs_grounding: c.needs_grounding.slice(-4) })),
  };
}

// ---------- Pipeline ----------

export function createPipeline(rootDir, store, llm, driftStore = null) {
  let ingestQueue = Promise.resolve();
  const QUALITY = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'].filter((m) => llm.config.models.includes(m));
  const STAGE2_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'].filter((m) => llm.config.models.includes(m));
  const serialIngest = (fn) => {
    const run = ingestQueue.then(fn, fn);
    ingestQueue = run.catch(() => {});
    return run;
  };

  /**
   * Two-stage Keep ingestion pipeline (serialized so keep_id and Stage 2 diffs never race):
   *  - Stage 1A: Deeper + Essence (sets the interpretive spine)
   *  - Stage 1B: Closer, Kin, Stranger (branching from Stage 1A, skill-driven)
   *  - Stage 2: Overlay against existing data/synthesis.md + atomic merge
   */
  function ingestKeep(payload) {
    return serialIngest(() => runIngestKeep(payload));
  }

  async function runIngestKeep({ raw_keep, convo_topic = '', convert = false }) {
    const rawKeep = String(raw_keep || '').trim();
    if (!rawKeep) throw new Error('raw_keep is required.');
    const topic = String(convo_topic || '').trim();

    const skills = loadSkills(rootDir);
    const currentDoc = store.read();
    const keepId = nextKeepId(currentDoc.ledger);
    const now = new Date().toISOString();

    // ----- Single-pass Stage 1 (Deeper spine generated first -> Closer, Kin, Stranger conditioned on it) -----
    const s1Res = await llm.askJSON({
      task: 'afterimage_stage1_unified',
      maxTokens: 1200,
      effort: llm.config.reasoning || 'none',
      models: QUALITY.length ? QUALITY : undefined,
      system: `Run Stage 1 of After Image (External Cultural Synthesis only — ignore user history). Obey all 4 live skills:
[DEEPER ↑] ${skills.deeper.compact}
[CLOSER ↓] ${skills.closer.compact}
[KIN ←] ${skills.kin.compact}
[STRANGER →] ${skills.stranger.compact}

Prompt judgment & honesty:
- Judge what the input actually is: a famous film/book/poem line (Hindi or English, even half-remembered or misspelt), a film scene, a spoken dialogue, a personal lived memory, an abstract thesis/concept, or an obscure/original/made-up fragment.
- Put a real source & speaker in source_attribution ONLY when you genuinely know it (e.g. "Deewaar (Yash Chopra, 1975) · Shashi Kapoor" or "Herman Melville, Moby-Dick (1851)"). If it is a personal lived moment, an original thought, or unknown/made-up, set source_attribution to "" — NEVER invent a source or speaker.
- Do NOT add images constantly: set show_image=true ONLY when the external reference is a specific, visually iconic film scene, painting/artwork, photograph, architecture, or documented visual artifact where a picture genuinely adds context (at most 1-2 of the 4 directions; almost always false for Deeper principles/theories and pure prose/aphorisms).`,
      user: `KEEP: ${JSON.stringify(rawKeep)} | TOPIC: ${JSON.stringify(topic || 'none')}
Generate fields in order:
1. essence (1-2 crisp sentences reading the keep with care), keep_form ("passage" for book/poem/essay quote, "scene" for film/visual shot or timestamped scene, "dialogue" for spoken exchange/script/famous spoken film line, "moment" for personal lived memory/feeling/sensory glimpse, "concept" for abstract thesis/rule/principle), is_personal_moment (true if a personal lived memory or private observation), source_attribution (real work/author/film/speaker ONLY if genuinely known, else ""), altitude ("abstract" | "concrete" | "mixed"), is_real_example (true if concrete OR a famous film line/scene/lived observation), convo_topics (1-3), execution_signature ({medium,tone,domain,framing}).
2. deeper: thread_title (3-6 words naming a REAL look-up-able concept/principle/craft device — NEVER a vague theme word like "Memory" or "Time"), what_this_is_really_about (starts with "Underneath:" — 1-2 crisp sentences explaining how it works or where it comes from), base_proposition (1 tone-and-noun-scrubbed sentence with zero surface nouns), lineage (real external thinkers/works), show_image (almost always false unless it is a named visual work).
3. closer (same feeling, SAME technique/device): 1-2 strictly REAL verifiable scenes/passages/songs/works (<12 words; proof starts with "An instance:" and <=28 words; ZERO hypotheticals; show_image=true only if visually iconic film/artwork/artifact). If is_real_example=true, note what concrete specimen the Keep itself is in self_specimen_note.
4. kin (same feeling/topic, DIFFERENT angle or device — distinct from Closer): scrub ALL surface Keep nouns from feeling_tension & scrubbed_texture; format feeling_tension as "[State A] against/under [Force B]"; BAN lazy adjectives ("sad","happy","deep","inspiring","nostalgic","thought-provoking"); 1-2 external touchstones from DIFFERENT devices/domains (why starts with "Both:" and <=28 words; show_image=true only if visually iconic).
5. stranger (the leap away — everything matches EXCEPT the key element, or same base with key element inverted): lock deeper.base_proposition honestly; 1-2 real contrasting external works diverging on >=2 of ["domain","tone","medium","framing"] (list in divergent_axes; why_it_surprises starts with "A leap:" and names what is missing or flipped in <=28 words; show_image=true only if visually iconic).`,
      schema: STAGE_1_UNIFIED_SCHEMA,
    });
    const stage1 = s1Res.data;
    if (stage1.altitude === 'concrete') stage1.is_real_example = true;
    const s1a = stage1;

    // ----- Pass 2 (optional Post-Synthesis Converter in parallel with Stage 2 when convert=true) -----
    const convertPromise = convert
      ? convertLensCards({
          llm,
          rawKeep,
          sig: stage1.execution_signature,
          cards: {
            deeper: { title: stage1.deeper.thread_title, text: stage1.deeper.what_this_is_really_about, source: stage1.deeper.lineage },
            closer: { title: stage1.closer.external_examples[0]?.specimen || '', text: stage1.closer.external_examples[0]?.proof || '', source: stage1.closer.external_examples[0]?.specimen || '' },
            kin: { title: stage1.kin.external_touchstones[0]?.work || '', text: stage1.kin.external_touchstones[0]?.why || '', source: stage1.kin.external_touchstones[0]?.work || '' },
            stranger: { title: stage1.stranger.external_executions[0]?.execution || '', text: stage1.stranger.external_executions[0]?.why_it_surprises || '', source: `${stage1.stranger.external_executions[0]?.domain || ''} | ${stage1.stranger.external_executions[0]?.tone || ''}` },
          },
        }).catch((e) => { console.error('Converter warning:', e.message); return null; })
      : Promise.resolve(null);

    let stage2Promise;
    if (currentDoc.ledger.length === 0) {
      stage2Promise = Promise.resolve({
        primary_status: 'baseline',
        links: [],
        kin_merge_constellation: null,
        kin_user_note: stage1.kin.feeling_tension,
        kin_cross_lens_note: `Establishes initial constellation under base "${s1a.deeper.base_proposition}".`,
        stranger_merge_base: null,
        stranger_collisions: [],
        deeper_merge_thread: null,
        deeper_evolution_note: `Initial take: ${s1a.essence}`,
        closer_merge_grounding: null,
        closer_grounds_keep_ids: [],
        closer_grounding_note: '',
      });
    } else {
      const priorSummary = summarizeSynthesis(currentDoc);
      stage2Promise = llm.askJSON({
        task: 'afterimage_stage2_overlay',
        maxTokens: 1100,
        effort: llm.config.reasoning || 'none',
        temperature: 0.2,
        models: STAGE2_MODELS.length ? STAGE2_MODELS : undefined,
        system: `You are running Stage 2 of After Image: comparing a fully synthesized Keep (Stage 1) against the user's previous takes in data/synthesis.md.
Evaluate ALL FOUR LENSES independently — one new Keep often produces multiple lens links at once (for example, BOTH a kin_echo AND a stranger_collision / deeper_evolution / closer_grounding).
Look honestly for real structural, emotional, thematic, or grounding matches across domains (do NOT stay overly conservative when a cross-domain resonance clearly exists):
- kin_echo: shares topic-scrubbed felt tension or emotional posture with an existing Kin Constellation / earlier Keep (even across completely different domains like family vs childhood place).
- stranger_collision: shares the SAME underlying root truth or mirror premise with an earlier Keep (e.g., "material scarcity only sells hollow status" ↔ "true worth cannot be bought or performed through status") whose execution_signature differs on >=2 of {domain, tone, medium, framing}.
- deeper_evolution: deepens, sharpens, or pivots an existing Deeper Thread.
- closer_grounding: either a new concrete Keep grounds an earlier abstract Keep in "needs_grounding", OR an earlier concrete Keep illustrates this new abstract Keep.`,
        user: `NEW KEEP (${keepId}):
${JSON.stringify({
  keep_id: keepId,
  raw_keep: rawKeep,
  essence: stage1.essence,
  altitude: stage1.altitude,
  is_real_example: stage1.is_real_example,
  feeling_tension: stage1.kin.feeling_tension,
  scrubbed_texture: stage1.kin.scrubbed_texture,
  base_proposition: stage1.deeper.base_proposition,
  execution_signature: stage1.execution_signature,
  deeper_thread: stage1.deeper.thread_title,
  kin_constellation: stage1.kin.constellation_name,
}, null, 2)}

EXISTING SYNTHESIS FILE (data/synthesis.md):
${JSON.stringify(priorSummary, null, 2)}

Instructions (every JSON field is required; put "" only when genuinely unmatched):
1. Check EVERY prior Keep in "ledger" across all 4 lenses:
   - In "links", every item's "keep_id" MUST be an EXISTING prior keep_id from "ledger" (NEVER ${keepId}). Include EVERY valid lens link found across kin, stranger, deeper, closer.
2. KIN: Compare the new Keep's "feeling_tension" and "scrubbed_texture" against EVERY prior Keep's "feeling_tension" in "ledger" AND every Constellation in "kin_constellations". Match on emotional posture rather than surface nouns (for example, an intimate personal anchor vs external status comparison, OR quiet remembered simplicity vs dazzling triumph — both share grounded inner worth rendering external status hollow). Only leave unmatched if the emotional posture truly differs (such as anxious yearning/deficit vs serene sufficiency). Whenever it matches an earlier Keep or Constellation, set "kin_merge_constellation" to the exact Constellation "name" containing that matching Keep (check "kin_constellations[].user_keeps") AND add a link with lens="kin" to that Keep's keep_id; otherwise "".
3. STRANGER: Check EVERY prior Keep in "ledger": whenever the new Keep shares the same underlying structural truth OR inverse/mirror premise as a prior Keep (e.g., exposing how scarcity monetizes insecurity vs declaring an unbuyable intrinsic bond renders status irrelevant — do NOT skip because surface nouns or critical vs defiant polarity differ!) AND execution_signature differs on >=2 of [domain, tone, medium, framing], you MUST set "stranger_merge_base" to that existing Stranger "base", record it in "stranger_collisions" (with divergent_axes), AND add a link with lens="stranger"; otherwise "".
4. DEEPER: Set "deeper_merge_thread" to an exact existing Deeper Thread "title" if this continues/sharpens that thread; otherwise "".
5. CLOSER: Set "closer_merge_grounding" to an exact existing Closer "title" if related (otherwise ""), and list any earlier abstract keep_ids from "needs_grounding" that this new concrete Keep now proves in "closer_grounds_keep_ids".
6. Set "primary_status" to the strongest relation found ("stranger_collision" > "kin_echo" > "deeper_evolution" > "closer_grounding" > "baseline").`,
        schema: STAGE_2_SCHEMA,
      }).then((stage2Res) => {
        const s2 = stage2Res.data;
        s2.kin_merge_constellation = s2.kin_merge_constellation || null;
        s2.stranger_merge_base = s2.stranger_merge_base || null;
        s2.deeper_merge_thread = s2.deeper_merge_thread || null;
        s2.closer_merge_grounding = s2.closer_merge_grounding || null;
        s2.links = (s2.links || []).filter((l) => l.keep_id && l.keep_id !== keepId);
        s2.stranger_collisions = (s2.stranger_collisions || []).filter((c) => c.keep_id && c.keep_id !== keepId);
        return s2;
      });
    }

    const [converted, stage2] = await Promise.all([convertPromise, stage2Promise]);
    if (converted && driftStore) driftStore.saveConverted(keepId, converted.cards);
    if (driftStore?.saveStage1Images) {
      driftStore.saveStage1Images(keepId, {
        deeper: Boolean(stage1.deeper?.show_image),
        closer: Boolean(stage1.closer?.external_examples?.[0]?.show_image),
        kin: Boolean(stage1.kin?.external_touchstones?.[0]?.show_image),
        stranger: Boolean(stage1.stranger?.external_executions?.[0]?.show_image),
      });
    }

    const keepEntry = {
      keep_id: keepId,
      timestamp: now,
      raw_keep: rawKeep,
      essence: stage1.essence,
      keep_form: stage1.keep_form,
      source_attribution: stage1.is_personal_moment ? '' : String(stage1.source_attribution || '').trim(),
      altitude: stage1.altitude,
      feeling_tension: stage1.kin.feeling_tension,
      base_proposition: stage1.deeper.base_proposition,
      execution_signature: stage1.execution_signature,
      convo_topics: stage1.convo_topics,
      is_real_example: stage1.is_real_example,
      previous_takes_diff: {
        status: stage2.primary_status,
        links: stage2.links,
      },
    };

    const updatedDoc = await store.applyKeep(keepEntry, stage1, stage2);

    return {
      keep: keepEntry,
      stage1,
      stage2,
      converted: converted?.cards || null,
      synthesis: updatedDoc,
    };
  }

  /**
   * Live conversation / 4-lens interactive interpreter reading data/synthesis.md + skills/*.
   */
  async function interpret({ input, mode = 'full_4_lens' }) {
    const text = String(input || '').trim();
    if (!text) throw new Error('input is required.');

    const skills = loadSkills(rootDir);
    const doc = store.read();
    const synthSummary = summarizeSynthesis(doc);

    let activeLenses = ['deeper', 'closer', 'kin', 'stranger'];
    let routingReason = 'Full 4-lens synthesis ordered from Deeper (spine) to Closer, Kin, and Stranger.';

    if (mode === 'conversational') {
      const routeRes = await llm.askJSON({
        task: 'afterimage_interpret_route',
        maxTokens: 160,
        system: 'Decide which 1 or 2 After Image lenses this input / conversation topic needs most right now.',
        user: `INPUT: ${JSON.stringify(text)}
ACTIVE CONVO TOPICS IN SYNTHESIS: ${JSON.stringify(doc.frontmatter.active_convo_topics)}
Rules:
- Stuck in concrete surface details or needs "what is this really about?" -> include "deeper"
- Too abstract / theoretical -> include "closer"
- Predictable / one-note framing -> include "stranger"
- Emotionally charged / atmospheric -> include "kin"
Return 1 or 2 lenses in "chosen_lenses" and a 1-sentence explanation in "why_these_lenses".`,
        schema: ROUTE_SCHEMA,
      });
      activeLenses = routeRes.data.chosen_lenses.slice(0, 2);
      if (!activeLenses.length) activeLenses = ['deeper', 'closer'];
      routingReason = routeRes.data.why_these_lenses;
    } else if (LENSES.includes(mode)) {
      activeLenses = [mode];
      routingReason = `Single-lens mode: ${mode}.`;
    }

    const lensSchema = obj(Object.fromEntries(activeLenses.map((l) => [l, INTERPRET_LENS_SCHEMA])));
    const orderedLenses = activeLenses.includes('deeper')
      ? ['deeper', ...activeLenses.filter((l) => l !== 'deeper')]
      : activeLenses;
    const interpRes = await llm.askJSON({
      task: `afterimage_interpret_${orderedLenses.join('_')}`,
      maxTokens: Math.min(1050, 260 * orderedLenses.length + 140),
      system: `Interpret using these live After Image skills (generate Deeper first as spine when present):\n${orderedLenses.map((l) => `[${l.toUpperCase()}] ${skills[l].compact}`).join('\n')}`,
      user: `INPUT: ${JSON.stringify(text)}
SYNTHESIS: ${JSON.stringify(synthSummary)}
For each lens in ${JSON.stringify(orderedLenses)}, return {headline, external_synthesis (Stage 1 external cultural/real-world synthesis obeying all skill guardrails), previous_takes_connection (Stage 2 comparison citing [Previous Take: k_xxx] or stating none match), referenced_keep_ids}.`,
      schema: lensSchema,
    });

    return {
      mode,
      routing_reason: routingReason,
      active_lenses: activeLenses,
      responses: interpRes.data,
      synthesis_keep_count: doc.ledger.length,
    };
  }

  return { ingestKeep, interpret };
}
