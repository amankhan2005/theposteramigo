import { DEFAULT_SIZE, inches, isSplit, sheetOf, SIZE_KEYS } from '../config/mockup';
import { PACK, polaroidSize } from './polaroid';

/** The lowest price of the four sizes, for "from ₹…" */
export const priceFrom = (prices) => (prices.a5 === undefined ? undefined : Math.min(...SIZE_KEYS.map((size) => prices[size])));

/** Cart and order lines. Orders from before there were sizes have a type instead: "a4" or "split". */
export const sizeOf = (line) => line.size || line.type || 'a4';

export function sizeLabel(line, { long = false } = {}) {
  const size = sizeOf(line);
  if (size === PACK) return line.format || line.pack ? polaroidSize(line.format || line.pack) : 'Polaroids';
  const sheet = sheetOf(size);
  if (isSplit(size)) return `Split, 3 × ${sheet.name}`;
  if (size === '13x19') return inches(size);
  return long ? `${sheet.name}, ${inches(size)}` : sheet.name;
}

/** "A4" on a button. Split sets are named after one panel. */
export const shortName = (size) => sheetOf(size).name;

/** The size that is chosen first: A4, or whatever there is. */
export const firstOption = (options = []) => options.find((o) => o.size === DEFAULT_SIZE || o.size === 'split') || options[0];
