import mongoose from 'mongoose';
import { LINE_SIZES } from '../utils/sizes.js';
import { nextNumber } from './Counter.js';

/** TPA-0142: short enough to type in a DM. Every poster gets one when it is made. */
export const productCode = (n) => `TPA-${String(n).padStart(4, '0')}`;

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    code: { type: String, unique: true, sparse: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    // The main category, shown on the product page. categories are extra ones it also appears in.
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category', index: true }],
    // "a4" is a single sheet, drawn in A4 shape and sold in every size. "split" is a set of three A4 panels.
    // "set" is several posters sold together (every picture in images is one poster of the set).
    type: { type: String, enum: ['a4', 'split', 'set'], default: 'a4', index: true },
    // Split sets of 3 × A4: null = the standard price from Settings. Sets: the price of the whole set (Settings > Sets),
    // null = not sold yet. Everything else costs the price of its size.
    price: { type: Number, default: null, min: 1 },
    setSize: { type: String, enum: ['a5', 'a4', 'a3', '13x19'], default: undefined }, // the size of each poster in a set
    // The old price shown struck through, per size. Not set = the one from Settings, 0 = never on sale.
    compareAt: Object.fromEntries(LINE_SIZES.map((size) => [size, { type: Number, min: 0 }])),
    images: [{ _id: false, url: { type: String, required: true }, public_id: { type: String, required: true } }],
    tags: [{ type: String, lowercase: true, trim: true }],
    // The same design in the other format (A4 <-> split). Powers the type selector on the product page.
    counterpart: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    isBestSeller: { type: Boolean, default: false },
    featured: { type: Boolean, default: false }, // pinned to the front of every list
    isActive: { type: Boolean, default: true }, // false = draft, only the admin sees it
    publishedAt: Date, // the first time it was shown in the shop, for "New arrivals"
    // Worked out from the picture (utils/analyse.js)
    dominantColors: [String], // three hex colours, the largest area first
    vibes: [{ type: String, index: true }],
    quality: { dpi: Number, level: String }, // sharpness when printed at A4
    coverScore: { type: Number, default: 0 },
    hash: String, // finds the same picture again, even at another size
    // Only on imported posters: what the admin should check before publishing
    review: {
      type: {
        _id: false,
        state: { type: String, enum: ['pending', 'done', 'rejected'], default: 'pending' },
        unsure: { type: Boolean, default: false },
        notes: [String],
        fileName: String,
      },
      default: undefined,
    },
    stockStatus: { type: String, enum: ['in_stock', 'out_of_stock'], default: 'in_stock' },
  },
  { timestamps: true }
);
productSchema.index({ isActive: 1, createdAt: -1 });

// Runs for create() and insertMany() too. The counter starts after the highest code given out (utils/upgrade.js).
productSchema.pre('validate', async function giveCode() {
  if (!this.code) this.code = productCode(await nextNumber('product'));
});

export default mongoose.model('Product', productSchema);
