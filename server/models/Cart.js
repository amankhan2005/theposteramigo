import mongoose from 'mongoose';

/**
 * The cart of a logged-in customer, so it is the same on every device. Only what is needed to price an item is
 * kept: titles, pictures and prices always come fresh from the catalogue. Polaroid packs stay in the browser.
 */
const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        _id: false,
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        size: { type: String, required: true },
        qty: { type: Number, required: true, min: 1 },
        isCustom: { type: Boolean, default: false },
        customImage: { type: { _id: false, public_id: String }, default: undefined }, // an Upload of the customer's photo
        crop: { type: { _id: false, x: Number, y: Number, w: Number, h: Number, rotate: Number, photoW: Number, photoH: Number }, default: undefined },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model('Cart', cartSchema);
