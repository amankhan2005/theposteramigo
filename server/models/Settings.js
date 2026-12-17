import mongoose from 'mongoose';
import { LINE_SIZES } from '../utils/sizes.js';

/** Raised when stored settings need a one-off change. See utils/upgrade.js. */
export const SETTINGS_VERSION = 4;

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'store', unique: true },
    version: { type: Number, default: SETTINGS_VERSION },
    // One price per size, the same for posters from the shop and for customers' own photos.
    prices: {
      a5: { type: Number, default: 69 },
      a4: { type: Number, default: 89 },
      a3: { type: Number, default: 99 },
      '13x19': { type: Number, default: 119 },
      split: { type: Number, default: 249 }, // 3 × A4
      'split-a3': { type: Number, default: null }, // no price = not sold
      'split-13x19': { type: Number, default: null },
      customSplit: { type: Number, default: 329 },
    },
    // The old, higher price shown struck through. Empty = not on sale. A product can have its own.
    compareAt: Object.fromEntries(LINE_SIZES.map((size) => [size, { type: Number, default: null }])),
    // In the order they are shown. kind says what they count: single posters or split sets.
    offers: {
      type: [
        {
          _id: false,
          kind: { type: String, enum: ['single', 'split'], default: 'single' },
          label: String,
          buy: { type: Number, required: true, min: 1 },
          free: { type: Number, required: true, min: 1 },
          bestValue: { type: Boolean, default: false },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [
        { kind: 'single', label: 'Buy 2 Get 1 Free', buy: 2, free: 1 },
        { kind: 'single', label: 'Buy 5 Get 3 Free', buy: 5, free: 3 },
        { kind: 'single', label: 'Buy 10 Get 7 Free', buy: 10, free: 7, bestValue: true },
      ],
    },
    // Measured on the amount to pay after bundle offers. Delivery is always free.
    minOrder: { type: Number, default: 249, min: 0 },
    paper: { type: String, default: '' }, // shown on the product page when filled in
    announcementText: { type: String, default: 'Free delivery across India · Minimum order {{minimum order}}' },
    contactEmail: { type: String, default: 'hello@theposteramigo.shop' },
  },
  { timestamps: true }
);

settingsSchema.statics.get = async function get() {
  return (
    (await this.findOne({ key: 'store' })) ||
    this.findOneAndUpdate({ key: 'store' }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
  );
};

export default mongoose.model('Settings', settingsSchema);
