// Sending order emails: once per event, logged, retried, and updated by Resend's webhook.
import { env } from '../config/env.js';
import EmailLog from '../models/EmailLog.js';
import Order from '../models/Order.js';
import Settings from '../models/Settings.js';
import { invoiceFileName, invoiceFor, invoicePdf } from './invoice.js';
import { deliver, mailProvider } from './mail.js';
import { EMAIL_NAMES, renderOrderEmail } from './orderEmails.js';

/** Waits before each retry: 1, 5 and 15 minutes. After the third retry the email is marked failed. */
export const RETRY_DELAYS = [60e3, 5 * 60e3, 15 * 60e3];
const WITH_INVOICE = ['confirmed', 'invoice'];

const recipientOf = (order, type) => (type === 'admin_new_order' ? env.adminEmails.join(', ') : order.shippingAddress?.email || '');

/** Subject, HTML, text and attachments for one email, from the order as it is now. */
export async function buildOrderEmail(order, type, custom) {
  const settings = await Settings.get();
  const message = await renderOrderEmail(type, order, settings, custom);
  const attachments = [];
  if (WITH_INVOICE.includes(type)) {
    const inv = await invoiceFor(order);
    if (inv) attachments.push({ filename: invoiceFileName(inv), content: await invoicePdf(inv) });
  }
  return { ...message, attachments, replyTo: type === 'admin_new_order' ? order.shippingAddress?.email || undefined : env.mail.replyTo || settings.contactEmail };
}

/** One try at sending a logged email. Updates the log and the order's timeline. Never throws. */
async function attempt(log, { fresh = false } = {}) {
  const order = await Order.findById(log.order);
  if (!order) {
    log.set({ status: 'failed', error: 'The order no longer exists' });
    return log.save();
  }
  log.attempts += 1;
  log.status = 'sending';
  await log.save();
  try {
    const { subject, html, text, attachments, replyTo } = await buildOrderEmail(order, log.type, log.custom);
    log.subject = subject;
    // The same key on a retry means Resend never sends it twice, even if an earlier try reached it but timed out here.
    const key = fresh ? `email-${log._id}-${log.attempts}` : `email-${log._id}`;
    const { id } = await deliver({ to: log.to.split(',').map((s) => s.trim()), subject, html, text, replyTo, attachments, idempotencyKey: key, tags: [{ name: 'type', value: log.type }] });
    log.set({ status: 'sent', providerId: id, sentAt: new Date(), error: '', nextAttemptAt: undefined });
    await log.save();
    if (log.type !== 'admin_new_order') {
      await Order.updateOne({ _id: order._id }, { $push: { timeline: { at: new Date(), type: 'email', by: log.by, byName: log.byName, text: `Email sent: ${EMAIL_NAMES[log.type]} to ${log.to}` } } });
    }
  } catch (err) {
    const retry = log.attempts <= RETRY_DELAYS.length;
    log.set({ status: retry ? 'retrying' : 'failed', error: err.message.slice(0, 500), nextAttemptAt: retry ? new Date(Date.now() + RETRY_DELAYS[log.attempts - 1]) : undefined });
    await log.save();
    console.error(`Email ${log.type} for order ${order.orderNumber} failed (try ${log.attempts}):`, err.message);
  }
  return log;
}

/**
 * Send an email about an order.
 * auto: sent by the shop on an event. Only one auto email of each type is ever made per order, so calling
 * this twice for the same event (a double click, a retried request, two servers) sends it once.
 * Returns the log, or null when an auto email of that type already exists.
 */
export async function sendOrderEmail(order, type, { auto = false, by, byName, custom, to } = {}) {
  const address = to || recipientOf(order, type);
  let log;
  try {
    log = await EmailLog.create({ order: order._id, type, auto, to: address, custom, by, byName, status: address ? 'queued' : 'skipped', error: address ? '' : type === 'admin_new_order' ? 'ADMIN_EMAIL is not set on Render' : 'The order has no email address' });
  } catch (err) {
    if (err.code === 11000) return null; // already sent (or being sent) for this order
    throw err;
  }
  if (!address) return log;
  return attempt(log);
}

/** The admin pressed Retry: try again now, with a fresh key so Resend sends it even if an earlier try reached it. */
export async function retryEmail(id, { by, byName } = {}) {
  const log = await EmailLog.findOneAndUpdate({ _id: id, status: { $in: ['failed', 'retrying', 'skipped', 'bounced'] } }, { status: 'queued', attempts: 0, by, byName }, { returnDocument: 'after' });
  if (!log) return null;
  if (!log.to) {
    const order = await Order.findById(log.order).lean();
    log.to = order ? recipientOf(order, log.type) : '';
    if (!log.to) {
      log.set({ status: 'skipped', error: 'The order has no email address' });
      return log.save();
    }
  }
  return attempt(log, { fresh: true });
}

/** Emails whose retry time has come. Runs every minute. */
export async function retryDueEmails(now = new Date()) {
  let done = 0;
  for (;;) {
    // Claim one at a time, so two servers never send the same email
    const log = await EmailLog.findOneAndUpdate({ status: 'retrying', nextAttemptAt: { $lte: now } }, { status: 'sending' }, { returnDocument: 'after' });
    if (!log) return done;
    await attempt(log);
    done++;
  }
}

export function startEmailRetries() {
  const run = () => retryDueEmails().catch((err) => console.error('Email retries failed:', err.message));
  setInterval(run, 60e3).unref();
  // An email cut off by a restart while it was sending is tried again
  setTimeout(() => EmailLog.updateMany({ status: 'sending', updatedAt: { $lt: new Date(Date.now() - 10 * 60e3) } }, { status: 'retrying', nextAttemptAt: new Date() }).then(run, () => {}), 30e3).unref();
}

const WEBHOOK_STATUS = { 'email.delivered': 'delivered', 'email.bounced': 'bounced', 'email.complained': 'complained', 'email.failed': 'failed' };

/** What Resend reports after sending: delivered, bounced, marked as spam. Recorded on the email's log. */
export async function recordWebhook(event) {
  const id = event?.data?.email_id;
  if (!id || !event.type) return false;
  const log = await EmailLog.findOne({ providerId: id });
  if (!log) return false;
  log.events.push({ type: event.type.replace(/^email\./, ''), at: new Date(event.created_at || Date.now()) });
  const status = WEBHOOK_STATUS[event.type];
  // "delivered" never overwrites a bounce or a complaint that came first
  if (status && !(status === 'delivered' && ['bounced', 'complained'].includes(log.status))) log.status = status;
  if (status === 'bounced') log.error = event.data?.bounce?.message || 'The address bounced';
  if (status === 'failed') log.error = event.data?.failed?.reason || 'Resend could not deliver it';
  await log.save();
  return true;
}

export const emailSetup = () => ({ provider: mailProvider, adminEmail: env.adminEmails.length > 0, webhook: Boolean(env.mail.webhookSecret) });
