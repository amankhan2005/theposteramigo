import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Order from '../models/Order.js';
import Page from '../models/Page.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import Settings from '../models/Settings.js';
import Upload from '../models/Upload.js';
import { analyseProduct } from '../utils/analyse.js';
import { ApiError } from '../utils/ApiError.js';
import { homeLayout } from '../utils/homeLayout.js';
import { escapeRegex, uniqueSlug } from '../utils/misc.js';
import { audit } from '../utils/orderOps.js';
import { deleteImage } from '../utils/storage.js';
import { uncategorisedId } from './adminCatalogue.js';

const found = (doc, what) => {
  if (!doc) throw new ApiError(404, `${what} not found`);
  return doc;
};

// ---------- Images
export const adminUpload = (req, res) => res.status(201).json({ url: req.image.url, public_id: req.image.public_id });

// ---------- Products
export async function adminProducts(req, res) {
  const { search, page, limit } = req.valid.query;
  const filter = { 'review.state': { $nin: ['pending', 'rejected'] } }; // those are in Review imports
  if (search) filter.$or = [{ title: new RegExp(escapeRegex(search), 'i') }, { code: new RegExp(escapeRegex(search), 'i') }];
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('category', 'name').lean(),
    Product.countDocuments(filter),
  ]);
  res.json({ products, total, page, pages: Math.ceil(total / limit) });
}

export async function adminProduct(req, res) {
  res.json({ product: found(await Product.findById(req.valid.params.id).lean(), 'Product') });
}

async function checkProductRefs({ category, counterpart, type, isActive }, id) {
  if (!(await Category.exists({ _id: category }))) throw new ApiError(400, 'Choose a category');
  if (isActive && String(category) === String(await uncategorisedId())) throw new ApiError(400, 'Choose a category before you show this poster in the shop');
  if (counterpart) {
    const other = await Product.findById(counterpart).lean();
    if (!other || String(other._id) === String(id) || other.type === type) {
      throw new ApiError(400, 'The matching design must be a different product in the other format');
    }
  }
}

/** Keep the A4 <-> split link the same on both products. */
async function linkCounterpart(product) {
  const stale = [{ counterpart: product._id, _id: { $ne: product.counterpart } }];
  if (product.counterpart) stale.push({ counterpart: product.counterpart, _id: { $ne: product._id } });
  await Product.updateMany({ $or: stale }, { counterpart: null });
  if (product.counterpart) await Product.updateOne({ _id: product.counterpart }, { counterpart: product._id });
}

export async function createProduct(req, res) {
  const data = req.valid.body;
  await checkProductRefs(data);
  const product = await analyseProduct(new Product({ ...data, slug: await uniqueSlug(Product, data.title) }));
  if (product.isActive) product.publishedAt = new Date();
  await product.save();
  await linkCounterpart(product);
  res.status(201).json({ product });
}

export async function updateProduct(req, res) {
  const data = req.valid.body;
  const product = found(await Product.findById(req.valid.params.id), 'Product');
  await checkProductRefs(data, product._id);
  const keep = new Set(data.images.map((i) => i.public_id));
  const removed = product.images.filter((i) => !keep.has(i.public_id));
  const oldPicture = product.images[0]?.url;
  // The slug stays the same on purpose, so links already shared keep working.
  product.set(data);
  if (product.images[0]?.url !== oldPicture) await analyseProduct(product);
  if (product.isActive) {
    product.publishedAt ??= product.createdAt;
    if (product.review) product.review.state = 'done';
  }
  await product.save();
  await linkCounterpart(product);
  await removeProductImages(product._id, removed);
  res.json({ product });
}

export async function deleteProduct(req, res) {
  const product = found(await Product.findByIdAndDelete(req.valid.params.id), 'Product');
  await Product.updateMany({ counterpart: product._id }, { counterpart: null });
  await removeProductImages(product._id, product.images);
  res.json({ ok: true });
}

/** Past orders show the poster's picture, so keep any image an order still uses. */
async function removeProductImages(productId, images) {
  for (const image of images) {
    const inUse = await Order.exists({ 'items.product': productId, 'items.image': image.url });
    if (!inUse) await deleteImage(image.public_id);
  }
}

// ---------- Settings and pages
export async function getSettings(_req, res) {
  res.json({ settings: await Settings.get() });
}

export async function updateSettings(req, res) {
  const settings = await Settings.get();
  const before = settings.toObject();
  // Only some of the pocket settings are in the form: keep the launch date
  if (req.valid.body.pocket) req.valid.body.pocket = { ...before.pocket, ...req.valid.body.pocket };
  settings.set(req.valid.body);
  await settings.save();
  const changed = Object.keys(req.valid.body).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(settings.toObject()[k]));
  if (changed.length) await audit(req.user, 'settings.update', 'settings', { id: settings._id, label: `Settings: ${changed.join(', ')}`, before: Object.fromEntries(changed.map((k) => [k, before[k]])), after: Object.fromEntries(changed.map((k) => [k, settings.toObject()[k]])) });
  res.json({ settings });
}

export async function getHomeLayout(_req, res) {
  res.json({ sections: homeLayout((await Settings.get()).homeSections), rows: await homeRows() });
}

/**
 * Every collection and category that could have a row on the home page: the ones shown first, in their order,
 * then the rest. live is how many posters it has in the shop now. A row without posters is not shown.
 */
async function homeRows() {
  const [collections, categories, products] = await Promise.all([
    Collection.find().lean(), Category.find({ collectionId: { $ne: null } }).lean(), Product.find({ isActive: true }).select('category categories').lean(),
  ]);
  const live = (ids) => {
    const set = new Set(ids.map(String));
    return products.filter((p) => [p.category, ...(p.categories || [])].some((id) => set.has(String(id)))).length;
  };
  const collectionName = new Map(collections.map((c) => [String(c._id), c.name]));
  const all = [
    ...collections.map((c) => ({ kind: 'collection', id: c._id, name: c.name, note: 'Collection', visible: c.featuredOnHome, homeOrder: c.homeOrder, live: live(categories.filter((x) => String(x.collectionId) === String(c._id)).map((x) => x._id)) })),
    ...categories.map((c) => ({ kind: 'category', id: c._id, name: c.name, note: `Category in ${collectionName.get(String(c.collectionId)) || 'no collection'}`, visible: c.featuredOnHome, homeOrder: c.homeOrder, live: live([c._id]) })),
  ];
  return all.sort((a, b) => a.homeOrder - b.homeOrder || b.visible - a.visible || a.name.localeCompare(b.name));
}

/** The order of the rows is the order of the list. Hidden ones keep their place for when they are shown again. */
export async function saveHomeRows(req, res) {
  const models = { collection: Collection, category: Category };
  await Promise.all(req.valid.body.rows.map(({ kind, id, visible }, homeOrder) => models[kind].updateOne({ _id: id }, { featuredOnHome: visible, homeOrder })));
  res.json({ rows: await homeRows() });
}

export async function saveHomeLayout(req, res) {
  const settings = await Settings.get();
  settings.homeSections = req.valid.body.sections;
  await settings.save();
  res.json({ sections: homeLayout(settings.homeSections) });
}

export async function updatePage(req, res) {
  const { slug } = req.valid.params;
  const page = await Page.findOneAndUpdate({ slug }, req.valid.body, { returnDocument: 'after', runValidators: true });
  res.json({ page: found(page, 'Page') });
}

// ---------- Reviews
export async function adminReviews(req, res) {
  const { status, page, limit } = req.valid.query;
  const filter = status === 'approved' ? { isApproved: true } : status === 'pending' ? { isApproved: false } : {};
  const [reviews, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('product', 'title slug').lean(),
    Review.countDocuments(filter),
  ]);
  res.json({ reviews, total, page, pages: Math.ceil(total / limit) });
}

export async function moderateReview(req, res) {
  const review = await Review.findByIdAndUpdate(req.valid.params.id, req.valid.body, { returnDocument: 'after' });
  res.json({ review: found(review, 'Review') });
}

export async function deleteReview(req, res) {
  const review = found(await Review.findByIdAndDelete(req.valid.params.id), 'Review');
  if (review.image?.public_id) {
    await deleteImage(review.image.public_id);
    await Upload.deleteOne({ public_id: review.image.public_id });
  }
  res.json({ ok: true });
}
