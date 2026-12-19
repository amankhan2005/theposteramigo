// Emails that go later (the review request and its reminder), kept in the database (models/ScheduledEmail.js)
// and sent by a job that runs when the API starts and every 10 minutes. A job is claimed before it is sent, so it
// goes at most once, even with two servers or a restart in the middle.
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import ScheduledEmail from '../models/ScheduledEmail.js';
import Settings from '../models/Settings.js';
import { autoEmailOn, optedOut, sendOrderEmail } from './emailService.js';

const DAY = 24 * 3600e3;
const EVERY = 10 * 60e3;
const STUCK = 30 * 60e3; // a job left "sending" this long (the server stopped) is tried again

/** After delivery: the review request in X days, the reminder Y days after it (Settings > Reviews; 0 = no reminder). */
export async function scheduleReviewEmails(order, settings) {
  const { reviews = {} } = settings || (await Settings.get());
  const from = new Date(order.deliveredAt || Date.now()).getTime();
  const requestAt = new Date(from + (reviews.requestDays ?? 3) * DAY);
  const jobs = [['review_request', requestAt]];
  if ((reviews.reminderDays ?? 7) > 0) jobs.push(['review_reminder', new Date(requestAt.getTime() + reviews.reminderDays * DAY)]);
  for (const [type, dueAt] of jobs) {
    // A job that already went stays as it is; one that was cancelled (the order came back) is planned again
    await ScheduledEmail.updateOne(
      { order: order._id, type, status: { $in: ['scheduled', 'cancelled', 'skipped'] } },
      { $set: { dueAt, status: 'scheduled', reason: '' } },
      { upsert: true },
    ).catch((err) => { if (err.code !== 11000) throw err; });
  }
}

export async function cancelScheduled(orderId, reason, byName) {
  await ScheduledEmail.updateMany({ order: orderId, status: 'scheduled' }, { $set: { status: 'cancelled', reason, doneAt: new Date(), byName } });
}

/** Why this job should not go now, or ''. */
async function problemOf(job, order) {
  if (!order) return 'The order no longer exists';
  if (order.orderStatus !== 'delivered') return `The order is ${order.orderStatus.replace(/_/g, ' ')}, not delivered`;
  if (!order.shippingAddress?.email) return 'The order has no email address';
  if (await optedOut(order.shippingAddress.email)) return 'The customer turned off review emails';
  if (await Review.exists({ order: order._id })) return 'The customer has already reviewed this order';
  if (!autoEmailOn(job.type, await Settings.get())) return 'Switched off in Settings > Emails';
  return '';
}

/** Sends one claimed job and records what happened. */
async function run(job, { force = false } = {}) {
  try {
    const order = await Order.findById(job.order);
    const problem = await problemOf(job, order);
    // "Send now" from the admin still respects the customer: never after a review, an opt-out or a return
    if (problem && !(force && problem.startsWith('Switched off'))) {
      job.set({ status: 'skipped', reason: problem, doneAt: new Date() });
      return job.save();
    }
    const log = await sendOrderEmail(order, job.type, { auto: true, byName: job.byName });
    job.set(log
      ? { status: ['failed', 'skipped'].includes(log.status) ? 'failed' : 'sent', email: log._id, reason: log.error || '', doneAt: new Date() }
      : { status: 'skipped', reason: 'Already sent for this order', doneAt: new Date() });
  } catch (err) {
    job.set({ status: 'failed', reason: String(err.message).slice(0, 300), doneAt: new Date() });
  }
  return job.save();
}

/** Every job that is due. */
export async function runDueEmails(now = new Date()) {
  await ScheduledEmail.updateMany({ status: 'sending', lockedAt: { $lt: new Date(now.getTime() - STUCK) } }, { $set: { status: 'scheduled' } });
  let done = 0;
  for (;;) {
    const job = await ScheduledEmail.findOneAndUpdate({ status: 'scheduled', dueAt: { $lte: now } }, { $set: { status: 'sending', lockedAt: new Date() } }, { sort: { dueAt: 1 }, returnDocument: 'after' });
    if (!job) return done;
    await run(job);
    done++;
  }
}

/** Admin > Emails > Send now. */
export async function sendScheduledNow(id, user) {
  const job = await ScheduledEmail.findOneAndUpdate({ _id: id, status: 'scheduled' }, { $set: { status: 'sending', lockedAt: new Date(), byName: user?.name } }, { returnDocument: 'after' });
  return job && run(job, { force: true });
}

export const cancelScheduledEmail = (id, user) =>
  ScheduledEmail.findOneAndUpdate({ _id: id, status: 'scheduled' }, { $set: { status: 'cancelled', reason: `Cancelled by ${user?.name || 'the admin'}`, doneAt: new Date(), byName: user?.name } }, { returnDocument: 'after' });

export function startScheduler() {
  const tick = () => runDueEmails().catch((err) => console.error('Scheduled emails failed:', err.message));
  setTimeout(tick, 15e3).unref();
  setInterval(tick, EVERY).unref();
}
