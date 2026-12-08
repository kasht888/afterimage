// node js/traces.test.mjs
import assert from 'node:assert/strict';
import { traces, start, neighbour, nearStranger, another, arrange, formOf, starColor, cornerOf } from './traces.js';

const back = { deeper: 'closer', closer: 'deeper', kin: 'stranger', stranger: 'kin' };

function checkMap() {
  const ids = Object.keys(traces);
  for (const id of ids) {
    const near = Object.keys(back).map((dir) => neighbour(id, dir).id);
    assert.equal(new Set([id, ...near]).size, 5, `${id} needs four different neighbours, not ${near}`);
    for (const dir in back) {
      const next = neighbour(id, dir);
      assert.ok(next.id in traces && next.why, `${id} ${dir}`);
      assert.deepEqual(neighbour(next.id, back[dir]), { id, why: next.why }, 'drifting back undoes it, for the same reason');
    }
  }
  for (const dir in back) {
    const seen = new Set();
    for (let id = start; !seen.has(id); id = neighbour(id, dir).id) seen.add(id);
    assert.equal(seen.size, ids.length, `${dir} reaches every thought`);
  }
}
checkMap();
// How far at 1 or 2: the Stranger stays in the same corner, and is never one already on screen.
for (const id of Object.keys(traces)) {
  const skip = [id, ...['kin', 'deeper', 'closer'].map((dir) => neighbour(id, dir).id)];
  for (const turn of [1, 2, 7]) {
    const near = nearStranger(id, skip, turn);
    if (!near) continue;
    assert.ok(!skip.includes(near.id) && starColor(traces[near.id]) === starColor(traces[id]) && near.why, `${id} near stranger`);
    assert.deepEqual(nearStranger(id, skip, turn), near, 'the same every time');
  }
}
// Refreshing a direction offers every other thought once, never one already around, each with a reason, then comes back round.
for (const id of Object.keys(traces)) {
  const around = [id, ...Object.keys(back).map((way) => neighbour(id, way).id)];
  const others = Object.keys(traces).length - around.length;
  for (const dir in back) {
    const seen = new Set();
    for (let turn = 1; turn <= others; turn++) {
      const next = another(id, dir, turn);
      assert.ok(!around.includes(next.id) && next.why, `${id} ${dir} refresh ${turn}`);
      seen.add(next.id);
    }
    assert.equal(seen.size, others, `${id} ${dir}: every other thought, once`);
    assert.deepEqual(another(id, dir, others + 1), neighbour(id, dir), 'and then the map\'s own again');
  }
}
assert.equal(traces[another(start, 'deeper', 1).id].form, 'Concept', 'Deeper offers an idea first');

// What the old build knew about a few: how many kept them and what stayed for some of them, and a scene's cut.
for (const [id, t] of Object.entries(traces)) {
  if (t.others) assert.ok(Number.isInteger(t.keptBy) && t.others.length && t.others.every(([name, said]) => name && said), id);
  if (t.rhythm) assert.match(t.rhythm, /^[1-9]+$/, id);
}

// Each thought sits in the corner the old build had it in.
for (const [name, ids] of Object.entries({ 'Watching yourself live': 'woolf stance scan pheras whitman', 'Telling it slant': 'chemist overheard dickinson estrange chekhov',
  'Memory through the senses': 'proust peanut monsoon involuntary', 'Faces and cuts': 'kuleshov joan vertov potemkin' })) {
  for (const id of ids.split(' ')) assert.equal(cornerOf(traces[id]).name, name, id);
}
// The opening screen is the Figma frame.
assert.deepEqual(['deeper', 'kin', 'stranger', 'closer'].map((dir) => neighbour(start, dir).id), ['stance', 'scan', 'chemist', 'pheras']);

// Thoughts of your own join the map without breaking it.
const own = (text, i) => ({ id: `mine-${i}`, text, form: formOf(text), residue: '', source: ['5 Dec, 05:40'] });
const texts = ['We’re thieves in a world that don’t want us no more', 'I locked the door and checked it again', 'Waiting is a kind of work', 'zzz',
  'INT. KITCHEN - NIGHT', '“You were never late.”', '???', ...Array.from({ length: 25 }, (_, i) => `I waved at ferry number ${i}`)];
texts.forEach((_, n) => { arrange(texts.slice(0, n + 1).map(own)); checkMap(); });
const stars = Object.values(traces).map(({ star }) => star);
assert.ok(stars.every(([x, y]) => Math.abs(x) <= 72 && Math.abs(y) <= 68), 'every star is in view');
assert.ok(stars.every((a, i) => stars.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) > 8)), 'no stars on top of each other');
arrange([own('First rain again, on the hot stone steps', 1)]);
assert.equal(neighbour('mine-1', 'kin').id, 'monsoon', 'a thought about first rain on hot stone sits next to the other one');
assert.match(neighbour('mine-1', 'kin').why, /“(first|rain|hot|stone)”/);
assert.equal(starColor(traces['mine-1']), starColor(traces.monsoon), 'and shares its corner of Field');
// Each new thought gets a star in the corner of what it is most like, and that corner's colour: one for each corner here.
const fresh = ['I caught myself narrating my sister’s wedding while it happened', 'Tell the truth slant, at an angle, never straight',
  'The smell of rain on hot stone brought the whole summer back', 'The same face cut against a bowl of soup reads as hunger'];
arrange(fresh.map(own));
const landed = fresh.map((_, i) => {
  const mine = traces[`mine-${i}`];
  const kin = traces[neighbour(`mine-${i}`, 'kin').id];
  assert.equal(cornerOf(mine), cornerOf(kin), `${fresh[i]}: in the corner of what it is most like`);
  assert.equal(starColor(mine), starColor(kin), 'and coloured as that corner is');
  return cornerOf(mine).name;
});
assert.equal(new Set(landed).size, 4, `one in each corner: ${landed}`);
arrange([]);
assert.equal(Object.keys(traces).length, 18, 'removing them puts everything back');
checkMap();

for (const [text, form] of [
  ['We’re thieves in a world that don’t want us no more', 'Dialogue'], ['INT. LIFT - DAY', 'Scene'], ['Heat, 01:27:40, the two of them in the diner', 'Scene'],
  ['“Whichever one is cheaper.”', 'Dialogue'], ['ARTHUR: We’re thieves.', 'Dialogue'], ['I kept the voicemail', 'Moment'], ['The body hears the news first', 'Concept'],
  [traces.woolf.text, 'Passage'],
]) assert.equal(formOf(text), form, text);

// The trail: jagged, always onwards, Deeper high and Closer low, and a star never moves once placed.
import { layout } from './trail.js';
const ways = ['start', 'stranger', 'closer', 'deeper', 'deeper', 'kin', 'closer', 'stranger', 'kin', 'stranger', 'closer', 'kin', 'deeper', 'kin', 'stranger', 'kin'];
const places = layout(ways.map((way) => ({ way })));
assert.equal(places.length, ways.length);
places.forEach(({ x, y }, i) => {
  assert.ok(y >= 18 && y <= 70, 'within its strip');
  assert.ok(i ? x - places[i - 1].x >= 26 : x === 40, 'stars keep their distance');
  if (ways[i] === 'deeper') assert.ok(y < 44);
  if (ways[i] === 'closer') assert.ok(y > 44);
});
assert.deepEqual(layout(ways.slice(0, 6).map((way) => ({ way }))), places.slice(0, 6));
// Cosmos spreads the thoughts out: none closer than the room asked for, each in its own corner, short of the names.
{
  const { spreadOut } = await import('./traces.js');
  const before = Object.values(traces).map(({ star }) => star);
  const after = spreadOut(before);
  for (let i = 0; i < after.length; i++) {
    assert.ok(Math.sign(after[i][0]) === Math.sign(before[i][0]) && Math.sign(after[i][1]) === Math.sign(before[i][1]), 'stays in its corner');
    assert.ok(Math.abs(after[i][0]) <= 90 && Math.abs(after[i][1]) <= 68, 'short of the corner names');
    for (let j = i + 1; j < after.length; j++) assert.ok(Math.hypot(after[i][0] - after[j][0], after[i][1] - after[j][1]) > 29, `${i} and ${j} apart`);
  }
  assert.deepEqual(spreadOut(before), after, 'the same every time');
  assert.deepEqual(spreadOut([[5, 5, 0], [5, 5, 0]]).map(([x, y]) => [Math.sign(x), Math.sign(y)]), [[1, 1], [1, 1]], 'two in one spot');
}

console.log('ok');
