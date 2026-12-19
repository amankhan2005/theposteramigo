import { PACK } from './polaroids.js';

/**
 * The only poster sizes the shop sells. Every single poster and every customer photo comes in all of them.
 * Prices are in Admin > Settings. Keep in step with SIZES in client/src/config/mockup.js.
 * Pocket (A6) is sold only while it is switched on in Settings, and never as a split set or a wall spot.
 */
export const SIZES = {
  pocket: { name: 'Pocket', long: 'Pocket (A6)', inches: '4.1 × 5.8 in', w: 4.1, h: 5.8 },
  a5: { name: 'A5', long: 'A5', inches: '5.8 × 8.3 in', w: 5.8, h: 8.3 },
  a4: { name: 'A4', long: 'A4', inches: '8.3 × 11.7 in', w: 8.3, h: 11.7 },
  a3: { name: 'A3', long: 'A3', inches: '11.7 × 16.5 in', w: 11.7, h: 16.5 },
  '13x19': { name: '13 × 19 in', long: '13 × 19 in', inches: '13 × 19 in', w: 13, h: 19 },
};
export const SIZE_KEYS = Object.keys(SIZES);
export const DEFAULT_SIZE = 'a4';
export const POCKET = 'pocket';

/** Split sets: three panels of one size. "split" is the A4 set. The other two are sold once they have a price. */
export const SPLIT_SIZES = ['split', 'split-a3', 'split-13x19'];
export const PANEL_OF = { split: 'a4', 'split-a3': 'a3', 'split-13x19': '13x19' };

/** A set of several posters sold as one product (for example "Cristiano Ronaldo set of 12"). Its price is in Settings > Sets. */
export const SET = 'set';
/** A whole wall from the wall builder: one cart line with a poster or photo in every spot. */
export const WALL = 'wall';
/** What a spot on a wall can hold. Pocket is never a wall size. */
export const WALL_SIZES = ['a5', 'a4', 'a3', '13x19', 'split', 'split-a3'];

/** What a cart line can be. */
export const LINE_SIZES = [...SIZE_KEYS, ...SPLIT_SIZES, SET, WALL];

/**
 * Single posters and split sets have their own combo offers. Pocket posters join the single posters only when
 * "include in combo offers" is on. Polaroid packs, sets and walls never have one.
 */
export const kindOf = (size) => (size === PACK ? 'pack' : SPLIT_SIZES.includes(size) ? 'split' : size === POCKET ? 'pocket' : size === SET ? 'set' : size === WALL ? 'wall' : 'single');

/** A line's size in words: "A3", "Split, 3 × A4", "Set", "Wall". */
export function sizeName(size) {
  if (SIZES[size]) return SIZES[size].long;
  if (PANEL_OF[size]) return `Split, 3 × ${SIZES[PANEL_OF[size]].name}`;
  return { set: 'Set', wall: 'Wall', [PACK]: 'Polaroid pack' }[size] || '';
}
