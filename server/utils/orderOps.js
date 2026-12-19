// What happens to an order after it is made: status changes, payments, the invoice, emails and the audit log.
import AuditLog from '../models/AuditLog.js';
import Order, { CLOSED_STATUSES } from '../models/Order.js';
import Settings from '../models/Settings.js';
import { ApiError } from './ApiError.js';
import { sendOrderEmail } from './emailService.js';
import { ensureInvoice } from './invoice.js';
import { balanceOf, inr, paymentStatusOf, paymentTotals } from './money.js';
import { METHOD_LABEL } from './orderEmails.js';

export const STATUS_NAMES = { new: 'New', confirmed: 'Confirmed', printing: 'Printing', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };
/** Emails a status change can send. Shipped and delivered are ticked by default, cancelled is not. */
export const STATUS_EMAIL = { shipped: 'shipped', delivered: 'delivered', cancelled: 'cancelled' };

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
  if (emailCustomer && order.shippingAddress?.email) emails.confirmed = await sendOrderEmail(order, 'confirmed', { auto: true, ...actor(user) });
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
    if (!courier) throw new ApiError(400, 'Enter the courier to mark the order as shipped.', { fields: { courier: 'Enter the courier' } });
    order.set({ courier, trackingId: (shipping.trackingId ?? order.trackingId ?? '').trim(), trackingUrl: (shipping.trackingUrl ?? order.trackingUrl ?? '').trim() });
  }
  const from = order.orderStatus;
  if (from !== status) {
    order.orderStatus = status;
    const now = new Date();
    if (status === 'shipped') order.shippedAt = now;
    if (status === 'delivered') order.deliveredAt = now;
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
  if (sendEmail && STATUS_EMAIL[status] && order.shippingAddress?.email) email = await sendOrderEmail(order, STATUS_EMAIL[status], { auto: true, ...actor(user) });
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
