// What happens to an order after it is made: status changes, payments, the invoice, emails and the audit log.
import AuditLog from '../models/AuditLog.js';
import Order, { CLOSED_STATUSES, EDITABLE_STATUSES } from '../models/Order.js';
import Settings from '../models/Settings.js';
import { ApiError } from './ApiError.js';
import { sendOrderEmail } from './emailService.js';
import { cancelScheduled, scheduleReviewEmails } from './scheduler.js';
import { ensureInvoice, reissueInvoice } from './invoice.js';
import { balanceOf, inr, paymentStatusOf, paymentTotals } from './money.js';
import { METHOD_LABEL } from './orderEmails.js';

export const STATUS_NAMES = { new: 'New', confirmed: 'Confirmed', printing: 'Printing', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };
/** Emails a status change sends (cancelling goes through cancelOrder, which sends its own). Each can be off in Settings. */
export const STATUS_EMAIL = { confirmed: 'confirmed', printing: 'printing', packed: 'packed', shipped: 'shipped', out_for_delivery: 'out_for_delivery', delivered: 'delivered' };
/** "Undo cancel" works for this long, and only if nothing was refunded since. */
export const UNDO_CANCEL_MS = 24 * 3600e3;

export const actor = (user) => (user ? { by: user._id, byName: user.name } : {});

/** Writes who changed what. Never fails the request it belongs to. */
export async function audit(user, action, entity, { id, label, before, after } = {}) {
  try {
    await AuditLog.create({ ...actor(user), action, entity, entityId: id, label, before, after });
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

/** Amount paid and payment status, from the payments on the order. */
export function applyPayments(order) {
  order.amountPaid = paymentTotals(order.payments).net;
  order.paymentStatus = paymentStatusOf(order.total, order.payments);
  return order;
}

const note = (order, user, type, text) => order.timeline.push({ at: new Date(), ...actor(user), type, text });

/**
 * A new order is real: give it an invoice, then email the customer (if asked and there is an address) and the admin.
 * Each email goes once per order, however often this runs.
 */
export async function afterOrderConfirmed(orderId, { emailCustomer = true, alertAdmin = true, user } = {}) {
  let order = await Order.findById(orderId);
  if (!order) return null;
  order = await ensureInvoice(order, await Settings.get());
  const emails = {};
  if (emailCustomer) emails.confirmed = await sendOrderEmail(order, 'confirmed', { auto: true, ...actor(user) });
  if (alertAdmin) emails.admin = await sendOrderEmail(order, 'admin_new_order', { auto: true });
  return { order: await Order.findById(orderId), emails };
}

/**
 * Move an order to another status. shipping: { courier, trackingId, trackingUrl } when it ships.
 * sendEmail: send the email that goes with the new status (shipped, delivered, cancelled), once per order.
 */
export async function changeStatus(order, status, { shipping = {}, sendEmail = false, user } = {}) {
  const before = { orderStatus: order.orderStatus, courier: order.courier, trackingId: order.trackingId, trackingUrl: order.trackingUrl, paymentStatus: order.paymentStatus };
  if (status === 'shipped') {
    const courier = (shipping.courier ?? order.courier ?? '').trim();
    // "Add tracking later": shipped without a courier yet; the tracking email goes when it is added
    if (!courier && !shipping.later) throw new ApiError(400, 'Enter the courier, or choose Add tracking later.', { fields: { courier: 'Enter the courier' } });
    order.set({ courier, trackingId: (shipping.trackingId ?? order.trackingId ?? '').trim(), trackingUrl: (shipping.trackingUrl ?? order.trackingUrl ?? '').trim() });
  }
  const from = order.orderStatus;
  if (from !== status) {
    order.orderStatus = status;
    const now = new Date();
    if (status === 'shipped' || (status === 'out_for_delivery' && !order.shippedAt)) order.shippedAt = now;
    if (status === 'delivered') order.deliveredAt = now;
    order.statusAt = { ...(order.statusAt || {}), [status]: now };
    order.markModified('statusAt');
    order.closedAt = CLOSED_STATUSES.includes(status) ? now : undefined;
    note(order, user, 'status', `${STATUS_NAMES[from] || from} → ${STATUS_NAMES[status]}${status === 'shipped' ? ` (${[order.courier, order.trackingId].filter(Boolean).join(', ')})` : ''}`);
    // Cash is collected at the door, so a delivered Cash on Delivery order has been paid
    const { due } = balanceOf(order);
    if (status === 'delivered' && order.paymentMethod === 'cod' && due > 0) {
      order.payments.push({ kind: 'payment', amount: due, date: now, method: 'cod', note: 'Collected on delivery', ...actor(user) });
      applyPayments(order);
      note(order, user, 'payment', `${inr(due)} collected on delivery`);
    }
  }
  await order.save();
  await audit(user, 'order.status', 'order', { id: order._id, label: order.orderNumber, before, after: { orderStatus: order.orderStatus, courier: order.courier, trackingId: order.trackingId, trackingUrl: order.trackingUrl, paymentStatus: order.paymentStatus } });
  let email = null;
  if (sendEmail && STATUS_EMAIL[status]) email = await sendOrderEmail(order, STATUS_EMAIL[status], { auto: true, ...actor(user) });
  // Reviews are asked for a few days after delivery, never for an order that came back
  if (status === 'delivered' && from !== status) await scheduleReviewEmails(order);
  if (['returned', 'cancelled'].includes(status)) await cancelScheduled(order._id, `The order was ${STATUS_NAMES[status].toLowerCase()}`);
  return { order: await Order.findById(order._id), email };
}

/**
 * Courier and tracking changed on the order page. Once the order has shipped, a new or changed tracking ID emails
 * the customer ("Your tracking details are here" or "Updated tracking details"), once per tracking ID.
 */
export async function saveTracking(order, changes, { sendEmail = true, user } = {}) {
  const before = { courier: order.courier, trackingId: order.trackingId, trackingUrl: order.trackingUrl };
  order.set(Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v).trim()])));
  if (JSON.stringify(before) === JSON.stringify({ courier: order.courier, trackingId: order.trackingId, trackingUrl: order.trackingUrl })) return { order, email: null };
  note(order, user, 'edit', `Shipping details: ${[order.courier, order.trackingId].filter(Boolean).join(', ') || 'cleared'}`);
  await order.save();
  await audit(user, 'order.shipping', 'order', { id: order._id, label: order.orderNumber, before, after: { courier: order.courier, trackingId: order.trackingId, trackingUrl: order.trackingUrl } });
  let email = null;
  const shipped = ['shipped', 'out_for_delivery'].includes(order.orderStatus);
  const newId = order.trackingId && order.trackingId !== before.trackingId;
  if (sendEmail && shipped && newId) email = await sendOrderEmail(order, 'tracking', { auto: true, event: `${before.trackingId ? 'changed' : 'added'}:${order.trackingId}`, ...actor(user) });
  return { order: await Order.findById(order._id), email };
}

/** Record money received or given back. */
export async function addPayment(order, { kind = 'payment', amount, date, method, reference = '', note: text = '' }, user) {
  const before = { amountPaid: order.amountPaid, paymentStatus: order.paymentStatus };
  if (kind === 'refund' && amount > paymentTotals(order.payments).net) throw new ApiError(400, `You can refund at most ${inr(paymentTotals(order.payments).net)}, the amount paid so far.`);
  order.payments.push({ kind, amount, date, method, reference, note: text, ...actor(user) });
  applyPayments(order);
  note(order, user, 'payment', `${kind === 'refund' ? 'Refund' : 'Payment'} of ${inr(amount)} by ${METHOD_LABEL[method] || method}${reference ? ` (${reference})` : ''}`);
  await order.save();
  await audit(user, kind === 'refund' ? 'order.refund' : 'order.payment', 'order', { id: order._id, label: order.orderNumber, before, after: { amount, method, reference, date, amountPaid: order.amountPaid, paymentStatus: order.paymentStatus } });
  return order;
}

export async function removePayment(order, paymentId, user) {
  const payment = order.payments.id(paymentId);
  if (!payment) throw new ApiError(404, 'Payment not found');
  const before = payment.toObject();
  payment.deleteOne();
  applyPayments(order);
  note(order, user, 'payment', `${before.kind === 'refund' ? 'Refund' : 'Payment'} of ${inr(before.amount)} removed`);
  await order.save();
  await audit(user, 'order.payment.remove', 'order', { id: order._id, label: order.orderNumber, before, after: { amountPaid: order.amountPaid, paymentStatus: order.paymentStatus } });
  return order;
}

/**
 * Cancel an order (allowed until it ships; after that it is "Returned"). Status Cancelled, a timeline entry and an
 * audit entry, the invoice stamped CANCELLED (same number, a new version), out of the print queue (it only shows
 * open orders), and the emails to the customer and the admin. refund: { amount, method, reference, date } to record
 * the refund now; revenue goes down by it. Leave it out to refund later (Record payment > Refund).
 */
export async function cancelOrder(order, { reason, note: text = '', sendEmail = true, refund } = {}, user) {
  if (order.orderStatus === 'cancelled') throw new ApiError(409, 'This order is already cancelled.');
  if (!EDITABLE_STATUSES.includes(order.orderStatus)) throw new ApiError(409, `This order is ${STATUS_NAMES[order.orderStatus].toLowerCase()}. Once an order has shipped, mark it as Returned instead of cancelling it.`);
  if (reason === 'Other' && !text.trim()) throw new ApiError(400, 'Write why the order is cancelled.', { fields: { note: 'Write the reason' } });
  const paid = paymentTotals(order.payments).net;
  if (refund && refund.amount > paid) throw new ApiError(400, `You can refund at most ${inr(paid)}, the amount paid.`, { fields: { 'refund.amount': `At most ${inr(paid)}` } });

  const before = { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus, amountPaid: order.amountPaid };
  const at = new Date();
  const from = order.orderStatus;
  order.cancellation = { reason, note: text.trim(), at, ...actor(user), from, refundLater: Boolean(paid > 0 && !refund) };
  if (refund?.amount > 0) {
    order.payments.push({ kind: 'refund', amount: refund.amount, date: refund.date || at, method: refund.method, reference: refund.reference || '', note: `Refund for the cancelled order (${reason})`, ...actor(user) });
    applyPayments(order);
    note(order, user, 'payment', `Refund of ${inr(refund.amount)} by ${METHOD_LABEL[refund.method] || refund.method}${refund.reference ? ` (${refund.reference})` : ''}`);
  }
  order.orderStatus = 'cancelled';
  order.closedAt = at;
  note(order, user, 'status', `${STATUS_NAMES[from] || from} → Cancelled: ${reason}${text.trim() ? ` (${text.trim()})` : ''}${paid > 0 ? (refund ? `, refunded ${inr(refund.amount)}` : ', refund later') : ''}`);
  if (order.invoice?.number) await reissueInvoice(order);
  await order.save();
  await audit(user, 'order.cancel', 'order', { id: order._id, label: order.orderNumber, before, after: { orderStatus: 'cancelled', reason, note: text.trim(), refund: refund?.amount || 0, paymentStatus: order.paymentStatus, amountPaid: order.amountPaid } });

  const event = at.toISOString(); // a new cancellation (after an undo) gets its own emails
  const emails = {};
  if (sendEmail) emails.customer = await sendOrderEmail(order, 'cancelled', { auto: true, event, ...actor(user) });
  emails.admin = await sendOrderEmail(order, 'admin_cancelled', { auto: true, event });
  return { order: await Order.findById(order._id), emails };
}

/** Why "Undo cancel" is not possible, or '' when it is. */
export function undoCancelProblem(order, now = Date.now()) {
  const c = order.cancellation;
  if (order.orderStatus !== 'cancelled' || !c?.at || !c.from) return 'Only an order cancelled here can be brought back.';
  if (now - new Date(c.at).getTime() > UNDO_CANCEL_MS) return 'Undo cancel works for 24 hours after cancelling.';
  const refunded = (order.payments || []).some((p) => p.kind === 'refund' && new Date(p.createdAt || p.date).getTime() >= new Date(c.at).getTime() - 60e3);
  if (refunded) return 'A refund was recorded, so the order cannot be brought back.';
  return '';
}

/** Brings a cancelled order back to the status it had. The invoice gets a new version without the stamp. */
export async function undoCancel(order, user) {
  const problem = undoCancelProblem(order);
  if (problem) throw new ApiError(409, problem);
  const { from } = order.cancellation;
  order.orderStatus = from;
  order.closedAt = undefined;
  order.cancellation.undoneAt = new Date();
  order.markModified('cancellation');
  note(order, user, 'status', `Cancel undone: back to ${STATUS_NAMES[from] || from}`);
  if (order.invoice?.number) await reissueInvoice(order);
  await order.save();
  await audit(user, 'order.uncancel', 'order', { id: order._id, label: order.orderNumber, before: { orderStatus: 'cancelled' }, after: { orderStatus: from } });
  return Order.findById(order._id);
}

/** The automatic email after a payment or refund recorded by hand: once per payment, switchable in Settings. */
export async function emailPayment(order, payment, user) {
  if (!payment?._id) return null;
  return sendOrderEmail(order, payment.kind === 'refund' ? 'refunded' : 'payment', { auto: true, event: String(payment._id), ...actor(user) });
}
