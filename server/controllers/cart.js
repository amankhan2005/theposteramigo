import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Settings from '../models/Settings.js';
import Upload from '../models/Upload.js';
import { cartKey, mergeCarts } from '../utils/cartMerge.js';
import { optionsOf } from '../utils/priceCart.js';

const plain = ({ productId, size, qty, isCustom, customImage, crop }) =>
  isCustom ? { isCustom: true, size, qty, customImage: { public_id: customImage.public_id }, crop: crop || undefined } : { productId: String(productId), size, qty };

/**
 * Checks every line against the catalogue as it is now. Posters that were removed or unpublished, sizes no
 * longer sold and photos that were deleted are dropped, with a note for the customer. Returns what the shop shows:
 * the same lines with today's title, picture and price.
 */
async function check(items) {
  const settings = await Settings.get();
  const ids = items.filter((i) => !i.isCustom && /^[a-f\d]{24}$/i.test(String(i.productId))).map((i) => i.productId);
  const photos = items.filter((i) => i.isCustom).map((i) => i.customImage?.public_id);
  const [products, uploads] = await Promise.all([
    Product.find({ _id: { $in: ids } }).lean(),
    Upload.find({ public_id: { $in: photos }, kind: 'custom' }).lean(),
  ]);
  const product = new Map(products.map((p) => [String(p._id), p]));
  const upload = new Map(uploads.map((u) => [u.public_id, u]));
  const kept = [];
  const dropped = [];
  for (const item of items) {
    if (item.isCustom) {
      const photo = upload.get(item.customImage?.public_id);
      const price = item.size === 'split' ? settings.prices.customSplit : settings.prices[item.size];
      if (!photo || !price) { dropped.push('Your photo poster'); continue; }
      kept.push({ ...plain(item), title: item.size === 'split' ? 'Custom split poster' : 'Custom poster', image: photo.url, customImage: { public_id: photo.public_id, url: photo.url }, price });
      continue;
    }
    const p = product.get(String(item.productId));
    const option = p && optionsOf(p, settings).find((o) => o.size === item.size);
    if (!p || !p.isActive || !option) { dropped.push(p?.title || 'A poster'); continue; }
    kept.push({ ...plain(item), title: p.title, slug: p.slug, code: p.code, image: p.images?.[0]?.url || '', price: option.price, isCustom: false });
  }
  return { items: kept, removed: dropped };
}

async function save(user, items) {
  const cart = await Cart.findOneAndUpdate({ user }, { items: items.map(plain) }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
  return cart.updatedAt;
}

const toItems = (cart) => (cart?.items || []).map((i) => (i.isCustom ? { isCustom: true, size: i.size, qty: i.qty, customImage: { public_id: i.customImage?.public_id }, crop: i.crop } : { productId: String(i.productId), size: i.size, qty: i.qty }));

/** The saved cart, checked against today's catalogue. */
export async function getCart(req, res) {
  const cart = await Cart.findOne({ user: req.user._id }).lean();
  const { items, removed } = await check(toItems(cart));
  if (removed.length) await save(req.user._id, items);
  res.json({ items, removed, updatedAt: cart?.updatedAt || null });
}

/** The whole cart, as the customer has it now. Last change wins. */
export async function putCart(req, res) {
  const unique = mergeCarts([], req.valid.body.items); // one line per poster and size
  const { items, removed } = await check(unique);
  const updatedAt = await save(req.user._id, items);
  res.json({ items, removed, updatedAt });
}

/** Right after logging in: the cart from before (as a guest) joins the saved one. */
export async function mergeCart(req, res) {
  const cart = await Cart.findOne({ user: req.user._id }).lean();
  const { items, removed } = await check(mergeCarts(toItems(cart), req.valid.body.items));
  const updatedAt = await save(req.user._id, items);
  res.json({ items, removed, updatedAt });
}

export { cartKey };
