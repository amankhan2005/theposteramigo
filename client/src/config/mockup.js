/**
 * "On the wall" previews. Posters are drawn at their true size on the photo
 * src/assets/mockups/wall-bg.jpg.
 *
 * If you change the photo, run "npm run images", then set these to match it.
 */
export const MOCKUP = {
  photo: { width: 1024, height: 1536 }, // pixels of wall-bg.jpg
  wallWidthIn: 57, // real width of everything you see in the photo, in inches. Smaller number = bigger posters
  // How each preview looks at the wall.
  //   inches: how much wall is in view, from left to right. Smaller number = closer
  //   photo:  the point of the photo where the poster hangs, % from the left and the top
  //   frame:  where that point sits in the preview, % from the left and the top. Split sets are always in the middle
  view: {
    gallery: { inches: 25, photo: { x: 58, y: 41 }, frame: { x: 56, y: 46 } },
    card: { inches: 18, photo: { x: 55, y: 44 }, frame: { x: 53, y: 47 } },
  },
  splitGapIn: 0.5, // space between the three panels
  borderIn: 0.2, // thin white edge around a print
};

/**
 * The only sizes we sell. Inches and centimetres, width x height, standing upright. Keep in step with server/utils/sizes.js.
 * Pocket (A6) is for single posters and photos only: never a split set or a spot on a wall.
 */
export const SIZES = {
  pocket: { name: 'Pocket', long: 'Pocket (A6)', w: 4.1, h: 5.8, cm: '10.5 × 14.8 cm' },
  a5: { name: 'A5', w: 5.8, h: 8.3, cm: '14.8 × 21 cm' },
  a4: { name: 'A4', w: 8.3, h: 11.7, cm: '21 × 29.7 cm' },
  a3: { name: 'A3', w: 11.7, h: 16.5, cm: '29.7 × 42 cm' },
  '13x19': { name: '13×19', w: 13, h: 19, cm: '33 × 48.3 cm' },
};
export const SIZE_KEYS = Object.keys(SIZES);
export const DEFAULT_SIZE = 'a4';
export const POCKET = 'pocket';
/** What a spot on a wall can be. */
export const WALL_SIZES = ['a5', 'a4', 'a3', '13x19', 'split', 'split-a3'];

/** Split sets: three panels of one size. "split" is the A4 set. */
const PANELS = { split: 'a4', 'split-a3': 'a3', 'split-13x19': '13x19' };
export const SPLIT_SIZES = Object.keys(PANELS);
export const isSplit = (size) => size in PANELS;
export const panelOf = (size) => PANELS[size];
/** The sheet of paper behind any size: its own, or one panel of a set. */
export const sheetOf = (size) => SIZES[PANELS[size] || size];
export const inches = (size) => `${sheetOf(size).w} × ${sheetOf(size).h} in`;

/** What to hang: one sheet, or a set of three upright sheets. */
export function printSize({ size = DEFAULT_SIZE, landscape = false }) {
  const split = isSplit(size);
  const sheet = sheetOf(size);
  const [w, h] = landscape && !split ? [sheet.h, sheet.w] : [sheet.w, sheet.h];
  const real = `${w} × ${h} in`;
  const name = sheet === SIZES['13x19'] ? '' : `${sheet.name} · `;
  return {
    w, h,
    panels: split ? 3 : 1,
    totalW: split ? w * 3 + MOCKUP.splitGapIn * 2 : w,
    label: split ? `3 panels · ${name}${real} each` : `${name}${real}`,
  };
}
