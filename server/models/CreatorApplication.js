import mongoose from 'mongoose';

export const PLATFORMS = ['Instagram', 'YouTube', 'Snapchat', 'Facebook', 'X/Twitter', 'Moj/Josh', 'Other'];
export const FOLLOWERS = ['Under 1K', '1K–5K', '5K–10K', '10K–50K', '50K–100K', '100K–500K', '500K+'];
export const CONTENT_TYPES = ['Room decor', 'Lifestyle', 'Fashion', 'Aesthetic', 'Gaming', 'Anime', 'Cars', 'Sports', 'Comedy', 'Tech', 'Other'];
export const CREATOR_STATUSES = ['new', 'contacted', 'shortlisted', 'approved', 'rejected'];

const creatorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, index: true },
    phone: { type: String, required: true, index: true },
    city: { type: String, required: true },
    platform: { type: String, enum: PLATFORMS, required: true },
    profile: { type: String, required: true },
    followers: { type: String, enum: FOLLOWERS, required: true },
    others: [{ _id: false, platform: { type: String, enum: PLATFORMS }, profile: String, followers: { type: String, enum: FOLLOWERS } }],
    averageViews: { type: String, default: '' },
    contentTypes: [{ type: String, enum: CONTENT_TYPES }],
    idea: { type: String, default: '' },
    consentAt: { type: Date, required: true },
    sourcePage: { type: String, default: '' },
    status: { type: String, enum: CREATOR_STATUSES, default: 'new', index: true },
    history: [{ _id: false, status: String, at: Date, by: String }],
    notes: [{ text: String, at: Date, by: String }],
    emails: [{ _id: false, kind: { type: String }, at: Date, sent: Boolean }], // what we tried to send
  },
  { timestamps: true }
);
creatorSchema.index({ createdAt: -1 });

export default mongoose.model('CreatorApplication', creatorSchema);
