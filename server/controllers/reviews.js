import Product from '../models/Product.js';
import Review from '../models/Review.js';
import Upload from '../models/Upload.js';
import { ApiError } from '../utils/ApiError.js';

export async function listReviews(req, res) {
  const { product, withImage, limit } = req.valid.query;
  const filter = { isApproved: true };
  if (product) filter.product = product;
  if (withImage) filter['image.url'] = { $exists: true };
  const reviews = await Review.find(filter).sort({ createdAt: -1 }).limit(limit).populate('product', 'title slug').lean();
  res.json({ reviews });
}

export async function createReview(req, res) {
  const { image, ...data } = req.valid.body;
  if (!(await Product.exists({ _id: data.product, isActive: true }))) throw new ApiError(404, 'Poster not found');
  if (image) {
    const upload = await Upload.findOne({ public_id: image.public_id, kind: 'review' }).lean();
    if (!upload) throw new ApiError(400, 'Please upload your photo again');
    data.image = { url: upload.url, public_id: upload.public_id };
  }
  await Review.create(data);
  res.status(201).json({ message: 'Thanks! Your review will appear once we have checked it.' });
}
