import { PACK } from './polaroids.js';

/**
 * The only poster sizes the shop sells. Every single poster and every customer photo comes in all four.
 * Prices are in Admin > Settings. Keep in step with SIZES in client/src/config/mockup.js.
 */
export const SIZES = {
  a5: { name: 'A5', inches: '5.8 × 8.3 in' },
  a4: { name: 'A4', inches: '8.3 × 11.7 in' },
  a3: { name: 'A3', inches: '11.7 × 16.5 in' },
  '13x19': { name: '13 × 19 in', inches: '13 × 19 in' },
};
export const SIZE_KEYS = Object.keys(SIZES);
export const DEFAULT_SIZE = 'a4';

/** Split sets: three panels of one size. "split" is the A4 set. The other two are sold once they have a price. */
export const SPLIT_SIZES = ['split', 'split-a3', 'split-13x19'];

/** What a cart line can be. */
export const LINE_SIZES = [...SIZE_KEYS, ...SPLIT_SIZES];

/** Single posters and split sets have their own combo offers. Polaroid packs never have one. */
export const kindOf = (size) => (size === PACK ? 'pack' : SPLIT_SIZES.includes(size) ? 'split' : 'single');
