import mongoose from 'mongoose';

/** The groups of questions, in the order they are shown. "creators" is only on the Creator collab page. */
export const FAQ_TOPICS = [
  { key: 'orders', name: 'Orders & payment', short: 'Orders' },
  { key: 'delivery', name: 'Delivery', short: 'Delivery' },
  { key: 'sizes', name: 'Sizes & quality', short: 'Sizes' },
  { key: 'custom', name: 'Custom photo posters', short: 'Custom' },
  { key: 'polaroids', name: 'Custom polaroids', short: 'Polaroids' },
  { key: 'offers', name: 'Offers', short: 'Offers' },
  { key: 'returns', name: 'Returns & replacement', short: 'Returns' },
  { key: 'creators', name: 'Creator collab', short: 'Creators' },
];

// Answers can hold [a link](/page) and values from Settings such as {{minimum order}} (client/src/utils/tokens.js).
const faqSchema = new mongoose.Schema(
  {
    topic: { type: String, enum: FAQ_TOPICS.map((t) => t.key), required: true, index: true },
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    sortOrder: { type: Number, default: 0 },
    showOnHome: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Faq', faqSchema);
