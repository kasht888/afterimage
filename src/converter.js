/**
 * Post-Synthesis Human Voice Converter (src/converter.js)
 *
 * Runs AFTER Stage 1 / Drift synthesis (never during factual retrieval):
 * takes raw sourced material (cultural works, films, poems, real-world specimens,
 * named concepts) and rewrites them so they read like a real human jotting a
 * sharp, lived-in note — concrete, tactile, zero AI-slop, zero textbook stiffness —
 * while keeping real attribution and each card's native form intact.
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

const HUMAN_CARD_SCHEMA = obj({
  title: str,
  text: str,
  lines: arr(obj({ speaker: str, line: str })),
});

const SINGLE_CONVERT_SCHEMA = obj({
  form: { type: 'string', enum: ['dialogue', 'scene', 'moment', 'concept', 'passage'] },
  title: str,
  converted_text: str,
  lines: arr(obj({ speaker: str, line: str })),
  preserved_source: str,
});

const HUMAN_VOICE_SYSTEM = `You are editing notes for Afterimage in the Abstract Eyes (Akshat) writing style.
The facts and sources are ALREADY real and chosen. NEVER invent facts, titles, or quotes.

WRITING STYLE (Abstract Eyes / Akshat):
- Tone: Direct and unpretentious. Say the thing plainly, without dressing it up.
- Voice: Casual and exploratory. Read like someone thinking out loud with a clear point of view, not like a press release or textbook.
- Avoid: Hyped, salesy, academic, or corporate language. Zero buzzwords: never use "elevate", "unlock", "game-changing", "delve", "tapestry", "testament", "underscores", "highlights", "reveals", "evokes", "juxtaposition", "profound", "poignant", "visceral", "cognitive", "mechanism", "paradigm", "systemic", "nuanced", "realm", "serves as", "in essence", "ultimately", "not just X, but Y", "it's not about X, it's about Y", or "Wikipedia says".
- Punctuation: STRICTLY NO em dashes (—) or en dashes (–). Use commas, full stops, or break the sentence into two shorter ones instead.
- Editing approach: Light touch. Fix grammar and flow, but keep the wording natural, unpolished-human, and direct. Use plain everyday words and natural contractions ("don't", "can't", "it's", "won't"). Keep it concise (1-2 crisp sentences, <=28 words).
- Show the thing directly instead of summarizing it from outside. BAD: "This scene illustrates how nostalgia can be triggered by food." GOOD: "One bite of ratatouille and the critic is seven again in his mother's kitchen."
- Titles should sound like a real human named them (3-7 words), never like a textbook chapter or corporate whitepaper.
- Preserve each card's own form:
  - "dialogue": put 2-3 natural spoken turns in "lines" ({speaker, line}) and join them in "text" as "SPEAKER: line\\nSPEAKER: line".
  - "scene": crisp present-tense visual beat of what the camera sees and hears. Set "lines": [].
  - "moment": intimate, unvarnished lived-in observation. Set "lines": [].
  - "concept": one sharp, plain-English thought you'd actually remember. Set "lines": [].
  - "passage": clean, human literary line or observation. Set "lines": [].`;

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);

/**
 * Inspect the user's Keep prompt to extract its register & casing feel.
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
    tone: sig.tone || (allLower ? 'unvarnished personal' : 'natural human'),
    medium: sig.medium || form,
    framing: sig.framing || form,
    sample: text.slice(0, 260),
  };
}

/** Light formatting cleanup without making prose look robotic. */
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

function toLineTuples(card, cardForm) {
  if (cardForm !== 'dialogue') return null;
  const rawLines = Array.isArray(card.lines) && card.lines.length
    ? card.lines.map((l) => [String(l.speaker || '').toUpperCase().trim() || 'VOICE', String(l.line || '').trim()])
    : String(card.text || '').split(/\r?\n|\s*\|\s*/).filter(Boolean).map((l) => {
        const m = l.match(/^([A-Za-z][A-Za-z .’'-]{0,22}):\s*(.*)$/);
        return m ? [m[1].toUpperCase().trim(), m[2].trim()] : ['VOICE', l.trim()];
      });
  const clean = rawLines.filter(([, line]) => line);
  if (!clean.length) return null;
  clean[clean.length - 1].push(1);
  return clean;
}

/**
 * Post-synthesis human voice converter for 1 to 4 synthesised lens cards.
 * Preserves each card's own form while making every title & sentence sound genuinely human.
 */
export async function convertLensCards({ llm, rawKeep, sig, cards }) {
  const profile = profilePromptStyle(rawKeep, sig);
  const prefer = FAST_MODELS.filter((m) => llm.config.models.includes(m));
  const lensKeys = Object.keys(cards || {}).filter((k) => cards[k]);
  if (!lensKeys.length) return { profile, cards: {}, model: '', cached: false };

  const schemaProps = {};
  for (const k of lensKeys) schemaProps[k] = HUMAN_CARD_SCHEMA;
  const dynamicSchema = obj(schemaProps);

  const res = await llm.askJSON({
    task: `afterimage_human_conv_${lensKeys.join('_')}`,
    maxTokens: lensKeys.length === 1 ? 260 : 760,
    effort: llm.config.reasoning || 'minimal',
    temperature: 0.65,
    models: prefer.length ? prefer : undefined,
    system: HUMAN_VOICE_SYSTEM,
    user: `USER'S OWN PROMPT (match their warmth, directness, and ${profile.casing === 'lowercase' ? 'casual lowercase feel' : 'natural human register'} — do NOT copy their words):
${JSON.stringify(profile.sample)}

CARDS TO REWRITE INTO NATURAL HUMAN VOICE (preserve each card's "form" and real facts):
${JSON.stringify(cards)}

Return ${JSON.stringify(lensKeys)}, each with {"title", "text", "lines"} (put [] for "lines" unless that card's form is "dialogue").`,
    schema: dynamicSchema,
  });

  const out = {};
  for (const lens of lensKeys) {
    const srcCard = cards[lens] || {};
    const conv = res.data[lens] || {};
    const cardForm = srcCard.form || profile.form;
    const lines = toLineTuples(conv, cardForm);
    const bodyText = lines
      ? lines.map(([sp, ln]) => `${sp}: ${ln}`).join('\n')
      : mirrorFormatting(conv.text || srcCard.text || '', profile);
    const rawTitle = String(conv.title || srcCard.title || '').trim();
    const title = profile.casing === 'lowercase' ? rawTitle.toLowerCase() : rawTitle;
    out[lens] = {
      form: cardForm,
      title,
      text: bodyText,
      lines,
    };
  }
  return { profile, cards: out, model: res.model, cached: res.cached };
}

/**
 * Standalone post-synthesis converter (`POST /api/convert`) for any external snippet.
 */
export async function convertSource({ llm, prompt, source_text, source_title = '' }) {
  const profile = profilePromptStyle(prompt);
  const prefer = FAST_MODELS.filter((m) => llm.config.models.includes(m));

  const res = await llm.askJSON({
    task: 'afterimage_human_conv_single',
    maxTokens: 340,
    effort: llm.config.reasoning || 'minimal',
    temperature: 0.65,
    models: prefer.length ? prefer : undefined,
    system: HUMAN_VOICE_SYSTEM,
    user: `USER'S PROMPT (${profile.form}, casing=${profile.casing}):
${JSON.stringify(profile.sample)}

SOURCE (${source_title || 'external source'}):
${JSON.stringify(String(source_text || '').slice(0, 1200))}

Return {form, title, converted_text, lines, preserved_source} in a genuinely human, non-AI voice.`,
    schema: SINGLE_CONVERT_SCHEMA,
  });

  const d = res.data;
  const lines = toLineTuples({ text: d.converted_text, lines: d.lines }, d.form);
  return {
    style_profile: profile,
    form: d.form,
    title: profile.casing === 'lowercase' ? d.title.toLowerCase() : d.title,
    converted_text: lines ? lines.map(([s, l]) => `${s}: ${l}`).join('\n') : mirrorFormatting(d.converted_text, profile),
    lines,
    preserved_source: d.preserved_source || source_title || 'External source',
    model: res.model,
    cached: res.cached,
  };
}
