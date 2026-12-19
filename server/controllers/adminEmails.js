// Admin > Settings > Emails: is sending set up, and "Send test email" (a sample of every email, to the admin).
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { CREATOR_EMAIL_TYPES, REQUEST_EMAIL_TYPES, REVIEW_EMAIL_TYPES } from '../models/EmailLog.js';
import ScheduledEmail from '../models/ScheduledEmail.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Settings, { AUTO_EMAILS } from '../models/Settings.js';
import { ApiError } from '../utils/ApiError.js';
import { emailSetup } from '../utils/emailService.js';
import { invoiceFileName, invoicePdf, invoiceSnapshot } from '../utils/invoice.js';
import { deliver } from '../utils/mail.js';
import { EMAIL_NAMES, renderOrderEmail } from '../utils/orderEmails.js';
import { audit } from '../utils/orderOps.js';
import { renderCreatorEmail, renderRequestEmail, renderReviewEmail } from '../utils/otherEmails.js';
import { cancelScheduledEmail, sendScheduledNow } from '../utils/scheduler.js';

/** Every email the shop sends, in the order the test sends them. */
export const TEST_EMAILS = [
  'confirmed', 'payment', 'refunded', 'printing', 'packed', 'shipped', 'tracking', 'out_for_delivery', 'delivered', 'review_request', 'review_reminder', 'review_thanks',
  'cancelled', 'invoice', 'custom', 'creator_received', 'creator_approved', 'creator_rejected',
  'admin_new_order', 'admin_new_request', 'admin_new_creator', 'admin_cancelled', 'admin_new_review',
];
const NAMES = { ...EMAIL_NAMES, admin_new_request: 'New order request alert (to you)', creator_received: 'Creator: application received', creator_approved: 'Creator: approved', creator_rejected: 'Creator: not this time', admin_new_creator: 'New creator application alert (to you)', review_thanks: 'Review: thank-you code', admin_new_review: 'New review alert (to you)' };

export async function setup(_req, res) {
  const settings = await Settings.get();
  res.json({ ...emailSetup(), switches: AUTO_EMAILS.map(([key, to, name]) => ({ key, to, name, on: settings.emails?.[key] !== false })) });
}

/** Made-up order, request and application to fill the samples, with real posters so the pictures show. */
async function samples(settings) {
  const products = await Product.find({ isActive: true, 'images.0': { $exists: true } }).sort({ createdAt: -1 }).limit(2).lean();
  const poster = (p, i) => ({
    product: p?._id, title: p?.title || `Sample poster ${i + 1}`, code: p?.code || '', image: p?.images?.[0]?.url || '',
    size: i ? 'a3' : 'a4', qty: i ? 1 : 2, price: i ? 299 : 149, type: 'single',
  });
  const items = [poster(products[0], 0), poster(products[1], 1)];
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const now = new Date();
  const paymentId = new mongoose.Types.ObjectId();
  const refundId = new mongoose.Types.ObjectId();
  const order = new Order({
    orderNumber: 'TPA-TEST1234', items, subtotal, discount: 50, appliedOffers: [{ kind: 'bundle', label: 'Sample offer', times: 1 }], total: subtotal - 50,
    shippingAddress: { name: 'Riya Sharma', phone: '9876543210', email: 'sample@example.com', address: '12 Sample Street', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001' },
    paymentMethod: 'upi', paymentStatus: 'paid', source: 'Website', orderStatus: 'shipped', courier: 'Delhivery', trackingId: 'SAMPLE123456',
    trackingUrl: 'https://www.delhivery.com/', shippedAt: now, deliveredAt: now, createdAt: now,
    payments: [
      { _id: paymentId, kind: 'payment', amount: subtotal - 50, date: now, method: 'upi', reference: 'UTR 123456789', createdAt: now },
      { _id: refundId, kind: 'refund', amount: 149, date: now, method: 'upi', reference: 'UTR 987654321', createdAt: now },
    ],
    cancellation: { reason: 'Out of stock', note: '', at: new Date(now.getTime() - 1000), byName: 'The Poster Amigo' },
    invoice: { number: 'TPA/SAMPLE/0001', date: now, version: 1 },
  });
  const request = {
    _id: new mongoose.Types.ObjectId(), code: 'REQ-0000', channel: 'instagram',
    customer: { name: 'Riya Sharma', phone: '9876543210', instagramHandle: 'sample.handle', email: '', city: 'Lucknow', pincode: '226001' },
    note: 'A sample request from the test button.', items, subtotal, discount: 50, total: subtotal - 50,
  };
  const creator = {
    _id: new mongoose.Types.ObjectId(), name: 'Riya Sharma', email: 'sample@example.com', phone: '9876543210', city: 'Lucknow', platform: 'Instagram',
    profile: 'https://www.instagram.com/sample.handle/', followers: '10k to 50k', others: [], averageViews: '5,000', contentTypes: ['Room setups'], idea: 'A sample idea from the test button.',
  };
  const review = {
    _id: new mongoose.Types.ObjectId(), name: 'Riya Sharma', email: 'sample@example.com', title: items[0].title, rating: 5, consent: true, createdAt: now,
    comment: 'The print is sharp and it came packed really well.', photos: [{ url: '' }],
  };
  const reviewSettings = { ...settings.toObject?.() ?? settings, reviews: { ...settings.reviews, rewardCode: settings.reviews?.rewardCode || 'THANKYOU10', rewardPercent: settings.reviews?.rewardPercent || 10 } };
  return { order, request, creator, review, reviewSettings, paymentId: String(paymentId), refundId: String(refundId), settings };
}

async function render(type, s) {
  if (REQUEST_EMAIL_TYPES.includes(type)) return renderRequestEmail(type, s.request, s.settings);
  if (CREATOR_EMAIL_TYPES.includes(type)) return renderCreatorEmail(type, s.creator, s.settings);
  if (REVIEW_EMAIL_TYPES.includes(type)) {
    const second = { ...s.review, title: s.order.items[1].title, rating: 4, comment: '', photos: [] };
    return renderReviewEmail(type, s.review, s.reviewSettings, { all: [s.review, second], orderNumber: s.order.orderNumber, feedback: { overall: 5, delivery: 4, comment: 'Quick delivery.', consent: true } });
  }
  const order = s.order;
  const status = { cancelled: 'cancelled', admin_cancelled: 'cancelled', delivered: 'delivered', review_request: 'delivered', review_reminder: 'delivered', confirmed: 'confirmed', admin_new_order: 'new', invoice: 'confirmed', printing: 'printing', packed: 'packed', out_for_delivery: 'out_for_delivery' }[type];
  if (status) order.orderStatus = status;
  const extra = type === 'custom' ? { subject: 'A message about your order', message: 'Hi Riya,\n\nThis is a sample of a message you write yourself on the order page.\n\nThe Poster Amigo' }
    : type === 'payment' ? { event: s.paymentId } : type === 'refunded' ? { event: s.refundId } : type === 'tracking' ? { event: 'added:SAMPLE123456' } : {};
  return renderOrderEmail(type, order, s.settings, extra);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Sends a sample of every email (or the ones asked for) to the admin emails. "[Test]" in the subject; nothing is logged. */
export async function sendTest(req, res) {
  const to = env.adminEmails;
  if (!to.length) throw new ApiError(400, 'ADMIN_EMAIL is not set on Render, so there is nobody to send the test to.');
  const types = req.valid.body.types?.length ? req.valid.body.types : TEST_EMAILS;
  const settings = await Settings.get();
  const s = await samples(settings);
  const results = [];
  for (const [n, type] of types.entries()) {
    if (n) await wait(600); // Resend takes 2 emails a second
    try {
      const { subject, html, text } = await render(type, s);
      const attachments = [];
      if (type === 'confirmed' || type === 'invoice') {
        const inv = invoiceSnapshot(s.order, settings, s.order.invoice);
        attachments.push({ filename: invoiceFileName(inv), content: await invoicePdf(inv) });
      }
      const { id } = await deliver({ to, subject: `[Test] ${subject}`, html, text, attachments, tags: [{ name: 'type', value: `test_${type}` }] });
      results.push({ type, name: NAMES[type] || type, ok: true, id });
    } catch (err) {
      results.push({ type, name: NAMES[type] || type, ok: false, error: String(err.message).slice(0, 300) });
    }
  }
  await audit(req.user, 'email.test', 'email', { label: `Test emails to ${to.length} address${to.length === 1 ? '' : 'es'}`, after: { sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length } });
  res.json({ to: emailSetup().adminEmailsMasked, provider: emailSetup().provider, results });
}

/** One sample as HTML, to look at in the browser (Settings > Emails > Preview). */
export async function previewTest(req, res) {
  const s = await samples(await Settings.get());
  const { subject, html, text } = await render(req.valid.params.type, s);
  res.json({ subject, html, text, name: NAMES[req.valid.params.type] });
}

// ---------- Scheduled emails (review requests and reminders)

export async function listScheduled(req, res) {
  const { status } = req.valid.query;
  const filter = status === 'scheduled' ? { status: { $in: ['scheduled', 'sending'] } } : status === 'done' ? { status: { $nin: ['scheduled', 'sending'] } } : {};
  const jobs = await ScheduledEmail.find(filter).sort(status === 'scheduled' ? { dueAt: 1 } : { updatedAt: -1 }).limit(200)
    .populate('order', 'orderNumber shippingAddress.name shippingAddress.email orderStatus').lean();
  res.json({ jobs: jobs.map((j) => ({ ...j, name: EMAIL_NAMES[j.type] || j.type })), scheduled: await ScheduledEmail.countDocuments({ status: 'scheduled' }) });
}

export async function sendScheduled(req, res) {
  const job = await sendScheduledNow(req.valid.params.id, req.user);
  if (!job) throw new ApiError(409, 'This email is no longer waiting to be sent.');
  await audit(req.user, 'email.scheduled.send', 'email', { id: job.order, label: `${EMAIL_NAMES[job.type]} sent now`, after: { status: job.status, reason: job.reason } });
  res.json({ job });
}

export async function cancelScheduled(req, res) {
  const job = await cancelScheduledEmail(req.valid.params.id, req.user);
  if (!job) throw new ApiError(409, 'This email is no longer waiting to be sent.');
  await audit(req.user, 'email.scheduled.cancel', 'email', { id: job.order, label: `${EMAIL_NAMES[job.type]} cancelled` });
  res.json({ job });
}
