// Order requests: an order sent from the cart through Instagram or WhatsApp (models/OrderRequest.js).
import crypto from 'node:crypto';
import Order from '../models/Order.js';
import OrderRequest, { REQUEST_DAYS, REQUEST_STATUSES } from '../models/OrderRequest.js';
import { env } from '../config/env.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendEmailLater } from '../utils/emailService.js';
import { escapeRegex, newOrderNumber } from '../utils/misc.js';
import { inr } from '../utils/money.js';
import { METHOD_LABEL } from '../utils/orderEmails.js';
import { actor, afterOrderConfirmed, applyPayments, audit } from '../utils/orderOps.js';
import { priceCart } from '../utils/priceCart.js';
import { sizeName } from '../utils/sizes.js';

const DAY = 24 * 3600e3;
const found = (doc) => {
  if (!doc) throw new ApiError(404, 'Request not found');
  return doc;
};

/** REQ-4821. Four digits are easy to type in a DM; five if four keep colliding. */
async function newCode() {
  for (let i = 0; i < 8; i++) {
    const digits = i < 5 ? crypto.randomInt(1000, 10000) : crypto.randomInt(10000, 100000);
    const code = `REQ-${digits}`;
    if (!(await OrderRequest.exists({ code }))) return code;
  }
  throw new ApiError(503, 'Please try again.');
}

const lineName = (l) => `${l.title}${l.code ? ` (${l.code})` : ''}${l.size ? `, ${sizeName(l.size)}` : ''}`;
/** The lines as the customer sees them on the confirmation screen and in the WhatsApp message. */
const summaryOf = (r) => ({
  code: r.code, channel: r.channel, total: r.total, subtotal: r.subtotal, discount: r.discount, appliedOffers: r.appliedOffers, name: r.customer.name,
  items: r.items.map((l) => ({ title: l.title, code: l.code || '', size: l.size, sizeName: l.size ? sizeName(l.size) : '', qty: l.qty, price: l.price, slots: l.wall?.slots?.map((s) => ({ n: s.n, title: s.title, code: s.code || '', size: s.size })) })),
});

/** The full order, for WhatsApp, where the message can be filled in for them. */
function whatsappText(r) {
  const c = r.customer;
  const lines = r.items.map((l) => {
    const spots = l.wall?.slots?.length ? `\n${l.wall.slots.map((s) => `   Spot ${s.n}: ${s.isCustom ? 'My photo' : `${s.title}${s.code ? ` (${s.code})` : ''}`}, ${sizeName(s.size)}`).join('\n')}` : '';
    return `- ${lineName(l)} x ${l.qty}: ${inr(l.price * l.qty)}${spots}`;
  });
  return [
    `Hi! I would like to order. My order request is ${r.code}.`,
    '',
    ...lines,
    r.discount ? `Offers: -${inr(r.discount)}${r.appliedOffers?.length ? ` (${r.appliedOffers.map((o) => o.label).join(', ')})` : ''}` : '',
    `Total: ${inr(r.total)}`,
    '',
    `Name: ${c.name}`,
    `Phone: ${c.phone}`,
    c.instagramHandle ? `Instagram: @${c.instagramHandle}` : '',
    [c.city, c.pincode].filter(Boolean).length ? `City: ${[c.city, c.pincode].filter(Boolean).join(' ')}` : '',
    r.note ? `Note: ${r.note}` : '',
  ].filter((l, i, all) => l !== '' || (all[i - 1] !== '' && i > 0)).join('\n');
}

// ---------- The shop

/** Saves the cart as a request with a code. The customer sends the code in a DM; nothing is charged. */
export async function createRequest(req, res) {
  const { channel, items, customer, note, expectedTotal } = req.valid.body;
  if (channel === 'whatsapp' && !env.whatsappNumber) throw new ApiError(400, 'WhatsApp orders are not available. Please order on Instagram.');
  const cart = await priceCart(items);
  if (cart.unavailable) throw new ApiError(409, `Some items are no longer available: ${cart.lines.filter((l) => !l.available).map((l) => l.title).join(', ')}. Please remove them and try again.`);
  if (cart.minimum.add > 0) throw new ApiError(400, `The minimum order is ${inr(cart.minimum.amount)} after offers. Add ${inr(cart.minimum.add)} more to order.`, { code: 'BELOW_MINIMUM' });
  if (expectedTotal !== undefined && expectedTotal !== cart.total) throw new ApiError(409, 'Prices were just updated. Please check your new total and try again.', { code: 'PRICE_CHANGED' });

  const lines = cart.lines.map(({ index, available, reason, kind, slug, ...line }) => line);
  const request = await OrderRequest.create({
    code: await newCode(),
    channel,
    user: req.user?._id,
    customer: { ...customer, email: req.user?.email || '' },
    note,
    items: lines,
    subtotal: cart.subtotal,
    discount: cart.discount,
    appliedOffers: cart.appliedOffers,
    total: cart.total,
    timeline: [{ text: `Sent from the cart (${channel === 'whatsapp' ? 'WhatsApp' : 'Instagram'})` }],
  });
  sendEmailLater(request, 'admin_new_request', { auto: true });
  const dm = `Hi! My order request is ${request.code} (${inr(request.total)}). Name: ${request.customer.name}`;
  res.status(201).json({ request: summaryOf(request), dm, whatsapp: channel === 'whatsapp' ? whatsappText(request) : undefined });
}

// ---------- Admin > Orders > Requests

/** Requests nobody confirmed in 7 days are marked expired. They are kept, and can still be confirmed. */
export async function expireRequests(now = Date.now()) {
  const { modifiedCount } = await OrderRequest.updateMany(
    { status: 'request', createdAt: { $lt: new Date(now - REQUEST_DAYS * DAY) } },
    { $set: { status: 'expired', closedAt: new Date(now) }, $push: { timeline: { at: new Date(now), text: `Expired: not confirmed in ${REQUEST_DAYS} days` } } },
  );
  return modifiedCount;
}

export function startRequestExpiry() {
  const run = () => expireRequests().catch((err) => console.error('Request expiry failed:', err.message));
  setTimeout(run, 20e3).unref();
  setInterval(run, 3600e3).unref();
}

const adminView = (r) => ({ ...r, summary: summaryOf(r), whatsapp: whatsappText(r), instagramUrl: r.customer.instagramHandle ? `https://www.instagram.com/${r.customer.instagramHandle}/` : '' });

export async function listRequests(req, res) {
  await expireRequests();
  const { status, search, page, limit } = req.valid.query;
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search.replace(/^@/, '')), 'i');
    filter.$or = [{ code: new RegExp(escapeRegex(search.toUpperCase().replace(/^(REQ-?)?(?=\d)/, 'REQ-'))) }, { 'customer.name': rx }, { 'customer.instagramHandle': rx }, { 'customer.phone': rx }];
  }
  const [requests, total, counts] = await Promise.all([
    OrderRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    OrderRequest.countDocuments(filter),
    OrderRequest.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  res.json({ requests: requests.map(adminView), total, page, pages: Math.ceil(total / limit), counts: Object.fromEntries(REQUEST_STATUSES.map((s) => [s, counts.find((c) => c._id === s)?.n || 0])) });
}

export async function getRequest(req, res) {
  res.json({ request: adminView(found(await OrderRequest.findById(req.valid.params.id).lean())) });
}

/** Name, phone, Instagram, email, city and the note: what the customer told us in the DM. */
export async function editRequest(req, res) {
  const r = found(await OrderRequest.findById(req.valid.params.id));
  if (r.status === 'confirmed') throw new ApiError(409, 'This request is already an order. Change the order instead.');
  const before = { customer: r.customer.toObject(), note: r.note };
  r.set({ customer: req.valid.body.customer, note: req.valid.body.note });
  r.timeline.push({ byName: req.user.name, text: 'Details changed' });
  await r.save();
  await audit(req.user, 'request.edit', 'request', { id: r._id, label: r.code, before, after: { customer: req.valid.body.customer, note: r.note } });
  res.json({ request: adminView(r.toObject()) });
}

/**
 * Makes a real order from the request: the lines and prices the customer saw, the address from the DM, an order
 * ID and an invoice, and the confirmation email if there is an email address. Works once, even on a double click.
 */
export async function confirmRequest(req, res) {
  const { shippingAddress, paymentMethod, payment, sendEmail, notes } = req.valid.body;
  const claimed = await OrderRequest.findOneAndUpdate(
    { _id: req.valid.params.id, status: { $in: ['request', 'expired'] }, order: { $exists: false } },
    { $set: { status: 'confirmed', closedAt: new Date(), ...actor(req.user) } },
    { returnDocument: 'after' },
  );
  if (!claimed) {
    const r = found(await OrderRequest.findById(req.valid.params.id).lean());
    throw new ApiError(409, r.status === 'confirmed' ? `This request is already order ${r.orderNumber}.` : 'This request was rejected. It cannot be confirmed.');
  }
  let order;
  try {
    const email = shippingAddress.email || claimed.customer.email || '';
    order = new Order({
      orderNumber: newOrderNumber(),
      user: claimed.user || (email ? (await User.findOne({ email }).select('_id').lean())?._id : undefined),
      items: claimed.items,
      subtotal: claimed.subtotal,
      discount: claimed.discount,
      appliedOffers: claimed.appliedOffers,
      total: claimed.total,
      shippingAddress: { ...shippingAddress, email },
      source: claimed.channel === 'whatsapp' ? 'WhatsApp' : 'Instagram',
      instagramHandle: claimed.customer.instagramHandle,
      requestCode: claimed.code,
      notes: [notes, claimed.note && `Customer note: ${claimed.note}`].filter(Boolean).join('\n'),
      paymentMethod,
      orderStatus: 'confirmed',
      createdBy: req.user._id,
      timeline: [{ ...actor(req.user), type: 'created', text: `Confirmed from request ${claimed.code} (${claimed.channel === 'whatsapp' ? 'WhatsApp' : 'Instagram'}) by ${req.user.name}` }],
    });
    if (payment.status !== 'unpaid') {
      const paid = payment.status === 'paid' ? order.total : payment.amount;
      if (!(paid > 0)) throw new ApiError(400, 'Enter the amount paid so far.', { fields: { 'payment.amount': 'Enter the amount paid' } });
      if (payment.status === 'partial' && paid >= order.total) throw new ApiError(400, `A part payment is less than the total of ${inr(order.total)}. Choose Paid instead.`, { fields: { 'payment.amount': 'Less than the total' } });
      order.payments.push({ kind: 'payment', amount: paid, date: payment.date || new Date(), method: paymentMethod, reference: payment.reference, ...actor(req.user) });
      order.timeline.push({ ...actor(req.user), type: 'payment', text: `Payment of ${inr(paid)} by ${METHOD_LABEL[paymentMethod]}${payment.reference ? ` (${payment.reference})` : ''}` });
    }
    applyPayments(order);
    await order.save();
  } catch (err) {
    await OrderRequest.updateOne({ _id: claimed._id }, { $set: { status: claimed.closedAt && Date.now() - claimed.createdAt > REQUEST_DAYS * DAY ? 'expired' : 'request' }, $unset: { closedAt: 1, by: 1, byName: 1 } });
    throw err;
  }
  await OrderRequest.updateOne({ _id: claimed._id }, { $set: { order: order._id, orderNumber: order.orderNumber }, $push: { timeline: { byName: req.user.name, text: `Confirmed as order ${order.orderNumber}` } } });
  await audit(req.user, 'request.confirm', 'request', { id: claimed._id, label: claimed.code, after: { order: order.orderNumber, total: order.total } });
  const done = await afterOrderConfirmed(order._id, { emailCustomer: sendEmail, alertAdmin: false, user: req.user });
  res.status(201).json({ order: { _id: order._id, orderNumber: order.orderNumber }, emailed: done?.emails?.confirmed?.status === 'sent', email: done?.emails?.confirmed && { status: done.emails.confirmed.status, error: done.emails.confirmed.error } });
}

/** Not this one. The message is kept to send in the DM (Instagram has no email to send it to). */
export async function rejectRequest(req, res) {
  const r = await OrderRequest.findOneAndUpdate(
    { _id: req.valid.params.id, status: { $in: ['request', 'expired'] } },
    { $set: { status: 'rejected', answer: req.valid.body.message, closedAt: new Date(), ...actor(req.user) }, $push: { timeline: { byName: req.user.name, text: `Rejected${req.valid.body.message ? `: ${req.valid.body.message}` : ''}` } } },
    { returnDocument: 'after' },
  ).lean();
  if (!r) {
    const now = found(await OrderRequest.findById(req.valid.params.id).lean());
    throw new ApiError(409, now.status === 'confirmed' ? `This request is already order ${now.orderNumber}.` : 'This request is already rejected.');
  }
  await audit(req.user, 'request.reject', 'request', { id: r._id, label: r.code, after: { message: r.answer } });
  res.json({ request: adminView(r) });
}

export const waitingRequests = () => OrderRequest.countDocuments({ status: 'request' });
