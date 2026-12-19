import mongoose from 'mongoose';

/** Who changed money, orders or emails, and what it was before and after. Never edited or deleted by the app. */
const auditLogSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now, index: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    action: { type: String, required: true }, // order.status, order.payment, finance.update…
    entity: { type: String, required: true }, // order, finance, email, settings
    entityId: { type: mongoose.Schema.Types.ObjectId, index: true },
    label: String, // what people call it: an order ID, an expense…
    before: mongoose.Schema.Types.Mixed,
    after: mongoose.Schema.Types.Mixed,
  },
  { versionKey: false }
);
auditLogSchema.index({ entity: 1, at: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
