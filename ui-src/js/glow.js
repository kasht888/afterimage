// Light drawn in characters, as this build draws its glows: denser characters where it is brighter.
export const RAMP = ' .·:-=+';
export const REACH = 40; // px a glow around a box reaches past its edge

/** A soft glow around a `width` × `height` box: densest at its edge, thinning out, nothing over the box itself.
    Gives the characters and the size they fill, which starts REACH outside the box's top left corner. */
export function edgeGlow(width, height) {
  const cols = Math.round((width + REACH * 2) / 4.8); // an 8px monospace character is about 4.8px wide
  const rows = Math.round((height + REACH * 2) / 8);
  let text = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * 4.8 - REACH; // from the box's corner
      const y = (r + 0.5) * 8 - REACH;
      const d = Math.hypot(Math.max(0, -x, x - width), Math.max(0, -y, y - height)); // how far outside it
      const light = d ? 0.55 * Math.exp(-d / 16) * (1 - Math.min(d / REACH, 1)) : 0; // soft: never more than the lightest few characters
      text += RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor(light * RAMP.length + Math.random() - 0.5)))];
    }
    text += '\n';
  }
  return { text, width: cols * 4.8, height: rows * 8 };
}
