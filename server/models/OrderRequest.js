import mongoose from 'mongoose';

export const REQUEST_STATUSES = ['request', 'confirmed', 'rejected', 'expired'];
export const REQUEST_CHANNELS = ['instagram', 'whatsapp'];
/** A request nobody confirmed in this many days is marked expired. It is kept. */
export const REQUEST_DAYS = 7;

/**
 * An order sent from the cart through Instagram or WhatsApp. Instagram cannot take a pre-filled message, so the
 * cart is saved here with a short code (REQ-4821) the customer sends us in a DM. The admin confirms it, which makes
 * a real order from it (with the address they get in the DM), or rejects it. Requests never count as orders:
 * not in the money, the print queue or the customer's orders, until confirmed.
 */
const requestSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    status: { type: String, enum: REQUEST_STATUSES, default: 'request', index: true },
    channel: { type: String, enum: REQUEST_CHANNELS, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    customer: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true },
      instagramHandle: { type: String, default: '' },
      email: { type: String, default: '' }, // only when they were logged in
      city: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
    note: { type: String, default: '' },
    // The cart as the server priced it, in the shape of order items (models/Order.js)
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    appliedOffers: [{ _id: false, kind: String, label: String, times: Number }],
    total: { type: Number, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' }, // once confirmed
    orderNumber: String,
    answer: { type: String, default: '' }, // the message when it was rejected
    closedAt: Date,
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    timeline: [{ _id: false, at: { type: Date, default: Date.now }, byName: String, text: String }],
  },
  { timestamps: true }
);
requestSchema.index({ createdAt: -1 });

export default mongoose.model('OrderRequest', requestSchema);
