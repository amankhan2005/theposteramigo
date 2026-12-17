import { isSplit, printSize, SIZE_KEYS, SIZES } from '../config/mockup';

export const MAX_ZOOM = 4;
export const START_VIEW = { zoom: 1, cx: 0.5, cy: 0.5, rotate: 0 };

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const shape = (size, landscape) => {
  const p = printSize({ size, landscape });
  return { w: p.w * p.panels, h: p.h };
};

/** The photo's width and height once it is turned. */
export const turned = ({ width, height }, rotate) => (rotate % 180 ? { w: height, h: width } : { w: width, h: height });

/** One sheet turns to match the photo. A split poster is always three upright sheets. */
export const isLandscape = (photo, view, size) => {
  const { w, h } = turned(photo, view.rotate);
  return !isSplit(size) && w > h;
};

/**
 * The part of the photo that gets printed, always exactly the shape (width / height) of the paper.
 * x, y, w and h are shares (0 to 1) of the turned photo. The server stores this with the order.
 */
export function cropTo(photo, view, ratio) {
  const { w: W, h: H } = turned(photo, view.rotate);
  const widest = Math.min(W, H * ratio);
  const w = widest / W / view.zoom;
  const h = widest / ratio / H / view.zoom;
  const round = (n) => Math.round(n * 1e5) / 1e5;
  return {
    x: round(clamp(view.cx - w / 2, 0, 1 - w)), y: round(clamp(view.cy - h / 2, 0, 1 - h)), w: round(w), h: round(h),
    rotate: view.rotate, photoW: photo.width, photoH: photo.height,
  };
}

const ratioOf = (photo, view, size) => {
  const paper = shape(size, isLandscape(photo, view, size));
  return paper.w / paper.h;
};
export const cropOf = (photo, view, size) => cropTo(photo, view, ratioOf(photo, view, size));
export const tidy = (photo, view, size) => tidyTo(photo, view, ratioOf(photo, view, size));

/** Keep the zoom in range and the centre where the paper stays covered, so dragging past an edge is not "remembered". */
export function tidyTo(photo, view, ratio) {
  const next = { ...view, zoom: clamp(view.zoom, 1, MAX_ZOOM) };
  const c = cropTo(photo, next, ratio);
  return { ...next, cx: clamp(next.cx, c.w / 2, 1 - c.w / 2), cy: clamp(next.cy, c.h / 2, 1 - c.h / 2) };
}

const LEVELS = [[220, 'Excellent'], [150, 'Good'], [100, 'Fair'], [0, 'Low']];

function dpiOf(photo, view, size) {
  const crop = cropOf(photo, view, size);
  return Math.round((crop.w * turned(photo, view.rotate).w) / shape(size, isLandscape(photo, view, size)).w);
}

/** How sharp the print will be, in dots per inch, and which sizes suit this photo. */
export function printQuality(photo, view, size) {
  const dpi = dpiOf(photo, view, size);
  const level = LEVELS.find(([min]) => dpi >= min)[1];
  const sharp = SIZE_KEYS.filter((s) => dpiOf(photo, view, s) >= 150).map((s) => SIZES[s].name);
  const name = isSplit(size) ? 'a split poster' : SIZES[size].name;
  const advice = dpi >= 150
    ? `Great for ${name}`
    : sharp.length
      ? `Best at ${sharp.length > 1 ? `${sharp.slice(0, -1).join(', ')} or ${sharp.at(-1)}` : sharp[0]}`
      : dpiOf(photo, view, 'a5') >= 100
        ? 'Best at A5. A larger photo will print sharper'
        : 'Too small to print well. Send the original photo, not a screenshot or a WhatsApp copy';
  return { dpi, level, advice, sharp: dpi >= 150, fill: Math.max(0.06, Math.min(1, dpi / 300)) };
}
