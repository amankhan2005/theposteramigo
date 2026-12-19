import mongoose from 'mongoose';

export const SCHEDULED_TYPES = ['review_request', 'review_reminder'];

/**
 * An email that goes later, such as the review request 3 days after delivery. Kept in the database so a restart
 * loses nothing; utils/scheduler.js sends what is due every 10 minutes. One per order and type, sent at most once:
 * a job is claimed (status "sending") before it is sent.
 */
const scheduledSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    type: { type: String, enum: SCHEDULED_TYPES, required: true },
    dueAt: { type: Date, required: true },
    status: { type: String, enum: ['scheduled', 'sending', 'sent', 'skipped', 'cancelled', 'failed'], default: 'scheduled', index: true },
    reason: { type: String, default: '' }, // why it was skipped, cancelled or failed
    email: { type: mongoose.Schema.Types.ObjectId, ref: 'EmailLog' },
    lockedAt: Date,
    doneAt: Date,
    byName: String,
  },
  { timestamps: true }
);
scheduledSchema.index({ order: 1, type: 1 }, { unique: true });
scheduledSchema.index({ status: 1, dueAt: 1 });

export default mongoose.model('ScheduledEmail', scheduledSchema);
