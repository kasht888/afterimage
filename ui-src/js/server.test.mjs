// Checks js/server.js: how the server's nodes become traces, and how its answers are taken in. Run with `npm test`.
import assert from 'node:assert/strict';

const raw = {
  k_1: { form: 'moment', title: 'Rain on the stairs', mine: true, x: 24, y: 26, p: 0.88, res: 'Relief is loud.', body: 'Rain on the stairs, and everyone out.', stamp: ['6 Dec', '21:40'], n: { deeper: 'x_1', kin: 'x_2' }, r: { deeper: 'Underneath: noise as relief.', kin: 'Both: a crowd.' } },
  x_1: { form: 'concept', title: 'Noise as relief', x: 74, y: 74, lit: 'Noise as relief', src: ['Somebody', '1999'], x_open: true, show_image: true, meta: { lens: 'deeper', source: 'Somebody' } },
  x_2: { form: 'dialogue', lines: [['MOTHER', 'Did you eat?'], ['SON', 'I’m fine.', 1]], slug: 'Overheard', tag: 'Dialogue', act: 'At the door.' },
  x_3: { form: 'scene', say: 'A long hold on a face', film: 'Joan', tc: '00:14:52', frames: 'joan', rhythm: '111911' },
};
globalThis.window = { __AI: { T: raw, keepIds: ['k_1'], REG: { outside: { name: 'Core threads' }, faces: { name: 'Groundings' } }, cameBack: { id: 'k_1', text: 'Came back' }, SEQ: [{ title: 'Living', items: ['k_1'], cuts: [{ t: '' }] }] } };

const { traces, corners, neighbour } = await import('./traces.js');
const server = await import('./server.js');

assert.equal(server.live, true);
assert.deepEqual(Object.keys(traces).sort(), ['k_1', 'x_1', 'x_2', 'x_3'], 'the sample thoughts make way for the server’s');
assert.deepEqual(server.keepIds, ['k_1']);
assert.equal(server.latestKeepId(), 'k_1');
assert.deepEqual(server.cameBack(), { id: 'k_1', text: 'Came back' });
assert.equal(server.serverSequences()[0].title, 'Living');

// Region names land on the corners in their order (top left, top right, bottom left, bottom right); unnamed ones stay.
assert.equal(corners[0].name, 'Core threads');
assert.equal(corners[3].name, 'Groundings');
assert.equal(corners[1].name, 'Telling it slant');

// Each form's words, source and place.
const k = traces.k_1;
assert.deepEqual([k.form, k.text, k.title, k.residue, k.presence, k.mine, k.kept], ['Moment', 'Rain on the stairs, and everyone out.', 'Rain on the stairs', 'Relief is loud.', 0.88, true, true]);
assert.deepEqual(k.source, ['6 Dec', '21:40']);
assert.deepEqual(k.star.slice(0, 2), [Math.round((24 - 50) * 1.35), Math.round((50 - 26) * 1.25)]);
assert.ok(k.star[0] < 0 && k.star[1] > 0, 'region outside is the top-left corner');
assert.equal(traces.x_2.text, 'MOTHER: Did you eat?\nSON: I’m fine.');
assert.equal(traces.x_2.context, 'At the door.');
assert.deepEqual(traces.x_2.source, ['Overheard', 'Dialogue']);
assert.equal(traces.x_2.lines.length, 2);
assert.equal(traces.x_3.frames, undefined, 'the server’s stand-in stills aren’t shown');
assert.equal(traces.x_3.rhythm, undefined);
assert.deepEqual(traces.x_3.source, ['Joan', '00:14:52']);
assert.deepEqual(traces.x_2.star.length, 3, 'no place given: one from its id');
assert.deepEqual(traces.x_2.source.length && traces.x_3.presence, 0.85);

// Neighbours come from the server's links.
assert.deepEqual(neighbour('k_1', 'deeper'), { id: 'x_1', why: 'Underneath: noise as relief.' });
assert.deepEqual(neighbour('k_1', 'closer'), { id: null, why: '' });
assert.equal(server.canExpand('x_1'), true);
assert.equal(server.canExpand('k_1'), false);

// Answers, with fetch standing in for the server.
let calls = [];
const replies = [];
globalThis.fetch = async (path, options) => {
  calls.push([path, JSON.parse(options.body ?? 'null')]);
  const next = replies.shift();
  return { ok: next.ok ?? true, status: next.status ?? 200, json: async () => next.body };
};

replies.push({ body: { nodes: { y_1: { form: 'passage', lit: 'Under it', title: 'Under it' }, y_2: { form: 'moment', body: 'A real one' } }, node: { n: { deeper: 'y_1', closer: 'y_2' }, r: { deeper: 'Underneath: it.', closer: 'An instance: one.' } } } });
await server.expand('x_1', ['k_1', 'x_1'], 3);
assert.deepEqual(calls[0], ['/api/drift/expand', { node_id: 'x_1', trail: ['k_1', 'x_1'], far: 3, convert: true, force: false }]);
assert.equal(traces.x_1.x_open, false);
assert.deepEqual(neighbour('x_1', 'closer'), { id: 'y_2', why: 'An instance: one.' });
assert.equal(server.canExpand('x_1'), false);

// One direction again: only that one changes.
replies.push({ body: { nodes: { z_1: { form: 'concept', lit: 'Another under it' }, z_2: { form: 'moment', body: 'Another real one' } }, node: { n: { deeper: 'z_1', closer: 'z_2' }, r: { deeper: 'Underneath: again.', closer: 'An instance: again.' } } } });
await server.redo('x_1', 'deeper', ['k_1', 'x_1'], 3);
assert.equal(calls[1][1].force, true);
assert.deepEqual(neighbour('x_1', 'deeper'), { id: 'z_1', why: 'Underneath: again.' });
assert.equal(neighbour('x_1', 'closer').id, 'y_2', 'closer was not asked for');
assert.equal(traces.z_2, undefined, 'and what came with it is left out');

replies.push({ body: { stranger_id: 's_1', node: { form: 'passage', lit: 'Far away', title: 'Far away' }, reason: 'A leap: far.' } });
await server.redo('x_1', 'stranger', [], 5);
assert.equal(calls[2][0], '/api/drift/stranger');
assert.deepEqual(neighbour('x_1', 'stranger'), { id: 's_1', why: 'A leap: far.' });

// A failure is remembered, stops asking by itself, and can be tried again.
replies.push({ ok: false, status: 502, body: { error: 'timed out' } });
await assert.rejects(server.expand('y_1', [], 4, true));
assert.equal(server.failure('y_1'), 'timed out');
replies.push({ body: { nodes: {}, node: { n: { kin: 'k_1' }, r: { kin: 'Both: back.' } } } });
await server.retry('y_1');
assert.equal(server.failure('y_1'), '');
assert.equal(neighbour('y_1', 'kin').id, 'k_1');

// Keeping takes the whole state back.
replies.push({ body: { keep: { keep_id: 'k_2' }, ui: { T: { ...raw, k_2: { form: 'passage', mine: true, lit: 'New', title: 'New' } }, keepIds: ['k_1', 'k_2'] } } });
assert.equal(await server.keep('New'), 'k_2');
assert.deepEqual(calls.at(-1), ['/api/keeps', { raw_keep: 'New', convert: true }]);
assert.equal(server.latestKeepId(), 'k_2');
assert.equal(traces.y_1, undefined, 'what the server no longer has goes');

// Links and pictures only where they make sense.
assert.equal(await server.pictureOf('k_1'), null, 'no picture for your own keep');
calls = [];
replies.push({ body: { url: 'https://example.org/p.jpg', attribution: 'Someone' } });
assert.equal((await server.pictureOf('x_1')).attribution, 'Someone');
assert.equal((await server.pictureOf('x_1')).attribution, 'Someone', 'asked once');
assert.equal(calls.length, 1);

console.log('ok');
