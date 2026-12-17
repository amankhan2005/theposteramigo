import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Product from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { uniqueSlug } from '../utils/misc.js';
import { deleteImage } from '../utils/storage.js';

const found = (doc, what) => {
  if (!doc) throw new ApiError(404, `${what} not found`);
  return doc;
};
const UNCATEGORISED = 'uncategorised';
export const uncategorisedId = async () => (await Category.findOne({ slug: UNCATEGORISED }).lean())?._id;

/** Every collection and category, also the empty ones, with how many posters are in the shop and how many are drafts. */
export async function tree(_req, res) {
  const [collections, categories, products] = await Promise.all([
    Collection.find().sort({ navOrder: 1, name: 1 }).lean(),
    Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
    Product.find({ 'review.state': { $ne: 'rejected' } }).select('category isActive images coverScore featured').lean(),
  ]);
  const full = (c) => {
    const own = products.filter((p) => String(p.category) === String(c._id));
    const best = own.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || (b.coverScore || 0) - (a.coverScore || 0))[0];
    return { ...c, live: own.filter((p) => p.isActive).length, drafts: own.filter((p) => !p.isActive).length, cover: c.coverImage?.url || best?.images[0]?.url || null };
  };
  const all = categories.map(full);
  res.json({
    collections: collections.map((c) => {
      const own = all.filter((x) => String(x.collectionId) === String(c._id));
      return { ...c, categories: own, live: own.reduce((n, x) => n + x.live, 0), drafts: own.reduce((n, x) => n + x.drafts, 0), cover: c.coverImage?.url || own.find((x) => x.cover)?.cover || null };
    }),
    uncategorised: all.find((c) => c.slug === UNCATEGORISED) || null,
    homeless: all.filter((c) => !c.collectionId && c.slug !== UNCATEGORISED),
  });
}

async function saveWithCover(doc, { coverImage, ...data }) {
  const old = doc.coverImage?.public_id;
  doc.set(data);
  if (coverImage !== undefined) doc.coverImage = coverImage ?? undefined;
  await doc.save();
  if (old && coverImage !== undefined && old !== coverImage?.public_id && !(await Product.exists({ 'images.public_id': old }))) await deleteImage(old);
  return doc;
}

// ---------- Collections
export async function createCollection(req, res) {
  const last = await Collection.findOne().sort({ navOrder: -1 }).lean();
  const collection = new Collection({ slug: await uniqueSlug(Collection, req.valid.body.name), navOrder: (last?.navOrder ?? -1) + 1 });
  res.status(201).json({ collection: await saveWithCover(collection, req.valid.body) });
}

export async function updateCollection(req, res) {
  const collection = found(await Collection.findById(req.valid.params.id), 'Collection');
  if (req.valid.body.spotlight) await Collection.updateMany({ _id: { $ne: collection._id } }, { spotlight: false }); // only one
  res.json({ collection: await saveWithCover(collection, req.valid.body) });
}

/** Save the order after dragging: ids from first to last. */
export async function reorderCollections(req, res) {
  await Collection.bulkWrite(req.valid.body.ids.map((_id, navOrder) => ({ updateOne: { filter: { _id }, update: { navOrder } } })));
  res.json({ ok: true });
}

export async function deleteCollection(req, res) {
  const { id } = req.valid.params;
  const count = await Category.countDocuments({ collectionId: id });
  if (count) throw new ApiError(409, `Move or merge the ${count} categor${count > 1 ? 'ies' : 'y'} in this collection first`);
  const collection = found(await Collection.findByIdAndDelete(id), 'Collection');
  await deleteImage(collection.coverImage?.public_id);
  res.json({ ok: true });
}

/** Move everything into another one and remove this one. Old links lead to the other one from then on. */
export async function mergeCollection(req, res) {
  const [from, into] = await both(Collection, req, 'Collection');
  const last = await Category.findOne({ collectionId: into._id }).sort({ sortOrder: -1 }).lean();
  const moving = await Category.find({ collectionId: from._id }).sort({ sortOrder: 1 });
  for (const [i, c] of moving.entries()) await c.set({ collectionId: into._id, sortOrder: (last?.sortOrder ?? -1) + 1 + i }).save();
  await takeOver(into, from);
  res.json({ collection: into, moved: moving.length });
}

async function both(Model, req, what) {
  const { id } = req.valid.params;
  if (id === req.valid.body.into) throw new ApiError(400, 'Choose a different one to merge into');
  return [found(await Model.findById(id), what), found(await Model.findById(req.valid.body.into), what)];
}
async function takeOver(into, from) {
  into.formerSlugs = [...new Set([...(into.formerSlugs || []), from.slug, ...(from.formerSlugs || [])])].filter((s) => s !== into.slug);
  await into.save();
  await from.deleteOne();
  await deleteImage(from.coverImage?.public_id);
}

// ---------- Categories
async function checkCollection(id) {
  if (!(await Collection.exists({ _id: id }))) throw new ApiError(400, 'Choose a collection');
}
const notFixed = (category) => {
  if (category.slug === UNCATEGORISED) throw new ApiError(400, 'Uncategorised is needed for posters that still have to be sorted');
};

export async function createCategory(req, res) {
  const data = req.valid.body;
  await checkCollection(data.collectionId);
  const last = await Category.findOne({ collectionId: data.collectionId }).sort({ sortOrder: -1 }).lean();
  const category = new Category({ slug: await uniqueSlug(Category, data.name), sortOrder: (last?.sortOrder ?? -1) + 1 });
  res.status(201).json({ category: await saveWithCover(category, data) });
}

export async function updateCategory(req, res) {
  const category = found(await Category.findById(req.valid.params.id), 'Category');
  notFixed(category);
  await checkCollection(req.valid.body.collectionId);
  res.json({ category: await saveWithCover(category, req.valid.body) });
}

/** The new order of one collection's categories. A category dragged in from another collection moves with it. */
export async function reorderCategories(req, res) {
  const { collectionId, ids } = req.valid.body;
  await checkCollection(collectionId);
  await Category.bulkWrite(ids.map((_id, sortOrder) => ({ updateOne: { filter: { _id, slug: { $ne: UNCATEGORISED } }, update: { sortOrder, collectionId } } })));
  res.json({ ok: true });
}

export async function deleteCategory(req, res) {
  const { id } = req.valid.params;
  notFixed(found(await Category.findById(id).lean(), 'Category'));
  const count = await Product.countDocuments({ category: id });
  if (count) throw new ApiError(409, `Merge this category into another one, or move its ${count} product${count > 1 ? 's' : ''} first`);
  const category = found(await Category.findByIdAndDelete(id), 'Category');
  await Product.updateMany({ categories: id }, { $pull: { categories: id } });
  await deleteImage(category.coverImage?.public_id);
  res.json({ ok: true });
}

export async function mergeCategory(req, res) {
  const [from, into] = await both(Category, req, 'Category');
  notFixed(from);
  notFixed(into);
  const { modifiedCount } = await Product.updateMany({ category: from._id }, { category: into._id });
  await Product.updateMany({ categories: from._id }, { $addToSet: { categories: into._id } });
  await Product.updateMany({ categories: from._id }, { $pull: { categories: from._id } });
  await Product.updateMany({ category: into._id, categories: into._id }, { $pull: { categories: into._id } });
  await takeOver(into, from);
  res.json({ category: into, moved: modifiedCount });
}

// ---------- Review imports
export async function listImports(_req, res) {
  const products = await Product.find({ 'review.state': 'pending' }).sort({ category: 1, title: 1 }).select('title slug images category categories featured quality vibes dominantColors review').lean();
  const rejected = await Product.countDocuments({ 'review.state': 'rejected' });
  res.json({ products, rejected });
}

export async function updateImport(req, res) {
  const { title, category, categories, featured } = req.valid.body;
  const product = found(await Product.findOne({ _id: req.valid.params.id, 'review.state': 'pending' }), 'Draft');
  if (!(await Category.exists({ _id: category }))) throw new ApiError(400, 'Choose a category');
  if (title !== product.title) product.description = product.description.replace(product.title, title);
  product.set({ title, category, categories: categories.filter((c) => c !== category), featured });
  await product.save();
  res.json({ product });
}

/** Put drafts in the shop. The ones that are still uncategorised stay drafts. */
export async function publishImports(req, res) {
  const none = await uncategorisedId();
  const ready = { _id: { $in: req.valid.body.ids }, 'review.state': 'pending', category: { $ne: none } };
  const { modifiedCount } = await Product.updateMany(ready, { isActive: true, publishedAt: new Date(), 'review.state': 'done' });
  res.json({ published: modifiedCount, skipped: req.valid.body.ids.length - modifiedCount });
}

/** Leave drafts out. Nothing is deleted: the picture stays, and the import will not bring the poster back. */
export async function rejectImports(req, res) {
  const { modifiedCount } = await Product.updateMany({ _id: { $in: req.valid.body.ids }, 'review.state': 'pending' }, { isActive: false, 'review.state': 'rejected' });
  res.json({ rejected: modifiedCount });
}

export async function restoreImports(_req, res) {
  const { modifiedCount } = await Product.updateMany({ 'review.state': 'rejected' }, { 'review.state': 'pending' });
  res.json({ restored: modifiedCount });
}
