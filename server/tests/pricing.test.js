import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestOfferMix, calculateTotals, nextOfferNudge } from '../utils/pricing.js';

const offers = [{ buy: 2, free: 1 }, { buy: 5, free: 3 }, { buy: 10, free: 7 }];
const free = (n) => bestOfferMix(n, offers).free;
const totals = (lines, extra) => calculateTotals(lines, { offers, ...extra });

/** Try every possible mix of offers, to check the fast version against. */
const bruteForce = (n) => Math.max(0, ...offers.filter((o) => o.buy + o.free <= n).map((o) => o.free + bruteForce(n - o.buy - o.free)));

test('free posters at each bundle size', () => {
  assert.deepEqual([0, 1, 2, 3, 5, 6, 8, 11, 16, 17, 20].map(free), [0, 0, 0, 1, 1, 2, 3, 4, 6, 7, 8]);
});

test('always finds the biggest discount', () => {
  for (let n = 0; n <= 30; n++) assert.equal(free(n), bruteForce(n), `${n} posters`);
});

test('ties use the fewest bundles', () => {
  assert.deepEqual(bestOfferMix(17, offers).applied.map((a) => a.label), ['Buy 10 Get 7 Free']);
});

test('the cheapest posters are the free ones', () => {
  const t = totals([{ price: 249, qty: 1 }, { price: 59, qty: 2 }]);
  assert.equal(t.subtotal, 367);
  assert.equal(t.discount, 59);
  assert.equal(t.total, 308);
});

test('free units can span several lines', () => {
  const t = totals([{ price: 249, qty: 5 }, { price: 59, qty: 1 }, { price: 69, qty: 2 }]);
  assert.equal(t.discount, 59 + 69 + 69);
});

test('nudge points to the next free poster', () => {
  assert.equal(nextOfferNudge(0, offers), null);
  assert.deepEqual(nextOfferNudge(2, offers), { add: 1, free: 1 });
  assert.deepEqual(nextOfferNudge(3, offers), { add: 3, free: 2 });
  assert.deepEqual(nextOfferNudge(7, offers), { add: 1, free: 3 });
});

test('switched-off offers are ignored', () => {
  const t = calculateTotals([{ price: 59, qty: 3 }], { offers: [{ buy: 2, free: 1, isActive: false }] });
  assert.equal(t.discount, 0);
  assert.equal(t.nudge, null);
});

const prices = { a5: 69, a4: 89, a3: 99, '13x19': 119 };
const order = (lines, extra) => totals(lines, { prices, minOrder: 249, ...extra });
const a4 = (qty) => ({ price: 89, qty });

test('delivery is free: the total is the posters minus the offer', () => {
  const t = order([a4(1)]);
  assert.equal(t.total, 89);
  assert.equal('shippingFee' in t, false);
});

test('₹248 is below the minimum, ₹249 is not', () => {
  assert.equal(order([{ price: 248, qty: 1 }]).minimum.add, 1);
  assert.equal(order([{ price: 249, qty: 1 }]).minimum.add, 0);
  assert.equal(order([{ price: 300, qty: 1 }]).minimum.add, 0);
});

test('the minimum counts what is left to pay after offers', () => {
  // 3 x 89 = 267, but one is free, so 178 is left to pay
  const t = order([a4(3)]);
  assert.equal(t.subtotal, 267);
  assert.equal(t.total, 178);
  assert.deepEqual(t.minimum, { amount: 249, add: 71, posters: 1 });
  assert.equal(order([a4(4)]).minimum.add, 0);
});

test('says how many A4 posters are really needed, free ones included', () => {
  // From two posters, the third is free, so it takes two more
  assert.equal(order([a4(2)]).minimum.posters, 2);
  assert.equal(order([a4(1)]).minimum.posters, 3);
  assert.equal(order([a4(4)]).minimum.posters, 0);
});

test('a minimum of 0 switches the rule off', () => {
  assert.equal(order([{ price: 69, qty: 1 }], { minOrder: 0 }).minimum.add, 0);
});

test('single posters and split sets are counted apart', () => {
  const both = [...offers.map((o) => ({ ...o, kind: 'single' })), { kind: 'split', buy: 1, free: 2 }];
  const set = (qty) => ({ kind: 'split', price: 349, qty });
  // Two posters and one set: nothing is free yet
  let t = calculateTotals([a4(2), set(1)], { offers: both, prices });
  assert.equal(t.discount, 0);
  assert.deepEqual(t.groups, { single: { units: 2, free: 0 }, split: { units: 1, free: 0 }, pack: { units: 0, free: 0 }, pocket: { units: 0, free: 0 }, set: { units: 0, free: 0 }, wall: { units: 0, free: 0 } });
  // Three of each: one poster and two sets are free
  t = calculateTotals([a4(3), set(3)], { offers: both, prices });
  assert.equal(t.discount, 89 + 2 * 349);
  assert.deepEqual(t.appliedOffers.map((o) => [o.kind, o.label]), [['single', 'Buy 2 Get 1 Free'], ['split', 'Buy 1 Get 2 Free']]);
});

test('split sets without offers of their own cost the full price', () => {
  assert.equal(calculateTotals([{ kind: 'split', price: 249, qty: 5 }], { offers }).discount, 0);
});

test('the nudge points to whichever kind is closest', () => {
  const both = [...offers, { kind: 'split', buy: 1, free: 2 }];
  const t = calculateTotals([a4(1), { kind: 'split', price: 349, qty: 2 }], { offers: both, prices });
  assert.equal(t.nudge.kind, 'split');
  assert.equal(t.nudge.add, 1);
});

const pack = (qty) => ({ kind: 'pack', price: 189, qty });

test('polaroid packs never count for an offer and are never free', () => {
  const t = order([pack(3)]);
  assert.equal(t.discount, 0);
  assert.equal(t.total, 567);
  // Two posters and a pack: the third poster is still missing
  assert.equal(order([a4(2), pack(1)]).discount, 0);
  assert.equal(order([a4(3), pack(1)]).discount, 89);
  // Not even when an offer is saved without a kind or with the wrong one
  assert.equal(calculateTotals([pack(3)], { offers: [{ kind: 'pack', buy: 2, free: 1 }], prices }).discount, 0);
});

test('a polaroid pack counts towards the minimum order', () => {
  const t = order([pack(1)]);
  assert.deepEqual(t.minimum, { amount: 249, add: 60, posters: 1 });
  assert.equal(order([pack(1), a4(1)]).minimum.add, 0);
  assert.equal(order([pack(2)]).minimum.add, 0);
});

test('pocket posters, sets and walls are never free, but count towards the minimum', () => {
  const pocket = (qty) => ({ kind: 'pocket', price: 39, qty });
  const wall = { kind: 'wall', price: 1197, qty: 1 };
  assert.equal(order([pocket(9)]).discount, 0);
  assert.equal(order([pocket(9)]).total, 351);
  // Pocket posters do not complete a poster offer
  assert.equal(order([a4(2), pocket(1)]).discount, 0);
  assert.equal(order([a4(2), wall]).discount, 0);
  assert.equal(order([{ kind: 'set', price: 499, qty: 3 }]).discount, 0);
  assert.equal(order([pocket(3)]).minimum.add, 132);
  assert.equal(order([wall]).minimum.add, 0);
});

test('a pocket poster counted as a single poster joins the offers', async () => {
  const { offerKind } = await import('../utils/priceCart.js');
  assert.equal(offerKind('pocket', { pocket: { inCombo: false } }), 'pocket');
  assert.equal(offerKind('pocket', { pocket: { inCombo: true } }), 'single');
  assert.equal(offerKind('a4', {}), 'single');
  assert.equal(offerKind('split-a3', {}), 'split');
  assert.equal(offerKind('wall', {}), 'wall');
  const t = order([a4(2), { kind: offerKind('pocket', { pocket: { inCombo: true } }), price: 39, qty: 1 }]);
  assert.equal(t.discount, 39); // the cheapest one is free
});

test('a wall costs its spots less the wall discount, to the nearest rupee', async () => {
  const { wallPrice } = await import('../utils/priceCart.js');
  assert.equal(wallPrice(69 * 5 + 79 * 4 + 99, 20), 608); // 760 less 20 %
  assert.equal(wallPrice(1496, 20), 1197); // 1196.8
  assert.equal(wallPrice(499, 0), 499);
});

test('the starting walls have the right number of spots and never overlap', async () => {
  const { STARTING_LAYOUTS, spotSize } = await import('../utils/wallLayouts.js');
  const counts = Object.fromEntries(STARTING_LAYOUTS.map((l) => [l.name, l.slots.length]));
  assert.deepEqual(counts, { Headboard: 5, Desk: 5, 'Living room': 9, Bedside: 7, 'Music corner': 9, Dorm: 10, Bedroom: 13, Setup: 14, 'Family room': 17, Study: 18, Hostel: 18, 'Statement wall': 23, 'Split centre': 15 });
  for (const layout of STARTING_LAYOUTS) {
    const boxes = layout.slots.map((s) => ({ ...spotSize(s.size), x: s.x, y: s.y }));
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 1.9 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 + 1.9;
        assert.ok(apart, `${layout.name}: two spots are closer than 2 in`);
      }
    }
    // Symmetric: every spot has a twin on the other side
    for (const s of layout.slots) assert.ok(layout.slots.some((t) => Math.abs(t.x + s.x) < 0.01 && Math.abs(t.y - s.y) < 0.01 && t.size === s.size), `${layout.name} is not symmetric`);
  }
  const split = STARTING_LAYOUTS.find((l) => l.name === 'Split centre').slots.map((s) => s.size).sort();
  assert.deepEqual(split, [...Array(4).fill('a4'), ...Array(10).fill('a5'), 'split-a3'].sort());
});
