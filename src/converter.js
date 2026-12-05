/**
 * Post-Synthesis Converter (src/converter.js)
 *
 * Runs AFTER Stage 1 / Drift synthesis (never during factual retrieval):
 * takes raw sourced material (Wikipedia summaries, encyclopedic trivia, cultural quotes,
 * real-world specimens, execution flips) and reformats its presentation, cadence, form,
 * casing, and writing manner to match the user's Keep prompt while keeping real
 * attribution intact in source metadata.
 */

const FAST_MODELS = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b'];

const obj = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
const str = { type: 'string' };
const arr = (items) => ({ type: 'array', items });

const TEXT_CARD_SCHEMA = obj({ title: str, text: str });
const DIALOGUE_CARD_SCHEMA = obj({
  title: str,
  text: str,
  lines: arr(obj({ speaker: str, line: str })),
});

const BATCH_TEXT_SCHEMA = obj({
  deeper: TEXT_CARD_SCHEMA,
  closer: TEXT_CARD_SCHEMA,
  kin: TEXT_CARD_SCHEMA,
  stranger: TEXT_CARD_SCHEMA,
});

const BATCH_DIALOGUE_SCHEMA = obj({
  deeper: DIALOGUE_CARD_SCHEMA,
  closer: DIALOGUE_CARD_SCHEMA,
  kin: DIALOGUE_CARD_SCHEMA,
  stranger: DIALOGUE_CARD_SCHEMA,
});

const SINGLE_CONVERT_SCHEMA = obj({
  form: { type: 'string', enum: ['dialogue', 'scene', 'moment', 'concept', 'passage'] },
  title: str,
  converted_text: str,
  lines: arr(obj({ speaker: str, line: str })),
  preserved_source: str,
});

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);

/**
 * Inspect the user's Keep prompt to extract its exact structural form & writing manner.
 */
export function profilePromptStyle(rawKeep, sig = {}) {
  const text = String(rawKeep || '').trim();
  const nonEmptyLines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const wCount = words(text).length;

  let form = 'passage';
  if (/^[A-Z][A-Z .’'-]{1,24}:\s/m.test(text) && nonEmptyLines.length > 1) {
    form = 'dialogue';
  } else if (/\b\d{1,2}:\d{2}(:\d{2})?\b/.test(text) && /(\(\s*[^)]*\d{4}\)|scene|shot|film|dir\.|—)/i.test(text)) {
    form = 'scene';
  } else if (/\b(I|my|me|we|our)\b/i.test(text) && !/^call me/i.test(text) && wCount < 70 && !/["“”]/.test(text)) {
    form = 'moment';
  } else if (wCount <= 18 && /\b(is|are|don't|doesn't|sell|means|make|never|always)\b/i.test(text)) {
    form = 'concept';
  }

  const letters = text.replace(/[^a-zA-Z]/g, '');
  const upperCount = (letters.match(/[A-Z]/g) || []).length;
  const allLower = letters.length > 0 && upperCount === 0;
  const hasEmDash = /—|–/.test(text);
  const endsWithPunctuation = /[.!?…]$/.test(text);
  const sentenceCount = Math.max(1, text.split(/(?<=[.!?])\s+/).filter(Boolean).length);

  return {
    form,
    casing: form === 'dialogue' ? 'dialogue_caps' : allLower ? 'lowercase' : 'sentence',
    endPunctuation: endsWithPunctuation,
    hasEmDash,
    wordCount: wCount,
    sentenceCount,
    lineCount: nonEmptyLines.length,
    tone: sig.tone || (allLower ? 'unvarnished personal' : 'concise'),
    medium: sig.medium || form,
    framing: sig.framing || form,
    sample: text.slice(0, 260),
  };
}

/** Deterministic casing & punctuation normalization so converted prose always obeys the prompt's surface rules. */
export function mirrorFormatting(text, profile) {
  let out = String(text || '').replace(/\s+/g, ' ').trim();
  if (!out) return '';
  if (profile.casing === 'lowercase') {
    out = out.toLowerCase();
  }
  if (!profile.endPunctuation && profile.wordCount <= 16 && profile.sentenceCount === 1) {
    out = out.replace(/\.$/, '');
  }
  return out;
}

function formatRuleSummary(profile) {
  switch (profile.form) {
    case 'dialogue':
      return `Match this DIALOGUE script format: put 2-3 tight speaker turns into "lines" ({speaker, line} with short UPPERCASE speaker names like "A", "B", or the historical figure's short name) AND join them cleanly in "text" as "SPEAKER: line\\nSPEAKER: line".`;
    case 'scene':
      return `Match this CINEMA SCENE format: write "text" as crisp present-tense visual camera/action beats (e.g. "<Work/Place> (year) — <visual shot beat>" or terse visual sentences using em-dash "${profile.hasEmDash ? '—' : '-'}"). Set "lines": [].`;
    case 'moment':
      return `Match this INTIMATE MOMENT fragment: write in the prompt's exact personal/observational cadence (~${Math.max(8, Math.min(28, profile.wordCount + 8))} words, ${profile.casing === 'lowercase' ? 'strictly all-lowercase, no trailing period if prompt omits it' : 'direct lived voice'}), turning dry Wikipedia facts into an unvarnished human glimpse. Set "lines": [].`;
    case 'concept':
      return `Match this SHARP CONCEPT / APHORISM format: compress each sourced insight into 1 crisp, punchy claim (~${Math.max(8, Math.min(24, profile.wordCount + 6))} words, ${profile.casing === 'lowercase' ? 'all-lowercase' : 'sentence case'}, zero textbook preamble). Set "lines": [].`;
    default:
      return `Match this LITERARY PASSAGE cadence (~${Math.max(12, Math.min(38, profile.wordCount + 10))} words, ${profile.sentenceCount} sentence(s), ${profile.casing === 'lowercase' ? 'all-lowercase' : 'polished prose'}, zero Wikipedia-style encyclopedic filler). Set "lines": [].`;
  }
}

function toLineTuples(card, profile) {
  if (profile.form !== 'dialogue') return null;
  const rawLines = Array.isArray(card.lines) && card.lines.length
    ? card.lines.map((l) => [String(l.speaker || '').toUpperCase().trim() || 'VOICE', String(l.line || '').trim()])
    : String(card.text || '').split(/\r?\n/).filter(Boolean).map((l) => {
        const m = l.match(/^([A-Za-z][A-Za-z .’'-]{0,22}):\s*(.*)$/);
        return m ? [m[1].toUpperCase().trim(), m[2].trim()] : ['VOICE', l.trim()];
      });
  const clean = rawLines.filter(([, line]) => line);
  if (!clean.length) return null;
  clean[clean.length - 1].push(1);
  return clean;
}

/**
 * Post-synthesis converter for 4 synthesised lens cards (`deeper`, `closer`, `kin`, `stranger`).
 * Runs in a single fast batched LLM call + deterministic formatting pass.
 */
export async function convertLensCards({ llm, rawKeep, sig, cards }) {
  const profile = profilePromptStyle(rawKeep, sig);
  const prefer = FAST_MODELS.filter((m) => llm.config.models.includes(m));
  const isDlg = profile.form === 'dialogue';

  const res = await llm.askJSON({
    task: isDlg ? 'afterimage_post_converter_dlg' : 'afterimage_post_converter_txt',
    maxTokens: isDlg ? 900 : 720,
    effort: 'low',
    temperature: 0.4,
    models: prefer.length ? prefer : undefined,
    system: `You are After Image's Post-Synthesis Converter.
Synthesis has ALREADY finished and found real external sources (Wikipedia facts, thinkers, films, poems, scenes).
Your ONLY job: rewrite each card's wording and structure as complete grammatical thoughts whose formatting and writing manner strictly mirror the user's prompt — NEVER invent facts, NEVER trail off mid-sentence, NEVER add meta commentary like "Wikipedia says".`,
    user: `TARGET PROMPT STYLE (${profile.form}, casing=${profile.casing}, endPunct=${profile.endPunctuation}, tone=${profile.tone}):
${JSON.stringify(profile.sample)}

CONVERSION RULE:
${formatRuleSummary(profile)}

SYNTHESISED SOURCE CARDS TO CONVERT:
${JSON.stringify(cards)}

Return {"deeper","closer","kin","stranger"}, each with {"title" (3-7 words matching target casing), "text" (complete finished sentence matching target format & manner)${isDlg ? ', "lines" (2-3 {speaker, line} turns)' : ''}}.`,
    schema: isDlg ? BATCH_DIALOGUE_SCHEMA : BATCH_TEXT_SCHEMA,
  });

  const out = {};
  for (const lens of ['deeper', 'closer', 'kin', 'stranger']) {
    const conv = res.data[lens] || {};
    const lines = toLineTuples(conv, profile);
    const bodyText = lines
      ? lines.map(([sp, ln]) => `${sp}: ${ln}`).join('\n')
      : mirrorFormatting(conv.text || cards[lens]?.text || '', profile);
    const title = profile.casing === 'lowercase'
      ? String(conv.title || cards[lens]?.title || '').toLowerCase().trim()
      : String(conv.title || cards[lens]?.title || '').trim();
    out[lens] = {
      form: profile.form,
      title,
      text: bodyText,
      lines,
    };
  }
  return { profile, cards: out, model: res.model, cached: res.cached };
}

/**
 * Standalone post-synthesis converter (`POST /api/convert`) for any Wikipedia/external snippet.
 */
export async function convertSource({ llm, prompt, source_text, source_title = '' }) {
  const profile = profilePromptStyle(prompt);
  const prefer = FAST_MODELS.filter((m) => llm.config.models.includes(m));

  const res = await llm.askJSON({
    task: 'afterimage_post_converter_single',
    maxTokens: 380,
    effort: 'low',
    temperature: 0.4,
    models: prefer.length ? prefer : undefined,
    system: `You are After Image's Post-Synthesis Converter. Reformat encyclopedic/Wikipedia/source quotes so their format and writing manner match the target prompt without losing factual truth or attribution.`,
    user: `TARGET PROMPT (form=${profile.form}, casing=${profile.casing}, endPunct=${profile.endPunctuation}):
${JSON.stringify(profile.sample)}

RULE: ${formatRuleSummary(profile)}

SOURCE (${source_title || 'external source'}):
${JSON.stringify(String(source_text || '').slice(0, 1200))}

Return {form, title, converted_text, lines, preserved_source}.`,
    schema: SINGLE_CONVERT_SCHEMA,
  });

  const d = res.data;
  const lines = toLineTuples({ text: d.converted_text, lines: d.lines }, profile);
  return {
    style_profile: profile,
    form: profile.form,
    title: profile.casing === 'lowercase' ? d.title.toLowerCase() : d.title,
    converted_text: lines ? lines.map(([s, l]) => `${s}: ${l}`).join('\n') : mirrorFormatting(d.converted_text, profile),
    lines,
    preserved_source: d.preserved_source || source_title || 'External source',
    model: res.model,
    cached: res.cached,
  };
}
