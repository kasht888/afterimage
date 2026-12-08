// Every thought, where its star sits in Cosmos, and what it is connected to in Drift.
// woolf, stance, scan, chemist and pheras come from the Figma frame, filled out with what the old build knew about them.
// whitman to involuntary come from the old build, words, sources and notes as they were.

// star: [across, up, towards you] from the middle of the cluster. Its corner decides its colour and its region (corners, below).
// The Figma five sit where the old build had them, all in “Watching yourself live” but the chemist.
// context: the fuller words, dim until the thought is opened; after: more of them, after the words (only Proust has any).
// title, presence: the old build's short title, and how vivid it was from 0 to 1; Cosmos's hover card shows both.
// frames, bw: a film scene's three stills, as the old build painted them, and whether they are black and white.
// diagram: a concept's line drawing, as the old build had it.
// rhythm: a film scene's cut, a digit per shot for how long it holds (made up for the prototype, as in the old build).
// keptBy, others: how many people kept a public thought, and what stayed for some of them, as [name, note].
// kept: already kept in the old build. The old notes (residue) are only on those, as the old build only showed them there.
export const traces = {
  woolf: {
    star: [-59, 52, -22],
    title: 'very, very dangerous to live even one day',
    presence: .95,
    form: 'Passage',
    context: 'She felt very young; at the same time unspeakably aged. She sliced like a knife through everything; at the same time was outside, looking on.',
    text: 'She had a perpetual sense, as she watched the taxi cabs, of being out, out, far out to sea and alone; she always had the feeling that it was very, very dangerous to live even one day.',
    source: ['Virginia Woolf', 'Mrs Dalloway', '1925', 'p. 11'],
    residue: 'Being inside a life and watching it at the same time. That’s the narrator I need for the second book.',
    kept: true,
    keptBy: 1204,
    others: [['meher', 'Read it the week my father was in hospital. Exactly this.'], ['lucas.r', '“Out, out, far out” is the rhythm of a swimmer losing the shore.'], ['ana_k', 'I teach this sentence every year. Students always go quiet.']],
  },
  stance: {
    star: [-42, 68, 22], title: 'Living a moment and narrating it at once', presence: .8, form: 'Concept', context: 'Double awareness: living a moment and narrating it at the same time.', text: 'Living a moment and narrating it at once',
    source: ['A narrative stance', 'free indirect style', 'Austen to Woolf'], residue: 'My narrator has this. So do I, at weddings.', kept: true,
    diagram: '<svg class="diagram" viewBox="0 0 420 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="150" y="18" width="120" height="84" rx="2"/><circle cx="210" cy="48" r="9"/><path d="M210 57v22M198 66h24M210 79l-9 14M210 79l9 14"/><path d="M40 60q30-26 60 0q-30 26-60 0z"/><circle cx="70" cy="60" r="8"/><path d="M104 60h40" stroke-dasharray="2 4"/><path d="M316 60q30-26 60 0q-30 26-60 0z" opacity=".5"/><circle cx="346" cy="60" r="8" opacity=".5"/><path d="M276 60h36" stroke-dasharray="2 4" opacity=".5"/><text class="acc" x="210" y="116" stroke="none" text-anchor="middle" font-family="Literata, Georgia" font-size="14" font-style="italic">living it · watching it</text></svg>',
  },
  scan: {
    star: [-29, 16, -22], title: 'Crossing the road after the scan results', presence: .7, form: 'Moment', context: 'Crossing the road after the scan results came back clear. Everything was so loud and so ordinary. A man was arguing about the price of guavas.',
    text: 'Crossing the road after the scan results', source: ['3 Feb, 11:40', 'Hauz Khas, Aurobindo Marg', 'Winter haze, 14°'], residue: 'Relief feels like noise.', kept: true,
  },
  chemist: {
    star: [22, 50, 22], title: 'Whichever one is cheaper', presence: .85, form: 'Scene', context: 'Ruhi counts coins onto the counter. The chemist doesn’t look up. “For sleep, or for pain?”', text: 'Whichever one is cheaper',
    source: ['Int. all-night chemist, Bandra · 3:10 a.m.'], residue: 'She answers the price question, not the medical one. That’s the whole character.', kept: true,
  },
  pheras: {
    star: [-71, 20, -22], title: 'Composing the sentence during the pheras', presence: .9, form: 'Moment', context: 'During the pheras I caught myself composing the sentence I’d use to describe it later. The fire, her hands, my mother pretending not to cry. I was there and already remembering it.',
    text: 'Composing the sentence during the pheras', source: ['9 Dec, 21:15', 'Sister’s wedding, Jaipur', 'Winter, marigold smoke'], residue: 'The writer’s curse, observed in the wild.', kept: true,
  },

  whitman: {
    star: [-21, 48, 14], title: 'I am large, I contain multitudes', presence: .45, form: 'Passage', text: 'Do I contradict myself? Very well then I contradict myself, (I am large, I contain multitudes.)',
    source: ['Walt Whitman', 'Song of Myself', '1892 edition'], residue: 'Permission for a contradictory narrator.', kept: true,
  },
  overheard: {
    star: [13, 24, -10], title: 'I want to be interesting', presence: .6, form: 'Dialogue', context: 'Two women at the next table. One stirs a coffee she isn’t drinking. “Are you happy, though?”', text: 'I don’t want to be happy. I want to be interesting.',
    source: ['Overheard · café, Pali Hill · Sunday'], residue: 'Someone performing a self, even to a friend.', kept: true,
  },
  dickinson: { star: [55, 64, -14], title: 'Tell all the truth but tell it slant', presence: 1, form: 'Passage', text: 'Tell all the truth but tell it slant —', source: ['Emily Dickinson', 'Poem 1263', 'c. 1868'], residue: 'My whole method, in nine words.', kept: true },
  estrange: {
    star: [71, 28, 10], title: 'Make the familiar strange', presence: .75, form: 'Concept', text: 'Make the familiar strange so it can be seen again.', source: ['Viktor Shklovsky', '“Art as Device”', '1917'],
    diagram: '<svg class="diagram" viewBox="0 0 420 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><g transform="translate(70 60)"><path d="M-22-18h44v30a14 14 0 0 1-14 14h-16a14 14 0 0 1-14-14z"/><path d="M22-8q14 0 14 10t-14 10"/></g><path d="M130 60h60" stroke-dasharray="2 4"/><path d="M182 54l8 6-8 6"/><g transform="translate(260 60) rotate(-118)"><path d="M-22-18h44v30a14 14 0 0 1-14 14h-16a14 14 0 0 1-14-14z"/><path d="M22-8q14 0 14 10t-14 10"/></g><text class="lab" x="70" y="112" stroke="none" text-anchor="middle" font-family="Familjen Grotesk, Arial" font-size="13">a cup</text><text class="acc" x="260" y="112" stroke="none" text-anchor="middle" font-family="Literata, Georgia" font-size="15" font-style="italic">seen again</text></svg>',
  },
  chekhov: {
    star: [38, 16, -18], title: 'If there is a pistol on the wall', presence: .28, form: 'Passage', text: 'If in the first act you have hung a pistol on the wall, then in the following one it should be fired. Otherwise don’t put it there.',
    source: ['Anton Chekhov', 'attributed, via I. Gurlyand', '1904'],
  },
  kuleshov: {
    star: [25, -28, 14], title: 'The same face, three meanings', presence: .9, form: 'Concept', text: 'The same face means three different things depending on what you cut to.',
    source: ['The Kuleshov effect', 'Lev Kuleshov', 'c. 1918'], residue: 'Every edit is an argument.', kept: true,
    diagram: '<svg class="diagram" viewBox="0 0 420 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="40" cy="60" r="22"/><path d="M32 56h2M46 56h2M33 68q7 4 14 0"/><text class="lab" x="80" y="66" stroke="none" font-family="Familjen Grotesk, Arial" font-size="16">+</text><ellipse cx="128" cy="30" rx="18" ry="7"/><text class="lab" x="160" y="35" stroke="none" font-family="Familjen Grotesk, Arial" font-size="14">soup</text><text class="acc" x="300" y="35" stroke="none" font-family="Literata, Georgia" font-size="17" font-style="italic">hunger</text><path d="M210 30h70" stroke-dasharray="2 4"/><rect x="110" y="52" width="36" height="16" rx="2"/><text class="lab" x="160" y="65" stroke="none" font-family="Familjen Grotesk, Arial" font-size="14">coffin</text><text class="acc" x="300" y="65" stroke="none" font-family="Literata, Georgia" font-size="17" font-style="italic">grief</text><path d="M210 60h70" stroke-dasharray="2 4"/><path d="M118 98q10-14 20 0"/><text class="lab" x="160" y="97" stroke="none" font-family="Familjen Grotesk, Arial" font-size="14">child</text><text class="acc" x="300" y="97" stroke="none" font-family="Literata, Georgia" font-size="17" font-style="italic">tenderness</text><path d="M210 92h70" stroke-dasharray="2 4"/></svg>',
  },
  joan: {
    star: [48, -10, -10], title: 'Dreyer never shows you the room', presence: .85, form: 'Scene', context: 'Dreyer never shows you the room. The trial is told entirely in faces, shot from below against white walls. You never know where anyone stands, only what they feel.',
    text: 'Dreyer never shows you the room', source: ['The Passion of Joan of Arc', 'Dreyer', '1928', '00:14:52 · 41 s'], residue: 'Cut the establishing shots from the interrogation. Faces only.', kept: true,
    bw: true,
    frames: [
      'radial-gradient(26% 46% at 36% 64%, #cfc7b8, transparent 72%), radial-gradient(60% 50% at 70% 20%, #e7e3db, transparent), linear-gradient(#dcd8d0, #b8b3aa)',
      'radial-gradient(34% 58% at 52% 52%, #d6cdbd, transparent 70%), radial-gradient(9% 8% at 46% 44%, #3a3632, transparent), radial-gradient(9% 8% at 58% 44%, #3a3632, transparent), linear-gradient(#efece6, #c9c4ba)',
      'radial-gradient(22% 40% at 30% 70%, #2a2724, transparent 70%), radial-gradient(22% 40% at 62% 74%, #2a2724, transparent 70%), radial-gradient(18% 34% at 84% 66%, #33302c, transparent 70%), linear-gradient(#ecebe7, #d2cec6)',
    ],
    rhythm: '1111191111111191111111111111911111111111119111111111',
    keptBy: 388,
    others: [['kabir.ad', 'Showed this to my DP. We rewrote the shot list that night.'], ['ines', 'The white walls do the work a score would do.']],
  },
  vertov: {
    star: [70, -50, 18], title: 'An eye inside the lens', presence: .55, form: 'Scene', context: 'An eye is superimposed on the camera lens. The film keeps showing you the act of filming, until watching becomes the subject.',
    text: 'An eye inside the lens', source: ['Man with a Movie Camera', 'Vertov', '1929', '01:02:14 · 18 s'],
    bw: true,
    frames: [
      'radial-gradient(circle at 50% 50%, #111 14%, #bdbdbd 15%, #bdbdbd 19%, #2b2b2b 21%, #2b2b2b 34%, transparent 36%), linear-gradient(#3a3a3a, #1d1d1d)',
      'repeating-linear-gradient(90deg, #6b6b6b 0 3px, transparent 3px 22px), linear-gradient(transparent 55%, #2a2a2a 56%), linear-gradient(#cfcfcf, #8d8d8d)',
      'radial-gradient(12% 24% at 20% 70%, #222, transparent 70%), radial-gradient(12% 24% at 40% 72%, #2a2a2a, transparent 70%), radial-gradient(12% 24% at 60% 70%, #222, transparent 70%), radial-gradient(12% 24% at 80% 73%, #2a2a2a, transparent 70%), linear-gradient(#dedede, #a9a9a9)',
    ],
    rhythm: '2323232323332323232323232323332323232323232323232332',
  },
  potemkin: {
    star: [21, -64, -14], title: 'The steps that last too long', presence: .65, form: 'Scene', context: 'The Odessa steps. The descent lasts far longer than any real staircase could. A pram rolls loose. The terror is built from cuts, not from the camera.',
    text: 'The steps that last too long', source: ['Battleship Potemkin', 'Eisenstein', '1925', '00:48:20 · 6 min'], residue: 'Stretch time at the worst moment.', kept: true,
    bw: true,
    frames: [
      'repeating-linear-gradient(165deg, #9a968f 0 9px, #5f5b55 9px 18px)',
      'radial-gradient(9% 22% at 30% 40%, #1d1b19, transparent 70%), radial-gradient(9% 22% at 48% 55%, #1d1b19, transparent 70%), radial-gradient(9% 22% at 66% 70%, #1d1b19, transparent 70%), repeating-linear-gradient(165deg, #8f8b84 0 9px, #57534d 9px 18px)',
      'radial-gradient(14% 30% at 55% 58%, #e9e5de, transparent 70%), radial-gradient(5% 10% at 50% 78%, #1a1816, transparent), radial-gradient(5% 10% at 61% 78%, #1a1816, transparent), repeating-linear-gradient(165deg, #847f78 0 9px, #4f4b46 9px 18px)',
    ],
    rhythm: '3434391434343434934343434391343434349434343434343434',
  },
  proust: {
    star: [-68, -8, 10], title: 'And suddenly the memory revealed itself', presence: .32, form: 'Passage', context: 'I raised to my lips a spoonful of the tea in which I had soaked a morsel of the cake.', text: 'And suddenly the memory revealed itself.',
    after: 'The taste was that of the little piece of madeleine which on Sunday mornings at Combray my aunt Léonie used to give me.',
    source: ['Marcel Proust', 'Swann’s Way, tr. Scott Moncrieff', '1913'], residue: 'Memory doesn’t come when called. It comes through the mouth.', kept: true,
  },
  peanut: {
    star: [-34, -32, -18], title: 'Peanuts in a cone of exam paper', presence: .9, form: 'Moment', context: 'The peanut seller’s paper cones were folded from old exam sheets. On mine, in blue ballpoint, someone had explained photosynthesis and scored six out of ten.',
    text: 'Peanuts in a cone of exam paper', source: ['14 Aug, 18:10', 'Dadar local, westbound', 'Monsoon, 27°'], residue: 'A whole stranger’s life in a snack wrapper. Use it.', kept: true,
  },
  monsoon: {
    star: [-55, -64, 14], title: 'First rain on hot stone', presence: .4, form: 'Moment', context: 'First rain on hot stone. The lane smelled of wet dust and cardamom from a single kettle under a sodium lamp. Everyone stopped for a second, even the rickshaws.',
    text: 'First rain on hot stone', source: ['27 Jun, 17:40', 'Chandni Chowk, Old Delhi', 'First rain, 31°'], residue: 'A city pausing together. Rare.', kept: true,
  },
  involuntary: {
    star: [-21, -60, -10], title: 'The past returns through the senses', presence: .6, form: 'Concept', text: 'The past returns through the senses, never when called.', source: ['Involuntary memory', 'after Proust', '1913'],
    diagram: '<svg class="diagram" viewBox="0 0 420 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M20 96h380" opacity=".4"/><path d="M40 96q40-4 80-30t80-50" stroke-dasharray="2 4"/><circle cx="40" cy="96" r="6"/><circle cx="200" cy="16" r="10"/><text class="lab" x="40" y="116" stroke="none" text-anchor="middle" font-family="Familjen Grotesk, Arial" font-size="13">a taste</text><text class="acc" x="218" y="22" stroke="none" font-family="Literata, Georgia" font-size="15" font-style="italic">a whole childhood</text><path d="M280 96q20-30 40 0" opacity=".45"/><text class="lab" x="300" y="116" stroke="none" text-anchor="middle" font-family="Familjen Grotesk, Arial" font-size="13">called on purpose: nothing</text></svg>',
  },
};

// more: where to read more, for the thoughts with an outside source, as the live app's Read more (it asks its server: js/server.js).
// The thoughts that are someone's own moments, overheard lines and scenes have none.
const MORE = {
  woolf: 'Mrs_Dalloway', stance: 'Free_indirect_speech', whitman: 'Song_of_Myself', dickinson: 'Emily_Dickinson', estrange: 'Defamiliarization',
  chekhov: 'Chekhov%27s_gun', kuleshov: 'Kuleshov_effect', joan: 'The_Passion_of_Joan_of_Arc', vertov: 'Man_with_a_Movie_Camera',
  potemkin: 'Battleship_Potemkin', proust: 'Swann%27s_Way', involuntary: 'Involuntary_memory',
};
for (const [id, page] of Object.entries(MORE)) traces[id].more = `https://en.wikipedia.org/wiki/${page}`;

// created: when each was kept, for Cosmos' Created when. Made up for the prototype, as keptBy is: days ago, spread over a year and
// a half so that each choice finds some. Your own thoughts have the real moment (js/keep.js), and the server's say theirs.
const DAYS_AGO = {
  woolf: 2, joan: 3, stance: 5, scan: 12, chemist: 20, peanut: 25, pheras: 40, whitman: 75, potemkin: 90, overheard: 110,
  dickinson: 150, involuntary: 160, estrange: 200, chekhov: 260, kuleshov: 300, monsoon: 340, vertov: 420, proust: 500,
};
for (const [id, days] of Object.entries(DAYS_AGO)) traces[id].created = Date.now() - days * 86400000;

export const starColor = ({ star: [x, y] }) => (y > 0 ? (x < 0 ? '#ff6fb8' : '#2bd9bd') : (x < 0 ? '#cf7dff' : '#ffb454'));

/** The four corners of Cosmos, named as the old build named its regions; `at` is where the name sits: past the stars,
    and far enough out that Cosmos's hint fits between the two lower ones. */
export const corners = [
  { name: 'Watching yourself live', at: [-70, 84, 0] },
  { name: 'Telling it slant', at: [70, 84, 0] },
  { name: 'Memory through the senses', at: [-70, -84, 0] },
  { name: 'Faces and cuts', at: [70, -84, 0] },
];
export const cornerOf = ({ star: [x, y] }) => corners[(y > 0 ? 0 : 2) + (x < 0 ? 0 : 1)];

export const start = 'woolf'; // with the server there is no sample to start from: see latestKeepId in js/server.js

// Two loops run through every thought. Each line gives a thought and why it is connected to the one after it;
// the last is connected to the first. A pair of thoughts may be next to each other in only one of the loops.
// Where the old build had a reason for the same two thoughts, it is used word for word.
const across = [ // Kin is the one before, Stranger the one after
  ['scan', 'Both watch the traffic while feeling how dangerous one ordinary day can be.'],
  ['woolf', 'A leap: one overheard line, set against a whole day of listening in.'],
  ['chemist', 'Both: a whole character in one line of dialogue.'],
  ['overheard', 'A leap: a self performed for a friend, and a camera performing its own looking.'],
  ['vertov', 'Both: silent films about the act of looking.'],
  ['joan', 'Both: silent cinema built on faces and cuts.'],
  ['potemkin', 'Both: the cut makes the meaning.'],
  ['kuleshov', 'Both: meaning made by how something is framed.'],
  ['estrange', 'Both: ways the mind sees something again.'],
  ['involuntary', 'Both: the senses bringing back what no one called for.'],
  ['monsoon', 'Both: the senses holding a whole street.'],
  ['peanut', 'Both: a sense opens a whole life.'],
  ['proust', 'A leap: memory that won’t come when called, and truth that has to come at an angle.'],
  ['dickinson', 'Both: a rule of craft in one sentence.'],
  ['chekhov', 'A leap: noticing now what will matter later.'],
  ['pheras', 'Being two people at a wedding, and a poet happy to be many.'],
  ['whitman', 'Both: one person holding two positions at once.'],
  ['stance', 'A leap from watching yourself live to a day too loud to watch.'],
];
const down = [ // Deeper is the one before, Closer the one after
  ['stance', 'This names what the passage does: she is inside the day and outside it, looking on.'],
  ['woolf', 'An example: in the middle of the moment, and already outside it.'],
  ['pheras', 'Already remembering it while it happened; later, it comes back on its own.'],
  ['involuntary', 'An instance: a madeleine dipped in tea.'],
  ['proust', 'An instance: first rain on hot stone.'],
  ['monsoon', 'An instance: a road that felt loud with relief.'],
  ['scan', 'After news like that, the most ordinary street looks strange, and is seen again.'],
  ['estrange', 'An instance: a camera made strange by showing itself.'],
  ['vertov', 'Further up: the cut, not the camera, decides what a face means.'],
  ['kuleshov', 'An instance: a film told only in faces.'],
  ['joan', 'The opposite of slant: everything shown, point blank.'],
  ['dickinson', 'An instance: an answer that tells the truth slant.'],
  ['chemist', 'A pause at a counter and a staircase that won’t end: both stretch the worst moment.'],
  ['potemkin', 'Both are about timing: stretch the moment, and fire what was hung.'],
  ['chekhov', 'An instance: a detail kept now that will pay off later.'],
  ['peanut', 'A stranger’s whole life in a wrapper, and a self large enough to hold everyone.'],
  ['whitman', 'An instance: a self made of positions, performed for a friend.'],
  ['overheard', 'Performing a self while living it: the stance, given a name.'],
];

const loops = { kin: ['across', -1], stranger: ['across', 1], deeper: ['down', -1], closer: ['down', 1] };
let map = { across, down };

/** The thought next to `id` in a direction, and why the two are connected. Going back always undoes a drift. */
export function neighbour(id, dir) {
  const { n, r } = traces[id] ?? {};
  if (n) return { id: n[dir] ?? null, why: r?.[dir] ?? '' }; // a thought from the server says where it leads (js/server.js)
  const [name, way] = loops[dir];
  const loop = map[name];
  const i = loop.findIndex(([each]) => each === id);
  const j = (i + way + loop.length) % loop.length;
  return { id: loop[j][0], why: loop[way > 0 ? i : j][1] };
}

/** Cosmos shows the thoughts a little further out, and nudges apart any two closer than `room`, each staying in its own corner
    (and so its colour) and clear of the corner names. Takes and gives [x, y, z]s; the same ones give the same places. */
export function spreadOut(points, room = 30) {
  const at = points.map(([x, y, z]) => [x * 1.25, y * 1.12, z]);
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        const dx = at[j][0] - at[i][0];
        const dy = at[j][1] - at[i][1];
        const d = Math.hypot(dx, dy);
        if (d >= room) continue;
        const [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [Math.cos(i + j), Math.sin(i + j)]; // two in one spot go apart a set way
        const push = (room - d) / 2;
        at[i][0] -= ux * push;
        at[i][1] -= uy * push;
        at[j][0] += ux * push;
        at[j][1] += uy * push;
        moved = true;
      }
    }
    at.forEach((p, k) => { // back inside its own corner, and short of the names (at ±70, ±84)
      const [sx, sy] = [Math.sign(points[k][0]) || 1, Math.sign(points[k][1]) || 1];
      p[0] = sx * Math.min(90, Math.max(6, sx * p[0]));
      p[1] = sy * Math.min(68, Math.max(6, sy * p[1])); // the names sit at 84: room for a title under a star
    });
    if (!moved) break;
  }
  return at;
}

/** With How far turned down, a Stranger that stays close: another thought from the same corner of Cosmos, or null.
    `skip` are the thoughts already on screen; the same `turn` always gives the same one, so pointing and going agree. */
export function nearStranger(id, skip, turn) {
  const corner = cornerOf(traces[id]);
  const near = Object.keys(traces).filter((other) => !skip.includes(other) && cornerOf(traces[other]) === corner);
  return near.length ? { id: near[turn % near.length], why: `A short step, inside “${corner.name}”` } : null; // the old build's words
}

/** Refreshing a direction: its `turn`th other choice after the map's own, ranked by what the direction means, with an honest
    reason. The thought itself and the four around it are left out; past the last choice it comes back round to the map's own. */
export function another(id, dir, turn) {
  const me = traces[id];
  const own = neighbour(id, dir);
  const around = new Set([id, ...Object.keys(loops).map((way) => neighbour(id, way).id)]);
  const near = (t) => (cornerOf(t) === cornerOf(me) ? 1 : 0);
  const score = {
    kin: (t) => likeness(me, t) + near(t), // the most alike
    stranger: (t) => -likeness(me, t) - near(t), // the least alike, from another corner
    deeper: (t) => likeness(me, t) + (t.form === 'Concept' ? 3 : t.form === 'Passage' ? 1.5 : 0), // an idea underneath
    closer: (t) => likeness(me, t) + (['Moment', 'Scene', 'Dialogue'].includes(t.form) ? 3 : 0), // something particular
  }[dir];
  const ranked = Object.keys(traces).filter((other) => !around.has(other)).sort((a, b) => score(traces[b]) - score(traces[a]) || a.localeCompare(b));
  const pick = turn % (ranked.length + 1);
  return pick ? { id: ranked[pick - 1], why: reason(me, traces[ranked[pick - 1]], dir) } : own;
}

/* ── Thoughts of your own: where a new one belongs ── */

export const FORMS = ['Passage', 'Scene', 'Dialogue', 'Moment', 'Concept'];

/** A first guess at what a piece of writing is, from how it is written. */
export function formOf(text) {
  const words = text.trim().split(/\s+/).length;
  if (/^\s*(int|ext)[.\s/]/i.test(text) || /\b\d{1,2}:\d{2}:\d{2}\b/.test(text)) return 'Scene'; // a slug line, a film timestamp
  if (/^\s*["“‘].+["”’][.!?]?\s*$/s.test(text) || /^[\p{Lu}][\p{L} .’']{0,24}:\s/mu.test(text)) return 'Dialogue';
  if (/\b(I|me|my|mine|myself)\b/.test(text)) return 'Moment';
  if (words >= 19) return 'Passage'; // the design's own line between a passage and something shorter
  if (/\p{L}['’](re|ve|ll|t|d|m)\b/u.test(text)) return 'Dialogue'; // people talk in contractions
  return 'Concept';
}

const COMMON = new Set(`about above after again against all also always and another any anyone are because been before being below between both but
  came can come could did does doing done down during each even ever every few for from further get going gone had has have having her here hers
  herself him himself his how into its itself just know less like made make many may mean might more most much must myself need never next none nor
  not nothing now off once one only onto other our ours out over own said same say says she should since some someone something still such than that
  the their theirs them themselves then there these they thing things this those through too two under until upon use very want was way well were
  what when where which while who whom whose why will with without would yet you your yours yourself`.split(/\s+/));

/** The words that carry a thought, each with a rough stem so that "waving" meets "waves". */
function wordsOf({ text, residue = '' }) {
  const found = new Map();
  for (const word of `${text} ${residue}`.toLowerCase().match(/\p{L}+/gu) ?? []) {
    if (word.length > 2 && !COMMON.has(word)) found.set(word.replace(/(ing|ed|es|s|e)$/, ''), word);
  }
  return found;
}

function shared(a, b) {
  const theirs = wordsOf(b);
  return [...wordsOf(a)].filter(([stem]) => theirs.has(stem)).map(([, word]) => word);
}

const likeness = (a, b) => shared(a, b).length + (a.form === b.form ? 0.5 : 0);

/** One honest sentence for why two thoughts are next to each other. */
function reason(mine, other, dir) {
  const [one, two] = shared(mine, other);
  if (two) return `Both hold “${one}” and “${two}”.`;
  if (one) return `Both come back to “${one}”.`;
  if (dir === 'stranger') return 'Nothing in common yet, which is what a stranger is for.';
  if (mine.form === other.form) return `Both are ${mine.form.toLowerCase()}s.`;
  return {
    deeper: 'An idea that may be sitting underneath it.',
    closer: 'Something particular to hold it up against.',
    kin: 'No words in common, so this is only a first guess.',
  }[dir];
}

/** The best place in a loop to slip a thought in, as [the one before, the one after]. */
function gap(loop, score, taken = []) {
  let best = null;
  loop.forEach(([before], i) => {
    const after = loop[(i + 1) % loop.length][0];
    if (taken.includes(before) || taken.includes(after)) return;
    const worth = score(traces[before], traces[after]);
    if (!best || worth > best.worth) best = { i, before, after, worth };
  });
  return best;
}

/** A clear spot for a star, as near as possible to its kin, so that like thoughts share a corner of Cosmos. */
function spot([x, y]) {
  const others = Object.values(traces).map(({ star }) => star);
  for (let room = 27; ; room *= 0.92) {
    for (let i = 1; i < 260; i++) { // a spiral out from the kin
      const at = [x + Math.cos(i * 2.4) * 9 * Math.sqrt(i), y + Math.sin(i * 2.4) * 9 * Math.sqrt(i)].map(Math.round);
      const inside = Math.abs(at[0]) <= 72 && Math.abs(at[1]) <= 68 && Math.abs(at[0]) >= 6 && Math.abs(at[1]) >= 6;
      const sameCorner = at[0] * x > 0 && at[1] * y > 0; // until that corner is packed
      if (inside && (sameCorner || room < 15) && others.every((other) => Math.hypot(other[0] - at[0], other[1] - at[1]) >= room)) return [...at, i % 2 ? 14 : -14];
    }
  }
}

/** Build the map again from the thoughts above and these, oldest first: each { id, text, form, residue, source }. */
export function arrange(mine) {
  for (const id of Object.keys(traces)) if (traces[id].mine) delete traces[id];
  map = { across: [...across], down: [...down] };
  for (const { id, ...thought } of mine) {
    // Kin is the most alike and Stranger the least; Deeper is an idea beneath it and Closer something particular.
    const side = gap(map.across, (kin, stranger) => likeness(thought, kin) - likeness(thought, stranger));
    const depth = gap(map.down, (deeper, closer) => likeness(thought, deeper) + (deeper.form === 'Concept' ? 1.5 : 0)
      + likeness(thought, closer) * 0.5 + (closer.form === 'Concept' ? 0 : 0.5), [side.before, side.after]);
    const star = spot(traces[side.before].star);
    for (const [loop, { i, before, after }, first, second] of [[map.across, side, 'kin', 'stranger'], [map.down, depth, 'deeper', 'closer']]) {
      loop[i] = [before, reason(thought, traces[before], first)];
      loop.splice(i + 1, 0, [id, reason(thought, traces[after], second)]);
    }
    traces[id] = { ...thought, star, mine: true };
  }
}
