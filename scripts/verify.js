import assert from 'node:assert/strict';
import http from 'node:http';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const requestJSON = (method, path, body) => new Promise((resolve, reject) => {
  const url = new URL(`${BASE}${path}`);
  const data = body ? JSON.stringify(body) : null;
  const req = http.request(url, {
    method,
    headers: {
      ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
    },
    timeout: 600000,
  }, (res) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(c));
    res.on('end', () => {
      try {
        const json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`${path} HTTP ${res.statusCode}: ${json.error || JSON.stringify(json)}`));
        } else {
          resolve(json);
        }
      } catch (e) {
        reject(e);
      }
    });
  });
  req.on('error', reject);
  req.on('timeout', () => req.destroy(new Error(`${path} HTTP request timed out`)));
  if (data) req.write(data);
  req.end();
});
const post = (path, body) => requestJSON('POST', path, body);
const get = (path) => requestJSON('GET', path);

console.log('0. Resetting data/synthesis.md & verifying /api/skills...');
await post('/api/reset');
const { skills } = await get('/api/skills');
assert.deepEqual(Object.keys(skills).sort(), ['closer', 'deeper', 'kin', 'stranger']);
console.log('   OK: 4 skills loaded dynamically.');

console.log('\n1. Test 1 (Baseline + External Cultural First)...');
const t1 = await post('/api/keeps', {
  raw_keep: "Luxury brands don't sell quality, they sell insecurity dressed as scarcity.",
  convo_topic: 'status and worth',
});
assert.equal(t1.keep.keep_id, 'k_001');
assert.equal(t1.converted, null, 'Converter should remain OFF by default');
assert.equal(t1.keep.altitude, 'abstract');
assert.equal(t1.keep.previous_takes_diff.status, 'baseline');
assert.ok(t1.sections.deeper.length >= 1, 'Deeper thread created');
assert.ok(t1.sections.closer[0].external_examples.length >= 1, 'Closer external specimen created');
assert.ok(t1.sections.kin[0].external_touchstones.length >= 1, 'Kin external touchstone created');
assert.ok(t1.sections.stranger[0].external_executions.length >= 1, 'Stranger external execution created');
console.log('   OK k_001:', {
  altitude: t1.keep.altitude,
  status: t1.keep.previous_takes_diff.status,
  base: t1.keep.base_proposition,
  feeling: t1.keep.feeling_tension,
});

console.log('\n2. Test 2 ("Mere paas maa hai." Collision Test)...');
const t2 = await post('/api/keeps', {
  raw_keep: 'Mere paas maa hai.',
  convo_topic: 'status and worth',
});
assert.equal(t2.keep.keep_id, 'k_002');
assert.equal(t2.keep.is_real_example, true, 'is_real_example should be true');
assert.ok(!/\b(imagine|suppose|someone named)\b/i.test(JSON.stringify(t2.stage1.closer)), 'Closer must have zero hypotheticals');
assert.ok(!/\b(mother|maa|money|rupee|bollywood)\b/i.test(t2.keep.feeling_tension), 'Kin tension must scrub surface nouns');
assert.ok(!/^(sad|happy|deep|inspiring|nostalgic|thought-provoking)$/i.test(t2.keep.feeling_tension.trim()), 'Kin must ban lazy adjectives');
assert.ok(t2.stage1.stranger.external_executions.some((e) => (e.divergent_axes || []).length >= 2), 'Stranger external >= 2 divergent axes');
const hasCollision = t2.stage2.stranger_collisions.some((c) => c.keep_id === 'k_001')
  || t2.keep.previous_takes_diff.links.some((l) => l.keep_id === 'k_001' && l.lens === 'stranger')
  || t2.keep.previous_takes_diff.status === 'stranger_collision';
assert.ok(hasCollision, `Expected stranger_collision with k_001, got stage2=${JSON.stringify(t2.stage2)}`);
console.log('   OK k_002:', {
  altitude: t2.keep.altitude,
  is_real_example: t2.keep.is_real_example,
  status: t2.keep.previous_takes_diff.status,
  feeling: t2.keep.feeling_tension,
  collisions: t2.stage2.stranger_collisions,
});

console.log('\n3. Test 3 (Cross-Domain Kin Test)...');
const t3 = await post('/api/keeps', {
  raw_keep: 'A quiet childhood veranda at dusk instantly makes every glass-tower trophy feel hollow.',
  convo_topic: 'home and memory',
});
assert.equal(t3.keep.keep_id, 'k_003');
const kinClustered = Boolean(t3.stage2.kin_merge_constellation)
  || t3.keep.previous_takes_diff.links.some((l) => l.lens === 'kin')
  || t3.sections.kin.some((c) => c.user_keeps.some((u) => u.includes('[k_002]')) && c.user_keeps.some((u) => u.includes('[k_003]')));
assert.ok(kinClustered, `Expected k_003 to cluster with Kin constellation, got stage2=${JSON.stringify(t3.stage2)}`);
console.log('   OK k_003:', {
  kin_merge_constellation: t3.stage2.kin_merge_constellation,
  status: t3.keep.previous_takes_diff.status,
  links: t3.keep.previous_takes_diff.links,
});

console.log('\n4. Test 4 (Live Convo Interpret Test)...');
const t4 = await post('/api/interpret', {
  input: 'Why do people confuse loud displays of status with real worth?',
  mode: 'full_4_lens',
});
assert.ok(t4.responses.deeper && t4.responses.closer && t4.responses.kin && t4.responses.stranger, 'All 4 lenses returned');
assert.ok(t4.synthesis_keep_count === 3, 'Live synthesis file has 3 keeps');
const t4Conv = await post('/api/interpret', {
  input: 'We keep talking about luxury and status in abstract theory.',
  mode: 'conversational',
});
assert.ok(t4Conv.active_lenses.length >= 1 && t4Conv.active_lenses.length <= 2, 'Conversational mode picks 1-2 lenses');
console.log('   OK interpret full_4_lens + conversational:', {
  deeper_headline: t4.responses.deeper.headline,
  closer_headline: t4.responses.closer.headline,
  conversational_lenses: t4Conv.active_lenses,
});

const finalSynth = await get('/api/synthesis');
assert.equal(finalSynth.sections.frontmatter.keep_count, 3);

console.log('\n5. Test 5 (Live Multi-Step Drift Re-Synthesis Test)...');
const step1 = await post('/api/drift/expand', {
  node_id: 'ext_k_001_deeper',
  trail: ['k_001', 'ext_k_001_deeper'],
  far: 4,
});
assert.equal(step1.came_from, 'deeper');
assert.equal(step1.streak, 1);
assert.equal(Object.keys(step1.node.n).sort().join(','), 'closer,deeper,kin,stranger');
const deeperChildId = step1.node.n.deeper;
assert.ok(step1.nodes[deeperChildId]?.x_open === true, 'Child deeper node can expand further');

const step2 = await post('/api/drift/expand', {
  node_id: deeperChildId,
  trail: ['k_001', 'ext_k_001_deeper', deeperChildId],
  far: 4,
});
assert.equal(step2.came_from, 'deeper');
assert.equal(step2.streak, 2);
assert.equal(Object.keys(step2.node.n).sort().join(','), 'closer,deeper,kin,stranger');
assert.notEqual(step2.nodes[step2.node.n.deeper].title, step1.nodes[deeperChildId].title, 'Must progress upward without repeating title');
console.log('   OK drift step 1 & step 2:', {
  step1_deeper: step1.nodes[deeperChildId].title,
  step2_deeper: step2.nodes[step2.node.n.deeper].title,
  step2_stranger: step2.nodes[step2.node.n.stranger].title,
  step2_kin: step2.nodes[step2.node.n.kin].title,
});

console.log('\n6. Test 6 (Optional Post-Synthesis Source/Style Converter Test)...');
const cMoment = await post('/api/convert', {
  prompt: 'video games are entertaining to my soul',
  source_title: 'Wikipedia — Homo Ludens',
  source_text: 'Homo Ludens is a 1938 book written by Dutch historian and cultural theorist Johan Huizinga. It discusses the importance of the play element of culture and society, suggesting play creates a magic circle separate from ordinary life.',
});
assert.equal(cMoment.form, 'moment');
assert.equal(/[A-Z]/.test(cMoment.converted_text), false, 'Converted moment must mirror lowercase manner');

const cDialogue = await post('/api/convert', {
  prompt: "MOTHER: Did you eat?\nSON: I'm fine.",
  source_title: 'Wikipedia — Conspicuous consumption',
  source_text: 'Conspicuous consumption is the spending of money on and the acquiring of luxury goods and services to publicly display economic power, coined by Thorstein Veblen in 1899.',
});
assert.equal(cDialogue.form, 'dialogue');
assert.ok(Array.isArray(cDialogue.lines) && cDialogue.lines.length >= 2, 'Dialogue converter emits speaker lines');

const tConvKeep = await post('/api/keeps', {
  raw_keep: 'quiet rooms teach you what noise was hiding',
  convert: true,
});
assert.ok(tConvKeep.converted && tConvKeep.converted.deeper && tConvKeep.converted.closer, 'Opt-in convert=true runs converter post-synthesis');
console.log('   OK converter:', {
  moment_out: cMoment.converted_text,
  dialogue_lines: cDialogue.lines.length,
  opt_in_keep_converted_deeper: tConvKeep.converted.deeper.text,
});

console.log('\nALL 6 VERIFICATION TESTS PASSED! keep_count =', finalSynth.sections.frontmatter.keep_count);
