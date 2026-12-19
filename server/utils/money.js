// Money maths for orders and the finance reports. No database access, so it can be unit-tested on its own.
import { calculateTotals } from './pricing.js';

const sum = (list, pick) => list.reduce((n, x) => n + (Number(pick(x)) || 0), 0);

/** Money received for an order and money given back. net is what the shop keeps. */
export function paymentTotals(payments = []) {
  const paid = sum(payments.filter((p) => p.kind !== 'refund'), (p) => p.amount);
  const refunded = sum(payments.filter((p) => p.kind === 'refund'), (p) => p.amount);
  return { paid, refunded, net: paid - refunded };
}

/** Unpaid, partially paid, paid or refunded, from the payments recorded on the order. */
export function paymentStatusOf(total, payments = []) {
  const { refunded, net } = paymentTotals(payments);
  if (refunded > 0 && net <= 0) return 'refunded';
  if (net >= total) return 'paid';
  if (net > 0) return 'partial';
  return 'unpaid';
}

/** Amount paid and balance due. A balance is never below zero: extra money shows as overpaid. */
export function balanceOf(order) {
  const { paid, refunded, net } = paymentTotals(order.payments);
  return { paid, refunded, net, due: Math.max(0, order.total - net), overpaid: Math.max(0, net - order.total) };
}

/**
 * The totals of an order typed in by the admin.
 * lines: priced lines from the catalogue or customer photos ({ price, qty, kind }); the combo offers apply to these.
 * extras: lines the admin typed in ({ price, qty }); offers never apply to them.
 * discount: a number to use instead of the offers, or null to use the offers.
 */
export function orderTotals({ lines = [], extras = [], settings, discount = null, extraDiscount = 0, shippingFee = 0 }) {
  const offers = calculateTotals(lines, { offers: settings.offers || [], minOrder: 0, prices: settings.prices || {} });
  const extrasTotal = sum(extras, (l) => l.price * l.qty);
  const subtotal = offers.subtotal + extrasTotal;
  const byHand = discount !== null && discount !== undefined;
  const offerDiscount = Math.min(byHand ? Number(discount) : offers.discount, subtotal);
  const extra = Math.min(Number(extraDiscount) || 0, subtotal - offerDiscount);
  return {
    subtotal,
    discount: offerDiscount,
    discountSetByHand: byHand,
    autoDiscount: offers.discount, // what the offers would give, shown next to a discount typed by hand
    appliedOffers: byHand ? [] : offers.appliedOffers.map(({ label, kind, times }) => ({ label, kind, times })),
    extraDiscount: extra,
    shippingFee: Number(shippingFee) || 0,
    total: subtotal - offerDiscount - extra + (Number(shippingFee) || 0),
  };
}

/**
 * The money report for a period.
 * payments: [{ kind, amount, date, source }] from orders; entries: finance entries [{ kind, amount, date, category }].
 */
export function moneySummary({ payments = [], entries = [] }) {
  const orderRevenue = sum(payments, (p) => (p.kind === 'refund' ? -p.amount : p.amount));
  const otherRevenue = sum(entries.filter((e) => e.kind === 'revenue'), (e) => e.amount);
  const expenses = sum(entries.filter((e) => e.kind === 'expense'), (e) => e.amount);
  const revenue = orderRevenue + otherRevenue;
  return { revenue, orderRevenue, otherRevenue, expenses, profit: revenue - expenses };
}

/** Group amounts by a key: [{ key, amount }], largest first. Refunds count against their key. */
export function totalsBy(list, keyOf) {
  const map = new Map();
  for (const x of list) {
    const key = keyOf(x) || 'Other';
    map.set(key, (map.get(key) || 0) + (x.kind === 'refund' ? -x.amount : x.amount));
  }
  return [...map].map(([key, amount]) => ({ key, amount })).sort((a, b) => b.amount - a.amount);
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const twoDigits = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
const threeDigits = (n) => [n >= 100 && `${ONES[Math.floor(n / 100)]} Hundred`, n % 100 && twoDigits(n % 100)].filter(Boolean).join(' ');

/** 123456 → "One Lakh Twenty Three Thousand Four Hundred Fifty Six", in the Indian way of grouping (lakh, crore). */
export function inIndianWords(value) {
  let n = Math.floor(Math.abs(value));
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 1e7);
  n %= 1e7;
  if (crore) parts.push(`${crore >= 100 ? inIndianWords(crore) : twoDigits(crore)} Crore`);
  const lakh = Math.floor(n / 1e5);
  n %= 1e5;
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(' ');
}

/** "Rupees Two Thousand Forty Only", with paise when there are any. */
export function rupeesInWords(amount) {
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  return `Rupees ${inIndianWords(rupees)}${paise ? ` and ${twoDigits(paise)} Paise` : ''} Only`;
}

/** 123456 → "1,23,456". */
export const indianNumber = (n) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const inr = (n) => `₹${indianNumber(n)}`;
