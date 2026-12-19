import mongoose from 'mongoose';

/** Emails about an order (to the customer, or the admin alerts). */
export const ORDER_EMAIL_TYPES = ['confirmed', 'printing', 'packed', 'shipped', 'tracking', 'out_for_delivery', 'delivered', 'review_request', 'review_reminder', 'cancelled', 'payment', 'refunded', 'invoice', 'custom', 'admin_new_order', 'admin_cancelled'];
/** About a review. */
export const REVIEW_EMAIL_TYPES = ['review_thanks', 'admin_new_review'];
/** About an Instagram or WhatsApp order request. */
export const REQUEST_EMAIL_TYPES = ['admin_new_request'];
/** About a creator collab application. */
export const CREATOR_EMAIL_TYPES = ['creator_received', 'creator_approved', 'creator_rejected', 'admin_new_creator'];
export const EMAIL_TYPES = [...ORDER_EMAIL_TYPES, ...REQUEST_EMAIL_TYPES, ...CREATOR_EMAIL_TYPES, ...REVIEW_EMAIL_TYPES];
export const EMAIL_STATUSES = ['queued', 'sending', 'retrying', 'sent', 'failed', 'skipped', 'delivered', 'bounced', 'complained'];

/**
 * Every email the shop sends, with what it is about: an order, an order request or a creator application.
 * auto = sent by the shop on an event (order created, shipped, a payment…). There can only be one auto email of
 * each type per event (event is empty for events that happen once, or a payment's or cancellation's id), which is
 * what keeps them from going twice.
 */
const emailLogSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', index: true },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'OrderRequest', index: true, sparse: true },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'CreatorApplication', index: true, sparse: true },
    review: { type: mongoose.Schema.Types.ObjectId, ref: 'Review', index: true, sparse: true },
    type: { type: String, enum: EMAIL_TYPES, required: true },
    event: { type: String, default: '' },
    auto: { type: Boolean, default: false },
    to: { type: String, default: '' },
    subject: { type: String, default: '' },
    custom: { type: { _id: false, subject: String, message: String }, default: undefined }, // for type "custom"
    status: { type: String, enum: EMAIL_STATUSES, default: 'queued', index: true },
    providerId: { type: String, index: true, sparse: true }, // Resend's message ID
    error: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: Date,
    sentAt: Date,
    events: [{ _id: false, type: { type: String }, at: Date }], // from the Resend webhook: delivered, bounced…
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // the admin who sent it by hand
    byName: String,
  },
  { timestamps: true }
);
const once = (field) => ({ unique: true, name: `${field}_auto_once`, partialFilterExpression: { auto: true, [field]: { $exists: true } } });
emailLogSchema.index({ order: 1, type: 1, event: 1 }, once('order'));
emailLogSchema.index({ request: 1, type: 1, event: 1 }, once('request'));
emailLogSchema.index({ creator: 1, type: 1, event: 1 }, once('creator'));
emailLogSchema.index({ review: 1, type: 1, event: 1 }, once('review'));
emailLogSchema.index({ status: 1, nextAttemptAt: 1 });

/** The index from before requests and creators were logged: it would let only one of those through. Dropped once. */
export async function dropOldEmailIndex() {
  try {
    await EmailLog.collection.dropIndex('order_1_type_1');
  } catch {
    // already gone, or the collection does not exist yet
  }
}

const EmailLog = mongoose.model('EmailLog', emailLogSchema);
export default EmailLog;
