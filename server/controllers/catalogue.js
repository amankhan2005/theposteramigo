import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Page from '../models/Page.js';
import Product from '../models/Product.js';
import Reel from '../models/Reel.js';
import Review from '../models/Review.js';
import Settings from '../models/Settings.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { arrange, mixColours } from '../utils/arrange.js';
import { KEEP_PHOTOS } from '../utils/cleanup.js';
import { homeLayout } from '../utils/homeLayout.js';
import { escapeRegex, startOfTodayIST } from '../utils/misc.js';
import { offerLabel } from '../utils/pricing.js';
import { forShop } from '../utils/priceCart.js';
import { shownSamples } from './polaroids.js';
import { SHOWN_REELS } from './walls.js';

const CARD = 'title code slug type price setSize compareAt images category categories isBestSeller featured stockStatus dominantColors quality coverScore publishedAt createdAt';
const NEW_DAYS = 30;
const isNew = (p) => time(p) > Date.now() - NEW_DAYS * 24 * 3600 * 1000;
const time = (p) => new Date(p.publishedAt || p.createdAt).getTime();
const SORTS = {
  featured: arrange,
  // The latest day first. Posters that came out together are mixed, or an import would show one category after another
  newest: (list) => {
    const days = new Map();
    for (const p of [...list].sort((a, b) => time(b) - time(a))) {
      const day = startOfTodayIST(new Date(time(p))).getTime();
      days.set(day, [...(days.get(day) || []), p]);
    }
    return [...days.values()].flatMap(arrange);
  },
  price_asc: (list) => [...list].sort((a, b) => a.price - b.price),
  price_desc: (list) => [...list].sort((a, b) => b.price - a.price),
};
/** Which shop size a customer's choice of paper means for single posters and for split sets. */
const PAPER = { pocket: ['pocket'], a5: ['a5'], a4: ['a4', 'split'], a3: ['a3', 'split-a3'], '13x19': ['13x19', 'split-13x19'] };

const inAny = (ids) => ({ $or: [{ category: { $in: ids } }, { categories: { $in: ids } }] });
const card = (p, settings, names) => {
  const { categories, dominantColors, quality, coverScore, publishedAt, createdAt, ...rest } = forShop(p, settings);
  return { ...rest, isNew: isNew(p), images: p.images.slice(0, 1), category: names?.get(String(p.category)), ...(p.type === 'set' && { count: p.images.length }) };
};
/** A set without a price is not sold yet, so it stays out of every list. */
const forSale = (p) => p.options.length > 0;
const categoryNames = async () => new Map((await Category.find().select('name').lean()).map((c) => [String(c._id), c.name]));

/**
 * The shop has hundreds of posters, not millions, so a list is read whole and put in order here.
 * That keeps the colour mixing the same on every page of it.
 */
export async function listProducts(req, res) {
  const { collection, category, type, search, sort, vibe, size, bestSeller, fresh, page, limit } = req.valid.query;
  const settings = await Settings.get();
  const and = [{ isActive: true }];
  const nothing = { products: [], total: 0, page: 1, pages: 0 };

  if (collection) {
    const found = await Collection.findOne({ slug: collection }).lean();
    if (!found) return res.json(nothing);
    and.push(inAny(await Category.find({ collectionId: found._id }).distinct('_id')));
  }
  if (category) {
    const found = await Category.findOne({ slug: category }).lean();
    if (!found) return res.json(nothing);
    and.push(inAny([found._id]));
  }
  if (type) and.push({ type });
  if (vibe) and.push({ vibes: vibe });
  if (bestSeller) and.push({ isBestSeller: true });
  if (search) {
    // Every word must appear somewhere in the title, the tags, a category or its collection.
    // "car posters" should find the same things as "car".
    const typed = search.split(/\s+/).slice(0, 6);
    const useful = typed.filter((w) => !/^posters?$/i.test(w));
    for (const word of useful.length ? useful : typed) {
      const w = new RegExp(escapeRegex(word), 'i');
      const groups = await Collection.find({ name: w }).distinct('_id');
      const cats = await Category.find({ $or: [{ name: w }, { collectionId: { $in: groups } }] }).distinct('_id');
      and.push({ $or: [{ title: w }, { tags: w }, { code: w }, ...inAny(cats).$or] });
    }
  }

  const names = await categoryNames();
  let list = (await Product.find({ $and: and }).select(CARD).lean()).map((p) => ({ ...p, ...forShop(p, settings), count: p.images.length })).filter(forSale);
  if (fresh) list = list.filter(isNew);
  if (size) list = list.filter((p) => p.options.some((o) => PAPER[size].includes(o.size)));
  const total = list.length;
  const shown = SORTS[sort](list).slice((page - 1) * limit, page * limit);
  // forShop was already run above, so only tidy up here
  res.json({ products: shown.map((p) => tidy(p, names)), total, page, pages: Math.ceil(total / limit) });
}

const tidy = ({ _id, title, code, slug, type, isBestSeller, stockStatus, price, priceFrom, options, images, category, count, ...p }, names) => ({
  isNew: isNew(p), _id, title, code, slug, type, isBestSeller, stockStatus, price, priceFrom, options, images: images.slice(0, 1), category: names.get(String(category)), ...(type === 'set' && { count }),
});

export async function getProduct(req, res) {
  const settings = await Settings.get();
  const product = await Product.findOne({ slug: req.valid.params.slug, isActive: true })
    .select('-review -hash -coverScore')
    .populate({ path: 'category', select: 'name slug collectionId', populate: { path: 'collectionId', select: 'name slug' } })
    .populate({ path: 'counterpart', select: 'slug type isActive' })
    .lean();
  if (!product) throw new ApiError(404, 'We could not find that poster');

  // Same category first, then best sellers to fill the row.
  const skip = [product._id, product.counterpart?._id].filter(Boolean);
  const pick = async (filter, count) => arrange(await Product.find({ isActive: true, _id: { $nin: skip }, ...filter }).select(CARD).lean()).slice(0, count);
  const related = await pick(inAny([product.category?._id]), 4);
  if (related.length < 4) {
    skip.push(...related.map((p) => p._id));
    related.push(...(await pick({ isBestSeller: true }, 4 - related.length)));
  }

  if (!product.counterpart?.isActive) product.counterpart = null;
  const [rating] = await Review.aggregate([
    { $match: { product: product._id, isApproved: true } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const { category } = product;
  res.json({
    product: {
      ...forShop(product, settings),
      category: category && { _id: category._id, name: category.name, slug: category.slug, collection: category.collectionId },
      rating: rating ? { average: rating.average, count: rating.count } : null,
    },
    related: related.map((p) => card(p, settings, null)),
  });
}

/** Posters to complete a combo offer with: the same kind, the same category first, then the best sellers. */
export async function comboPicks(req, res) {
  const settings = await Settings.get();
  const product = await Product.findOne({ slug: req.valid.params.slug }).select('category type').lean();
  if (!product) throw new ApiError(404, 'We could not find that poster');
  const list = await Product.find({ isActive: true, stockStatus: 'in_stock', type: product.type, _id: { $ne: product._id } }).select(CARD).lean();
  const near = (p) => [p.category, ...(p.categories || [])].some((c) => String(c) === String(product.category));
  const picks = [...arrange(list.filter(near)), ...arrange(list.filter((p) => !near(p)))].slice(0, 32);
  res.json({ products: picks.map((p) => card(p, settings, null)) });
}

/** The best pictures to stand for a group: pinned ones first, then sharp and colourful ones, in different colours. */
function bestOf(products, count) {
  const ranked = [...products].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || (b.coverScore || 0) - (a.coverScore || 0));
  return mixColours(ranked.slice(0, count * 3), { reach: 6 }).slice(0, count);
}

/** Every collection with its categories, how many posters each one shows, and their covers. Nothing empty is listed. */
export async function listCollections(_req, res) {
  const [collections, categories, products] = await Promise.all([
    Collection.find().sort({ navOrder: 1, name: 1 }).lean(),
    Category.find({ collectionId: { $ne: null } }).sort({ sortOrder: 1, name: 1 }).lean(),
    Product.find({ isActive: true }).select('category categories type images featured coverScore dominantColors').lean(),
  ]);
  const inside = new Map(categories.map((c) => [String(c._id), []]));
  for (const p of products) for (const id of new Set([p.category, ...(p.categories || [])].map(String))) inside.get(id)?.push(p);
  const picture = (p) => p?.images[0]?.url || null;

  // Old links that lead somewhere else now, for example after a merge
  const moved = {};
  for (const c of categories) for (const old of c.formerSlugs || []) moved[`/category/${old}`] = `/category/${c.slug}`;
  const slugs = new Set(categories.map((c) => c.slug));
  for (const c of collections) {
    for (const old of c.formerSlugs || []) {
      if (old !== c.slug) moved[`/collections/${old}`] = `/collections/${c.slug}`;
      if (!slugs.has(old)) moved[`/category/${old}`] = `/collections/${c.slug}`;
    }
  }

  res.json({
    moved,
    collections: collections
      .map((c) => {
        const own = categories.filter((x) => String(x.collectionId) === String(c._id));
        const all = [...new Set(own.flatMap((x) => inside.get(String(x._id))))];
        // Its own posters stand for it. One that only visits from another collection would show up as a cover twice
        const homes = new Set(own.map((x) => String(x._id)));
        const native = all.filter((p) => homes.has(String(p.category)));
        const best = bestOf(native.length >= 5 ? native : all, 5).map(picture);
        return {
          _id: c._id, name: c.name, slug: c.slug, description: c.description, showInNav: c.showInNav, spotlight: c.spotlight,
          count: all.length,
          cover: c.coverImage?.url || best[0] || null,
          collage: c.coverImage?.url ? [c.coverImage.url, ...best.filter((u) => u !== c.coverImage.url)].slice(0, 5) : best,
          categories: own
            .map((x) => {
              const mine = inside.get(String(x._id));
              const native = mine.filter((p) => String(p.category) === String(x._id));
              const split = mine.filter((p) => p.type === 'split').length;
              return { _id: x._id, name: x.name, slug: x.slug, count: mine.length, counts: { a4: mine.length - split, split }, cover: x.coverImage?.url || picture(bestOf(native.length ? native : mine, 1)[0]) };
            })
            .filter((x) => x.count > 0),
        };
      })
      .filter((c) => c.count > 0),
  });
}

/** Home page: the order of its sections, a row of posters for every featured collection and category, the spotlight section, and the newest posters. */
export async function home(_req, res) {
  const [settings, collections, categories, products, samples] = await Promise.all([
    Settings.get(), Collection.find().lean(), Category.find({ collectionId: { $ne: null } }).lean(), Product.find({ isActive: true }).select(CARD).lean(), shownSamples(),
  ]);
  const names = new Map(categories.map((c) => [String(c._id), c.name]));
  const of = (ids) => {
    const set = new Set(ids.map(String));
    return products.filter((p) => [p.category, ...(p.categories || [])].some((id) => set.has(String(id))));
  };
  const idsIn = (c) => categories.filter((x) => String(x.collectionId) === String(c._id)).map((x) => x._id);
  const groups = [
    ...collections.map((c) => ({ ...c, to: `/collections/${c.slug}`, list: of(idsIn(c)) })),
    ...categories.map((c) => ({ ...c, to: `/category/${c.slug}`, list: of([c._id]) })),
  ];
  const show = (list, count) => arrange(list).map((p) => card(p, settings, names)).filter(forSale).slice(0, count);
  const spotlight = groups.find((g) => g.spotlight && g.list.length);
  const sections = homeLayout(settings.homeSections).filter((s) => s.visible && (s.key !== 'polaroids' || settings.polaroidsEnabled)).map((s) => s.key);
  res.json({
    rows: groups
      .filter((g) => g.featuredOnHome && g.list.length)
      .sort((a, b) => a.homeOrder - b.homeOrder)
      .map((g) => ({ name: g.name, to: g.to, count: g.list.length, products: show(g.list, 10) })),
    spotlight: spotlight ? { name: spotlight.name, slug: spotlight.slug, description: spotlight.description, count: spotlight.list.length, products: show(spotlight.list, 12) } : null,
    sections,
    // The moving strip under the banner: up to 32 posters of the spotlight collection
    aesthetic: spotlight ? { name: spotlight.name, to: spotlight.to, products: show(spotlight.list, 32) } : null,
    samples: settings.polaroidsEnabled ? samples.slice(0, 8) : [],
    newest: SORTS.newest(products).map((p) => card(p, settings, names)).filter(forSale).slice(0, 12),
    // Pocket posters: every single poster, the favourites first
    pocket: settings.pocket?.active !== false ? show(products.filter((p) => p.type === 'a4'), 12) : [],
    reels: await Reel.countDocuments(SHOWN_REELS),
  });
}

export async function publicSettings(_req, res) {
  const s = await Settings.get();
  res.json({
    prices: s.prices,
    compareAt: s.compareAt,
    offers: s.offers.filter((o) => o.isActive).map((o) => ({ kind: o.kind, label: offerLabel(o), buy: o.buy, free: o.free, bestValue: o.bestValue })),
    paper: s.paper,
    minOrder: s.minOrder,
    announcementText: s.announcementText,
    contactEmail: s.contactEmail,
    replyTime: s.replyTime,
    delivery: s.delivery,
    polaroids: s.polaroids,
    collab: { perks: s.collab.perks, replyDays: s.collab.replyDays },
    keepPhotos: KEEP_PHOTOS,
    whatsappNumber: env.whatsappNumber,
    razorpayEnabled: env.razorpayReady,
    googleClientId: env.googleClientId || null,
    polaroidsEnabled: s.polaroidsEnabled,
    websiteOrdersEnabled: s.websiteOrdersEnabled,
    pocket: { name: s.pocket?.name || 'Pocket', active: s.pocket?.active !== false, inCombo: Boolean(s.pocket?.inCombo), launchedAt: s.pocket?.launchedAt },
    wallCollectionDiscount: s.wallCollectionDiscount ?? 20,
  });
}

export async function getPage(req, res) {
  const page = await Page.findOne({ slug: req.valid.params.slug }).lean();
  if (!page) throw new ApiError(404, 'Page not found');
  res.json({ page });
}
