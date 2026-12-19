import mongoose from 'mongoose';
import { PAYMENT_METHODS } from './Order.js';

/**
 * Money that is not an order payment: an expense, or revenue from somewhere else (an event, wholesale, a sponsor).
 * Order revenue is counted from the payments on each order, so it is never typed in twice.
 */
const financeEntrySchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['revenue', 'expense'], required: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    category: { type: String, required: true }, // an expense category or a revenue source, from the lists in Settings
    vendor: { type: String, default: '' },
    method: { type: String, enum: PAYMENT_METHODS, default: 'upi' },
    description: { type: String, default: '' },
    // A receipt or bill, kept private on Cloudinary. Opened through the API only.
    attachment: { type: { _id: false, public_id: String, format: String, resourceType: String, name: String, private: Boolean }, default: undefined },
    // Repeats every month on the same day (hosting, a subscription). The copies point back with repeatOf.
    repeat: { type: { _id: false, monthly: Boolean, nextDate: Date, active: Boolean }, default: undefined },
    repeatOf: { type: mongoose.Schema.Types.ObjectId, ref: 'FinanceEntry', index: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
  },
  { timestamps: true }
);
financeEntrySchema.index({ kind: 1, date: -1 });
financeEntrySchema.index({ kind: 1, category: 1, date: -1 });

export default mongoose.model('FinanceEntry', financeEntrySchema);
