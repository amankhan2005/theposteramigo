import mongoose from 'mongoose';

export const PAGE_SLUGS = ['shipping', 'refunds', 'privacy', 'terms', 'contact', 'about'];

// Body uses a tiny markup: "## Heading", "- bullet", and blank lines between paragraphs.
const pageSchema = new mongoose.Schema(
  {
    slug: { type: String, enum: PAGE_SLUGS, required: true, unique: true },
    title: { type: String, required: true },
    body: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Page', pageSchema);
