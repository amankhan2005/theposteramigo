// Status emails, tracking emails and the scheduled review emails. Needs a database:
//   TEST_MONGO_URI=mongodb://127.0.0.1:27099/tpa-journey-test npm test
// Use an empty database of its own: every collection in it is emptied.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const uri = process.env.TEST_MONGO_URI && process.env.TEST_MONGO_URI.replace(/\/[^/?]*(\?|$)/, '/tpa-journey-test$1');
const outbox = fs.mkdtempSync(path.join(os.tmpdir(), 'tpa-journey-'));
process.env.MAIL_OUTBOX = outbox;
// Never send real emails from a test, even when server/.env holds the Resend key (dotenv keeps values set here)
process.env.RESEND_API_KEY = '';
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'owner@example.com';
const skip = !uri && 'no TEST_MONGO_URI';

let mongoose; let Order; let EmailLog; let ScheduledEmail; let EmailOptOut; let Review; let ops; let scheduler;

before(async () => {
  if (!uri) return;
  mongoose = (await import('mongoose')).default;
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  ({ default: Order } = await import('../models/Order.js'));
  ({ default: EmailLog } = await import('../models/EmailLog.js'));
  ({ default: ScheduledEmail } = await import('../models/ScheduledEmail.js'));
  ({ default: EmailOptOut } = await import('../models/EmailOptOut.js'));
  ({ default: Review } = await import('../models/Review.js'));
  await Promise.all([Order.init(), EmailLog.init(), ScheduledEmail.init(), EmailOptOut.init(), Review.init()]);
  ops = await import('../utils/orderOps.js');
  scheduler = await import('../utils/scheduler.js');
});
after(async () => {
  if (mongoose) await mongoose.disconnect();
  fs.rmSync(outbox, { recursive: true, force: true });
});

let n = 0;
const makeOrder = (email = `buyer${n + 1}@example.com`) => Order.create({
  orderNumber: `TPA-JRNY${String(++n).padStart(4, '0')}`,
  items: [{ title: 'Justice League', code: 'TPA-0065', size: 'a4', price: 89, qty: 3 }],
  subtotal: 267, discount: 0, total: 267, paymentMethod: 'upi', paymentStatus: 'paid', source: 'Instagram', orderStatus: 'confirmed',
  shippingAddress: { name: 'Riya Sharma', phone: '9876543210', email, address: '12 MG Road', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001' },
});
const types = async (order) => (await EmailLog.find({ order: order._id }).sort({ createdAt: 1 }).lean()).map((l) => l.type);
const DAY = 24 * 3600e3;

test('each status emails once; shipped can wait for tracking, which then emails once per tracking ID', { skip }, async () => {
  let order = await makeOrder();
  for (const s of ['printing', 'packed', 'packed']) ({ order } = await ops.changeStatus(order, s, { sendEmail: true }));
  await assert.rejects(ops.changeStatus(order, 'shipped', { sendEmail: true }), /courier/);
  ({ order } = await ops.changeStatus(order, 'shipped', { shipping: { later: true }, sendEmail: true }));
  assert.equal(order.statusAt.shipped instanceof Date, true);
  ({ order } = await ops.saveTracking(order, { courier: 'Delhivery', trackingId: 'DL1' }));
  ({ order } = await ops.saveTracking(order, { courier: 'Delhivery', trackingId: 'DL1' }));
  ({ order } = await ops.saveTracking(order, { trackingId: 'DL2' }));
  // printing is off by default; packed once; tracking added, then changed
  assert.deepEqual(await types(order), ['packed', 'shipped', 'tracking', 'tracking']);
  const events = (await EmailLog.find({ order: order._id, type: 'tracking' }).lean()).map((l) => l.event).sort();
  assert.deepEqual(events, ['added:DL1', 'changed:DL2']);
});

test('delivered plans the review request and reminder; returned cancels them', { skip }, async () => {
  let order = await makeOrder();
  ({ order } = await ops.changeStatus(order, 'shipped', { shipping: { courier: 'DTDC', trackingId: 'D1' } }));
  ({ order } = await ops.changeStatus(order, 'delivered', { sendEmail: true }));
  let jobs = await ScheduledEmail.find({ order: order._id }).sort({ dueAt: 1 }).lean();
  assert.deepEqual(jobs.map((j) => j.type), ['review_request', 'review_reminder']);
  assert.ok(Math.abs(jobs[0].dueAt - order.deliveredAt - 3 * DAY) < 5000);
  assert.ok(Math.abs(jobs[1].dueAt - jobs[0].dueAt - 7 * DAY) < 5000);
  ({ order } = await ops.changeStatus(order, 'returned'));
  jobs = await ScheduledEmail.find({ order: order._id }).lean();
  assert.ok(jobs.every((j) => j.status === 'cancelled'));
  // nothing goes even when the day comes
  await ScheduledEmail.updateMany({ order: order._id }, { dueAt: new Date(Date.now() - 1000) });
  await scheduler.runDueEmails();
  assert.ok(!(await types(order)).includes('review_request'));
});

test('a due review request goes exactly once, even when two runs race', { skip }, async () => {
  let order = await makeOrder();
  ({ order } = await ops.changeStatus(order, 'delivered'));
  await ScheduledEmail.updateOne({ order: order._id, type: 'review_request' }, { dueAt: new Date(Date.now() - 1000) });
  await Promise.all([scheduler.runDueEmails(), scheduler.runDueEmails(), scheduler.runDueEmails()]);
  await scheduler.runDueEmails();
  assert.equal((await types(order)).filter((t) => t === 'review_request').length, 1);
  const job = await ScheduledEmail.findOne({ order: order._id, type: 'review_request' }).lean();
  assert.equal(job.status, 'sent');
  // Send now on a job that already went does nothing
  assert.equal(await scheduler.sendScheduledNow(job._id), null);
});

test('the reminder is skipped once the customer reviewed, and review emails stop after unsubscribing', { skip }, async () => {
  let order = await makeOrder();
  ({ order } = await ops.changeStatus(order, 'delivered'));
  await Review.create({ order: order._id, line: 0, name: 'Riya', email: order.shippingAddress.email, rating: 5, verified: true, consent: true });
  await ScheduledEmail.updateMany({ order: order._id }, { dueAt: new Date(Date.now() - 1000) });
  await scheduler.runDueEmails();
  const jobs = await ScheduledEmail.find({ order: order._id }).lean();
  assert.ok(jobs.every((j) => j.status === 'skipped' && /reviewed/.test(j.reason)), JSON.stringify(jobs.map((j) => j.reason)));

  let other = await makeOrder('stop@example.com');
  ({ order: other } = await ops.changeStatus(other, 'delivered'));
  await EmailOptOut.create({ email: 'stop@example.com', kind: 'reviews' });
  const job = await ScheduledEmail.findOne({ order: other._id, type: 'review_request' });
  const done = await scheduler.sendScheduledNow(job._id);
  assert.equal(done.status, 'skipped');
  assert.match(done.reason, /turned off review emails/);
  // order emails still go to that address
  const email = await (await import('../utils/emailService.js')).sendOrderEmail(await Order.findById(other._id), 'delivered', { auto: true });
  assert.equal(email.status, 'sent');
});
