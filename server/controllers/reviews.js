// Reviews from real buyers: the review page (from the signed link in the review email or from "Your orders"),
// the reviews shown on the shop, and Admin > Reviews.
import Order from '../models/Order.js';
import Review, { SHOWN } from '../models/Review.js';
import Settings from '../models/Settings.js';
import Upload from '../models/Upload.js';
import EmailOptOut from '../models/EmailOptOut.js';
import { ApiError } from '../utils/ApiError.js';
import { lineThumb } from '../utils/emailThumbs.js';
import { sendEmail, sendEmailLater } from '../utils/emailService.js';
import { checkReviewToken, checkUnsubscribeToken, REVIEW_DAYS, reviewToken } from '../utils/links.js';
import { escapeRegex } from '../utils/misc.js';
import { reviewableLines } from '../utils/orderEmails.js';
import { actor, audit } from '../utils/orderOps.js';
import { cancelScheduled } from '../utils/scheduler.js';
import { sizeName } from '../utils/sizes.js';
import { deleteImage, photoUrl } from '../utils/storage.js';

const found = (doc, what = 'Review') => {
  if (!doc) throw new ApiError(404, `${what} not found`);
  return doc;
};
const firstName = (name = '') => name.trim().split(/\s+/)[0];

/** What the shop shows of a review: the first name only, the photos at screen size, the shop's reply. */
const forShop = (r) => ({
  _id: r._id, name: firstName(r.name), rating: r.rating, comment: r.comment, verified: r.verified, createdAt: r.createdAt,
  product: r.product?.slug ? { title: r.product.title, slug: r.product.slug } : undefined, title: r.title,
  photos: [...(r.photos || []), ...(r.image?.url ? [r.image] : [])].map((p) => ({ url: photoUrl(p) })),
  reply: r.reply?.text ? { text: r.reply.text, at: r.reply.at } : undefined,
});

// ---------- The shop

const SORTS = { newest: { createdAt: -1 }, highest: { rating: -1, createdAt: -1 }, photos: { hasPhotos: -1, createdAt: -1 } };

/** Approved reviews (with permission to show them): of one poster, or all. With the average for one poster. */
export async function listReviews(req, res) {
  const { product, withImage, limit, sort = 'newest', page = 1 } = req.valid.query;
  const match = { ...SHOWN, ...(product && { product: Review.base.Types.ObjectId.createFromHexString(product) }), ...(withImage && { 'photos.0': { $exists: true } }) };
  const [reviews, total, summary] = await Promise.all([
    Review.aggregate([
      { $match: match },
      { $addFields: { hasPhotos: { $gt: [{ $size: { $ifNull: ['$photos', []] } }, 0] } } },
      { $sort: SORTS[sort] || SORTS.newest },
      { $skip: (page - 1) * limit }, { $limit: limit },
      { $lookup: { from: 'products', localField: 'product', foreignField: '_id', as: 'product', pipeline: [{ $project: { title: 1, slug: 1 } }] } },
      { $set: { product: { $first: '$product' } } },
    ]),
    Review.countDocuments(match),
    product ? reviewSummary(product) : null,
  ]);
  res.json({ reviews: reviews.map(forShop), total, summary });
}

/** Average and count of one poster's shown reviews; null while there are none. */
export async function reviewSummary(productId) {
  const [s] = await Review.aggregate([
    { $match: { ...SHOWN, product: Review.base.Types.ObjectId.createFromHexString(String(productId)) } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 }, photos: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ['$photos', []] } }, 0] }, 1, 0] } } } },
  ]);
  return s ? { average: Math.round(s.average * 10) / 10, count: s.count, photos: s.photos } : null;
}

/** The home page section: featured reviews and the customer walls. Empty until 3 reviews are approved. */
export async function homeReviews(_req, res) {
  const count = await Review.countDocuments(SHOWN);
  if (count < 3) return res.json({ count, featured: [], walls: [] });
  const populate = { path: 'product', select: 'title slug' };
  const [featured, walls] = await Promise.all([
    Review.find({ ...SHOWN, featured: true }).sort({ approvedAt: -1 }).limit(6).populate(populate).lean(),
    Review.find({ ...SHOWN, onHomeWall: true, 'photos.0': { $exists: true } }).sort({ approvedAt: -1 }).limit(8).populate(populate).lean(),
  ]);
  // No featured ones chosen yet: the newest with photos, then the newest
  const shown = featured.length ? featured : await Review.find(SHOWN).sort({ 'photos.0': -1, createdAt: -1 }).limit(6).populate(populate).lean();
  res.json({ count, featured: shown.map(forShop), walls: walls.map(forShop) });
}

// ---------- The review page

async function orderForReview(token) {
  const order = await Order.findById(checkReviewToken(token));
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.orderStatus !== 'delivered') throw new ApiError(409, order.orderStatus === 'cancelled' || order.orderStatus === 'returned' ? 'This order was not delivered, so it cannot be reviewed.' : 'You can review your posters once they have been delivered.');
  return order;
}

/** The posters of the order, with what was already reviewed. */
export async function reviewPage(req, res) {
  const order = await orderForReview(req.valid.query.t);
  const done = new Map((await Review.find({ order: order._id }).lean()).map((r) => [r.line, r]));
  res.json({
    orderNumber: order.orderNumber,
    name: order.shippingAddress?.name || '',
    lines: reviewableLines(order).map(({ item, line }) => ({
      line, title: item.title, code: item.code || '', size: sizeName(item.size), thumb: lineThumb(item),
      review: done.has(line) ? { rating: done.get(line).rating, comment: done.get(line).comment } : null,
    })),
    feedback: order.feedback || null,
    days: REVIEW_DAYS,
  });
}

/** A wall photo for the review. The token is checked before the upload is accepted (see routes). */
export const checkUploadToken = async (req, _res, next) => {
  await orderForReview(req.query.t);
  next();
};

/** Saves the reviews of every poster sent, and the order's overall and delivery rating. Once per poster. */
export async function submitReviews(req, res) {
  const { t, name, items, overall, delivery, comment, consent } = req.valid.body;
  const order = await orderForReview(t);
  const lines = new Map(reviewableLines(order).map(({ item, line }) => [line, item]));
  const ids = items.flatMap((i) => i.photos);
  const uploads = new Map((await Upload.find({ public_id: { $in: ids }, kind: 'review' }).lean()).map((u) => [u.public_id, u]));
  if (ids.some((id) => !uploads.has(id))) throw new ApiError(400, 'A photo did not finish uploading. Please add it again.');
  const email = order.shippingAddress?.email || '';
  const made = [];
  for (const i of items) {
    const item = lines.get(i.line);
    if (!item) throw new ApiError(400, 'That poster is not in this order.');
    try {
      made.push(await Review.create({
        product: item.product, order: order._id, line: i.line, title: item.title, user: order.user, name, email,
        rating: i.rating, comment: i.comment, consent, verified: true,
        photos: i.photos.map((id) => { const u = uploads.get(id); return { url: u.url, public_id: u.public_id, private: Boolean(u.private) }; }),
      }));
    } catch (err) {
      if (err.code !== 11000) throw err; // that poster was already reviewed: kept as it was
    }
  }
  if (overall || delivery || comment) {
    order.feedback = { overall, delivery, comment, consent, at: new Date() };
    await order.save();
  }
  if (made.length) {
    await cancelScheduled(order._id, 'The customer reviewed the order');
    sendEmailLater(made[0], 'admin_new_review', { auto: true });
  }
  res.status(201).json({ saved: made.length, already: items.length - made.length });
}

/** From "Your orders": a review link for the customer's own delivered order. */
export async function myReviewLink(req, res) {
  const order = await Order.findOne({ orderNumber: req.valid.params.orderNumber, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.orderStatus !== 'delivered') throw new ApiError(409, 'You can review your posters once they have been delivered.');
  res.json({ token: reviewToken(order) });
}

/** "Stop review emails" in the footer of a review email. */
export async function unsubscribe(req, res) {
  const email = checkUnsubscribeToken(req.valid.body.t);
  await EmailOptOut.updateOne({ email, kind: 'reviews' }, { $setOnInsert: { email, kind: 'reviews' } }, { upsert: true });
  res.json({ ok: true, email: email.replace(/^(.).*(@.*)$/, '$1***$2') });
}

// ---------- Admin > Reviews

export async function adminReviews(req, res) {
  const { status, rating, photos, search, page, limit } = req.valid.query;
  const filter = {
    ...(status && status !== 'all' && { status }),
    ...(rating && { rating }),
    ...(photos === 'true' && { 'photos.0': { $exists: true } }),
    ...(search && { $or: [{ name: new RegExp(escapeRegex(search), 'i') }, { title: new RegExp(escapeRegex(search), 'i') }, { comment: new RegExp(escapeRegex(search), 'i') }] }),
  };
  const [reviews, total, counts] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('product', 'title slug').populate('order', 'orderNumber feedback').lean(),
    Review.countDocuments(filter),
    Review.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  res.json({
    reviews: reviews.map((r) => ({ ...r, photos: [...(r.photos || []), ...(r.image?.url ? [r.image] : [])].map((p) => ({ ...p, url: photoUrl(p, 960) })) })),
    total, page, pages: Math.ceil(total / limit),
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
  });
}

/** Approve, hide, reply, feature or put on the home walls. Approving can send the thank-you code (Settings > Reviews). */
export async function moderateReview(req, res) {
  const r = found(await Review.findById(req.valid.params.id));
  const { status, featured, onHomeWall, reply } = req.valid.body;
  const before = { status: r.status, featured: r.featured, onHomeWall: r.onHomeWall, reply: r.reply?.text || '' };
  if (status) {
    if (status === 'approved' && !r.consent) throw new ApiError(409, 'The customer did not allow showing this review, so it stays private.');
    r.status = status;
    if (status === 'approved' && !r.approvedAt) r.approvedAt = new Date();
  }
  if (featured !== undefined) r.featured = featured;
  if (onHomeWall !== undefined) {
    if (onHomeWall && !r.photos?.length) throw new ApiError(400, 'This review has no photo.');
    r.onHomeWall = onHomeWall;
  }
  if ((r.featured || r.onHomeWall) && r.status !== 'approved') throw new ApiError(409, 'Approve the review first.');
  if (reply !== undefined) r.reply = reply ? { text: reply, at: new Date(), byName: req.user.name } : undefined;
  await r.save();
  await audit(req.user, 'review.moderate', 'review', { id: r._id, label: `${r.name}: ${r.title || ''}`, before, after: { status: r.status, featured: r.featured, onHomeWall: r.onHomeWall, reply: r.reply?.text || '' } });
  let email = null;
  const { reviews } = await Settings.get();
  if (r.status === 'approved' && reviews?.reward && reviews.rewardCode && r.email && !r.rewardSent) {
    email = await sendEmail(r, 'review_thanks', { auto: true, ...actor(req.user) });
    if (email) await Review.updateOne({ _id: r._id }, { rewardSent: true });
  }
  res.json({ review: r, email: email && { status: email.status, error: email.error } });
}

export async function deleteReview(req, res) {
  const r = found(await Review.findByIdAndDelete(req.valid.params.id));
  for (const p of [...(r.photos || []), ...(r.image?.public_id ? [r.image] : [])]) {
    await deleteImage(p.public_id, { isPrivate: p.private });
    await Upload.deleteOne({ public_id: p.public_id });
  }
  await audit(req.user, 'review.delete', 'review', { id: r._id, label: `${r.name}: ${r.title || ''}` });
  res.json({ ok: true });
}
