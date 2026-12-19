import mongoose from 'mongoose';

/**
 * Addresses that asked for no more review emails. Kept by address, so it works for guests too. Order emails
 * (confirmed, shipped…) still go: they are about something the customer bought.
 */
const optOutSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    kind: { type: String, enum: ['reviews'], default: 'reviews' },
  },
  { timestamps: true }
);
optOutSchema.index({ email: 1, kind: 1 }, { unique: true });

export default mongoose.model('EmailOptOut', optOutSchema);
