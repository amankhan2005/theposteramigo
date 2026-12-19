// Admin > Finance: revenue (order payments and other money in), expenses, profit, reports and exports.
import AuditLog from '../models/AuditLog.js';
import FinanceEntry from '../models/FinanceEntry.js';
import Order, { CONFIRMED } from '../models/Order.js';
import { ApiError } from '../utils/ApiError.js';
import { addMonth, DAY, istDate, istDay, monthKey, monthStartIST } from '../utils/dates.js';
import { escapeRegex } from '../utils/misc.js';
import { moneySummary, totalsBy } from '../utils/money.js';
import { METHOD_LABEL } from '../utils/orderEmails.js';
import { audit } from '../utils/orderOps.js';
import { openReceipt } from '../middleware/receipt.js';
import { csv, xlsx } from '../utils/sheets.js';
import { exportOrders } from './adminOrders.js';

const found = (doc) => {
  if (!doc) throw new ApiError(404, 'Entry not found');
  return doc;
};

/** The period asked for, as [from, to): to is the day after the last day. Default: this month. */
export function periodOf({ from, to }) {
  const start = from ? istDay(from) : monthStartIST();
  const end = to ? new Date(istDay(to).getTime() + DAY) : new Date(istDay(istDate()).getTime() + DAY);
  if (end <= start) throw new ApiError(400, 'The end date must be after the start date.');
  return [start, end];
}

/** Every payment and refund on orders between two dates (by the date the money moved). */
export function orderPayments(from, to) {
  return Order.aggregate([
    { $match: { 'payments.date': { $gte: from, $lt: to } } },
    { $unwind: '$payments' },
    { $match: { 'payments.date': { $gte: from, $lt: to } } },
    { $project: { _id: '$payments._id', order: '$_id', orderNumber: 1, name: '$shippingAddress.name', source: 1, kind: '$payments.kind', amount: '$payments.amount', date: '$payments.date', method: '$payments.method', reference: '$payments.reference', note: '$payments.note' } },
    { $sort: { date: -1 } },
  ]);
}

const entriesBetween = (from, to, extra = {}) => FinanceEntry.find({ date: { $gte: from, $lt: to }, ...extra }).sort({ date: -1 }).lean();

/** Revenue, expenses and profit of a period: for the dashboard. */
export async function monthMoney(from, to) {
  const [payments, entries] = await Promise.all([orderPayments(from, to), entriesBetween(from, to)]);
  return moneySummary({ payments, entries });
}

const SALES = { $and: [CONFIRMED, { orderStatus: { $nin: ['cancelled', 'returned'] } }] };

export async function report(req, res) {
  const [from, to] = periodOf(req.valid.query);
  // The chart by month shows at least the last 6 months, so a short period still has something to compare with
  const chartFrom = new Date(Math.min(from.getTime(), monthStartIST(new Date(to.getTime() - 1), -5).getTime()));
  const [payments, entries, chartPayments, chartEntries, orders, products] = await Promise.all([
    orderPayments(from, to),
    entriesBetween(from, to),
    orderPayments(chartFrom, to),
    entriesBetween(chartFrom, to),
    Order.aggregate([
      { $match: { $and: [SALES, { createdAt: { $gte: from, $lt: to } }] } },
      { $group: { _id: null, count: { $sum: 1 }, value: { $sum: '$total' }, due: { $sum: { $max: [0, { $subtract: ['$total', '$amountPaid'] }] } } } },
    ]),
    Order.aggregate([
      { $match: { $and: [SALES, { createdAt: { $gte: from, $lt: to } }] } },
      { $unwind: '$items' },
      { $match: { 'items.extra': { $ne: true } } },
      { $group: { _id: { $ifNull: ['$items.product', '$items.title'] }, title: { $last: '$items.title' }, code: { $last: '$items.code' }, image: { $last: '$items.image' }, revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } }, qty: { $sum: '$items.qty' } } },
    ]),
  ]);
  const summary = moneySummary({ payments, entries });
  const o = orders[0] || { count: 0, value: 0, due: 0 };

  const months = [];
  for (let m = monthStartIST(chartFrom); m < to; m = monthStartIST(m, 1)) months.push(monthKey(m));
  const byMonth = months.map((key) => {
    const inMonth = (d) => monthKey(d) === key;
    const s = moneySummary({ payments: chartPayments.filter((p) => inMonth(p.date)), entries: chartEntries.filter((e) => inMonth(e.date)) });
    return { month: key, revenue: s.revenue, expenses: s.expenses, profit: s.profit };
  });
  const top = (key) => [...products].sort((a, b) => b[key] - a[key] || b.revenue - a.revenue).slice(0, 8).map(({ title, code, image, revenue, qty }) => ({ title, code, image, revenue, qty }));

  res.json({
    from: istDate(from), to: istDate(new Date(to.getTime() - 1)),
    cards: { ...summary, orders: o.count, averageOrder: o.count ? Math.round(o.value / o.count) : 0, unpaid: o.due },
    byMonth,
    revenueBySource: totalsBy([...payments.map((p) => ({ ...p, key: p.source })), ...entries.filter((e) => e.kind === 'revenue').map((e) => ({ ...e, key: e.category }))], (x) => x.key),
    expensesByCategory: totalsBy(entries.filter((e) => e.kind === 'expense'), (e) => e.category),
    topByRevenue: top('revenue'),
    topByQty: top('qty'),
  });
}

// ---------- The tables

const search = (q) => {
  if (!q) return {};
  const rx = new RegExp(escapeRegex(q), 'i');
  return { $or: [{ category: rx }, { vendor: rx }, { description: rx }] };
};

/** Expenses, or revenue that is not from orders. */
export async function listEntries(req, res) {
  const { kind, category, page, limit, ...q } = req.valid.query;
  const [from, to] = periodOf(q);
  const filter = { date: { $gte: from, $lt: to }, ...(kind ? { kind } : {}), ...(category ? { category } : {}), ...search(q.search) };
  const [entries, total, sums] = await Promise.all([
    FinanceEntry.find(filter).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    FinanceEntry.countDocuments(filter),
    FinanceEntry.aggregate([{ $match: filter }, { $group: { _id: null, amount: { $sum: '$amount' } } }]),
  ]);
  res.json({ entries, total, amount: sums[0]?.amount || 0, page, pages: Math.ceil(total / limit) });
}

/** Revenue of a period: order payments (read only, from the orders) and other revenue (editable), newest first. */
export async function listRevenue(req, res) {
  const [from, to] = periodOf(req.valid.query);
  const rx = req.valid.query.search ? new RegExp(escapeRegex(req.valid.query.search), 'i') : null;
  const category = req.valid.query.category;
  const [payments, entries] = await Promise.all([orderPayments(from, to), entriesBetween(from, to, { kind: 'revenue', ...search(req.valid.query.search) })]);
  const rows = [
    ...payments.filter((p) => (!rx || rx.test(p.orderNumber) || rx.test(p.name) || rx.test(p.reference || '')) && (!category || p.source === category))
      .map((p) => ({ type: 'order', _id: p._id, order: p.order, date: p.date, amount: p.kind === 'refund' ? -p.amount : p.amount, category: p.source, method: p.method, description: `${p.kind === 'refund' ? 'Refund' : 'Payment'} for ${p.orderNumber}, ${p.name}`, reference: p.reference })),
    ...entries.filter((e) => !category || e.category === category).map((e) => ({ type: 'entry', ...e })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json({ rows: rows.slice(0, 1000), total: rows.length, amount: rows.reduce((n, r) => n + r.amount, 0) });
}

// ---------- Adding, changing and deleting

const fields = ({ kind, amount, date, category, vendor, method, description, attachment }) => ({ kind, amount, date, category, vendor, method, description, attachment: attachment || undefined });
const forAudit = (e) => ({ kind: e.kind, amount: e.amount, date: e.date, category: e.category, vendor: e.vendor, method: e.method, description: e.description, attachment: e.attachment?.name, monthly: Boolean(e.repeat?.active) });
const label = (e) => `${e.kind === 'expense' ? 'Expense' : 'Revenue'}: ${e.category}, ₹${e.amount} on ${istDate(e.date)}`;

export async function createEntry(req, res) {
  const body = req.valid.body;
  const entry = await FinanceEntry.create({ ...fields(body), by: req.user._id, byName: req.user.name, repeat: body.monthly ? { monthly: true, nextDate: addMonth(body.date), active: true } : undefined });
  await audit(req.user, 'finance.create', 'finance', { id: entry._id, label: label(entry), after: forAudit(entry) });
  await runRepeats(); // a monthly entry dated months ago fills in the months since
  res.status(201).json({ entry });
}

export async function updateEntry(req, res) {
  const entry = found(await FinanceEntry.findById(req.valid.params.id));
  const before = forAudit(entry);
  const body = req.valid.body;
  entry.set(fields(body));
  if (body.monthly && !entry.repeat?.active && !entry.repeatOf) entry.repeat = { monthly: true, nextDate: addMonth(body.date), active: true };
  if (!body.monthly && entry.repeat?.active) entry.repeat.active = false;
  await entry.save();
  await audit(req.user, 'finance.update', 'finance', { id: entry._id, label: label(entry), before, after: forAudit(entry) });
  res.json({ entry });
}

export async function deleteEntry(req, res) {
  const entry = found(await FinanceEntry.findByIdAndDelete(req.valid.params.id));
  await audit(req.user, 'finance.delete', 'finance', { id: entry._id, label: label(entry), before: forAudit(entry) });
  res.json({ ok: true });
}

/** Opens the receipt of an entry for a few minutes. The file itself is never public. */
export async function receipt(req, res) {
  const entry = found(await FinanceEntry.findById(req.valid.params.id).lean());
  if (!entry.attachment?.public_id) throw new ApiError(404, 'This entry has no receipt.');
  return openReceipt(res, entry.attachment);
}

export const uploadedReceipt = (req, res) => res.status(201).json({ attachment: req.receipt });

// ---------- Monthly entries

/** Makes this month's copy of every monthly entry whose day has come. Runs when the API starts and every few hours. */
export async function runRepeats(now = new Date()) {
  let made = 0;
  const due = await FinanceEntry.find({ 'repeat.active': true, 'repeat.nextDate': { $lte: now } });
  for (const entry of due) {
    for (let n = 0; n < 36 && entry.repeat.nextDate <= now; n++) {
      const date = entry.repeat.nextDate;
      // The nextDate check makes a second server skip a month that was just made
      const { modifiedCount } = await FinanceEntry.updateOne({ _id: entry._id, 'repeat.nextDate': date }, { 'repeat.nextDate': addMonth(date) });
      if (!modifiedCount) break;
      await FinanceEntry.create({ ...fields(entry), attachment: undefined, date, repeatOf: entry._id, byName: 'Monthly entry' });
      entry.repeat.nextDate = addMonth(date);
      made++;
    }
  }
  return made;
}

export function startRepeats() {
  const run = () => runRepeats().then((n) => n && console.log(`Added ${n} monthly finance entries`), (err) => console.error('Monthly entries failed:', err.message));
  setTimeout(run, 20e3).unref();
  setInterval(run, 6 * 3600e3).unref();
}

// ---------- For the accountant

const REVENUE_COLUMNS = ['Date', 'Type', 'Source', 'Description', 'Order', 'Method', 'Reference', 'Amount'];
const EXPENSE_COLUMNS = ['Date', 'Category', 'Vendor', 'Description', 'Method', 'Monthly', 'Receipt', 'Amount'];

export async function exportFinance(req, res) {
  const { type, format, ...q } = req.valid.query;
  if (type === 'orders') return exportOrders(req, res, { query: { ...q, format, sort: 'newest' }, ids: undefined });
  const [from, to] = periodOf(q);
  const name = `${type === 'revenue' ? 'Revenue' : 'Expenses'} ${istDate(from)} to ${istDate(new Date(to.getTime() - 1))}`;
  let header;
  let rows;
  if (type === 'revenue') {
    const [payments, entries] = await Promise.all([orderPayments(from, to), entriesBetween(from, to, { kind: 'revenue' })]);
    header = REVENUE_COLUMNS;
    rows = [
      ...payments.map((p) => [new Date(p.date), p.kind === 'refund' ? 'Order refund' : 'Order payment', p.source, p.name, p.orderNumber, METHOD_LABEL[p.method] || p.method, p.reference || '', p.kind === 'refund' ? -p.amount : p.amount]),
      ...entries.map((e) => [new Date(e.date), 'Other revenue', e.category, [e.vendor, e.description].filter(Boolean).join(': '), '', METHOD_LABEL[e.method] || e.method, '', e.amount]),
    ].sort((a, b) => a[0] - b[0]);
  } else {
    const entries = await entriesBetween(from, to, { kind: 'expense' });
    header = EXPENSE_COLUMNS;
    rows = entries.reverse().map((e) => [new Date(e.date), e.category, e.vendor, e.description, METHOD_LABEL[e.method] || e.method, e.repeat?.active || e.repeatOf ? 'Yes' : '', e.attachment?.name || (e.attachment ? 'Yes' : ''), e.amount]);
  }
  rows.push(['', '', '', '', '', '', 'Total', rows.reduce((n, r) => n + r[r.length - 1], 0)]);
  return format === 'xlsx' ? xlsx(res, name, header, rows) : csv(res, name, header, rows);
}

export async function auditLog(req, res) {
  const { entity, page, limit } = req.valid.query;
  const filter = entity ? { entity } : {};
  const [entries, total] = await Promise.all([AuditLog.find(filter).sort({ at: -1 }).skip((page - 1) * limit).limit(limit).lean(), AuditLog.countDocuments(filter)]);
  res.json({ entries, total, page, pages: Math.ceil(total / limit) });
}
