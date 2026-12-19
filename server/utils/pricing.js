// Pure pricing maths: no database access, so it can be unit-tested on its own.

/**
 * Pick the mix of bundle offers that makes the most units free.
 *
 * Each offer "buy X get Y" uses up X+Y units in the cart. This is an unbounded
 * knapsack: best[n] = most free units possible with n units. On a tie we prefer
 * fewer bundles, so 15 posters reads "Buy 10 Get 5" and not three smaller offers.
 */
export function bestOfferMix(units, offers) {
  const active = offers.filter((o) => o.isActive !== false && o.buy > 0 && o.free > 0);
  const best = Array.from({ length: units + 1 }, () => ({ free: 0, bundles: 0, offer: null, prev: 0 }));

  for (let n = 1; n <= units; n++) {
    best[n] = { ...best[n - 1], offer: null, prev: n - 1 };
    for (const offer of active) {
      const size = offer.buy + offer.free;
      if (size > n) continue;
      const from = best[n - size];
      const free = from.free + offer.free;
      const bundles = from.bundles + 1;
      if (free > best[n].free || (free === best[n].free && bundles < best[n].bundles)) {
        best[n] = { free, bundles, offer, prev: n - size };
      }
    }
  }

  const counts = new Map();
  for (let n = units; n > 0; n = best[n].prev) {
    const { offer } = best[n];
    if (offer) counts.set(offer, (counts.get(offer) || 0) + 1);
  }
  return {
    free: best[units].free,
    applied: [...counts].map(([o, times]) => ({ label: offerLabel(o), buy: o.buy, free: o.free, times })),
  };
}

export const offerLabel = (o) => o.label || `Buy ${o.buy} Get ${o.free} Free`;

/** Smallest number of extra posters that unlocks more free ones. */
export function nextOfferNudge(units, offers) {
  const active = offers.filter((o) => o.isActive !== false && o.buy > 0 && o.free > 0);
  if (!units || !active.length) return null;
  const current = bestOfferMix(units, active).free;
  const furthest = Math.max(...active.map((o) => o.buy + o.free));
  for (let add = 1; add <= furthest; add++) {
    const { free } = bestOfferMix(units + add, active);
    if (free > current) return { add, free };
  }
  return null;
}

// Only single posters and split sets have offers. Polaroid packs, pocket posters (unless Settings counts them as
// single posters), sets and walls cost their full price and never count for an offer.
const KINDS = ['single', 'split', 'pack', 'pocket', 'set', 'wall'];
const WITH_OFFERS = ['single', 'split'];
const kindOfLine = (line) => line.kind || 'single';
const offersFor = (kind, offers) => (WITH_OFFERS.includes(kind) ? offers.filter((o) => (o.kind || 'single') === kind) : []);

/**
 * What is left to pay once the cheapest posters are made free.
 * Single posters and split sets are counted apart, each with its own offers, so a cheap poster never makes a set free.
 * Packs of polaroids have no offers.
 */
function applyOffers(lines, offers) {
  const groups = {};
  const result = { units: 0, subtotal: 0, discount: 0, free: 0, applied: [], groups };
  for (const kind of KINDS) {
    const own = lines.filter((l) => kindOfLine(l) === kind);
    const units = own.reduce((n, l) => n + l.qty, 0);
    const { free, applied } = bestOfferMix(units, offersFor(kind, offers));
    let remaining = free;
    for (const line of own.sort((a, b) => a.price - b.price)) {
      const take = Math.min(line.qty, remaining);
      result.discount += take * line.price;
      remaining -= take;
    }
    groups[kind] = { units, free };
    result.units += units;
    result.free += free;
    result.subtotal += own.reduce((sum, l) => sum + l.price * l.qty, 0);
    result.applied.push(...applied.map((a) => ({ ...a, kind })));
  }
  return { ...result, payable: result.subtotal - result.discount };
}

/** Adding a poster can make another one free, so count how many A4 posters really reach the minimum. */
function postersToReach(minimum, lines, offers, price) {
  if (!price) return null;
  for (let qty = 1; qty <= 50; qty++) {
    if (applyOffers([...lines, { price, qty }], offers).payable >= minimum) return qty;
  }
  return null;
}

/** The free poster or set that is closest to being reached. */
function closestNudge(groups, offers) {
  return KINDS.map((kind) => {
    const nudge = nextOfferNudge(groups[kind].units, offersFor(kind, offers));
    return nudge && { ...nudge, kind, units: groups[kind].units, freeNow: groups[kind].free };
  })
    .filter(Boolean)
    .sort((a, b) => a.add - b.add)[0] ?? null;
}

/**
 * Delivery is always free. The minimum order is measured on what is left to pay after the combo offers.
 * @param lines  [{ price, qty, kind }] with prices that came from the database; kind is "single" (default), "split" or "pack"
 * @returns totals; the cheapest units of each kind are the free ones
 */
export function calculateTotals(lines, { offers = [], minOrder = 0, prices = {} }) {
  const { units, subtotal, discount, free, applied, groups, payable } = applyOffers(lines, offers);
  const add = Math.max(0, minOrder - payable);
  return {
    // Prints in the box: a wall counts each of its posters, a set each poster in it
    itemCount: lines.reduce((n, l) => n + l.qty * (l.wall?.slots?.length || (l.size === 'set' && l.count) || 1), 0),
    subtotal,
    discount,
    freeUnits: free,
    groups, // { single: { units, free }, split: …, pack, pocket, set, wall: { units, free: 0 } }
    appliedOffers: applied,
    total: payable,
    nudge: closestNudge(groups, offers),
    minimum: { amount: minOrder, add, posters: add ? postersToReach(minOrder, lines, offers, prices.a4) : 0 },
  };
}
