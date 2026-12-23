import { convertLensCards } from './converter.js';
import { loadSkills } from './skillLoader.js';
import { fastWebGround } from './webSearch.js';

const obj = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
const str = { type: 'string' };
const bool = { type: 'boolean' };
const arr = (items) => ({ type: 'array', items });

const cleanAbstractEyes = (s) => String(s || '').replace(/\s*[—–]\s*/g, ', ').replace(/,\s*,/g, ',').trim();

const ABSTRACT_EYES_VOICE = `WRITING STYLE (Direct, grounded, human — NEVER pseudo-intellectual AI):
- Tone: Direct, blunt, unpretentious, conversational. Say what you actually mean in plain everyday English, like a smart friend talking out loud — not an essayist, critic, or textbook trying to sound deep.
- Register rule: Keep Keep essence, Closer, Kin, and Stranger completely direct, concrete, and non-academic. ONLY the Deeper direction may step into formal/theoretical named concepts, and even Deeper must explain the idea cleanly in plain words.
- Strictly ban pseudo-intellectual AI phrasing & buzzwords: NEVER use "quietly", "liminal", "dissonance", "fracture", "performative", "existential", "architecture of", "choreography of", "curated", "ephemeral", "juxtaposition", "profound", "poignant", "visceral", "cognitive", "mechanism", "paradigm", "systemic", "nuanced", "delve", "tapestry", "underscores", "highlights", "reveals", "evokes", "elevate", "unlock", "game-changing", "serves as", "in essence", "mirroring", "echoes the", "tension between", "not just X, but Y".
- Example BAD: "Both capture the quiet dissonance of performing belonging inside a space that has moved on."
- Example GOOD: "Both catch that weird moment when everyone else moved on and you're still acting like nothing changed."
- Punctuation: STRICTLY NO em dashes (—) or en dashes (–). Use commas, full stops, or two short sentences. Use natural contractions ("don't", "can't", "it's", "you're").
- Image queries: English only, concrete visual words, never mention audio.`;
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

const STAGE_1_SLIM_SCHEMA = obj({
  reference_medium: { type: 'string', enum: REF_MEDIUMS },
  source_attribution: str,
  essence: str,
  image_query: str,
  keep_form: formEnum,
  deeper: obj({
    form: formEnum,
    thread_title: str,
    what_this_is_really_about: str,
    base_proposition: str,
    image_query: str,
    show_image: bool,
  }),
  closer: obj({
    form: formEnum,
    specimen: str,
    proof: str,
    image_query: str,
    show_image: bool,
  }),
  kin: obj({
    feeling_tension: str,
    form: formEnum,
    work: str,
    why: str,
    image_query: str,
    show_image: bool,
  }),
  stranger: obj({
    form: formEnum,
    execution: str,
    why_it_surprises: str,
    divergent_axes: arr(str),
    image_query: str,
    show_image: bool,
  }),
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

export function createPipeline(rootDir, store, llm, driftStore = null, media = null, feedbackStore = null) {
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

  async function runIngestKeep({ raw_keep, convo_topic = '', convert = false, model = '', keep_form = '' }) {
    const rawKeep = String(raw_keep || '').trim();
    if (!rawKeep) throw new Error('raw_keep is required.');
    const topic = String(convo_topic || '').trim();
    const rawForm = String(keep_form || '').trim().toLowerCase();
    const preferredForm = KEEP_FORMS.includes(rawForm) ? rawForm : '';

    const skills = loadSkills(rootDir);
    const currentDoc = store.read();
    const keepId = nextKeepId(currentDoc.ledger);
    const now = new Date().toISOString();
    const chosenModels = llm.resolveModels?.(model) || (QUALITY.length ? QUALITY : undefined);
    const firstModel = (chosenModels && chosenModels[0]) || llm.config.models[0] || '';
    const usesNativeVertex = firstModel.startsWith('vertex:') || (!chosenModels && Boolean(llm.config.vertex));
    // For ultra-fast non-Vertex providers (Cerebras / Groq / AI Studio), fetch 250ms Serper/Tavily Google snippets
    const webGrounding = usesNativeVertex ? '' : await fastWebGround(rawKeep);
    const userFeedbackCtx = feedbackStore?.buildPromptContext?.('') || '';

    // ----- Single-pass Stage 1: Slim Grounded Reference/Lyric/Character Check + Deeper 4-Lens Synthesis -----
    const s1Res = await llm.askJSON({
      task: 'afterimage_stage1_deep_v10',
      maxTokens: 920,
      effort: 'low',
      temperature: 0.5,
      models: chosenModels,
      ground: true,
      system: `After Image 4-lens synthesizer. External cultural works ONLY (never echo user keeps).
[DEEPER ↑] ${skills.deeper.compact}
[CLOSER ↓] ${skills.closer.compact}
[KIN ←] ${skills.kin.compact}
[STRANGER →] ${skills.stranger.compact}

GROUNDEDNESS, MEDIUM DIVERSITY & DETAIL RULES:
- Go underneath the literal nouns: don't match "train" to another train or "rain" to another rain scene. Point to what's actually going on beneath it in plain words.
- MEDIUM DIVERSITY (STRICT): Use AT MOST ONE film or TV show across all 4 directions! The other 3 MUST come from varied non-film media: books, essays, magazine articles, poems, songs/albums, paintings/artworks, photography, architecture, design, philosophy/science, games, or real history.
- ALWAYS GIVE FULL TITLES & CONCRETE DETAIL: Every direction MUST explicitly name the real work's title, creator, and year, and describe the specific passage, lyric, visual detail, or moment in 2 concrete sentences (25-45 words) — never a vague 1-line summary without the work title.
- HARD BAN ON OVERUSED DEFAULTS: NEVER output Blade Runner, Blade Runner 2049, The Matrix, 1984, The Great Gatsby, Fight Club, Inception, Interstellar, Her, Black Mirror, Eternal Sunshine, Sisyphus, Hamlet, Romeo & Juliet, Ratatouille, Cinema Paradiso, or Eat Drink Man Woman (unless the user literally typed them).
- DEEPER is the only analytical/theoretical rung: name a real look-up-able concept or craft rule (with thinker/origin), explained simply.
- CLOSER, KIN, STRANGER must be concrete, grounded, everyday, specific passages/songs/artworks/articles/events/scenes, explained directly without sounding academic.
- DEDUCTION (use Google Search or WEB_GROUNDING for character outfits, rap/song lyrics incl. Desi hip-hop, video games, films, books): identify the whole referent first, set source_attribution="Work (Year) · Character/Artist" (or "" if personal/original, never fabricate).
- OPEN-ENDED ESSENCE (CRITICAL): Write "essence" (8-18 words) as an open-ended thread, hunch, or lingering angle — NEVER a closed summary, tidy moral, or final conclusion. Leave the door half-open so the thought can branch in many directions (an unfinished pull, a quiet "what happens when...", an open question, or an unresolved observation in plain everyday words). Example BAD: "True belonging means letting go of the past." Example GOOD: "Holding onto a room that already moved on, and wondering what you're still waiting for." or "What stays familiar even after everything around it changes?"
${ABSTRACT_EYES_VOICE}`,
      user: `KEEP: ${JSON.stringify(rawKeep)}${topic ? ` | TOPIC: ${JSON.stringify(topic)}` : ''}${preferredForm ? ` | USER_LABELED_FORM: "${preferredForm}" (use "${preferredForm}" as keep_form and frame synthesis accordingly)` : ''}${webGrounding ? `\nWEB_GROUNDING (live Google results — use to pinpoint exact character/song/work):\n${webGrounding}` : ''}${userFeedbackCtx ? `\n${userFeedbackCtx}` : ''}
Detailed grounded JSON:
- reference_medium, source_attribution ("" if personal/original), essence (8-18 words, open-ended thread/hunch/question — NEVER a closed verdict or tidy summary), image_query (3-5 concrete visual words naming the exact work/scene/object to photograph), keep_form ("passage"|"scene"|"dialogue"|"moment"|"concept").
- deeper: form, thread_title (3-6 words, real named concept + thinker if known), what_this_is_really_about ("Underneath: ...", 25-42 words explaining the concept concretely), base_proposition (<=14 words, noun-scrubbed), image_query (3-5 concrete visual words), show_image.
- closer (same feeling, SAME device): form, specimen (MUST be "Work Title, Creator (Year)"), proof ("An instance: ...", 28-48 words describing the exact specific passage/lyric/moment/detail inside that work), image_query (3-5 concrete visual words), show_image.
- kin (same feeling, DIFFERENT device): feeling_tension ("[A] against/under [B]"), form, work (MUST be "Work Title, Creator (Year)"), why ("Both: ...", 28-48 words describing the exact moment/detail and how it hits the same feeling differently), image_query (3-5 concrete visual words), show_image.
- stranger (key element missing/flipped): MUST be a REAL look-up-able work/figure (ZERO hypotheticals), form, execution (MUST be "Work Title, Creator (Year)"), why_it_surprises ("A leap: ...", 28-48 words describing the concrete work/moment and what key element is missing or flipped), divergent_axes (>=2 of domain/tone/medium/framing), image_query (3-5 concrete visual words), show_image.
Vary "form" across the 4 directions (use "scene" at most ONCE).`,
      schema: STAGE_1_SLIM_SCHEMA,
    });
    const rawS1 = s1Res.data;
    const isPersonal = rawS1.reference_medium === 'personal_moment';
    const detectedAttr = isPersonal ? '' : String(rawS1.source_attribution || '').trim();
    const resolvedForm = preferredForm || rawS1.keep_form;
    const stage1 = {
      essence: cleanAbstractEyes(rawS1.essence),
      keep_form: resolvedForm,
      is_personal_moment: isPersonal,
      source_attribution: detectedAttr,
      altitude: 'mixed',
      is_real_example: Boolean(detectedAttr),
      convo_topics: [],
      execution_signature: { medium: resolvedForm, tone: '', domain: '', framing: '' },
      deeper: {
        ...rawS1.deeper,
        thread_title: cleanAbstractEyes(rawS1.deeper.thread_title),
        what_this_is_really_about: cleanAbstractEyes(rawS1.deeper.what_this_is_really_about),
        base_proposition: cleanAbstractEyes(rawS1.deeper.base_proposition),
        lineage: '',
      },
      closer: {
        self_specimen_note: '',
        external_examples: [{
          form: rawS1.closer.form,
          specimen: cleanAbstractEyes(rawS1.closer.specimen),
          proof: cleanAbstractEyes(rawS1.closer.proof),
          show_image: Boolean(rawS1.closer.show_image),
        }],
      },
      kin: {
        constellation_name: cleanAbstractEyes(rawS1.kin.feeling_tension || rawS1.deeper.thread_title),
        feeling_tension: cleanAbstractEyes(rawS1.kin.feeling_tension),
        scrubbed_texture: cleanAbstractEyes(rawS1.kin.feeling_tension),
        external_touchstones: [{
          form: rawS1.kin.form,
          work: cleanAbstractEyes(rawS1.kin.work),
          why: cleanAbstractEyes(rawS1.kin.why),
          show_image: Boolean(rawS1.kin.show_image),
        }],
      },
      stranger: {
        shared_engine: cleanAbstractEyes(rawS1.deeper.base_proposition),
        external_executions: [{
          form: rawS1.stranger.form,
          domain: '',
          tone: '',
          medium: rawS1.stranger.form,
          framing: '',
          execution: cleanAbstractEyes(rawS1.stranger.execution),
          why_it_surprises: cleanAbstractEyes(rawS1.stranger.why_it_surprises),
          divergent_axes: Array.isArray(rawS1.stranger.divergent_axes) ? rawS1.stranger.divergent_axes : [],
          show_image: Boolean(rawS1.stranger.show_image),
        }],
      },
    };
    const s1a = stage1;
    const refCheck = { is_known_reference: Boolean(detectedAttr), reference_medium: rawS1.reference_medium, confidence: detectedAttr ? 'high' : 'none', work_title: detectedAttr };
    const hasDetectedRef = Boolean(detectedAttr);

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
      image_query: String(rawS1.image_query || '').trim(),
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
