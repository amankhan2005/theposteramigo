import mongoose from 'mongoose';

/** A category inside a collection, such as "Supercars" in "Cars". */
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true },
    formerSlugs: [String], // old links that still lead here, for example after a merge
    // Empty only for "Uncategorised", which is never shown in the shop. ("collection" is a reserved word in Mongoose.)
    collectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Collection', default: null, index: true },
    sortOrder: { type: Number, default: 0 },
    coverImage: { url: String, public_id: String }, // empty = picked automatically
    // A row of posters on the home page, lowest homeOrder first
    featuredOnHome: { type: Boolean, default: false },
    homeOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Category', categorySchema);
