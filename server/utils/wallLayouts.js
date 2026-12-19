import { PANEL_OF, SIZES, SPLIT_SIZES } from './sizes.js';

const GAP = 2; // inches between posters
const SPLIT_GAP = 0.5; // between the panels of a split set

/** Width and height in inches of what hangs in a spot. A split set is three upright panels side by side. */
export function spotSize(size) {
  if (SPLIT_SIZES.includes(size)) {
    const panel = SIZES[PANEL_OF[size]];
    return { w: panel.w * 3 + SPLIT_GAP * 2, h: panel.h };
  }
  return { w: SIZES[size].w, h: SIZES[size].h };
}

/**
 * Places posters from a plan, centred on 0,0. A plan is rows from top to bottom; a row is columns from left to right;
 * a column is posters stacked from top to bottom. Everything is centred in its row and column, with 2 in between.
 * Returns spots numbered from the top left: [{ n, x, y, size }], x and y the centre of each, in inches.
 */
export function placeSpots(plan) {
  const rows = plan.map((columns) => {
    const cols = columns.map((stack) => {
      const sizes = stack.map(spotSize);
      return { stack, sizes, w: Math.max(...sizes.map((s) => s.w)), h: sizes.reduce((sum, s) => sum + s.h, 0) + GAP * (stack.length - 1) };
    });
    return { cols, w: cols.reduce((sum, c) => sum + c.w, 0) + GAP * (cols.length - 1), h: Math.max(...cols.map((c) => c.h)) };
  });
  const height = rows.reduce((sum, r) => sum + r.h, 0) + GAP * (rows.length - 1);
  const spots = [];
  let top = -height / 2;
  for (const row of rows) {
    let left = -row.w / 2;
    for (const col of row.cols) {
      let y = top + (row.h - col.h) / 2;
      col.stack.forEach((size, i) => {
        const s = col.sizes[i];
        spots.push({ x: left + col.w / 2, y: y + s.h / 2, size });
        y += s.h + GAP;
      });
      left += col.w + GAP;
    }
    top += row.h + GAP;
  }
  const round = (n) => Math.round(n * 100) / 100;
  return spots
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map((s, i) => ({ n: i + 1, x: round(s.x), y: round(s.y), size: s.size }));
}

const c = (...sizes) => sizes; // one column
const A5 = 'a5';
const A4 = 'a4';
const A3 = 'a3';

/** The walls the shop starts with. Symmetric: A3 in the middle, A4 around it, A5 at the edges. */
export const STARTING_LAYOUTS = [
  ['Headboard', [[c(A5), c(A4), c(A3), c(A4), c(A5)]]],
  ['Desk', [[c(A5, A5), c(A3), c(A5, A5)]]],
  ['Living room', [[c(A5, A5), c(A4, A4), c(A3), c(A4, A4), c(A5, A5)]]],
  ['Bedside', [[c(A5, A5), c(A4), c(A3), c(A4), c(A5, A5)]]],
  ['Music corner', [[c(A5, A5), c(A5, A5), c('13x19'), c(A5, A5), c(A5, A5)]]],
  ['Dorm', [[c(A5, A5), c(A5, A5), c(A4, A4), c(A5, A5), c(A5, A5)]]],
  ['Bedroom', [[c(A5, A5), c(A4, A4), c(A5, A5), c(A3), c(A5, A5), c(A4, A4), c(A5, A5)]]],
  ['Setup', [[c(A5, A5), c(A4, A4), c(A5, A5), c(A4, A4), c(A5, A5), c(A4, A4), c(A5, A5)]]],
  ['Family room', [[c(A5, A5), c(A4, A4), c(A5, A5), c(A4, A4), c(A3), c(A4, A4), c(A5, A5), c(A4, A4), c(A5, A5)]]],
  ['Study', [[c(A5, A5, A5), c(A4, A4), c(A5, A5, A5), c(A4, A4), c(A5, A5, A5), c(A4, A4), c(A5, A5, A5)]]],
  ['Hostel', [[c(A5, A5), c(A5, A5), c(A4, A4), c(A5, A5), c(A4, A4), c(A5, A5), c(A4, A4), c(A5, A5), c(A5, A5)]]],
  ['Statement wall', [[c(A5, A5, A5), c(A4, A4), c(A5, A5, A5), c(A4, A4), c(A5, A3, A5), c(A4, A4), c(A5, A5, A5), c(A4, A4), c(A5, A5, A5)]]],
  ['Split centre', [[c(A5), c(A5), c(A5), c(A5), c(A5)], [c(A4, A4), c('split-a3'), c(A4, A4)], [c(A5), c(A5), c(A5), c(A5), c(A5)]]],
].map(([name, plan], order) => ({ name, order, room: 'desk', slots: placeSpots(plan) }));

/** The two room photos the shop starts with (client/public/mockups). Spots found with client/src/utils/detectFrames.js. */
export const STARTING_MOCKUPS = [
  {
    name: 'Living room',
    kind: 'single',
    order: 0,
    image: { url: '/mockups/living-room-single.jpg', public_id: '', width: 1152, height: 1366 },
    slots: [{ n: 1, x: 29.34, y: 7.83, w: 41.41, h: 45.9, size: 'a3' }],
  },
  {
    name: 'Sofa wall',
    kind: 'collection',
    order: 0,
    image: { url: '/mockups/sofa-wall-12.jpg', public_id: '', width: 1536, height: 1024 },
    slots: [
      [32.36, 3.03, 6.84, 15.43, A5], [40.43, 3.03, 6.71, 15.43, A5], [48.37, 3.03, 6.77, 15.43, A5], [56.38, 3.03, 6.77, 15.43, A5], [64.45, 3.03, 6.84, 15.43, A5],
      [18.68, 19.53, 9.44, 18.85, A4], [30.01, 20.7, 14.06, 36.04, A3], [44.86, 20.7, 14.13, 36.04, A3], [59.77, 20.7, 14.19, 36.04, A3], [75.72, 19.63, 9.24, 18.85, A4],
      [18.75, 40.53, 9.38, 18.65, A4], [75.72, 40.63, 9.24, 18.65, A4],
    ].map(([x, y, w, h, size], i) => ({ n: i + 1, x, y, w, h, size })),
  },
];
