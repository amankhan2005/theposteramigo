// Admin > Orders: the list, one order, manual orders, edits, statuses, payments, emails, invoices and labels.
import yazl from 'yazl';
import EmailLog from '../models/EmailLog.js';
import Invoice from '../models/Invoice.js';
import ScheduledEmail from '../models/ScheduledEmail.js';
import { orderLink, trackingLink } from '../utils/links.js';
import Order, { CONFIRMED, EDITABLE_STATUSES, isConfirmed } from '../models/Order.js';
import Product from '../models/Product.js';
import Settings from '../models/Settings.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendOrderEmail, buildOrderEmail, retryEmail } from '../utils/emailService.js';
import { ensureInvoice, invoiceFileName, invoiceFor, invoicePdf, reissueInvoice } from '../utils/invoice.js';
import { labelsPdf } from '../utils/labels.js';
import { normalizeOrder } from '../utils/orderShape.js';
import { DAY, istDay, monthStartIST } from '../utils/dates.js';
import { escapeRegex, newOrderNumber, startOfTodayIST } from '../utils/misc.js';
import { monthMoney } from './finance.js';
import { balanceOf, inr, orderTotals, paymentTotals } from '../utils/money.js';
import { EMAIL_NAMES, METHOD_LABEL, PAYMENT_LABEL } from '../utils/orderEmails.js';
import { actor, addPayment, afterOrderConfirmed, applyPayments, audit, cancelOrder, changeStatus, emailPayment, removePayment, STATUS_NAMES, undoCancel, undoCancelProblem, saveTracking } from '../utils/orderOps.js';
import { forShop, offerKind, priceCart } from '../utils/priceCart.js';
import { printFiles } from '../utils/storage.js';
import { checkToken, contentType, DOWNLOAD_MINUTES, downloadToken, fileList, filesOf, MAX_ZIP_ORDERS, sendZip } from '../utils/orderFiles.js';
import { csv, xlsx } from '../utils/sheets.js';

const found = (doc, what = 'Order') => {
  if (!doc) throw new ApiError(404, `${what} not found`);
  return doc;
};
const plainAddress = (order) => { const { _id, ...a } = order.toObject().shippingAddress || {}; return a; };

// ---------- The list

/** The filter for a list of orders, from the query. Abandoned online checkouts are only shown when asked for. */
export function orderFilter({ search, status, payment, method, source, from, to }) {
  const and = [];
  if (status === 'abandoned') and.push({ source: 'Website', paymentMethod: 'razorpay', paymentStatus: 'unpaid' });
  else {
    and.push(CONFIRMED);
    if (status === 'open') and.push({ orderStatus: { $in: EDITABLE_STATUSES } });
    else if (status === 'to_ship') and.push({ orderStatus: { $in: ['confirmed', 'printing', 'packed'] } });
    else if (status) and.push({ orderStatus: status });
  }
  if (payment) and.push({ paymentStatus: payment });
  if (method) and.push({ paymentMethod: method });
  if (source) and.push({ source });
  if (from) and.push({ createdAt: { $gte: istDay(from) } });
  if (to) and.push({ createdAt: { $lt: new Date(istDay(to).getTime() + DAY) } });
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const digits = search.replace(/\D/g, '');
    and.push({ $or: [
      { orderNumber: rx }, { 'shippingAddress.name': rx }, { 'shippingAddress.email': rx }, { instagramHandle: new RegExp(escapeRegex(search.replace(/^@/, '')), 'i') },
      { 'items.code': rx }, { 'invoice.number': rx },
      ...(digits.length >= 4 ? [{ 'shippingAddress.phone': new RegExp(escapeRegex(digits.slice(-10))) }] : []),
    ] });
  }
  return { $and: and };
}

const SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, total_desc: { total: -1, createdAt: -1 }, total_asc: { total: 1, createdAt: -1 } };
const LIST_FIELDS = 'orderNumber createdAt shippingAddress.name shippingAddress.city shippingAddress.phone items.title items.qty items.isCustom items.size total amountPaid paymentStatus paymentMethod orderStatus source instagramHandle courier trackingId invoice.number';

export async function listOrders(req, res) {
  const q = req.valid.query;
  const filter = orderFilter(q);
  const sort = q.sort === 'due_desc' ? null : SORTS[q.sort];
  const query = sort
    ? Order.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit).select(LIST_FIELDS).lean()
    : Order.aggregate([{ $match: filter }, { $addFields: { due: { $subtract: ['$total', '$amountPaid'] } } }, { $sort: { due: -1, createdAt: -1 } }, { $skip: (q.page - 1) * q.limit }, { $limit: q.limit }]);
  const [orders, total, counts] = await Promise.all([
    query,
    Order.countDocuments(filter),
    // How many of each status, for the chips. The other filters still apply.
    Order.aggregate([{ $match: orderFilter({ ...q, status: undefined }) }, { $group: { _id: '$orderStatus', n: { $sum: 1 } } }]),
  ]);
  res.json({
    orders: orders.map(normalizeOrder).map((o) => ({ ...o, due: Math.max(0, o.total - o.amountPaid) })),
    total, page: q.page, pages: Math.ceil(total / q.limit),
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
  });
}

// ---------- One order

const withPrintFiles = (order) => ({
  ...order,
  items: order.items.map((i) => {
    if (i.customImage) return { ...i, files: printFiles(i) };
    return i.pack?.prints?.length ? { ...i, pack: { ...i.pack, prints: i.pack.prints.map((p) => ({ ...p, files: printFiles({ customImage: p.photo }) })) } } : i;
  }),
});

async function orderView(id) {
  const order = normalizeOrder(found(await Order.findById(id).lean()));
  const [emails, invoices, scheduled, settings] = await Promise.all([
    EmailLog.find({ order: order._id }).sort({ createdAt: -1 }).lean(),
    Invoice.find({ order: order._id }).select('number version createdAt').sort({ version: -1 }).lean(),
    ScheduledEmail.find({ order: order._id }).sort({ dueAt: 1 }).lean(),
    Settings.get(),
  ]);
  const files = await fileList(order).catch(() => []);
  return {
    order: { ...withPrintFiles(order), balance: balanceOf(order), confirmed: isConfirmed(order), editable: EDITABLE_STATUSES.includes(order.orderStatus), cancellable: EDITABLE_STATUSES.includes(order.orderStatus), undoCancel: order.orderStatus === 'cancelled' && !undoCancelProblem(order), trackingLink: trackingLink(order, settings), customerLink: orderLink(order) },
    emails, invoices, files, scheduled,
  };
}

// ---------- Print files: signed links that last 30 minutes, for the admin who asked

/** A download link for one or more orders (the order page, the orders list, the print queue). */
export async function downloadLink(req, res) {
  const ids = req.valid.body.ids;
  if (ids.length > MAX_ZIP_ORDERS) throw new ApiError(400, `Choose at most ${MAX_ZIP_ORDERS} orders for one ZIP.`);
  const count = await Order.countDocuments({ _id: { $in: ids } });
  if (!count) throw new ApiError(404, 'Order not found');
  await audit(req.user, 'order.files', 'order', { label: `Print files of ${ids.length} order${ids.length === 1 ? '' : 's'}`, after: { ids } });
  res.json({ token: downloadToken(req.user, ids), minutes: DOWNLOAD_MINUTES });
}

export async function downloadFile(req, res) {
  const { id, key } = req.valid.params;
  checkToken(req.valid.query.t, req.user, id);
  const order = normalizeOrder(found(await Order.findById(id).lean()));
  const file = found((await filesOf(order)).find((f) => f.key === key), 'File');
  let buffer;
  try {
    buffer = await file.read();
  } catch (err) {
    console.error(`Print file ${file.name} failed:`, err.message);
    throw new ApiError(502, 'We could not open this file. Please try again in a minute.');
  }
  res.set({ 'Content-Type': contentType(file.name), 'Content-Disposition': `attachment; filename="${file.name}"`, 'Cache-Control': 'private, no-store' });
  res.send(buffer);
}

export async function downloadOrderZip(req, res) {
  const { id } = req.valid.params;
  checkToken(req.valid.query.t, req.user, id);
  const order = normalizeOrder(found(await Order.findById(id).lean()));
  const files = await filesOf(order);
  if (!files.length) throw new ApiError(404, 'This order has no print files.');
  await sendZip(res, `${order.orderNumber} print files.zip`, files);
}

/** Every chosen order in one ZIP, a folder per order. */
export async function downloadOrdersZip(req, res) {
  const ids = checkToken(req.valid.query.t, req.user);
  const orders = (await Order.find({ _id: { $in: ids } }).sort({ createdAt: 1 }).lean()).map(normalizeOrder);
  const files = [];
  for (const o of orders) files.push(...(await filesOf(o)).map((f) => ({ ...f, folder: o.orderNumber })));
  if (!files.length) throw new ApiError(404, 'These orders have no print files.');
  await sendZip(res, `Print files ${orders.length} orders ${new Date().toISOString().slice(0, 10)}.zip`, files);
}

export async function getOrder(req, res) {
  res.json(await orderView(req.valid.params.id));
}

// ---------- Prices of a manual order or an edit

/**
 * Lines and totals from what the admin typed. A line is one of: a poster and size from the catalogue, a customer
 * photo, a line typed in (name, price, quantity) or a line already on the order (keep). A price typed in replaces
 * the shop price. The combo offers count every line except the typed-in ones, unless a discount is typed in.
 */
async function priceOrder({ items, discount, extraDiscount, shippingFee }, existing) {
  const settings = await Settings.get();
  const fromShop = items.map((i, n) => ({ ...i, n })).filter((i) => i.keep === undefined && !i.extra);
  const priced = fromShop.length ? await priceCart(fromShop.map(({ productId, size, isCustom, customImage, crop, qty }) => (isCustom ? { isCustom, size, customImage, crop, qty } : { productId, size, qty })), { admin: true }) : { lines: [] };
  const bad = priced.lines.filter((l) => !l.available);
  if (bad.length) throw new ApiError(400, `Check these lines: ${bad.map((l) => `${l.title} (${l.reason})`).join(', ')}`);
  const byInput = new Map(fromShop.map((i, k) => [i.n, priced.lines[k]]));

  const lines = items.map((input, n) => {
    if (input.keep !== undefined) {
      const old = existing?.items?.[input.keep];
      if (!old) throw new ApiError(400, 'A line of this order is missing. Reload the page and try again.');
      return { ...old, qty: input.qty, price: input.price ?? old.price };
    }
    if (input.extra) return { title: input.title, price: input.price, qty: input.qty, extra: true };
    const { product, code, title, size, image, isCustom, customImage, crop, price } = byInput.get(n);
    return { product, code, title, size, image, isCustom, customImage, crop, price: input.price ?? price, qty: input.qty };
  });
  const offerLines = lines.filter((l) => !l.extra).map((l) => ({ price: l.price, qty: l.qty, kind: offerKind(l.size, settings) }));
  const totals = orderTotals({ lines: offerLines, extras: lines.filter((l) => l.extra), settings, discount, extraDiscount, shippingFee });
  return { lines, totals, settings };
}

export async function priceAdminOrder(req, res) {
  const existing = req.valid.body.orderId ? await Order.findById(req.valid.body.orderId).lean() : null;
  const { lines, totals } = await priceOrder(req.valid.body, existing);
  res.json({ lines: lines.map(({ title, code, size, image, price, qty, extra, isCustom }) => ({ title, code, size, image, price, qty, extra, isCustom })), totals });
}

/** The account to put the order under: the one chosen, or the one with the same email. Customers then see it in "Your orders". */
async function accountFor({ userId, email }) {
  if (userId) return (await User.exists({ _id: userId })) ? userId : undefined;
  if (email) return (await User.findOne({ email }).select('_id').lean())?._id;
  return undefined;
}

// ---------- New order (Instagram, WhatsApp, an event…)

export async function createAdminOrder(req, res) {
  const body = req.valid.body;
  const { userId, ...address } = body.customer;
  const { lines, totals } = await priceOrder(body);
  const order = new Order({
    orderNumber: newOrderNumber(),
    user: await accountFor({ userId, email: address.email }),
    items: lines,
    ...totals,
    shippingAddress: address,
    source: body.source,
    instagramHandle: body.instagramHandle,
    notes: body.notes,
    paymentMethod: body.paymentMethod,
    orderStatus: 'new',
    createdBy: req.user._id,
    timeline: [{ ...actor(req.user), type: 'created', text: `Order typed in by ${req.user.name} (${body.source})` }],
  });
  const { status, amount, date = new Date(), reference } = body.payment;
  if (status !== 'unpaid') {
    const paid = status === 'paid' ? order.total : amount;
    if (!(paid > 0)) throw new ApiError(400, 'Enter the amount paid so far.', { fields: { 'payment.amount': 'Enter the amount paid' } });
    if (status === 'partial' && paid >= order.total) throw new ApiError(400, `A part payment is less than the total of ${inr(order.total)}. Choose Paid instead.`, { fields: { 'payment.amount': 'Less than the total' } });
    order.payments.push({ kind: 'payment', amount: paid, date, method: body.paymentMethod, reference, ...actor(req.user) });
    order.timeline.push({ ...actor(req.user), type: 'payment', text: `Payment of ${inr(paid)} by ${METHOD_LABEL[body.paymentMethod]}${reference ? ` (${reference})` : ''}` });
  }
  applyPayments(order);
  await order.save();
  await audit(req.user, 'order.create', 'order', { id: order._id, label: order.orderNumber, after: { total: order.total, source: order.source, paymentStatus: order.paymentStatus, items: lines.length } });
  const done = await afterOrderConfirmed(order._id, { emailCustomer: body.sendEmail, user: req.user });
  res.status(201).json({ ...(await orderView(order._id)), emailed: Boolean(done?.emails?.confirmed?.status === 'sent') });
}

// ---------- Edit an order before it ships

const moneyFields = (o) => ({ subtotal: o.subtotal, discount: o.discount, extraDiscount: o.extraDiscount, shippingFee: o.shippingFee, total: o.total });
const itemsText = (items) => items.map((i) => `${i.qty} × ${i.title}${i.code ? ` (${i.code})` : ''}${i.size && !i.extra ? ` ${i.size}` : ''} @ ${i.price}`).join('; ');

export async function editAdminOrder(req, res) {
  const order = found(await Order.findById(req.valid.params.id));
  if (!EDITABLE_STATUSES.includes(order.orderStatus)) throw new ApiError(409, `This order is ${STATUS_NAMES[order.orderStatus].toLowerCase()}, so it can no longer be changed.`);
  const body = req.valid.body;
  const { userId, ...address } = body.customer;
  const { lines, totals } = await priceOrder(body, order.toObject());
  const before = { items: itemsText(order.items), address: plainAddress(order), ...moneyFields(order), source: order.source, instagramHandle: order.instagramHandle, notes: order.notes, paymentMethod: order.paymentMethod };

  order.set({ items: lines, ...totals, shippingAddress: address, source: body.source, instagramHandle: body.instagramHandle, notes: body.notes, paymentMethod: body.paymentMethod });
  if (userId || (!order.user && address.email)) order.user = (await accountFor({ userId, email: address.email })) || order.user;
  applyPayments(order);

  const after = { items: itemsText(order.items), address: plainAddress(order), ...moneyFields(order), source: order.source, instagramHandle: order.instagramHandle, notes: order.notes, paymentMethod: order.paymentMethod };
  const changed = [];
  if (before.items !== after.items) changed.push('items');
  if (JSON.stringify(before.address) !== JSON.stringify(after.address)) changed.push('address');
  if (before.total !== after.total || before.discount !== after.discount || before.extraDiscount !== after.extraDiscount || before.shippingFee !== after.shippingFee) changed.push(`prices (total ${inr(before.total)} → ${inr(after.total)})`);
  if (before.source !== after.source || before.instagramHandle !== after.instagramHandle) changed.push('source');
  if (before.notes !== after.notes) changed.push('notes');
  if (before.paymentMethod !== after.paymentMethod) changed.push('payment method');
  if (!changed.length) return res.json(await orderView(order._id));

  order.timeline.push({ ...actor(req.user), type: 'edit', text: `Changed ${changed.join(', ')}` });
  // The invoice shows items, address and prices: a new version when any of them changed
  if (order.invoice?.number && changed.some((c) => /^(items|address|prices|payment)/.test(c))) await reissueInvoice(order);
  await order.save();
  await audit(req.user, 'order.edit', 'order', { id: order._id, label: order.orderNumber, before, after });
  res.json(await orderView(order._id));
}

export async function saveNotes(req, res) {
  const order = found(await Order.findById(req.valid.params.id));
  const before = order.notes;
  order.notes = req.valid.body.notes;
  await order.save();
  await audit(req.user, 'order.notes', 'order', { id: order._id, label: order.orderNumber, before: { notes: before }, after: { notes: order.notes } });
  res.json(await orderView(order._id));
}

// ---------- Status, shipping and payments

export async function setStatus(req, res) {
  const { status, sendEmail, reason, note, ...shipping } = req.valid.body;
  const order = found(await Order.findById(req.valid.params.id));
  if (status === 'cancelled') {
    const { emails } = await cancelOrder(order, { reason: reason || 'Other', note: note || (reason ? '' : 'Cancelled from the status menu'), sendEmail }, req.user);
    return res.json({ ...(await orderView(order._id)), email: emails.customer && { status: emails.customer.status, error: emails.customer.error } });
  }
  // An online order that was never paid can only be cancelled
  if (!isConfirmed(order)) throw new ApiError(409, 'This online payment was never finished. Record a payment first, or cancel it.');
  const { email } = await changeStatus(order, status, { shipping, sendEmail, user: req.user });
  res.json({ ...(await orderView(order._id)), email: email && { status: email.status, error: email.error } });
}

/** Cancel with a reason, an optional refund and the emails (utils/orderOps.js cancelOrder). */
export async function cancel(req, res) {
  const order = found(await Order.findById(req.valid.params.id));
  const { emails } = await cancelOrder(order, req.valid.body, req.user);
  res.json({ ...(await orderView(order._id)), email: emails.customer && { status: emails.customer.status, error: emails.customer.error } });
}

export async function uncancel(req, res) {
  const order = found(await Order.findById(req.valid.params.id));
  await undoCancel(order, req.user);
  res.json(await orderView(order._id));
}

/** Courier and tracking, changed without changing the status. */
export async function saveShipping(req, res) {
  const { sendEmail = true, ...changes } = req.valid.body;
  const order = found(await Order.findById(req.valid.params.id));
  const { email } = await saveTracking(order, changes, { sendEmail, user: req.user });
  res.json({ ...(await orderView(order._id)), email: email && { status: email.status, error: email.error } });
}

export async function recordPayment(req, res) {
  const { sendEmail, ...payment } = req.valid.body;
  let order = found(await Order.findById(req.valid.params.id));
  const wasConfirmed = isConfirmed(order);
  order = await addPayment(order, payment, req.user);
  // An online order that is paid by another way is real now: invoice and emails
  const confirmedNow = !wasConfirmed && isConfirmed(order);
  if (confirmedNow) await afterOrderConfirmed(order._id, { user: req.user });
  // The payment or refund email (the confirmed email already says the order is paid)
  let email = null;
  if (sendEmail && !confirmedNow) email = await emailPayment(order, order.payments[order.payments.length - 1], req.user);
  res.status(201).json({ ...(await orderView(order._id)), email: email && { status: email.status, error: email.error } });
}

export async function deletePayment(req, res) {
  const order = found(await Order.findById(req.valid.params.id));
  await removePayment(order, req.valid.params.paymentId, req.user);
  res.json(await orderView(order._id));
}

// ---------- Emails

export async function previewEmail(req, res) {
  const order = found(await Order.findById(req.valid.params.id));
  const { type } = req.valid.params;
  const { subject: s, message: m, status, courier, trackingId, trackingUrl } = req.valid.query;
  const custom = type === 'custom' ? { subject: s || 'A message about your order', message: m || 'Your message will appear here.' } : undefined;
  // The status dialog shows the email as it will be after the change (not saved)
  if (status) order.orderStatus = status;
  for (const [k, v] of Object.entries({ courier, trackingId, trackingUrl })) if (v !== undefined) order[k] = v;
  const event = type === 'tracking' ? `${req.query.updated === 'true' ? 'changed' : 'added'}:` : undefined;
  const { subject, html, text, attachments } = await buildOrderEmail(order, type, custom, { event });
  res.json({ subject, html, text, attachments: attachments.map((a) => a.filename), name: EMAIL_NAMES[type] });
}

/** Sent by hand from the order page. Always sends, even if the same email went before. */
export async function sendEmail(req, res) {
  const { type, to, subject, message } = req.valid.body;
  let order = found(await Order.findById(req.valid.params.id));
  if (['confirmed', 'invoice'].includes(type) && isConfirmed(order)) order = await ensureInvoice(order);
  const log = await sendOrderEmail(order, type, { to, custom: type === 'custom' ? { subject, message } : undefined, ...actor(req.user) });
  await audit(req.user, 'email.send', 'email', { id: order._id, label: `${EMAIL_NAMES[type]} for ${order.orderNumber}`, after: { to: log.to, status: log.status, error: log.error } });
  res.status(201).json({ ...(await orderView(order._id)), email: { status: log.status, error: log.error } });
}

export async function retry(req, res) {
  const log = found(await retryEmail(req.valid.params.id, actor(req.user)), 'Email');
  await audit(req.user, 'email.retry', 'email', { id: log.order, label: `${EMAIL_NAMES[log.type]} to ${log.to}`, after: { status: log.status, error: log.error } });
  res.json({ email: log });
}

/** Emails that did not go, for the dashboard and Admin > Emails. */
export async function listEmails(req, res) {
  const { status, page, limit } = req.valid.query;
  const filter = status === 'problem' ? { status: { $in: ['failed', 'retrying', 'bounced', 'complained'] } } : status ? { status } : {};
  const [emails, total] = await Promise.all([
    EmailLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('order', 'orderNumber').populate('request', 'code').populate('creator', 'name').populate('review', 'name').lean(),
    EmailLog.countDocuments(filter),
  ]);
  res.json({ emails, total, page, pages: Math.ceil(total / limit) });
}

// ---------- Invoices and labels

const pdf = (res, name, buffer, download) => {
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${name}"`, 'Cache-Control': 'private, no-store' });
  res.send(buffer);
};

export async function invoice(req, res) {
  let order = found(await Order.findById(req.valid.params.id));
  if (!isConfirmed(order)) throw new ApiError(409, 'This online payment was never finished, so there is no invoice.');
  order = await ensureInvoice(order);
  const inv = found(await invoiceFor(order, req.valid.query.version), 'Invoice');
  pdf(res, invoiceFileName(inv), await invoicePdf(inv), req.query.download === '1');
}

const chosen = async (ids) => {
  const orders = await Order.find({ _id: { $in: ids } });
  const order = new Map(orders.map((o) => [String(o._id), o]));
  return ids.map((id) => order.get(String(id))).filter(Boolean); // in the order they were chosen
};

export async function invoicesZip(req, res) {
  const orders = (await chosen(req.valid.query.ids)).filter(isConfirmed);
  if (!orders.length) throw new ApiError(400, 'None of these orders can have an invoice.');
  const zip = new yazl.ZipFile();
  for (const o of orders) {
    const inv = await invoiceFor(await ensureInvoice(o));
    zip.addBuffer(await invoicePdf(inv), invoiceFileName(inv));
  }
  zip.end();
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="Invoices ${new Date().toISOString().slice(0, 10)}.zip"`, 'Cache-Control': 'no-store' });
  zip.outputStream.pipe(res);
}

export async function labels(req, res) {
  const { ids, format, slip } = req.valid.query;
  const orders = await chosen(ids);
  if (!orders.length) throw new ApiError(400, 'Choose at least one order.');
  pdf(res, `Labels ${format} ${new Date().toISOString().slice(0, 10)}.pdf`, await labelsPdf(orders.map(normalizeOrder), await Settings.get(), { format, slip }), false);
}

// ---------- Many orders at once

export async function bulkStatus(req, res) {
  const { ids, status, courier, later, sendEmail, reason, note } = req.valid.body;
  const results = [];
  for (const order of await chosen(ids)) {
    try {
      if (status === 'cancelled') {
        const { emails } = await cancelOrder(order, { reason: reason || 'Other', note: note || (reason ? '' : 'Cancelled with other orders'), sendEmail }, req.user);
        results.push({ id: order._id, orderNumber: order.orderNumber, ok: true, email: emails.customer?.status });
        continue;
      }
      if (!isConfirmed(order)) throw new ApiError(409, 'online payment never finished');
      const { email } = await changeStatus(order, status, { shipping: { ...(courier && { courier }), later }, sendEmail, user: req.user });
      results.push({ id: order._id, orderNumber: order.orderNumber, ok: true, email: email?.status });
    } catch (err) {
      results.push({ id: order._id, orderNumber: order.orderNumber, ok: false, error: err.message });
    }
  }
  res.json({ results, done: results.filter((r) => r.ok).length });
}

const ORDER_COLUMNS = [
  ['Order ID', (o) => o.orderNumber], ['Date', (o) => new Date(o.createdAt)], ['Invoice', (o) => o.invoice?.number || ''], ['Source', (o) => o.source], ['Instagram', (o) => (o.instagramHandle ? `@${o.instagramHandle}` : '')],
  ['Customer', (o) => o.shippingAddress?.name], ['Phone', (o) => o.shippingAddress?.phone], ['Email', (o) => o.shippingAddress?.email || ''],
  ['City', (o) => o.shippingAddress?.city], ['State', (o) => o.shippingAddress?.state], ['Pincode', (o) => o.shippingAddress?.pincode],
  ['Items', (o) => o.items.map((i) => `${i.qty} x ${i.title}${i.code ? ` (${i.code})` : ''}`).join('; ')], ['Quantity', (o) => o.items.reduce((n, i) => n + i.qty, 0)],
  ['Subtotal', (o) => o.subtotal], ['Offer discount', (o) => o.discount], ['Extra discount', (o) => o.extraDiscount || 0], ['Delivery', (o) => o.shippingFee || 0], ['Total', (o) => o.total],
  ['Paid', (o) => paymentTotals(o.payments).net], ['Balance due', (o) => balanceOf(o).due], ['Payment status', (o) => PAYMENT_LABEL[o.paymentStatus] || o.paymentStatus], ['Payment method', (o) => METHOD_LABEL[o.paymentMethod] || o.paymentMethod],
  ['Status', (o) => STATUS_NAMES[o.orderStatus] || o.orderStatus], ['Courier', (o) => o.courier || ''], ['Tracking ID', (o) => o.trackingId || ''],
];

/** Orders as a spreadsheet: the chosen ones (ids), or every order that matches the filters. */
export async function exportOrders(req, res, { query = req.valid.query, ids = req.query.ids } = {}) {
  const filter = ids ? { _id: { $in: String(ids).split(',').filter((id) => /^[a-f\d]{24}$/i.test(id)) } } : orderFilter(query);
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(20000).lean();
  const rows = orders.map((o) => ORDER_COLUMNS.map(([, get]) => get(o)));
  const header = ORDER_COLUMNS.map(([name]) => name);
  const name = `Orders ${new Date().toISOString().slice(0, 10)}`;
  if (query.format === 'xlsx' || req.query.format === 'xlsx') return xlsx(res, name, header, rows);
  return csv(res, name, header, rows);
}

// ---------- Finding customers and posters for a manual order

export async function findCustomers(req, res) {
  const { search } = req.valid.query;
  if (search.length < 2) return res.json({ customers: [] });
  const rx = new RegExp(escapeRegex(search), 'i');
  const digits = search.replace(/\D/g, '');
  const phone = digits.length >= 4 ? [{ phone: new RegExp(escapeRegex(digits)) }] : [];
  const [users, orders] = await Promise.all([
    User.find({ $or: [{ name: rx }, { email: rx }, ...phone] }).limit(8).lean(),
    Order.find({ $or: [{ 'shippingAddress.name': rx }, { 'shippingAddress.email': rx }, { instagramHandle: new RegExp(escapeRegex(search.replace(/^@/, '')), 'i') }, ...(phone.length ? [{ 'shippingAddress.phone': phone[0].phone }] : [])] })
      .sort({ createdAt: -1 }).limit(30).select('shippingAddress user instagramHandle createdAt').lean(),
  ]);
  const people = [];
  const seen = new Set();
  for (const u of users) {
    const a = u.addresses?.[u.addresses.length - 1] || {};
    seen.add(`u:${u._id}`);
    if (u.phone || a.phone) seen.add(`p:${a.phone || u.phone}`);
    people.push({ userId: u._id, name: a.name || u.name, phone: a.phone || u.phone || '', email: u.email, address: a.address || '', landmark: a.landmark || '', city: a.city || '', state: a.state || '', pincode: a.pincode || '', note: 'Has an account' });
  }
  for (const o of orders) {
    const a = o.shippingAddress;
    if (seen.has(`p:${a.phone}`) || (o.user && seen.has(`u:${o.user}`))) continue;
    seen.add(`p:${a.phone}`);
    people.push({ userId: o.user, name: a.name, phone: a.phone, email: a.email || '', address: a.address, landmark: a.landmark || '', city: a.city, state: a.state, pincode: a.pincode, instagramHandle: o.instagramHandle, note: `Ordered on ${new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` });
  }
  res.json({ customers: people.slice(0, 10) });
}

export async function findPosters(req, res) {
  const { search } = req.valid.query;
  const settings = await Settings.get();
  const code = /^(tpa-?)?\d{1,4}$/i.test(search) ? `TPA-${search.replace(/\D/g, '').padStart(4, '0')}` : null;
  const filter = !search ? { isActive: true } : code ? { code } : { $or: [{ title: new RegExp(escapeRegex(search), 'i') }, { code: new RegExp(escapeRegex(search), 'i') }] };
  const products = await Product.find(filter).sort({ isActive: -1, createdAt: -1 }).limit(12).lean();
  res.json({ products: products.map((p) => { const { _id, title, code: c, images, options, isActive, type } = forShop(p, settings); return { _id, title, code: c, image: images?.[0]?.url || '', options, isActive, type }; }) });
}

// ---------- Dashboard

export async function dashboard(_req, res) {
  const today = startOfTodayIST();
  const monthStart = monthStartIST();
  const [newOrders, toShip, unpaid, unpaidAmount, emailProblems, money, recent, today_] = await Promise.all([
    Order.countDocuments({ $and: [CONFIRMED, { orderStatus: 'new' }] }),
    Order.countDocuments({ $and: [CONFIRMED, { orderStatus: { $in: ['confirmed', 'printing', 'packed'] } }] }),
    Order.countDocuments({ $and: [CONFIRMED, { paymentStatus: { $in: ['unpaid', 'partial'] }, orderStatus: { $nin: ['cancelled', 'returned'] } }] }),
    Order.aggregate([{ $match: { $and: [CONFIRMED, { paymentStatus: { $in: ['unpaid', 'partial'] }, orderStatus: { $nin: ['cancelled', 'returned'] } }] } }, { $group: { _id: null, due: { $sum: { $subtract: ['$total', '$amountPaid'] } } } }]),
    EmailLog.countDocuments({ status: { $in: ['failed', 'bounced', 'complained'] } }),
    monthMoney(monthStart, new Date()),
    Order.find(CONFIRMED).sort({ createdAt: -1 }).limit(8).select(LIST_FIELDS).lean(),
    Order.countDocuments({ $and: [CONFIRMED, { createdAt: { $gte: today } }] }),
  ]);
  res.json({ newOrders, toShip, unpaid, unpaidAmount: unpaidAmount[0]?.due || 0, emailProblems, month: money, ordersToday: today_, recent: recent.map(normalizeOrder).map((o) => ({ ...o, due: Math.max(0, o.total - o.amountPaid) })) });
}
