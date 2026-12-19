import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import Order, { CONFIRMED } from '../models/Order.js';
import Settings from '../models/Settings.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { invoiceFileName, invoiceFor, invoicePdf } from '../utils/invoice.js';
import { lineThumb, watermarkUrl } from '../utils/emailThumbs.js';
import { normalizeOrder } from '../utils/orderShape.js';
import { newOrderNumber } from '../utils/misc.js';
import { afterOrderConfirmed } from '../utils/orderOps.js';
import Review from '../models/Review.js';
import { checkOrderToken, trackingLink } from '../utils/links.js';
import { priceCart } from '../utils/priceCart.js';

const razorpay = env.razorpayReady
  ? new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret })
  : null;

export async function cartPrice(req, res) {
  const cart = await priceCart(req.valid.body.items);
  // The browser already has the photos of its packs
  res.json({ ...cart, lines: cart.lines.map(({ pack, ...line }) => line) });
}

export const ORDERS_ON_INSTAGRAM = 'We are taking orders on Instagram right now. Add posters to your cart and send us the list at instagram.com/theposteramigo.';

/** Before anything else on the order and payment routes: while switched off in Admin > Settings, no order can be made or paid, not even by calling the API directly. */
export async function ordersOn(_req, _res, next) {
  if (!(await Settings.get()).websiteOrdersEnabled) throw new ApiError(403, ORDERS_ON_INSTAGRAM, { code: 'ORDERS_ON_INSTAGRAM' });
  next();
}

export async function createOrder(req, res) {
  const { items, shippingAddress, paymentMethod, expectedTotal } = req.valid.body;
  const cart = await priceCart(items);
  if (cart.hasCustom && paymentMethod === 'cod') {
    throw new ApiError(400, 'Prints of your own photos are made just for you, so they need online payment.', { code: 'COD_NOT_ALLOWED' });
  }
  if (paymentMethod === 'razorpay' && !razorpay) {
    throw new ApiError(503, `Online payment is not available right now. Please ${cart.hasCustom ? 'try again later or message us' : 'choose Cash on Delivery'}.`);
  }
  if (cart.unavailable) {
    const names = cart.lines.filter((l) => !l.available).map((l) => l.title).join(', ');
    throw new ApiError(409, `Some items are no longer available: ${names}. Please remove them and try again.`);
  }
  const { minimum } = cart;
  if (minimum.add > 0) {
    throw new ApiError(400, `The minimum order is ₹${minimum.amount} after offers. Add ₹${minimum.add} more to place your order.`, { code: 'BELOW_MINIMUM' });
  }
  if (expectedTotal !== undefined && expectedTotal !== cart.total) {
    throw new ApiError(409, 'Prices were just updated. Please check your new total and place the order again.', {
      code: 'PRICE_CHANGED',
    });
  }

  const order = await Order.create({
    orderNumber: newOrderNumber(),
    user: req.user?._id,
    items: cart.lines,
    subtotal: cart.subtotal,
    discount: cart.discount,
    appliedOffers: cart.appliedOffers,
    total: cart.total,
    shippingAddress,
    paymentMethod,
    source: 'Website',
    timeline: [{ type: 'created', text: `Order placed on the website (${paymentMethod === 'cod' ? 'Cash on Delivery' : 'online payment'})` }],
  });

  if (paymentMethod === 'cod') {
    confirmed(order._id);
    return res.status(201).json({ order: summary(order) });
  }

  try {
    const rzp = await razorpay.orders.create({
      amount: order.total * 100, // paise
      currency: 'INR',
      receipt: order.orderNumber,
      notes: { orderNumber: order.orderNumber },
    });
    order.razorpayOrderId = rzp.id;
    await order.save();
  } catch (err) {
    console.error('Razorpay order failed:', err?.error?.description || err?.message || err);
    await order.deleteOne();
    throw new ApiError(502, `We could not start the payment. Please try again${cart.hasCustom ? '' : ' or choose Cash on Delivery'}.`);
  }
  res.status(201).json({
    order: summary(order),
    razorpay: { keyId: env.razorpay.keyId, orderId: order.razorpayOrderId, amount: order.total * 100, currency: 'INR' },
  });
}

const hmac = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest('hex');
const sameSignature = (a, b) => {
  const [x, y] = [Buffer.from(String(a)), Buffer.from(String(b))];
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Invoice and emails, after the customer's request has been answered. Problems are logged, never shown to them. */
const confirmed = (id) => afterOrderConfirmed(id).catch((err) => console.error('After the order:', err.message));

// Safe to call twice: the browser and the webhook can both report the same payment. Only the first one counts it.
const markPaid = async (razorpayOrderId, razorpayPaymentId) => {
  const order = await Order.findOne({ razorpayOrderId });
  if (!order) return null;
  const payment = { kind: 'payment', amount: order.total, date: new Date(), method: 'razorpay', reference: razorpayPaymentId, note: 'Paid on the website' };
  const { modifiedCount } = await Order.updateOne(
    { _id: order._id, paymentStatus: 'unpaid' },
    { paymentStatus: 'paid', amountPaid: order.total, razorpayPaymentId, $push: { payments: payment, timeline: { at: new Date(), type: 'payment', text: `Paid online: ${razorpayPaymentId}` } } }
  );
  if (modifiedCount) confirmed(order._id);
  return Order.findById(order._id);
};

export async function verifyPayment(req, res) {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.valid.body;
  if (!razorpay) throw new ApiError(503, 'Online payment is not available right now.');
  if (!sameSignature(hmac(`${orderId}|${paymentId}`, env.razorpay.keySecret), signature)) {
    throw new ApiError(400, 'We could not verify this payment. If money was deducted, please contact us.');
  }
  const order = await markPaid(orderId, paymentId);
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ order: summary(order) });
}

/** Razorpay calls this itself, so a payment still counts if the customer closes the browser early. */
export async function razorpayWebhook(req, res) {
  const secret = env.razorpay.webhookSecret;
  if (!secret) throw new ApiError(404, 'Not found');
  if (!Buffer.isBuffer(req.body) || !sameSignature(hmac(req.body, secret), req.get('x-razorpay-signature') || '')) {
    throw new ApiError(400, 'Invalid signature');
  }
  const { event, payload } = JSON.parse(req.body.toString('utf8'));
  const payment = payload?.payment?.entity;
  if (['payment.captured', 'order.paid'].includes(event) && payment?.order_id) {
    await markPaid(payment.order_id, payment.id);
  }
  res.json({ ok: true });
}

export async function myOrders(req, res) {
  const [orders, settings] = await Promise.all([Order.find({ user: req.user._id, ...CONFIRMED }).sort({ createdAt: -1 }).limit(100), Settings.get()]);
  const reviewed = new Set((await Review.distinct('order', { order: { $in: orders.map((o) => o._id) } })).map(String));
  res.json({ orders: orders.map((o) => ({ ...summary(o, settings), reviewed: reviewed.has(String(o._id)) })) });
}

/** The customer's own invoice, from "Your orders". */
export async function myInvoice(req, res) {
  const order = await Order.findOne({ orderNumber: req.valid.params.orderNumber, user: req.user._id, ...CONFIRMED });
  const inv = order && (await invoiceFor(order));
  if (!inv) throw new ApiError(404, 'This order has no invoice yet.');
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${invoiceFileName(inv)}"`, 'Cache-Control': 'private, no-store' });
  res.send(await invoicePdf(inv));
}

export async function trackOrder(req, res) {
  const { orderId, phone } = req.valid.body;
  const order = await Order.findOne({ orderNumber: orderId, 'shippingAddress.phone': phone, ...CONFIRMED });
  if (!order) throw new ApiError(404, 'No order matches that order ID and phone number. Please check both and try again.');
  res.json({ order: publicSummary(order, await Settings.get()) });
}

/** No address or email: these pages need no login. */
const publicSummary = (order, settings) => {
  const { shippingAddress, ...safe } = summary(order, settings);
  return { ...safe, shippingAddress: { name: shippingAddress.name?.split(/\s+/)[0] || '', city: shippingAddress.city, state: shippingAddress.state } };
};

/** The order page every email links to: /track-order?t=... (a signed link, so no order ID and phone are needed). */
export async function viewOrder(req, res) {
  const order = await Order.findOne({ _id: checkOrderToken(req.valid.query.t), ...CONFIRMED });
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ order: publicSummary(order, await Settings.get()) });
}

/** The first photos of a pack, for the small pile in an order. */
const stack = ({ widthIn, heightIn, ratio, prints }) => ({
  widthIn, heightIn, ratio, prints: prints.slice(0, 4).map(({ photo, crop, filter }) => ({ url: photo.url, crop, filter })),
});

const summary = (doc, settings) => summaryOf(normalizeOrder(doc), settings);

/** When each step of the tracker was reached. Older orders have no statusAt: their known dates fill in. */
const stepDates = (o) => {
  const at = { ...(o.statusAt || {}) };
  at.confirmed ||= o.invoice?.date || o.createdAt;
  if (o.shippedAt) at.shipped ||= o.shippedAt;
  if (o.deliveredAt) at.delivered ||= o.deliveredAt;
  if (o.cancellation?.at) at.cancelled ||= o.cancellation.at;
  return at;
};

const summaryOf = (o, settings) => ({
  orderNumber: o.orderNumber,
  createdAt: o.createdAt,
  // Pictures are small watermarked copies (utils/emailThumbs.js), never the full-size files, as in the emails
  items: o.items.map((item) => {
    const { title, code, size, type, image, isCustom, extra, crop, price, qty, pack, wall, count } = item;
    const thumb = pack?.prints?.length ? '' : lineThumb(item);
    return {
      title, code, size, type, isCustom, extra, price, qty, count, thumb,
      ...(thumb ? {} : { image, crop }), // a pack shows the customer's own photos as a small pile
      pack: pack?.prints?.length ? stack(pack) : undefined,
      wall: wall ? { name: wall.name, fullPrice: wall.fullPrice, slots: wall.slots.map(({ n, size: s, title: t, code: c, image: i, isCustom: own }) => ({ n, size: s, title: t, code: c, image: own ? undefined : watermarkUrl(i) || undefined, isCustom: own })) } : undefined,
    };
  }),
  subtotal: o.subtotal,
  discount: o.discount,
  extraDiscount: o.extraDiscount,
  appliedOffers: o.appliedOffers,
  shippingFee: o.shippingFee,
  total: o.total,
  shippingAddress: o.shippingAddress,
  paymentMethod: o.paymentMethod,
  paymentStatus: o.paymentStatus,
  amountPaid: o.amountPaid,
  orderStatus: o.orderStatus,
  courier: o.courier,
  trackingId: o.trackingId,
  trackingUrl: o.trackingUrl,
  trackingLink: trackingLink(o, settings),
  statusAt: stepDates(o),
  invoice: o.invoice?.number ? { number: o.invoice.number } : undefined,
});
