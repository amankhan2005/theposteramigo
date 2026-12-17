import mongoose from 'mongoose';

/**
 * Every image a customer uploads. Orders and reviews look images up here by public_id,
 * so nobody can attach an arbitrary URL to an order.
 */
const uploadSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    public_id: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['custom', 'polaroid', 'review'], required: true },
    private: { type: Boolean, default: false }, // needs a signed link to open
    bytes: Number,
  },
  { timestamps: true }
);

export default mongoose.model('Upload', uploadSchema);
