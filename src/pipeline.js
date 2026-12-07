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
const REF_MEDIUMS = ['video_game', 'film', 'tv', 'anime', 'book', 'poem', 'song', 'play', 'speech', 'personal_moment', 'original_thought', 'unknown'];
const DIFF_STATUSES = ['kin_echo', 'stranger_collision', 'deeper_evolution', 'closer_grounding', 'baseline'];
const LENSES = ['kin', 'stranger', 'deeper', 'closer'];

const REF_CHECK_SCHEMA = obj({
  is_known_reference: bool,
  reference_medium: { type: 'string', enum: REF_MEDIUMS },
  work_title: str,
  speaker_or_creator: str,
  scene_context: str,
  confidence: { type: 'string', enum: ['high', 'medium', 'none'] },
});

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

const formEnum = { type: 'string', enum: KEEP_FORMS };

const STEP_1B_CLOSER_SCHEMA = obj({
  self_specimen_note: str,
  external_examples: arr(obj({ form: formEnum, specimen: str, proof: str, show_image: bool })),
});

const STEP_1B_KIN_SCHEMA = obj({
  constellation_name: str,
  feeling_tension: str,
  scrubbed_texture: str,
  external_touchstones: arr(obj({ form: formEnum, work: str, why: str, show_image: bool })),
});

const STEP_1B_STRANGER_SCHEMA = obj({
  shared_engine: str,
  external_executions: arr(obj({
    form: formEnum,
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
  reference_check: REF_CHECK_SCHEMA,
  essence: str,
  keep_form: formEnum,
  is_personal_moment: bool,
  source_attribution: str,
  altitude: { type: 'string', enum: ALTITUDES },
  is_real_example: bool,
  convo_topics: arr(str),
  execution_signature: obj({ medium: str, tone: str, domain: str, framing: str }),
  deeper: obj({
    form: formEnum,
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

export function createPipeline(rootDir, store, llm, driftStore = null, media = null) {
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

  async function runIngestKeep({ raw_keep, convo_topic = '', convert = false, model = '' }) {
    const rawKeep = String(raw_keep || '').trim();
    if (!rawKeep) throw new Error('raw_keep is required.');
    const topic = String(convo_topic || '').trim();

    const skills = loadSkills(rootDir);
    const currentDoc = store.read();
    const keepId = nextKeepId(currentDoc.ledger);
    const now = new Date().toISOString();
    const chosenModels = llm.resolveModels?.(model) || (QUALITY.length ? QUALITY : undefined);

    // ----- Single-pass Stage 1: Grounded Reference/Lyric/Character Check + 4-Lens Synthesis in ONE fast LLM call -----
    const s1Res = await llm.askJSON({
      task: 'afterimage_stage1_unified_v5',
      maxTokens: 950,
      effort: llm.config.reasoning || 'minimal',
      temperature: 0.35,
      models: chosenModels,
      ground: true,
      system: `Run Stage 1 of After Image in ONE fast pass (External Cultural Synthesis only). Obey all 4 live skills:
[DEEPER ↑] ${skills.deeper.compact}
[CLOSER ↓] ${skills.closer.compact}
[KIN ←] ${skills.kin.compact}
[STRANGER →] ${skills.stranger.compact}

STEP A — Reference, Character Outfit & Lyric Deduction (fill "reference_check" FIRST — use Google Search whenever the prompt might be a real character, lyric, quote, or scene):
- CARTOON / ANIME / COMIC / GAME CHARACTERS BY DESCRIPTION: If the prompt describes a character's outfit, colors, accessories, hair, pet/sidekick, gadget, or visual trope (e.g. "red shirt yellow shorts", "green jacket alien watch", "blue robot cat with pocket", "orange gi spiky hair", "pink dog scared of everything"), SEARCH and pinpoint the exact character and show/game!
- RAP, HIP-HOP & SONG LYRICS: If the prompt contains a bar, hook, or paraphrased lyric from ANY rapper or musician (US/UK rap, Desi/Indian hip-hop like Seedhe Maut, KR$NA, Raftaar, Divine, Hanumankind, Kanye, Kendrick, MF DOOM, Tyler, Frank Ocean, Hindi/Bollywood, pop, rock), SEARCH and pinpoint the exact song title and artist!
- VIDEO GAMES, FILMS, TV, BOOKS, PLAYS: Also detect quotes, lore lines, and scenes from any game, movie, anime, TV show, book, or poem.
- NEVER LATCH ONTO 2 LITERAL SURFACE WORDS: Do not ignore the real reference and riff literally on random words like "jacket", "shoes", or one isolated word from a lyric. Identify the WHOLE referent first, set source_attribution to "Work (Year) · Character/Artist", and anchor ALL 4 directions (Deeper, Closer, Kin, Stranger) on that real character/song/work's actual meaning and world.
- If it is genuinely a personal memory or original thought (no real work matches), set is_known_reference=false, confidence="none", work_title="", speaker_or_creator="", scene_context="", source_attribution="". NEVER invent a fake source.

STEP B — Natural Human Voice (ZERO AI-slop):
- Write crisp, plain, concrete everyday words with natural contractions — never academic/AI-slop ("delve", "tapestry", "testament", "underscores", "highlights", "reveals", "evokes", "juxtaposition", "profound", "poignant", "visceral", "cognitive", "mechanism", "paradigm", "systemic", "nuanced", "in essence", "not just X, but Y").
- Set show_image=true ONLY for visually iconic films/scenes, paintings/artworks, photography, or architecture (at most 1-2 of 4; false for Deeper).`,
      user: `KEEP: ${JSON.stringify(rawKeep)} | TOPIC: ${JSON.stringify(topic || 'none')}
Keep EVERY string ultra-crisp and short. Generate in order:
0. reference_check: {is_known_reference, reference_medium, work_title, speaker_or_creator, scene_context (<=18 words or ""), confidence ("high"|"medium"|"none")}.
1. essence (<=16 words), keep_form ("passage"|"scene"|"dialogue"|"moment"|"concept"), is_personal_moment (bool), source_attribution (real work/speaker if known else ""), altitude ("abstract"|"concrete"|"mixed"), is_real_example (bool), convo_topics (1-2 short words), execution_signature ({medium,tone,domain,framing}).
2. deeper: form, thread_title (3-5 human words, real named idea), what_this_is_really_about (starts with "Underneath:", <=18 words), base_proposition (<=14 words, noun-scrubbed), lineage (1-2 real names), show_image (false unless iconic visual).
3. closer (same feeling, SAME technique): 1 real scene/passage/song/work with form, specimen (<8 words), proof (starts with "An instance:", <=18 words), show_image.
4. kin (same feeling, DIFFERENT device): feeling_tension ("[State A] against/under [Force B]"), scrubbed_texture (<=6 words), 1 external touchstone with varied form, work (<8 words), why (starts with "Both:", <=18 words), show_image.
5. stranger (key element missing/inverted): MUST be a REAL, look-up-able cultural work, film, book, game, song, or historical figure (NEVER invent a generic hypothetical like "A child hides from..."), with varied form, divergent_axes (>=2 of domain/tone/medium/framing), execution (<12 words naming the real work/scene), why_it_surprises (starts with "A leap:", <=18 words), show_image.
Vary "form" naturally across all 4 directions.`,
      schema: STAGE_1_UNIFIED_SCHEMA,
    });
    const stage1 = s1Res.data;
    if (stage1.altitude === 'concrete') stage1.is_real_example = true;
    const s1a = stage1;
    const refCheck = stage1.reference_check || {};
    const hasDetectedRef = Boolean(refCheck.is_known_reference && refCheck.confidence !== 'none' && refCheck.work_title);
    const detectedAttr = hasDetectedRef
      ? `${refCheck.work_title}${refCheck.speaker_or_creator ? ` · ${refCheck.speaker_or_creator}` : ''}`
      : '';

    const baselineStage2 = {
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
    };

    const converted = null;
    if (driftStore?.saveStage1Meta) {
      driftStore.saveStage1Meta(keepId, {
        images: {
          deeper: Boolean(stage1.deeper?.show_image),
          closer: Boolean(stage1.closer?.external_examples?.[0]?.show_image),
          kin: Boolean(stage1.kin?.external_touchstones?.[0]?.show_image),
          stranger: Boolean(stage1.stranger?.external_executions?.[0]?.show_image),
        },
        forms: {
          deeper: stage1.deeper?.form || 'concept',
          closer: stage1.closer?.external_examples?.[0]?.form || 'passage',
          kin: stage1.kin?.external_touchstones?.[0]?.form || 'passage',
          stranger: stage1.stranger?.external_executions?.[0]?.form || 'passage',
        },
      });
    }

    const keepEntry = {
      keep_id: keepId,
      timestamp: now,
      raw_keep: rawKeep,
      essence: stage1.essence,
      keep_form: stage1.keep_form,
      reference_medium: hasDetectedRef ? refCheck.reference_medium : (stage1.is_personal_moment ? 'personal_moment' : refCheck.reference_medium),
      source_attribution: hasDetectedRef ? detectedAttr : (stage1.is_personal_moment ? '' : String(stage1.source_attribution || '').trim()),
      altitude: stage1.altitude,
      feeling_tension: stage1.kin.feeling_tension,
      base_proposition: stage1.deeper.base_proposition,
      execution_signature: stage1.execution_signature,
      convo_topics: stage1.convo_topics,
      is_real_example: stage1.is_real_example,
      previous_takes_diff: {
        status: baselineStage2.primary_status,
        links: baselineStage2.links,
      },
    };

    const updatedDoc = await store.applyKeep(keepEntry, stage1, baselineStage2);

    // Background Stage 2 memory diff is opt-in (ENABLE_STAGE2_DIFF=1) so it doesn't double token burn or steal live RPM slots
    if (process.env.ENABLE_STAGE2_DIFF === '1' && currentDoc.ledger.length > 0 && store.applyStage2Overlay) {
      const priorSummary = summarizeSynthesis(currentDoc);
      llm.askJSON({
        task: 'afterimage_stage2_overlay',
        maxTokens: 700,
        effort: llm.config.reasoning || 'minimal',
        temperature: 0.2,
        models: STAGE2_MODELS.length ? STAGE2_MODELS : undefined,
        system: `Compare a newly synthesized Keep against prior keeps in data/synthesis.md across kin, stranger, deeper, and closer. Only include genuine cross-domain or structural links.`,
        user: `NEW KEEP (${keepId}): ${JSON.stringify({ keep_id: keepId, raw_keep: rawKeep, essence: stage1.essence, feeling_tension: stage1.kin.feeling_tension, base_proposition: stage1.deeper.base_proposition, execution_signature: stage1.execution_signature })}
PRIOR: ${JSON.stringify(priorSummary)}
Return every required field (use "" when unmatched). Never reference ${keepId} in links.`,
        schema: STAGE_2_SCHEMA,
      }).then((stage2Res) => {
        const s2 = stage2Res.data;
        s2.links = (s2.links || []).filter((l) => l.keep_id && l.keep_id !== keepId);
        return store.applyStage2Overlay(keepId, s2);
      }).catch((e) => console.error('Stage 2 background overlay warning:', e.message));
    }

    return {
      keep: keepEntry,
      stage1,
      stage2: baselineStage2,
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
