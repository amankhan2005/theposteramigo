import { colourFamily } from './analyse.js';

const LEVEL = { excellent: 3, good: 2, fair: 1, low: 0 };
const newest = (p) => new Date(p.publishedAt || p.createdAt).getTime();

/**
 * Keep posters of the same colour apart. Each place goes to the next poster whose colour was not used
 * in the two places before it, looking no further than a few posters ahead, so the order stays close to the ranking.
 */
export function mixColours(list, { reach = 12, apart = 2 } = {}) {
  const left = list.map((p) => ({ p, family: colourFamily(p.dominantColors) }));
  const out = [];
  while (left.length) {
    const recent = out.slice(-apart).map((x) => x.family);
    const near = left.slice(0, reach);
    let i = near.findIndex((x) => !recent.includes(x.family));
    if (i < 0) i = near.findIndex((x) => x.family !== recent.at(-1));
    out.push(...left.splice(Math.max(0, i), 1));
  }
  return out.map((x) => x.p);
}

/** Pinned posters first, then the sharpest, then the newest, with the colours mixed inside the pinned group and the rest. */
export function arrange(products) {
  const ranked = [...products].sort(
    (a, b) =>
      (LEVEL[b.quality?.level] ?? 0) - (LEVEL[a.quality?.level] ?? 0) ||
      Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller)) ||
      newest(b) - newest(a) ||
      String(a._id).localeCompare(String(b._id))
  );
  return [...mixColours(ranked.filter((p) => p.featured)), ...mixColours(ranked.filter((p) => !p.featured))];
}
