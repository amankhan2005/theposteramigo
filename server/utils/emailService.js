// Sending emails: once per event, logged, retried, switchable in Settings > Emails, and updated by Resend's webhook.
import { env } from '../config/env.js';
import CreatorApplication from '../models/CreatorApplication.js';
import EmailLog, { CREATOR_EMAIL_TYPES, REQUEST_EMAIL_TYPES, REVIEW_EMAIL_TYPES } from '../models/EmailLog.js';
import EmailOptOut from '../models/EmailOptOut.js';
import Review from '../models/Review.js';
import Order from '../models/Order.js';
import OrderRequest from '../models/OrderRequest.js';
import Settings from '../models/Settings.js';
import { invoiceFileName, invoiceFor, invoicePdf } from './invoice.js';
import { deliver, mailProvider } from './mail.js';
import { EMAIL_NAMES, renderOrderEmail } from './orderEmails.js';
import { renderCreatorEmail, renderRequestEmail, renderReviewEmail } from './otherEmails.js';

/** Waits before each retry: 1, 5 and 15 minutes. After the third retry the email is marked failed. */
export const RETRY_DELAYS = [60e3, 5 * 60e3, 15 * 60e3];
const WITH_INVOICE = ['confirmed', 'invoice'];
const isAdmin = (type) => type.startsWith('admin_');

/** What an email is about: 'order', 'request' or 'creator'. */
export const subjectOf = (type) => (REQUEST_EMAIL_TYPES.includes(type) ? 'request' : CREATOR_EMAIL_TYPES.includes(type) ? 'creator' : REVIEW_EMAIL_TYPES.includes(type) ? 'review' : 'order');
const MODELS = { order: Order, request: OrderRequest, creator: CreatorApplication, review: Review };
/** Review emails stop for an address that unsubscribed; order emails still go. */
export const REVIEW_ASKS = ['review_request', 'review_reminder'];

/** Where the admin alerts go. New creator applications can go to their own address (Settings > Collab). */
function adminAddress(type, settings) {
  if (type === 'admin_new_creator' && settings?.collab?.alertEmail) return settings.collab.alertEmail;
  if (type === 'admin_new_creator' && !env.adminEmails.length) return settings?.contactEmail || ''; // as before ADMIN_EMAIL existed
  return env.adminEmails.join(', ');
}

function recipientOf(doc, type, settings) {
  if (isAdmin(type)) return adminAddress(type, settings);
  const kind = subjectOf(type);
  if (kind === 'creator') return doc.email || '';
  if (kind === 'request') return doc.customer?.email || '';
  if (kind === 'review') return doc.email || '';
  return doc.shippingAddress?.email || '';
}

const NO_ADDRESS = { order: 'The order has no email address', request: 'The request has no email address', creator: 'The application has no email address', review: 'The review has no email address' };

/** Subject, HTML, text and attachments for one order email, from the order as it is now. */
export async function buildOrderEmail(order, type, custom, { event, extra } = {}) {
  const settings = await Settings.get();
  // custom may be a saved sub-document: only its own fields
  const message = await renderOrderEmail(type, order, settings, { subject: custom?.subject, message: custom?.message, event, ...extra, ...(type === 'tracking' && { updated: String(event || '').startsWith('changed:') }) });
  const attachments = [];
  if (WITH_INVOICE.includes(type)) {
    const inv = await invoiceFor(order);
    if (inv) attachments.push({ filename: invoiceFileName(inv), content: await invoicePdf(inv) });
  }
  const headers = message.unsubscribe ? { 'List-Unsubscribe': `<${message.unsubscribe}>` } : undefined;
  return { ...message, attachments, headers, replyTo: isAdmin(type) ? order.shippingAddress?.email || undefined : env.mail.replyTo || settings.contactEmail };
}

/** Any email, by what it is about. */
async function buildEmail(doc, log) {
  const kind = subjectOf(log.type);
  if (kind === 'order') return buildOrderEmail(doc, log.type, log.custom, { event: log.event });
  const settings = await Settings.get();
  let message;
  if (kind === 'request') message = await renderRequestEmail(log.type, doc, settings);
  else if (kind === 'creator') message = await renderCreatorEmail(log.type, doc, settings);
  else {
    const order = doc.order ? await Order.findById(doc.order).select('orderNumber feedback').lean() : null;
    const all = doc.order ? await Review.find({ order: doc.order, createdAt: { $gte: new Date(doc.createdAt.getTime() - 60e3) } }).sort({ line: 1 }).lean() : [doc];
    message = await renderReviewEmail(log.type, doc, settings, { all, feedback: order?.feedback, orderNumber: order?.orderNumber });
  }
  const replyTo = isAdmin(log.type) ? (kind === 'creator' || kind === 'review' ? doc.email : doc.customer?.email) || undefined : env.mail.replyTo || settings.contactEmail;
  return { ...message, attachments: [], replyTo };
}

const docOf = (log) => {
  const kind = subjectOf(log.type);
  return MODELS[kind].findById(log[kind]);
};
const labelOf = (log, doc) => (doc?.orderNumber || doc?.code || doc?.name || String(log._id));

/** One try at sending a logged email. Updates the log (and an order's timeline). Never throws. */
async function attempt(log, { fresh = false } = {}) {
  const doc = await docOf(log);
  if (!doc) {
    log.set({ status: 'failed', error: `The ${subjectOf(log.type)} no longer exists` });
    return log.save();
  }
  log.attempts += 1;
  log.status = 'sending';
  await log.save();
  try {
    const { subject, html, text, attachments, replyTo, headers } = await buildEmail(doc, log);
    log.subject = subject;
    // The same key on a retry means Resend never sends it twice, even if an earlier try reached it but timed out here.
    const key = fresh ? `email-${log._id}-${log.attempts}` : `email-${log._id}`;
    const { id } = await deliver({ to: log.to.split(',').map((s) => s.trim()), subject, html, text, replyTo, attachments, headers, idempotencyKey: key, tags: [{ name: 'type', value: log.type }] });
    log.set({ status: 'sent', providerId: id, sentAt: new Date(), error: '', nextAttemptAt: undefined });
    await log.save();
    if (log.order && !isAdmin(log.type)) {
      await Order.updateOne({ _id: log.order }, { $push: { timeline: { at: new Date(), type: 'email', by: log.by, byName: log.byName, text: `Email sent: ${EMAIL_NAMES[log.type]} to ${log.to}` } } });
    }
  } catch (err) {
    const retry = log.attempts <= RETRY_DELAYS.length;
    log.set({ status: retry ? 'retrying' : 'failed', error: String(err.message).slice(0, 500), nextAttemptAt: retry ? new Date(Date.now() + RETRY_DELAYS[log.attempts - 1]) : undefined });
    await log.save();
    console.error(`Email ${log.type} for ${labelOf(log, doc)} failed (try ${log.attempts}):`, err.message);
  }
  return log;
}

/** Is this automatic email switched on in Settings > Emails? The collab approved and rejected emails have their own switch. */
export function autoEmailOn(type, settings) {
  if (type === 'creator_approved') return settings.collab?.approved?.on !== false;
  if (type === 'creator_rejected') return settings.collab?.rejected?.on !== false;
  return settings.emails?.[type] !== false;
}

/**
 * Send an email about an order, a request or a creator application (doc), and log it.
 * auto: sent by the shop on an event. Only one auto email of each type is made per document and event (event: ''
 * for things that happen once, or the id of a payment or cancellation), so calling this twice for the same event
 * (a double click, a retried request, two servers) sends it once. An auto email that is switched off in Settings
 * is not sent or logged.
 * Returns the log, or null when it was already sent or is switched off.
 */
export async function sendEmail(doc, type, { auto = false, event = '', by, byName, custom, to } = {}) {
  const settings = await Settings.get();
  if (auto && !autoEmailOn(type, settings)) return null;
  const kind = subjectOf(type);
  const address = to || recipientOf(doc, type, settings);
  const stopped = REVIEW_ASKS.includes(type) && (await optedOut(address));
  let log;
  try {
    log = await EmailLog.create({
      [kind]: doc._id, type, event: String(event || ''), auto, to: address, custom, by, byName,
      status: address && !stopped ? 'queued' : 'skipped',
      error: stopped ? 'The customer turned off review emails' : address ? '' : isAdmin(type) ? 'ADMIN_EMAIL is not set on Render' : NO_ADDRESS[kind],
    });
  } catch (err) {
    if (err.code === 11000) return null; // already sent (or being sent) for this event
    throw err;
  }
  if (!address || stopped) return log;
  return attempt(log);
}

/** Did this address ask for no review emails? */
export const optedOut = async (email) => Boolean(email) && Boolean(await EmailOptOut.exists({ email: String(email).toLowerCase(), kind: 'reviews' }));

/** The order emails, as before: sendEmail for an order. */
export const sendOrderEmail = (order, type, options) => sendEmail(order, type, options);

/** Sends without waiting and never fails the caller: for emails sent as a side effect of a request. */
export function sendEmailLater(doc, type, options) {
  sendEmail(doc, type, options).catch((err) => console.error(`Email ${type} could not be queued:`, err.message));
}

/** The admin pressed Retry: try again now, with a fresh key so Resend sends it even if an earlier try reached it. */
export async function retryEmail(id, { by, byName } = {}) {
  const log = await EmailLog.findOneAndUpdate({ _id: id, status: { $in: ['failed', 'retrying', 'skipped', 'bounced'] } }, { status: 'queued', attempts: 0, by, byName }, { returnDocument: 'after' });
  if (!log) return null;
  if (!log.to) {
    const doc = await docOf(log).lean();
    log.to = doc ? recipientOf(doc, log.type, await Settings.get()) : '';
    if (!log.to) {
      log.set({ status: 'skipped', error: NO_ADDRESS[subjectOf(log.type)] });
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

const mask = (address) => address.replace(/^(.)[^@]*(@.*)$/, '$1***$2');

/** For Settings > Emails: is sending set up, and where do the alerts go. Shown only to admins. */
export const emailSetup = () => ({
  provider: mailProvider,
  from: env.mail.from || '',
  replyTo: env.mail.replyTo || '',
  adminEmail: env.adminEmails.length > 0,
  adminEmails: env.adminEmails,
  adminEmailsMasked: env.adminEmails.map(mask),
  webhook: Boolean(env.mail.webhookSecret),
  logo: `${env.siteUrl}/brand/email-logo.png`,
});
