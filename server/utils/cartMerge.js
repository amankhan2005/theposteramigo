// Pure cart maths for the saved cart of a logged-in customer. No database access, so it can be unit-tested.

/** What makes two cart lines the same: the same poster in the same size, or the same photo cropped the same way. */
export const cartKey = (i) =>
  i.size === 'wall'
    ? `wall:${i.wall.source}:${i.wall.id}:${i.wall.slots.map((s) => `${s.n}=${s.productId || s.photo?.public_id}`).join(',')}`
    : i.isCustom
    ? `custom:${i.size}:${i.customImage?.public_id}:${i.crop ? [i.crop.x, i.crop.y, i.crop.w, i.crop.rotate].join(',') : ''}`
    : `${i.productId}:${i.size}`;

const MAX_QTY = 50;
const MAX_LINES = 50;

/**
 * The guest cart joins the saved one when someone logs in. The same poster in the same size is one line,
 * with the higher of the two quantities (not the sum: it is usually the same cart seen on two devices).
 * Lines keep the saved cart's order, then the guest's new lines.
 */
export function mergeCarts(saved = [], guest = []) {
  const lines = new Map();
  for (const item of [...saved, ...guest]) {
    const key = cartKey(item);
    const before = lines.get(key);
    lines.set(key, before ? { ...before, qty: Math.max(before.qty, item.qty) } : { ...item, qty: Math.min(MAX_QTY, item.qty) });
  }
  return [...lines.values()].slice(0, MAX_LINES);
}
