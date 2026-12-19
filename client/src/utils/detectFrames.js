/**
 * Finds the empty frames in a room photo: dark borders around a light inside. Used by Admin > Mockups to place
 * the spots, which can then be moved and resized by hand. Works on raw RGBA pixels, so the browser (canvas) and
 * Node (sharp) both can run it.
 *   1. Mark the dark pixels and group the ones that touch.
 *   2. Keep the groups shaped like a frame: a ring (mostly empty inside its box), with a light inside.
 *   3. The spot is the light area inside the ring, found by walking out from its centre until the ring starts.
 * Returns spots in percent of the photo: [{ x, y, w, h }], top to bottom, then left to right.
 */
export function detectFrames({ data, width, height }, { dark = 75, light = 165 } = {}) {
  const lum = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const label = new Int32Array(width * height).fill(-1);
  const groups = [];
  const stack = [];
  for (let start = 0; start < lum.length; start++) {
    if (lum[start] >= dark || label[start] !== -1) continue;
    const g = { id: groups.length, count: 0, x0: width, y0: height, x1: 0, y1: 0 };
    label[start] = g.id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % width;
      const y = (p - x) / width;
      g.count++;
      if (x < g.x0) g.x0 = x;
      if (x > g.x1) g.x1 = x;
      if (y < g.y0) g.y0 = y;
      if (y > g.y1) g.y1 = y;
      for (const q of [x > 0 && p - 1, x < width - 1 && p + 1, y > 0 && p - width, y < height - 1 && p + width]) {
        if (q !== false && label[q] === -1 && lum[q] < dark) {
          label[q] = g.id;
          stack.push(q);
        }
      }
    }
    groups.push(g);
  }

  const spots = [];
  const seen = new Uint8Array(width * height);
  for (const g of groups) {
    const bw = g.x1 - g.x0 + 1;
    const bh = g.y1 - g.y0 + 1;
    if (bw * bh < width * height * 0.002 || bw < 12 || bh < 12) continue; // too small to be a frame
    if (g.count / (bw * bh) > 0.45) continue; // a solid shape (a sofa, a screen), not a ring
    // Every closed area inside the ring is the inside of one frame. Frames that touch share a ring, so there can be
    // several. Text printed inside belongs to other groups, so it does not cut the area up.
    for (let y = g.y0; y <= g.y1; y++) {
      for (let x = g.x0; x <= g.x1; x++) {
        const start = y * width + x;
        if (seen[start] || label[start] === g.id) continue;
        let closed = true;
        let count = 0;
        let sum = 0;
        let ax0 = x;
        let ax1 = x;
        let ay0 = y;
        let ay1 = y;
        seen[start] = 1;
        stack.push(start);
        while (stack.length) {
          const p = stack.pop();
          const px = p % width;
          const py = (p - px) / width;
          count++;
          sum += lum[p];
          if (px < ax0) ax0 = px;
          if (px > ax1) ax1 = px;
          if (py < ay0) ay0 = py;
          if (py > ay1) ay1 = py;
          if (px === g.x0 || px === g.x1 || py === g.y0 || py === g.y1) closed = false; // it reaches out of the ring
          for (const q of [px > g.x0 && p - 1, px < g.x1 && p + 1, py > g.y0 && p - width, py < g.y1 && p + width]) {
            if (q !== false && !seen[q] && label[q] !== g.id) {
              seen[q] = 1;
              stack.push(q);
            }
          }
        }
        const w = ax1 - ax0 + 1;
        const h = ay1 - ay0 + 1;
        if (!closed || w * h < bw * bh * 0.04 || w < 8 || h < 8) continue; // outside, or a hole in a letter
        if (count / (w * h) < 0.8 || sum / count < light) continue; // not a light rectangle
        const ratio = w / h;
        if (ratio < 0.4 || ratio > 3.5 || (ratio > 1.6 && ratio < 2)) continue; // posters are upright, splits about 2.1 to 3 wide
        spots.push({ x: (ax0 / width) * 100, y: (ay0 / height) * 100, w: (w / width) * 100, h: (h / height) * 100 });
      }
    }
  }
  const round = (n) => Math.round(n * 100) / 100;
  return spots
    .sort((a, b) => (Math.abs(a.y - b.y) < 4 ? a.x - b.x : a.y - b.y))
    .map((s) => ({ x: round(s.x), y: round(s.y), w: round(s.w), h: round(s.h) }));
}

/** A size for each spot from its real proportions: the biggest spots are A3, then A4, the smallest A5. */
export function guessSizes(spots) {
  if (!spots.length) return [];
  const areas = spots.map((s) => s.w * s.h);
  const big = Math.max(...areas);
  return spots.map((s, i) => {
    const share = areas[i] / big;
    const wide = s.w / s.h > 1.5; // a wide spot holds a 3-panel split
    if (wide) return share > 0.8 ? 'split-a3' : 'split';
    return share > 0.7 ? 'a3' : share > 0.28 ? 'a4' : 'a5';
  });
}
