import mongoose from 'mongoose';

/**
 * A short customer video for "Fan walls" on the home page (Admin > Reels). Always shown without sound: the
 * links to Cloudinary remove the audio track and keep the first 15 seconds. Only reels with the customer's
 * permission can be shown.
 */
const reelSchema = new mongoose.Schema(
  {
    video: { public_id: { type: String, required: true }, url: String, duration: Number, width: Number, height: Number, bytes: Number },
    firstName: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    instagram: { type: String, trim: true, default: '' }, // without the @
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    permission: { type: Boolean, default: false }, // the customer said yes. Needed to show it
    isActive: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Reel', reelSchema);
