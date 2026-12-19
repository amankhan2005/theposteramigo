import avif768 from '../assets/mockups/wall-desk-768.avif';
import avif1536 from '../assets/mockups/wall-desk-1536.avif';
import webp768 from '../assets/mockups/wall-desk-768.webp';
import webp1536 from '../assets/mockups/wall-desk-1536.webp';
import { isSplit, panelOf, SIZES } from './mockup';

/**
 * The true-size wall: the photo src/assets/mockups/wall-desk.png, a desk with a monitor about 31 in wide.
 * Everything that hangs on it is placed in inches from the middle of the top edge of the monitor, so a poster,
 * a set or a whole wall always shows at its real size next to the monitor.
 *
 * To use another photo: put it in src/assets/mockups, run "npm run images", and measure in it, in pixels:
 * the monitor's left and right edges and its top edge. Inches per pixel = monitor width in inches / its width in pixels.
 */
const MONITOR_PX = { left: 579, right: 956, top: 487 };
export const MONITOR_WIDTH_IN = 31;
const PPI = (MONITOR_PX.right - MONITOR_PX.left) / MONITOR_WIDTH_IN; // pixels of the photo per inch
const ORIGIN = { x: (MONITOR_PX.left + MONITOR_PX.right) / 2, y: MONITOR_PX.top };
const inchesAt = (px, origin) => (px - origin) / PPI;

export const ROOM = {
  photo: {
    width: 1536,
    height: 1024,
    small: { avif: avif768, webp: webp768, width: 768 },
    large: { avif: avif1536, webp: webp1536, width: 1536 },
    // The photo's edges in inches from the top middle of the monitor
    box: { left: inchesAt(0, ORIGIN.x), top: inchesAt(0, ORIGIN.y), w: 1536 / PPI, h: 1024 / PPI },
    wall: '#E0D0C7', // the wall colour at the top edge, for space above the photo when a big wall needs it
  },
  monitor: { w: MONITOR_WIDTH_IN },
  deskTop: inchesAt(730, ORIGIN.y), // the top of the desk, in inches below the top of the monitor
  floor: inchesAt(985, ORIGIN.y),
  aboveMonitorIn: 6, // a wall of posters hangs this far above the top of the monitor
};
export const SPLIT_GAP_IN = 0.5;
export const BORDER_IN = 0.2;

/** Width and height in inches of what hangs in a spot. A split set is three upright panels side by side. */
export function spotSize(size) {
  if (isSplit(size)) {
    const panel = SIZES[panelOf(size)];
    return { w: panel.w * 3 + SPLIT_GAP_IN * 2, h: panel.h, panels: 3, panel };
  }
  return { w: SIZES[size].w, h: SIZES[size].h, panels: 1, panel: SIZES[size] };
}

/** The outer edges of a set of spots placed by their centres: { left, right, top, bottom, w, h } in inches. */
export function boundsOf(spots) {
  if (!spots.length) return { left: 0, right: 0, top: 0, bottom: 0, w: 0, h: 0 };
  const boxes = spots.map((s) => ({ ...spotSize(s.size), ...s, ...(s.w && { w: s.w, h: s.h }) }));
  const left = Math.min(...boxes.map((b) => b.x - b.w / 2));
  const right = Math.max(...boxes.map((b) => b.x + b.w / 2));
  const top = Math.min(...boxes.map((b) => b.y - b.h / 2));
  const bottom = Math.max(...boxes.map((b) => b.y + b.h / 2));
  return { left, right, top, bottom, w: right - left, h: bottom - top };
}

/** "≈ 4.9 × 3.2 ft (150 × 98 cm)" */
export function realSize({ w, h }) {
  const ft = (n) => (n / 12).toFixed(1);
  return `≈ ${ft(w)} × ${ft(h)} ft (${Math.round(w * 2.54)} × ${Math.round(h * 2.54)} cm)`;
}

/** 17″, 23.8″ */
export const inchLabel = (n) => `${Number.isInteger(Math.round(n * 10) / 10) ? Math.round(n) : (Math.round(n * 10) / 10).toFixed(1)}″`;
