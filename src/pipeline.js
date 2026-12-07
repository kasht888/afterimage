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

  async function runIngestKeep({ raw_keep, convo_topic = '', convert = false }) {
    const rawKeep = String(raw_keep || '').trim();
    if (!rawKeep) throw new Error('raw_keep is required.');
    const topic = String(convo_topic || '').trim();

    const skills = loadSkills(rootDir);
    const currentDoc = store.read();
    const keepId = nextKeepId(currentDoc.ledger);
    const now = new Date().toISOString();

    // ----- Step 0: Reference & Source Recognition Check (video games, films, TV, anime, books, poems, songs, etc.) -----
    const quoteClues = media?.lookupQuoteContext
      ? await Promise.race([
          media.lookupQuoteContext(rawKeep).catch(() => []),
          new Promise((r) => setTimeout(() => r([]), 1800)),
        ])
      : [];

    let refCheck = {
      is_known_reference: false,
      reference_medium: 'unknown',
      work_title: '',
      speaker_or_creator: '',
      scene_context: '',
      confidence: 'none',
    };
    try {
      const rcRes = await llm.askJSON({
        task: 'afterimage_ref_check',
        maxTokens: 240,
        effort: llm.config.reasoning || 'minimal',
        temperature: 0.1,
        models: QUALITY.length ? QUALITY : undefined,
        system: `You are Afterimage's Reference & Quote Detector.
Identify whether the user's input is a real quotation, famous dialogue, iconic scene, lore line, or reference from ANY cultural medium — paying special attention to VIDEO GAMES (e.g. Red Dead Redemption 2, BioShock, Undertale, Mass Effect, God of War, Half-Life, Fallout, Elden Ring, Metal Gear Solid, Cyberpunk 2077, Disco Elysium, Hollow Knight, Last of Us, Halo, Skyrim, GTA, Witcher, Portal, etc.), as well as films (Hindi/Indian & international), TV, anime, books, poems, songs, plays, and historical speeches — even if slightly misspelt, paraphrased, or half-remembered.

STRICT HONESTY RULE:
- If it IS a real recognizable reference, set is_known_reference=true, name the exact work_title (with year), speaker_or_creator (character/author), and write 1-2 crisp sentences in scene_context explaining what is actually happening in that exact moment and why it hits so hard.
- If it is a personal lived memory ("my grandmother's dal..."), an original personal thought, or genuinely unknown/made-up, set is_known_reference=false, confidence="none", work_title="", speaker_or_creator="", scene_context="". NEVER invent or force a fake match.`,
        user: `USER INPUT: ${JSON.stringify(rawKeep)}
${quoteClues.length ? `OPEN ENCYCLOPEDIA CLUES (verify carefully; ignore if unrelated): ${JSON.stringify(quoteClues)}` : 'OPEN ENCYCLOPEDIA CLUES: none'}
Return {is_known_reference, reference_medium, work_title, speaker_or_creator, scene_context, confidence}.`,
        schema: REF_CHECK_SCHEMA,
      });
      refCheck = rcRes.data || refCheck;
    } catch (e) {
      console.error('Reference check warning:', e.message);
    }

    const hasDetectedRef = Boolean(refCheck.is_known_reference && refCheck.confidence !== 'none' && refCheck.work_title);
    const detectedAttr = hasDetectedRef
      ? `${refCheck.work_title}${refCheck.speaker_or_creator ? ` · ${refCheck.speaker_or_creator}` : ''}`
      : '';
    const refContextBlock = hasDetectedRef
      ? `\nDETECTED CULTURAL REFERENCE (USE THIS AS YOUR ANCHOR BASE FOR ALL 4 LENSES):
- Medium: ${refCheck.reference_medium}
- Work: ${refCheck.work_title}
- Speaker / Creator: ${refCheck.speaker_or_creator || 'unknown'}
- Exact Moment / Scene Context: ${refCheck.scene_context}
Synthesise Deeper, Closer, Kin, and Stranger from the true dramatic, emotional, and thematic weight of THIS exact ${refCheck.reference_medium.replace('_', ' ')} moment — NOT just the literal surface words. Keep source_attribution set to ${JSON.stringify(detectedAttr)}.`
      : `\nNO KNOWN EXTERNAL REFERENCE DETECTED (${refCheck.reference_medium}): Read the prompt directly with care as a personal moment, original thought, or standalone fragment. Do NOT invent a source or speaker.`;

    // ----- Single-pass Stage 1 (Deeper spine generated first -> Closer, Kin, Stranger conditioned on it) -----
    const s1Res = await llm.askJSON({
      task: 'afterimage_stage1_unified',
      maxTokens: 1150,
      effort: llm.config.reasoning || 'minimal',
      models: QUALITY.length ? QUALITY : undefined,
      system: `Run Stage 1 of After Image (External Cultural Synthesis only — ignore user history). Obey all 4 live skills:
[DEEPER ↑] ${skills.deeper.compact}
[CLOSER ↓] ${skills.closer.compact}
[KIN ←] ${skills.kin.compact}
[STRANGER →] ${skills.stranger.compact}

Core Afterimage ideals:
- Honor the true weight of the keep (whether it's a video game line, a film scene, a book passage, a song lyric, or a personal memory).
- Every direction must do its own distinct job: Deeper = real named idea/mechanism ("Underneath:"), Closer = same feeling made with the SAME technique ("An instance:"), Kin = same feeling reached through a DIFFERENT device/angle ("Both:"), Stranger = everything matches EXCEPT the key element ("A leap:").
- Never invent a source or speaker; set source_attribution to "" for personal memories or unknown/original text.
- Restraint on images: set show_image=true ONLY for visually iconic films/scenes, paintings/artworks, photography, or architecture (at most 1-2 of 4; almost always false for Deeper).`,
      user: `KEEP: ${JSON.stringify(rawKeep)} | TOPIC: ${JSON.stringify(topic || 'none')}${refContextBlock}
Be concise (short sharp sentences). Generate fields in order:
1. essence (1 crisp sentence), keep_form ("passage"|"scene"|"dialogue"|"moment"|"concept"), is_personal_moment (bool), source_attribution (real work/speaker if known else ""), altitude ("abstract"|"concrete"|"mixed"), is_real_example (bool), convo_topics (1-2), execution_signature ({medium,tone,domain,framing}).
2. deeper: form ("concept"|"passage"|"dialogue"|"scene"|"moment"), thread_title (3-6 words naming a REAL look-up-able concept/principle — never vague words like "Memory"), what_this_is_really_about (starts with "Underneath:", <=22 words), base_proposition (1 noun-scrubbed sentence), lineage (real thinkers/works), show_image (usually false).
3. closer (same feeling, SAME technique): exactly 1 strictly REAL verifiable scene/passage/song/work with form ("passage"|"scene"|"dialogue"|"moment"|"concept", <10 words; proof starts with "An instance:", <=22 words; ZERO hypotheticals; show_image bool). If concrete, note it in self_specimen_note.
4. kin (same feeling/topic, DIFFERENT device/angle): topic-scrubbed feeling_tension ("[State A] against/under [Force B]"), scrubbed_texture, NO lazy adjectives; exactly 1 external touchstone with varied form (why starts with "Both:", <=22 words; show_image bool).
5. stranger (key element missing/inverted): lock deeper.base_proposition; exactly 1 real contrasting work with varied form diverging on >=2 of ["domain","tone","medium","framing"] (list in divergent_axes; why_it_surprises starts with "A leap:", <=22 words; show_image bool).
Vary "form" naturally across all 4 directions (mix concept, scene, dialogue, moment, and passage rather than making them all passages).`,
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
            deeper: { form: stage1.deeper.form || 'concept', title: stage1.deeper.thread_title, text: stage1.deeper.what_this_is_really_about, source: stage1.deeper.lineage },
            closer: { form: stage1.closer.external_examples[0]?.form || 'passage', title: stage1.closer.external_examples[0]?.specimen || '', text: stage1.closer.external_examples[0]?.proof || '', source: stage1.closer.external_examples[0]?.specimen || '' },
            kin: { form: stage1.kin.external_touchstones[0]?.form || 'passage', title: stage1.kin.external_touchstones[0]?.work || '', text: stage1.kin.external_touchstones[0]?.why || '', source: stage1.kin.external_touchstones[0]?.work || '' },
            stranger: { form: stage1.stranger.external_executions[0]?.form || 'passage', title: stage1.stranger.external_executions[0]?.execution || '', text: stage1.stranger.external_executions[0]?.why_it_surprises || '', source: `${stage1.stranger.external_executions[0]?.domain || ''} | ${stage1.stranger.external_executions[0]?.tone || ''}` },
          },
        }).catch((e) => { console.error('Converter warning:', e.message); return null; })
      : Promise.resolve(null);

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

    const converted = await convertPromise;
    if (converted && driftStore) driftStore.saveConverted(keepId, converted.cards);
    if (driftStore?.saveStage1Images) {
      driftStore.saveStage1Images(keepId, {
        deeper: Boolean(stage1.deeper?.show_image),
        closer: Boolean(stage1.closer?.external_examples?.[0]?.show_image),
        kin: Boolean(stage1.kin?.external_touchstones?.[0]?.show_image),
        stranger: Boolean(stage1.stranger?.external_executions?.[0]?.show_image),
      });
    }
    if (driftStore?.saveStage1Forms) {
      driftStore.saveStage1Forms(keepId, {
        deeper: stage1.deeper?.form || 'concept',
        closer: stage1.closer?.external_examples?.[0]?.form || 'passage',
        kin: stage1.kin?.external_touchstones?.[0]?.form || 'passage',
        stranger: stage1.stranger?.external_executions?.[0]?.form || 'passage',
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

    // Run Stage 2 memory diff asynchronously in the background so the user doesn't wait for 2 sequential LLM calls
    if (currentDoc.ledger.length > 0 && store.applyStage2Overlay) {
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
