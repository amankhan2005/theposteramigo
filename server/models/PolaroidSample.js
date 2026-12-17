import mongoose from 'mongoose';

/** Example pictures that show what the polaroids look like. They are never for sale. */
const sampleSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    public_id: { type: String, required: true, unique: true },
    alt: { type: String, default: '', trim: true },
    framed: { type: Boolean, default: false }, // the picture already has a polaroid frame around it
    isHidden: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    hash: String, // the importer skips a picture it has seen before
  },
  { timestamps: true }
);

export default mongoose.model('PolaroidSample', sampleSchema);
