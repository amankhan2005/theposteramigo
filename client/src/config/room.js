import { isSplit, panelOf, SIZES } from './mockup';

/**
 * The true-size wall: a desk with a 34-inch curved ultrawide monitor (about 31 in wide). Everything that hangs
 * on it is placed in inches from the middle of the space above the monitor, so a poster, a set or a whole wall
 * always shows at its real size next to the monitor.
 *
 * The room is drawn (components/room/RoomArt.jsx). To use a photo instead, put it in src/assets/mockups,
 * set photo to its import, and fill in where the monitor is in it, in pixels:
 *   photo: { src, width, height, monitor: { left, right, top } }
 * The monitor's width in pixels divided by MONITOR_WIDTH_IN gives the pixels per inch of the photo.
 */
export const ROOM = {
  photo: null,
  monitor: { w: 31, h: 13.4, standH: 6.6 }, // inches. Desk top = monitor top + h + standH
  aboveMonitorIn: 6, // the lowest poster hangs this far above the top of the monitor
};
export const MONITOR_WIDTH_IN = ROOM.monitor.w;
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
