import mongoose from 'mongoose';

/** A big group of categories, such as "Cars". Collections are the main menu. */
const collectionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true },
    formerSlugs: [String], // old links that still lead here, for example after a merge
    description: { type: String, default: '', trim: true },
    coverImage: { url: String, public_id: String }, // empty = picked automatically
    navOrder: { type: Number, default: 0 },
    showInNav: { type: Boolean, default: true },
    // A row of posters on the home page, lowest homeOrder first
    featuredOnHome: { type: Boolean, default: false },
    homeOrder: { type: Number, default: 0 },
    // Its own section on the home page, with category buttons and a gallery wall
    spotlight: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Collection', collectionSchema);
