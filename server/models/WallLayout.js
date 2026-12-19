import mongoose from 'mongoose';
import { WALL_SIZES } from '../utils/sizes.js';

/**
 * A wall drawn at true size on the wall photo (Admin > Wall layouts). Each spot is placed by its centre, in inches
 * from the centre of the whole arrangement, so a layout keeps its real size on any screen.
 */
const wallLayoutSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    room: { type: String, default: 'desk' }, // which wall photo it hangs on
    slots: {
      type: [{ _id: false, n: { type: Number, required: true }, x: { type: Number, required: true }, y: { type: Number, required: true }, size: { type: String, enum: WALL_SIZES, required: true } }],
      default: [],
    },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('WallLayout', wallLayoutSchema);
