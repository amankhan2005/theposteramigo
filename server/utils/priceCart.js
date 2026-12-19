import Mockup from '../models/Mockup.js';
import Product from '../models/Product.js';
import Settings from '../models/Settings.js';
import Upload from '../models/Upload.js';
import WallLayout from '../models/WallLayout.js';
import { PACK, packProblem } from './polaroids.js';
import { calculateTotals } from './pricing.js';
import { DEFAULT_SIZE, kindOf, POCKET, SET, SIZE_KEYS, SIZES, SPLIT_SIZES, WALL } from './sizes.js';

/** Which offers a line counts for. Pocket posters join the single posters only when Settings says so. */
export const offerKind = (size, settings) => {
  const kind = kindOf(size);
  return kind === 'pocket' && settings.pocket?.inCombo ? 'single' : kind;
};
const isSplitSize = (size) => SPLIT_SIZES.includes(size);

/**
 * Turn raw cart items from the browser into priced lines, using only database values.
 * The browser sends ids, sizes and quantities; any price it sends is never read.
 * admin: an order typed in by the admin can have a poster that is not in the shop (a draft, out of stock).
 */
export async function priceCart(items, { admin = false } = {}) {
  const settings = await Settings.get();
  const walls = items.filter((i) => i.size === WALL);
  const wallSpots = walls.flatMap((w) => w.wall.slots);
  const productIds = [...items.filter((i) => !i.isCustom && i.size !== WALL).map((i) => i.productId), ...wallSpots.filter((s) => s.productId).map((s) => s.productId)];
  const uploadIds = [
    ...items.filter((i) => i.isCustom).flatMap((i) => (i.size === PACK ? i.prints.map((p) => p.public_id) : i.customImage.public_id)),
    ...wallSpots.filter((s) => s.photo).map((s) => s.photo.public_id),
  ];
  const ids = (source) => walls.filter((w) => w.wall.source === source).map((w) => w.wall.id);

  const [products, uploads, layouts, mockups] = await Promise.all([
    productIds.length ? Product.find({ _id: { $in: productIds } }).lean() : [],
    uploadIds.length ? Upload.find({ public_id: { $in: uploadIds }, kind: { $in: ['custom', 'polaroid'] } }).lean() : [],
    ids('layout').length ? WallLayout.find({ _id: { $in: ids('layout') } }).lean() : [],
    ids('mockup').length ? Mockup.find({ _id: { $in: ids('mockup') }, kind: 'collection' }).lean() : [],
  ]);
  const productById = new Map(products.map((p) => [String(p._id), p]));
  const uploadById = new Map(uploads.map((u) => [u.public_id, u]));
  const wallById = new Map([...layouts, ...mockups].map((w) => [String(w._id), w]));
  const pocketOn = settings.pocket?.active !== false;

  const lines = items.map((item, index) => {
    if (item.size === PACK) return packLine(item, index, uploadById, settings.polaroids, settings.polaroidsEnabled);
    if (item.size === WALL) return wallLine(item, index, { wall: wallById.get(String(item.wall.id)), productById, uploadById, settings, admin });
    if (item.isCustom) {
      const upload = uploadById.get(item.customImage.public_id);
      const split = item.size === 'split';
      const made = split || (item.size in SIZES && (item.size !== POCKET || pocketOn));
      return {
        index,
        isCustom: true,
        kind: offerKind(item.size, settings),
        size: item.size,
        qty: item.qty,
        title: split ? 'Custom split poster' : item.size === POCKET ? 'Custom pocket poster' : 'Custom poster',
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
      kind: offerKind(item.size, settings),
      product: product?._id,
      size: item.size,
      qty: item.qty,
      title: product?.title || 'Poster no longer available',
      code: product?.code,
      slug: product?.slug,
      image: product?.images?.[0]?.url || '',
      ...(item.size === SET && product && { count: product.images.length, setSize: product.setSize || DEFAULT_SIZE }),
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

/** Round to the nearest rupee: 1,496 less 20 % is 1,197 (1,196.8). */
export const wallPrice = (full, discount) => Math.round(full * (1 - (discount || 0) / 100));

/**
 * A whole wall: every spot priced like a poster of its size (a photo costs the same), then the wall discount.
 * The spots and their sizes come from the saved layout or mockup, never from the browser.
 */
function wallLine(item, index, { wall, productById, uploadById, settings, admin }) {
  const name = wall?.name || 'Wall';
  const spots = (wall?.slots || []).filter((s) => !s.size || s.size !== POCKET);
  const sent = new Map(item.wall.slots.map((s) => [s.n, s]));
  let reason = !wall || (wall.isActive === false && !admin) ? 'This wall is no longer available' : undefined;
  const slots = spots.map((spot) => {
    const size = spot.size || DEFAULT_SIZE;
    const chosen = sent.get(spot.n);
    const split = isSplitSize(size);
    if (!chosen) {
      reason ||= 'Fill every spot of the wall first';
      return { n: spot.n, size, price: 0 };
    }
    if (chosen.photo) {
      const upload = uploadById.get(chosen.photo.public_id);
      const price = settings.prices[size];
      if (!upload) reason ||= 'A photo on this wall could not be found. Please upload it again';
      if (!price) reason ||= 'This wall cannot be ordered right now';
      return { n: spot.n, size, isCustom: true, title: 'Your photo', image: upload?.url || '', customImage: upload ? { url: upload.url, public_id: upload.public_id, private: upload.private } : undefined, crop: chosen.crop, price: price || 0 };
    }
    const product = productById.get(String(chosen.productId));
    const option = product && (product.type === 'split') === split && optionsOf(product, settings).find((o) => o.size === size);
    const ok = option && (admin || (product.isActive && product.stockStatus === 'in_stock'));
    if (!ok) reason ||= !product?.isActive ? 'A poster on this wall is no longer available' : split !== (product.type === 'split') ? (split ? 'This spot needs a split poster' : 'Split posters only go in split spots') : 'A poster on this wall is out of stock';
    return { n: spot.n, size, product: product?._id, code: product?.code, title: product?.title || 'Poster no longer available', slug: product?.slug, image: product?.images?.[0]?.url || '', price: option?.price ?? 0 };
  });
  const full = slots.reduce((sum, s) => sum + s.price, 0);
  return {
    index,
    isCustom: slots.some((s) => s.isCustom),
    kind: 'wall',
    size: WALL,
    qty: item.qty,
    title: `${/\bwall$/i.test(name.trim()) ? name.trim() : `${name.trim()} wall`} (${slots.length} posters)`,
    image: slots.find((s) => s.image)?.image || '',
    price: wallPrice(full, settings.wallCollectionDiscount),
    fullPrice: full,
    wall: { source: item.wall.source, ref: wall?._id, name, slots },
    available: !reason,
    reason,
  };
}

/**
 * Every size a product can be bought in: [{ size, price, compareAt }].
 * compareAt is only there when it is higher than the price, so a sale can never show a fake discount.
 * Pocket only while it is switched on. A set has one option: the whole set, once it has a price.
 */
export function optionsOf(product, settings) {
  if (product.type === SET) return product.price ? [{ size: SET, price: product.price, compareAt: null }] : [];
  const sizes = product.type === 'split' ? SPLIT_SIZES : SIZE_KEYS.filter((size) => size !== POCKET || settings.pocket?.active !== false);
  return sizes.flatMap((size) => {
    const price = (size === 'split' ? product.price : null) ?? settings.prices[size];
    if (!price) return [];
    const was = product.compareAt?.[size] ?? settings.compareAt?.[size];
    return [{ size, price, compareAt: was > price ? was : null }];
  });
}

/** What a product looks like to the shop: its sizes, the price of the one chosen first (A4), and the lowest ("from ₹39"). */
export function forShop({ compareAt, ...product }, settings) {
  const options = optionsOf({ ...product, compareAt }, settings);
  const first = options.find((o) => o.size === DEFAULT_SIZE) || options[0];
  return { ...product, price: first?.price ?? null, priceFrom: options.length ? Math.min(...options.map((o) => o.price)) : null, options };
}
