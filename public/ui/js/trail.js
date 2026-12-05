// The trail: every thought you have passed through, mapped like a constellation.

const HEIGHT = 88;
const EDGE = 40; // room for the first and last stars to glow
const GAP = 8; // lines stop this short of a star, as they do on star charts
const noise = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

/** Where each star goes: always onwards, but jagged. Deeper is always high and Closer always low; the other moves
    swing to the side the last star wasn't on. */
export function layout(steps) {
  let side = 0; // -1 high, 1 low
  let x = EDGE;
  return steps.map(({ way }, i) => {
    side = { deeper: -1, closer: 1 }[way] ?? (i === 0 ? 0 : side < 0 ? 1 : -1);
    if (i) x += 26 + 22 * noise(i);
    return { x, y: HEIGHT / 2 + side * (7 + 17 * noise(i + 0.5)) };
  });
}

/** `root` holds a .sky with a list in it. `pick(step)` is called when a star is chosen, `point(step or null)` on hover. */
export function createTrail(root, { pick, point }) {
  const sky = root.querySelector('.sky');
  const list = root.querySelector('ol');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const items = new Map(); // step → its <li>

  function item(step, i) {
    const li = document.createElement('li');
    const star = li.appendChild(document.createElement('button'));
    star.ariaLabel = step.text;
    li.style.setProperty('--star-color', step.color);
    li.style.setProperty('--size', 0.8 + 0.45 * noise(i + 0.25)); // no two stars are equally bright
    star.addEventListener('click', () => pick(step));
    star.addEventListener('focus', () => { if (star.matches(':focus-visible')) star.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    for (const type of ['pointerenter', 'focus']) star.addEventListener(type, () => point(step));
    for (const type of ['pointerleave', 'blur']) star.addEventListener(type, () => point(null));
    items.set(step, li);
    return li;
  }

  /** Show these steps, each { id, way, color, text }. Keep the same objects between calls: only new ones are drawn in. */
  function show(steps) {
    root.classList.toggle('begun', steps.length > 1);
    const places = layout(steps);
    for (const [step, li] of items) {
      if (steps.includes(step)) continue;
      li.remove();
      items.delete(step);
    }
    steps.forEach((step, i) => {
      const at = places[i];
      const li = items.get(step) ?? list.appendChild(item(step, i));
      li.style.transform = `translate(${at.x}px, ${at.y}px)`;
      li.firstChild.ariaCurrent = i === steps.length - 1 ? 'step' : null;
      const from = places[i - 1];
      if (from) { // the line back to the star before
        li.style.setProperty('--length', `${Math.hypot(from.x - at.x, from.y - at.y) - GAP * 2}px`);
        li.style.setProperty('--angle', `${Math.atan2(from.y - at.y, from.x - at.x)}rad`);
      }
    });
    sky.style.width = list.style.width = `${places.at(-1).x + EDGE}px`; // the sky stops growing at its max-width, and scrolls
    sky.scrollTo({ left: list.offsetWidth, behavior: still.matches ? 'auto' : 'smooth' }); // to where you are
  }

  // Fade whichever end has more beyond it.
  function fade() {
    sky.classList.toggle('earlier', sky.scrollLeft > 1);
    sky.classList.toggle('later', sky.scrollLeft < sky.scrollWidth - sky.clientWidth - 1);
  }
  sky.addEventListener('scroll', fade);
  new ResizeObserver(fade).observe(sky);

  const overflows = () => sky.scrollWidth > sky.clientWidth + 1;

  sky.addEventListener('wheel', (event) => {
    if (!overflows()) return;
    event.preventDefault();
    event.stopPropagation(); // the wheel moves the trail here, not the camera
    // Follow whichever way the hand is mostly going: added together, a slightly diagonal swipe cancels itself out.
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    sky.scrollLeft += (sideways ? event.deltaX : event.deltaY) * (event.deltaMode === 1 ? 16 : 1);
  }, { passive: false });

  // Dragging with a mouse. Touch screens scroll it by themselves.
  let grip = null; // where the drag began
  let dragged = false;
  sky.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (event.pointerType !== 'touch' && event.button === 0 && overflows()) grip = { x: event.clientX, left: sky.scrollLeft };
  });
  sky.addEventListener('pointermove', (event) => {
    if (!grip) return;
    const moved = event.clientX - grip.x;
    if (!dragged && Math.abs(moved) < 4) return; // still just a click
    if (!dragged) sky.setPointerCapture(event.pointerId);
    dragged = true;
    sky.classList.add('held');
    sky.scrollLeft = grip.left - moved;
  });
  for (const type of ['pointerup', 'pointercancel']) sky.addEventListener(type, () => { grip = null; sky.classList.remove('held'); });
  sky.addEventListener('click', (event) => { if (dragged) event.stopPropagation(); }, true); // letting go over a star isn't choosing it

  return { show };
}
