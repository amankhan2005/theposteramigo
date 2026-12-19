// Needs a database: TEST_MONGO_URI=mongodb://127.0.0.1:27099/tpa-test npm test
// Use an empty database of its own: every collection in it is emptied.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const uri = process.env.TEST_MONGO_URI;
const outbox = fs.mkdtempSync(path.join(os.tmpdir(), 'tpa-outbox-'));
process.env.MAIL_OUTBOX = outbox;
// Never send real emails from a test, even when server/.env holds the Resend key (dotenv keeps values set here)
process.env.RESEND_API_KEY = '';
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'owner@example.com';

let mongoose; let Order; let EmailLog; let Invoice; let Settings; let ops; let invoice; let emails;

before(async () => {
  if (!uri) return;
  if (!/test/i.test(uri)) throw new Error('TEST_MONGO_URI must name a test database');
  mongoose = (await import('mongoose')).default;
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  ({ default: Order } = await import('../models/Order.js'));
  ({ default: EmailLog } = await import('../models/EmailLog.js'));
  ({ default: Invoice } = await import('../models/Invoice.js'));
  ({ default: Settings } = await import('../models/Settings.js'));
  await Promise.all([Order.init(), EmailLog.init(), Invoice.init()]);
  ops = await import('../utils/orderOps.js');
  invoice = await import('../utils/invoice.js');
  emails = await import('../utils/emailService.js');
});
after(async () => {
  if (mongoose) await mongoose.disconnect();
  fs.rmSync(outbox, { recursive: true, force: true });
});

let n = 0;
const makeOrder = (extra = {}) => Order.create({
  orderNumber: `TPA-TEST${String(++n).padStart(4, '0')}`,
  items: [{ title: 'Justice League', code: 'TPA-0065', size: 'a4', price: 89, qty: 3 }],
  subtotal: 267, discount: 89, total: 178, paymentMethod: 'upi', source: 'Instagram',
  shippingAddress: { name: 'Riya Sharma', phone: '9876543210', email: 'riya@example.com', address: '12 MG Road', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001' },
  ...extra,
});
const sentFiles = (subject) => fs.readdirSync(outbox).filter((f) => f.endsWith('.html') && f.includes(subject)).length;

test('the confirmation email and the admin alert go once, however often the order is confirmed', { skip: !uri && 'no TEST_MONGO_URI' }, async () => {
  const order = await makeOrder();
  await Promise.all([ops.afterOrderConfirmed(order._id), ops.afterOrderConfirmed(order._id), ops.afterOrderConfirmed(order._id)]);
  await ops.afterOrderConfirmed(order._id);
  const logs = await EmailLog.find({ order: order._id }).lean();
  assert.deepEqual(logs.map((l) => l.type).sort(), ['admin_new_order', 'confirmed']);
  assert.ok(logs.every((l) => l.status === 'sent'));
  assert.equal(sentFiles(`Order confirmed ${order.orderNumber}`), 1);
  // with the invoice attached
  assert.equal(fs.readdirSync(outbox).filter((f) => f.endsWith('.pdf') && f.startsWith(fs.readdirSync(outbox).find((x) => x.includes(`Order confirmed ${order.orderNumber}`)).replace('.html', ''))).length, 1);
});

test('shipped and delivered emails go once each, and only when asked', { skip: !uri && 'no TEST_MONGO_URI' }, async () => {
  let order = await makeOrder();
  ({ order } = await ops.changeStatus(order, 'shipped', { shipping: { courier: 'Delhivery', trackingId: 'AB123' }, sendEmail: false }));
  assert.equal(await EmailLog.countDocuments({ order: order._id, type: 'shipped' }), 0);
  ({ order } = await ops.changeStatus(order, 'shipped', { shipping: { courier: 'Delhivery', trackingId: 'AB123' }, sendEmail: true }));
  ({ order } = await ops.changeStatus(order, 'shipped', { sendEmail: true }));
  assert.equal(await EmailLog.countDocuments({ order: order._id, type: 'shipped' }), 1);
  ({ order } = await ops.changeStatus(order, 'delivered', { sendEmail: true }));
  ({ order } = await ops.changeStatus(order, 'delivered', { sendEmail: true }));
  assert.equal(await EmailLog.countDocuments({ order: order._id, type: 'delivered' }), 1);
  assert.equal(sentFiles(`Your order ${order.orderNumber} has been dispatched`), 1);
  // A manual send is always allowed and logged on its own
  await emails.sendOrderEmail(order, 'shipped', {});
  assert.equal(await EmailLog.countDocuments({ order: order._id, type: 'shipped' }), 2);
});

test('an order without an email address logs the email as skipped', { skip: !uri && 'no TEST_MONGO_URI' }, async () => {
  const order = await makeOrder({ shippingAddress: { name: 'No Mail', phone: '9876543211', email: '', address: 'x', city: 'Pune', state: 'Maharashtra', pincode: '411001' } });
  const log = await emails.sendOrderEmail(order, 'shipped', {});
  assert.equal(log.status, 'skipped');
});

test('invoice numbers go up by one per financial year and are never given twice', { skip: !uri && 'no TEST_MONGO_URI' }, async () => {
  const settings = await Settings.get();
  const orders = await Promise.all(Array.from({ length: 12 }, () => makeOrder({ createdAt: new Date('2027-02-10T10:00:00Z') })));
  await Promise.all(orders.map((o) => invoice.ensureInvoice(o, settings)));
  // the same order twice at once still gets one number
  const twice = await makeOrder({ createdAt: new Date('2027-02-11T10:00:00Z') });
  await Promise.all([invoice.ensureInvoice(twice, settings), invoice.ensureInvoice(twice, settings)]);
  const mine = [...orders, twice].map((o) => o._id);
  const numbers = (await Order.find({ _id: { $in: mine } }).lean()).map((o) => o.invoice.number);
  assert.equal(numbers.length, 13);
  assert.equal(new Set(numbers).size, 13);
  // one after the other, with no gaps: TPA/2026-27/000x
  const seqs = numbers.map((x) => Number(x.split('/')[2])).sort((a, b) => a - b);
  assert.ok(numbers.every((x) => /^TPA\/2026-27\/\d{4}$/.test(x)));
  assert.deepEqual(seqs, seqs.map((_, i) => seqs[0] + i));
  // April starts a new year at 0001
  const april = await makeOrder({ createdAt: new Date('2027-04-01T00:30:00+05:30') });
  const done = await invoice.ensureInvoice(april, settings);
  assert.equal(done.invoice.number, 'TPA/2027-28/0001');
  // an edit keeps the number and adds a version
  const edited = await Order.findById(orders[0]._id);
  await invoice.reissueInvoice(edited, settings);
  await edited.save();
  const versions = await Invoice.find({ order: edited._id }).sort({ version: 1 }).lean();
  assert.deepEqual(versions.map((v) => [v.number, v.version]), [[edited.invoice.number, 1], [edited.invoice.number, 2]]);
});

test('payments: balance, part payment, refund and the money report', { skip: !uri && 'no TEST_MONGO_URI' }, async () => {
  let order = await makeOrder();
  order = await ops.addPayment(order, { amount: 100, date: new Date(), method: 'upi', reference: 'UTR1' });
  assert.deepEqual([order.paymentStatus, order.amountPaid], ['partial', 100]);
  order = await ops.addPayment(order, { amount: 78, date: new Date(), method: 'upi' });
  assert.equal(order.paymentStatus, 'paid');
  await assert.rejects(ops.addPayment(order, { kind: 'refund', amount: 500, date: new Date(), method: 'upi' }), /at most/);
  order = await ops.addPayment(order, { kind: 'refund', amount: 178, date: new Date(), method: 'upi' });
  assert.deepEqual([order.paymentStatus, order.amountPaid], ['refunded', 0]);
  const { monthMoney } = await import('../controllers/finance.js');
  const s = await monthMoney(new Date(Date.now() - 60e3), new Date(Date.now() + 60e3));
  assert.equal(s.orderRevenue, 0); // 100 + 78 − 178
});

test('a delivered Cash on Delivery order records the cash', { skip: !uri && 'no TEST_MONGO_URI' }, async () => {
  let order = await makeOrder({ paymentMethod: 'cod' });
  ({ order } = await ops.changeStatus(order, 'delivered', {}));
  assert.deepEqual([order.paymentStatus, order.amountPaid, order.payments[0].method], ['paid', 178, 'cod']);
});

test('a failed email is retried 3 times with backoff, then marked failed; Retry sends it', { skip: !uri && 'no TEST_MONGO_URI' }, async () => {
  const order = await makeOrder();
  fs.chmodSync(outbox, 0o500); // the "provider" refuses every email
  try {
    let log = await emails.sendOrderEmail(order, 'custom', { custom: { subject: 'Hello', message: 'Test' } });
    assert.deepEqual([log.status, log.attempts], ['retrying', 1]);
    const waits = [];
    let clock = Date.now();
    for (let i = 0; i < 3; i++) {
      waits.push(log.nextAttemptAt - log.updatedAt);
      clock = log.nextAttemptAt.getTime() + 1000;
      await emails.retryDueEmails(new Date(clock));
      log = await EmailLog.findById(log._id);
    }
    assert.deepEqual([log.status, log.attempts], ['failed', 4]);
    assert.ok(waits[0] < waits[1] && waits[1] < waits[2], `backoff grows: ${waits}`);
    assert.match(log.error, /EACCES|permission/i);
  } finally {
    fs.chmodSync(outbox, 0o700);
  }
  const failed = await EmailLog.findOne({ order: order._id });
  const retried = await emails.retryEmail(failed._id);
  assert.equal(retried.status, 'sent');
});

const skip = { skip: !uri && 'no TEST_MONGO_URI' };
const admin = { _id: new (await import('mongoose')).default.Types.ObjectId(), name: 'Tester' };

test('cancelling: status, the CANCELLED invoice, both emails once, undo within 24 hours', skip, async () => {
  let order = await makeOrder({ payments: [{ kind: 'payment', amount: 178, date: new Date(), method: 'upi' }], amountPaid: 178, paymentStatus: 'paid' });
  ({ order } = await ops.afterOrderConfirmed(order._id));
  const { order: cancelled, emails: sent } = await ops.cancelOrder(order, { reason: 'Out of stock' }, admin);
  assert.equal(cancelled.orderStatus, 'cancelled');
  assert.equal(cancelled.cancellation.refundLater, true);
  assert.equal(sent.customer.status, 'sent');
  assert.equal(sent.admin.status, 'sent');
  const inv = await invoice.invoiceFor(cancelled);
  assert.equal(inv.cancelled, true);
  assert.equal(inv.number, order.invoice.number, 'the number is kept');
  assert.equal(inv.due, 0);
  await assert.rejects(ops.cancelOrder(cancelled, { reason: 'Other', note: 'again' }, admin), /already cancelled/);
  // Undo, then cancel again: new emails for the new cancellation
  const back = await ops.undoCancel(cancelled, admin);
  assert.equal(back.orderStatus, 'new');
  assert.equal((await invoice.invoiceFor(back)).cancelled, false);
  const again = await ops.cancelOrder(back, { reason: 'Customer asked', refund: { amount: 178, method: 'upi', reference: 'R1' } }, admin);
  assert.equal(again.order.paymentStatus, 'refunded');
  assert.match(ops.undoCancelProblem(again.order), /refund/);
  assert.equal(await EmailLog.countDocuments({ order: order._id, type: 'cancelled' }), 2);
  // Shipped orders cannot be cancelled
  const shipped = await makeOrder({ orderStatus: 'shipped' });
  await assert.rejects(ops.cancelOrder(shipped, { reason: 'Customer asked' }, admin), /Returned/);
});

test('an automatic email switched off in Settings is not sent or logged', skip, async () => {
  await Settings.updateOne({ key: 'store' }, { $set: { 'emails.shipped': false } }, { upsert: true });
  const order = await makeOrder();
  const { email } = await ops.changeStatus(order, 'shipped', { shipping: { courier: 'Delhivery' }, sendEmail: true, user: admin });
  assert.equal(email, null);
  assert.equal(await EmailLog.countDocuments({ order: order._id, type: 'shipped' }), 0);
  await Settings.updateOne({ key: 'store' }, { $set: { 'emails.shipped': true } });
});

test('a payment email goes once per payment', skip, async () => {
  let order = await makeOrder();
  order = await ops.addPayment(order, { amount: 100, date: new Date(), method: 'upi' }, admin);
  const p = order.payments[0];
  const [a, b] = await Promise.all([ops.emailPayment(order, p, admin), ops.emailPayment(order, p, admin)]);
  assert.equal([a, b].filter(Boolean).length, 1);
  order = await ops.addPayment(order, { amount: 78, date: new Date(), method: 'upi' }, admin);
  assert.ok(await ops.emailPayment(order, order.payments[1], admin), 'the second payment has its own email');
  assert.equal(await EmailLog.countDocuments({ order: order._id, type: 'payment' }), 2);
});
