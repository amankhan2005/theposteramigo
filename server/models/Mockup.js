import mongoose from 'mongoose';
import { WALL_SIZES } from '../utils/sizes.js';

/**
 * A room photo with empty frames, uploaded in Admin > Mockups. Posters are drawn inside each frame's inner area.
 *   single:     one frame. The product page and the custom poster page show posters in it ("In a room")
 *   collection: many frames. A ready-made wall in the wall builder and at /wall-collections
 *   pocket:     shows pocket prints (in a hand, on a mirror, in a wallet)
 * Spots are in percent of the photo, so they fit at any screen size.
 */
const slotSchema = new mongoose.Schema(
  {
    n: { type: Number, required: true }, // the number shown on the spot
    x: { type: Number, required: true, min: 0, max: 100 }, // left edge of the inner (white) area
    y: { type: Number, required: true, min: 0, max: 100 },
    w: { type: Number, required: true, min: 0.5, max: 100 },
    h: { type: Number, required: true, min: 0.5, max: 100 },
    size: { type: String, enum: WALL_SIZES, default: 'a4' }, // split and split-a3 are split spots
  },
  { _id: false }
);

const mockupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['single', 'collection', 'pocket'], required: true, index: true },
    image: { url: { type: String, required: true }, public_id: { type: String, default: '' }, width: Number, height: Number },
    slots: { type: [slotSchema], default: [] },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Mockup', mockupSchema);
