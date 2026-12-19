import mongoose from 'mongoose';

/**
 * One version of an order's invoice. The number (TPA/2026-27/0001) belongs to the order and never changes or
 * goes to another order; editing the order adds a new version with the same number. snapshot holds everything
 * printed on it, so an old version prints the same however the order or the shop details change later.
 */
const invoiceSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    number: { type: String, required: true },
    financialYear: { type: String, required: true }, // 2026-27
    seq: { type: Number, required: true },
    version: { type: Number, required: true, default: 1 },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);
invoiceSchema.index({ order: 1, version: 1 }, { unique: true });
invoiceSchema.index({ number: 1, version: 1 }, { unique: true });

export default mongoose.model('Invoice', invoiceSchema);
