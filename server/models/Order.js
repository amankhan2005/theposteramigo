import mongoose from 'mongoose';
import { FILTERS, PACK } from '../utils/polaroids.js';
import { LINE_SIZES } from '../utils/sizes.js';
import { addressFields } from './User.js';

/** In the order an order moves through them. Cancelled and returned can happen at any point. */
export const ORDER_STATUSES = ['new', 'confirmed', 'printing', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
/** Finished: nothing more will happen to these. */
export const CLOSED_STATUSES = ['delivered', 'cancelled', 'returned'];
/** Items, address and prices can be changed until the order leaves. */
export const EDITABLE_STATUSES = ['new', 'confirmed', 'printing', 'packed'];
export const PAYMENT_STATUSES = ['unpaid', 'partial', 'paid', 'refunded'];
/** Why an order is cancelled. Other needs a note. */
export const CANCEL_REASONS = ['Customer asked', 'Out of stock', 'Payment not received', 'Duplicate order', 'Address issue', 'Other'];
export const PAYMENT_METHODS = ['upi', 'cash', 'bank', 'razorpay', 'cod', 'other'];

// The part of the customer's photo to print. x, y, w and h are shares (0 to 1) of the photo after turning it.
const crop = { type: { _id: false, x: Number, y: Number, w: Number, h: Number, rotate: Number, photoW: Number, photoH: Number }, default: undefined };
const photo = { url: String, public_id: String, private: Boolean };
const by = { type: mongoose.Schema.Types.ObjectId, ref: 'User' };

const paymentSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['payment', 'refund'], default: 'payment' },
    amount: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    reference: { type: String, default: '' }, // UTR, Razorpay payment ID…
    note: { type: String, default: '' },
    by,
    byName: String,
  },
  { timestamps: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        code: String, // the poster's code (TPA-0142) when it was ordered
        title: { type: String, required: true },
        size: { type: String, enum: [...LINE_SIZES, PACK] },
        type: { type: String, enum: ['a4', 'split'] }, // only on orders from before there were sizes
        image: String,
        isCustom: { type: Boolean, default: false },
        extra: { type: Boolean, default: false }, // a line typed in by the admin: a frame, a sticker, a service…
        customImage: photo,
        crop,
        // A pack of polaroids, with the paper size it was ordered in. prints are in the customer's order
        pack: {
          type: {
            _id: false,
            count: Number, widthIn: Number, heightIn: Number, ratio: Number,
            prints: [{ _id: false, photo, crop, filter: { type: String, enum: FILTERS, default: 'original' }, caption: { type: String, default: '' }, copies: Number }],
          },
          default: undefined,
        },
        // A set: how many posters, and their size
        count: Number,
        setSize: String,
        // A wall from the wall builder: what went in each numbered spot, priced when it was ordered.
        // price above is the wall price after the wall discount; fullPrice is all spots together
        wall: {
          type: {
            _id: false,
            source: String, // "layout" or "mockup"
            ref: mongoose.Schema.Types.ObjectId,
            name: String,
            fullPrice: Number,
            slots: [{ _id: false, n: Number, size: String, product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, code: String, title: String, image: String, isCustom: Boolean, customImage: photo, crop, price: Number }],
          },
          default: undefined,
        },
        price: { type: Number, required: true },
        qty: { type: Number, required: true, min: 1 },
      },
    ],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 }, // from the combo offers, or typed in by the admin (discountSetByHand)
    discountSetByHand: { type: Boolean, default: false },
    appliedOffers: [{ _id: false, kind: String, label: String, times: Number }],
    extraDiscount: { type: Number, default: 0 },
    shippingFee: { type: Number, default: 0 },
    total: { type: Number, required: true },
    shippingAddress: { ...addressFields, email: { type: String, trim: true, lowercase: true, default: '' } },

    // Where the order came from. The list is in Admin > Settings; website orders are "Website".
    source: { type: String, default: 'Website', index: true },
    instagramHandle: { type: String, default: '' },
    notes: { type: String, default: '' }, // for the team, never shown to the customer
    createdBy: by, // the admin who typed in a manual order

    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    // Worked out from payments: see utils/money.js. Kept on the order so lists can filter by it.
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid', index: true },
    amountPaid: { type: Number, default: 0 }, // payments minus refunds
    payments: [paymentSchema],
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: String,

    orderStatus: { type: String, enum: ORDER_STATUSES, default: 'new', index: true },
    courier: { type: String, default: '' },
    trackingId: { type: String, default: '' },
    trackingUrl: { type: String, default: '' },
    shippedAt: Date,
    deliveredAt: Date,
    // When each status was reached, for the step tracker the customer sees ({ printing: Date, packed: Date… })
    statusAt: { type: mongoose.Schema.Types.Mixed, default: undefined },
    // From the review page after delivery: the order as a whole, and the packing and delivery
    feedback: {
      type: { _id: false, overall: Number, delivery: Number, comment: String, consent: Boolean, at: Date },
      default: undefined,
    },
    closedAt: Date, // when it was delivered, cancelled or returned. The customer's photos are deleted some time after
    photosRemovedAt: Date,

    // Why and when it was cancelled. from is the status it had, for "Undo cancel" (24 hours, nothing refunded).
    cancellation: {
      type: { _id: false, reason: String, note: String, at: Date, by, byName: String, from: String, refundLater: Boolean, undoneAt: Date },
      default: undefined,
    },
    // Made from an Instagram or WhatsApp order request (models/OrderRequest.js)
    requestCode: String,

    // The invoice number stays with the order. Each change to the order makes a new version (see models/Invoice.js).
    invoice: { type: { _id: false, number: String, date: Date, version: Number }, default: undefined },

    // Everything that happened to the order, newest last
    timeline: [
      {
        _id: false,
        at: { type: Date, default: Date.now },
        by,
        byName: String, // empty = the shop itself (the website, a payment, an email)
        type: { type: String, enum: ['created', 'status', 'payment', 'edit', 'email', 'note', 'invoice'] },
        text: String,
      },
    ],
  },
  { timestamps: true }
);
orderSchema.index({ createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ source: 1, createdAt: -1 });
orderSchema.index({ 'payments.date': 1 });
orderSchema.index({ 'items.code': 1 });
orderSchema.index({ 'shippingAddress.phone': 1 });

/**
 * Orders that are real. A website order paid online exists before it is paid for, so abandoned checkouts
 * are kept out of the print queue, the money reports and the customer's history.
 */
export const CONFIRMED = { $or: [{ source: { $ne: 'Website' } }, { paymentMethod: { $ne: 'razorpay' } }, { paymentStatus: { $ne: 'unpaid' } }] };
export const isConfirmed = (o) => o.source !== 'Website' || o.paymentMethod !== 'razorpay' || o.paymentStatus !== 'unpaid';

export default mongoose.model('Order', orderSchema);
