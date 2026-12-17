import mongoose from 'mongoose';
import { LINE_SIZES } from '../utils/sizes.js';
import { addressFields } from './User.js';

export const ORDER_STATUSES = ['placed', 'printing', 'shipped', 'delivered', 'cancelled'];

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        title: { type: String, required: true },
        size: { type: String, enum: LINE_SIZES },
        type: { type: String, enum: ['a4', 'split'] }, // only on orders from before there were sizes
        image: String,
        isCustom: { type: Boolean, default: false },
        customImage: { url: String, public_id: String, private: Boolean },
        // The part of the customer's photo to print. x, y, w and h are shares (0 to 1) of the photo after turning it.
        crop: { type: { _id: false, x: Number, y: Number, w: Number, h: Number, rotate: Number, photoW: Number, photoH: Number }, default: undefined },
        price: { type: Number, required: true },
        qty: { type: Number, required: true, min: 1 },
      },
    ],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    appliedOffers: [{ _id: false, kind: String, label: String, times: Number }],
    shippingFee: { type: Number, default: 0 }, // delivery is free now, older orders may have paid for it
    total: { type: Number, required: true },
    shippingAddress: addressFields,
    paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: String,
    orderStatus: { type: String, enum: ORDER_STATUSES, default: 'placed', index: true },
    trackingId: { type: String, default: '' },
  },
  { timestamps: true }
);
orderSchema.index({ createdAt: -1 });

/**
 * Orders that should be fulfilled. An online order exists before it is paid for, so
 * abandoned checkouts must be kept out of the print queue, the stats and the customer's history.
 */
export const CONFIRMED = { $or: [{ paymentMethod: 'cod' }, { paymentStatus: { $in: ['paid', 'refunded'] } }] };

export default mongoose.model('Order', orderSchema);
