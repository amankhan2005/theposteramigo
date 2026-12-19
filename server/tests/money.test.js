import assert from 'node:assert/strict';
import { test } from 'node:test';
import { balanceOf, inIndianWords, moneySummary, orderTotals, paymentStatusOf, paymentTotals, rupeesInWords, totalsBy } from '../utils/money.js';

const settings = { offers: [{ buy: 2, free: 1 }, { buy: 5, free: 3 }], prices: { a4: 89 } };
const pay = (amount, kind = 'payment') => ({ kind, amount });

test('payment status follows the money recorded', () => {
  assert.equal(paymentStatusOf(500, []), 'unpaid');
  assert.equal(paymentStatusOf(500, [pay(200)]), 'partial');
  assert.equal(paymentStatusOf(500, [pay(200), pay(300)]), 'paid');
  assert.equal(paymentStatusOf(500, [pay(600)]), 'paid'); // overpaid is still paid
  assert.equal(paymentStatusOf(500, [pay(500), pay(500, 'refund')]), 'refunded');
  assert.equal(paymentStatusOf(500, [pay(500), pay(100, 'refund')]), 'partial'); // part refund
  assert.equal(paymentStatusOf(0, []), 'paid'); // a free order owes nothing
});

test('amount paid and balance due', () => {
  assert.deepEqual(paymentTotals([pay(300), pay(100), pay(50, 'refund')]), { paid: 400, refunded: 50, net: 350 });
  assert.deepEqual(balanceOf({ total: 500, payments: [pay(200)] }), { paid: 200, refunded: 0, net: 200, due: 300, overpaid: 0 });
  assert.equal(balanceOf({ total: 500, payments: [pay(550)] }).overpaid, 50);
});

test('order totals: offers, a discount typed by hand, extras, delivery', () => {
  const lines = [{ price: 89, qty: 3, kind: 'single' }];
  const auto = orderTotals({ lines, settings });
  assert.deepEqual([auto.subtotal, auto.discount, auto.total], [267, 89, 178]);
  assert.equal(auto.appliedOffers[0].times, 1);

  const typed = orderTotals({ lines, settings, discount: 50, extraDiscount: 20, shippingFee: 60, extras: [{ price: 100, qty: 2 }] });
  assert.equal(typed.subtotal, 467); // 267 + 2 × 100; the extras get no offer
  assert.equal(typed.discount, 50);
  assert.equal(typed.autoDiscount, 89);
  assert.deepEqual(typed.appliedOffers, []);
  assert.equal(typed.total, 467 - 50 - 20 + 60);

  // A discount can never make the total negative
  const huge = orderTotals({ lines, settings, discount: 1000, extraDiscount: 1000 });
  assert.equal(huge.total, 0);
});

test('money report: revenue, refunds, other revenue, expenses, profit', () => {
  const s = moneySummary({
    payments: [pay(500), pay(300), pay(100, 'refund')],
    entries: [{ kind: 'revenue', amount: 1000 }, { kind: 'expense', amount: 450 }, { kind: 'expense', amount: 50 }],
  });
  assert.deepEqual(s, { revenue: 1700, orderRevenue: 700, otherRevenue: 1000, expenses: 500, profit: 1200 });
  assert.deepEqual(totalsBy([{ k: 'Ink', amount: 5 }, { k: 'Paper', amount: 9 }, { k: 'Ink', amount: 6 }], (x) => x.k), [{ key: 'Ink', amount: 11 }, { key: 'Paper', amount: 9 }]);
});

test('amounts in words, the Indian way', () => {
  assert.equal(inIndianWords(277), 'Two Hundred Seventy Seven');
  assert.equal(inIndianWords(100000), 'One Lakh');
  assert.equal(inIndianWords(1234567), 'Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven');
  assert.equal(inIndianWords(10000000), 'One Crore');
  assert.equal(rupeesInWords(2040.5), 'Rupees Two Thousand Forty and Fifty Paise Only');
});
