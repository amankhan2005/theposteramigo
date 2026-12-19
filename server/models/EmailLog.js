import mongoose from 'mongoose';

export const EMAIL_TYPES = ['confirmed', 'shipped', 'delivered', 'cancelled', 'refunded', 'invoice', 'custom', 'admin_new_order'];
export const EMAIL_STATUSES = ['queued', 'sending', 'retrying', 'sent', 'failed', 'skipped', 'delivered', 'bounced', 'complained'];

/**
 * Every email about an order. auto = sent by the shop on an event (order created, shipped, delivered…);
 * there can only be one auto email of each type per order, which is what keeps them from going twice.
 */
const emailLogSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', index: true },
    type: { type: String, enum: EMAIL_TYPES, required: true },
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
emailLogSchema.index({ order: 1, type: 1 }, { unique: true, partialFilterExpression: { auto: true } });
emailLogSchema.index({ status: 1, nextAttemptAt: 1 });

export default mongoose.model('EmailLog', emailLogSchema);
