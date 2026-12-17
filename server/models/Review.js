import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    name: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
    image: { url: String, public_id: String },
    isApproved: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('Review', reviewSchema);
