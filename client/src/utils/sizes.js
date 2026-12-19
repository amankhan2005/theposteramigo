import { DEFAULT_SIZE, inches, isSplit, POCKET, sheetOf, SIZE_KEYS } from '../config/mockup';
import { PACK, polaroidSize } from './polaroid';

/** The sizes on sale: Pocket only while it is switched on in Settings. */
export const shopSizes = (settings) => SIZE_KEYS.filter((size) => size !== POCKET || settings?.pocket?.active !== false);

/** The lowest price of all sizes, for "from ₹…" */
export const priceFrom = (prices, settings) => (prices.a5 === undefined ? undefined : Math.min(...shopSizes(settings).map((size) => prices[size]).filter(Boolean)));

/** The "New" badge on Pocket shows for 30 days after it was switched on. */
export const pocketIsNew = (settings) => Boolean(settings?.pocket?.launchedAt) && Date.now() - new Date(settings.pocket.launchedAt).getTime() < 30 * 24 * 3600e3;

/** Cart and order lines. Orders from before there were sizes have a type instead: "a4" or "split". */
export const sizeOf = (line) => line.size || line.type || 'a4';

export function sizeLabel(line, { long = false } = {}) {
  const size = sizeOf(line);
  if (size === PACK) return line.format || line.pack ? polaroidSize(line.format || line.pack) : 'Polaroids';
  if (size === 'wall') return 'Wall';
  if (size === 'set') return `Set${line.count ? ` of ${line.count}` : ''}${line.setSize ? `, ${sheetOf(line.setSize).name}` : ''}`;
  if (size === POCKET) return long ? `Pocket (A6), ${inches(size)}` : 'Pocket (A6)';
  const sheet = sheetOf(size);
  if (isSplit(size)) return `Split, 3 × ${sheet.name}`;
  if (size === '13x19') return inches(size);
  return long ? `${sheet.name}, ${inches(size)}` : sheet.name;
}

/** "A4" on a button. Split sets are named after one panel. */
export const shortName = (size) => (size === 'set' ? 'Set' : sheetOf(size).name);

/** The size that is chosen first: A4, or whatever there is. */
export const firstOption = (options = []) => options.find((o) => o.size === DEFAULT_SIZE || o.size === 'split') || options[0];
