import mongoose from 'mongoose';

export const REVIEW_STATUSES = ['pending', 'approved', 'hidden'];

/**
 * A customer's review of one poster (one line) of an order they received. Written from the signed link in the
 * review email or from "Your orders", so every review is from a real buyer (verified). Photos are private until
 * the review is approved. consent: they allowed us to show it on the website and Instagram; without it the review
 * is kept for us only.
 */
const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', index: true },
    line: Number, // which line of the order
    title: String, // the poster's title when it was ordered (customer photos have no product)
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: '' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', trim: true },
    photos: [{ _id: false, url: String, public_id: String, private: Boolean }],
    image: { url: String, public_id: String }, // reviews from before photos were private
    status: { type: String, enum: REVIEW_STATUSES, default: 'pending', index: true },
    verified: { type: Boolean, default: false },
    consent: { type: Boolean, default: false },
    featured: { type: Boolean, default: false }, // in the home page section
    onHomeWall: { type: Boolean, default: false }, // its photo in the customer walls on the home page
    reply: { type: { _id: false, text: String, at: Date, byName: String }, default: undefined },
    approvedAt: Date,
    rewardSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);
reviewSchema.index({ order: 1, line: 1 }, { unique: true, partialFilterExpression: { order: { $exists: true } } });
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });

/** What the shop may show: approved and allowed by the customer. */
export const SHOWN = { status: 'approved', consent: true };

export default mongoose.model('Review', reviewSchema);
