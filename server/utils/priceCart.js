import Product from '../models/Product.js';
import Settings from '../models/Settings.js';
import Upload from '../models/Upload.js';
import { PACK, packProblem } from './polaroids.js';
import { calculateTotals } from './pricing.js';
import { DEFAULT_SIZE, kindOf, SIZE_KEYS, SIZES, SPLIT_SIZES } from './sizes.js';

/**
 * Turn raw cart items from the browser into priced lines, using only database values.
 * The browser sends ids, sizes and quantities; any price it sends is never read.
 * admin: an order typed in by the admin can have a poster that is not in the shop (a draft, out of stock).
 */
export async function priceCart(items, { admin = false } = {}) {
  const settings = await Settings.get();
  const productIds = items.filter((i) => !i.isCustom).map((i) => i.productId);
  const uploadIds = items.filter((i) => i.isCustom).flatMap((i) => (i.size === PACK ? i.prints.map((p) => p.public_id) : i.customImage.public_id));

  const [products, uploads] = await Promise.all([
    productIds.length ? Product.find({ _id: { $in: productIds } }).lean() : [],
    uploadIds.length ? Upload.find({ public_id: { $in: uploadIds }, kind: { $in: ['custom', 'polaroid'] } }).lean() : [],
  ]);
  const productById = new Map(products.map((p) => [String(p._id), p]));
  const uploadById = new Map(uploads.map((u) => [u.public_id, u]));

  const lines = items.map((item, index) => {
    if (item.size === PACK) return packLine(item, index, uploadById, settings.polaroids, settings.polaroidsEnabled);
    if (item.isCustom) {
      const upload = uploadById.get(item.customImage.public_id);
      const split = item.size === 'split';
      const made = split || item.size in SIZES;
      return {
        index,
        isCustom: true,
        kind: kindOf(item.size),
        size: item.size,
        qty: item.qty,
        title: split ? 'Custom split poster' : 'Custom poster',
        image: upload?.url || '',
        customImage: upload ? { url: upload.url, public_id: upload.public_id, private: upload.private } : undefined,
        crop: item.crop,
        price: split ? settings.prices.customSplit : settings.prices[item.size] ?? 0,
        available: Boolean(upload && made),
        reason: !upload ? 'Your uploaded photo could not be found. Please upload it again' : made ? undefined : 'Photos are not split in this size',
      };
    }
    const product = productById.get(item.productId);
    const option = product && optionsOf(product, settings).find((o) => o.size === item.size);
    const available = Boolean(option && (admin || (product.isActive && product.stockStatus === 'in_stock')));
    return {
      index,
      isCustom: false,
      kind: kindOf(item.size),
      product: product?._id,
      size: item.size,
      qty: item.qty,
      title: product?.title || 'Poster no longer available',
      code: product?.code,
      slug: product?.slug,
      image: product?.images?.[0]?.url || '',
      price: option?.price ?? 0,
      available,
      reason: available ? undefined : !product?.isActive ? 'No longer available' : option ? 'Out of stock' : 'Not made in this size',
    };
  });

  const sellable = lines.filter((l) => l.available);
  return {
    lines,
    unavailable: lines.length - sellable.length,
    hasCustom: lines.some((l) => l.isCustom),
    ...calculateTotals(sellable, settings),
  };
}

/** A pack of polaroids. The paper size goes into the order, so a later change in Settings does not touch it. */
function packLine(item, index, uploads, settings, enabled = true) {
  const { packSize, price, widthIn, heightIn, ratio, captions } = settings;
  // Switched off in Settings: a pack still in someone's cart can be seen, not ordered
  const reason = enabled ? packProblem(item.prints, uploads, settings) : 'Custom polaroids are not available right now';
  const photoOf = ({ url, public_id, private: isPrivate }) => ({ url, public_id, private: isPrivate });
  return {
    index,
    isCustom: true,
    kind: 'pack',
    size: PACK,
    qty: item.qty,
    title: `Custom polaroids (${packSize})`,
    image: uploads.get(item.prints[0].public_id)?.url || '',
    price,
    pack: reason ? undefined : {
      count: packSize, widthIn, heightIn, ratio,
      prints: item.prints.map(({ public_id, crop, filter, caption, copies }) => ({ photo: photoOf(uploads.get(public_id)), crop, filter, caption: captions ? caption : '', copies })),
    },
    available: !reason,
    reason: reason ?? undefined,
  };
}

/**
 * Every size a product can be bought in: [{ size, price, compareAt }].
 * compareAt is only there when it is higher than the price, so a sale can never show a fake discount.
 */
export function optionsOf(product, settings) {
  const sizes = product.type === 'split' ? SPLIT_SIZES : SIZE_KEYS;
  return sizes.flatMap((size) => {
    const price = (size === 'split' ? product.price : null) ?? settings.prices[size];
    if (!price) return [];
    const was = product.compareAt?.[size] ?? settings.compareAt?.[size];
    return [{ size, price, compareAt: was > price ? was : null }];
  });
}

/** What a product looks like to the shop: its sizes, and the price of the one that is chosen first (A4). */
export function forShop({ compareAt, ...product }, settings) {
  const options = optionsOf({ ...product, compareAt }, settings);
  const first = options.find((o) => o.size === DEFAULT_SIZE) || options[0];
  return { ...product, price: first?.price ?? null, options };
}
