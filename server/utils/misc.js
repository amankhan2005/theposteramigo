import crypto from 'node:crypto';

export const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').replace(/^-|-$/g, '');

/** Find a free slug: "chai-first", then "chai-first-2", and so on. */
export async function uniqueSlug(Model, text, ignoreId) {
  const base = slugify(text) || 'item';
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await Model.exists({ slug, _id: { $ne: ignoreId } }))) return slug;
  }
}

// No 0/O/1/I/L, so customers can read an order ID out over the phone.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newOrderNumber = () =>
  `TPA-${Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('')}`;

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Midnight today in India (or on the day of `now`), as a UTC Date. Render servers run on UTC. */
export function startOfTodayIST(now = new Date()) {
  const IST = 5.5 * 3600 * 1000;
  const day = 24 * 3600 * 1000;
  return new Date(Math.floor((now.getTime() + IST) / day) * day - IST);
}
