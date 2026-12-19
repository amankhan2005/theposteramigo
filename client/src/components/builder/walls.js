import { isSplit, SIZES } from '../../config/mockup';
import { boundsOf, realSize, spotSize } from '../../config/room';

/** Every wall in one list: drawn layouts first, then the room photos with frames. key is "layout:<id>" or "mockup:<id>". */
export function allWalls(data) {
  if (!data) return [];
  return [
    ...data.layouts.map((l) => ({ ...l, source: 'layout', key: `layout:${l._id}` })),
    ...data.mockups.filter((m) => m.kind === 'collection').map((m) => ({ ...m, source: 'mockup', key: `mockup:${m._id}` })),
  ];
}

/** The price of one spot: the poster's own price in that size, or the shop price for the size (photos cost the same). */
export function spotPrice(size, fill, prices) {
  if (fill?.product?.options) {
    const own = fill.product.options.find((o) => o.size === size);
    if (own) return own.price;
  }
  return prices?.[size] ?? null;
}

/** All spots at full price, and the wall price after the discount, to the nearest rupee. null while a size has no price. */
export function wallPrices(wall, fills, prices, discount) {
  const each = wall.slots.map((s) => spotPrice(s.size, fills[s.n], prices));
  if (each.some((p) => !p)) return { full: null, price: null };
  const full = each.reduce((a, b) => a + b, 0);
  return { full, price: Math.round(full * (1 - (discount || 0) / 100)) };
}

const nameOf = (size) => (size === 'split' ? '3-panel split (A4)' : size === 'split-a3' ? '3-panel split (A3)' : SIZES[size].name);

/** "1× 3-panel split + 4× A4 + 10× A5" */
export function contents(slots) {
  const order = ['split-a3', 'split', '13x19', 'a3', 'a4', 'a5'];
  const counts = new Map();
  for (const s of slots) counts.set(s.size, (counts.get(s.size) || 0) + 1);
  return order.filter((size) => counts.has(size)).map((size) => `${counts.get(size)}× ${nameOf(size)}`).join(' + ');
}

/** "≈ 4.9 × 3.2 ft (150 × 98 cm) · 1× 3-panel split + 4× A4 + 10× A5". Room photos are not to scale, so only what is in them. */
export const describe = (wall) => (wall.source === 'layout' ? `${realSize(boundsOf(wall.slots))} · ${contents(wall.slots)}` : contents(wall.slots));

/** Paper shape of a spot (width / height), for cropping photos. */
export const spotRatio = (size) => {
  const s = spotSize(size);
  return s.w / s.h;
};

export const splitSpot = (size) => isSplit(size);
export const sizeName = nameOf;

/** "Living room wall", but "Sofa wall" stays "Sofa wall". */
export const wallTitle = (name = '') => (/\bwall$/i.test(name.trim()) ? name.trim() : `${name.trim()} wall`);
