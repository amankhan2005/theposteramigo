import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Page from '../models/Page.js';
import Product from '../models/Product.js';
import Settings, { SETTINGS_VERSION } from '../models/Settings.js';
import { categoryOf, ensureStructure } from './structure.js';

const OLD_ANNOUNCEMENTS = ['Buy 5 Get 3 Free | Free shipping from ₹249'];

// Sentences of the original policy pages that are no longer true. Anything you rewrote yourself is left alone.
const PAGE_CHANGES = {
  shipping: [
    [
      '## Shipping charges\nThe fee depends on your order amount after offers are applied. You always see it in your cart before you pay.\n\n{{shipping charges}}',
      '## Delivery charges\nDelivery is free on every order, anywhere in India.\n\n## Minimum order\nThe minimum order is {{minimum order}}, counted after offers are applied. Your cart shows how much more to add.',
    ],
    ['{{shipping charges}}', 'Delivery is free. The minimum order is {{minimum order}}.'],
  ],
  terms: [
    ['A4 posters measure 21 × 29.7 cm.', 'Posters come in four sizes: A5 (5.8 × 8.3 in), A4 (8.3 × 11.7 in), A3 (11.7 × 16.5 in) and 13 × 19 in.'],
    ['All prices are in Indian rupees.', 'All prices are in Indian rupees. Delivery is free and the minimum order is {{minimum order}}, counted after offers.'],
    ['and will refund those orders in full.', 'and will refund those orders in full. Orders with your own photo are paid online, not with Cash on Delivery.'],
  ],
};

/**
 * Brings an older database up to date, one version at a time, when the API starts.
 * Only values that are still the original defaults change. Orders are never touched.
 */
export async function upgradeStore() {
  const version = async () => {
    const saved = await Settings.collection.findOne({ key: 'store' });
    return saved ? saved.version ?? 1 : SETTINGS_VERSION; // a new shop starts with the defaults
  };
  if ((await version()) < 2) await addSizes();
  if ((await version()) < 3) await addComboOffers();
  if ((await version()) < 4) await addCollections();
}

/** Version 4: categories live in collections. "Cars" becomes four categories and "Retro" becomes "Vintage & Retro". */
async function addCollections() {
  const before = await Category.collection.find().toArray();
  await ensureStructure();
  const bySlug = new Map((await Category.find()).map((c) => [c.slug, c]));

  const cars = before.find((c) => c.slug === 'cars');
  if (cars) {
    for (const p of await Product.find({ category: cars._id })) {
      await Product.updateOne({ _id: p._id }, { category: bySlug.get(categoryOf('Cars', p.slug.replace(/-cars-poster$/, '')))._id });
    }
    await Category.deleteOne({ _id: cars._id });
    await Collection.updateOne({ slug: 'cars' }, { $addToSet: { formerSlugs: 'cars' } }); // /category/cars now opens the collection
  }
  // Categories you made yourself get a collection of their own, so nothing disappears from the shop
  for (const c of await Category.find({ collectionId: null, slug: { $nin: ['uncategorised', 'cars'] } })) {
    const made = (await Collection.findOne({ name: c.name })) || (await Collection.create({ name: c.name, slug: c.slug, navOrder: 100 }));
    await c.set({ collectionId: made._id }).save();
  }
  await Category.collection.updateMany({}, { $unset: { navLabel: '', showInNav: '', navOrder: '' } });
  await Product.collection.updateMany({ isActive: true, publishedAt: { $exists: false } }, [{ $set: { publishedAt: '$createdAt' } }]);
  await Settings.collection.updateOne({ key: 'store' }, { $set: { version: 4 } });
  console.log('Shop updated: collections');
}

/** Version 3: offers belong to single posters or to split sets, and one can be marked as the best value. */
async function addComboOffers() {
  const saved = await Settings.collection.findOne({ key: 'store' });
  const offers = (saved.offers || []).map((o) => ({ kind: 'single', bestValue: false, ...o }));
  const last = offers.at(-1);
  if (last?.buy === 10 && last.free === 5 && last.label === 'Buy 10 Get 5 Free') {
    Object.assign(last, { free: 7, label: 'Buy 10 Get 7 Free', bestValue: true });
  }
  await Settings.collection.updateOne({ _id: saved._id }, { $set: { offers, version: 3 } });
  console.log('Shop updated: combo offers for single posters and split sets');
}

/** Version 2: four sizes, free delivery and a minimum order. */
async function addSizes() {
  const saved = await Settings.collection.findOne({ key: 'store' });
  const defaults = new Settings().toObject();
  const set = { version: 2, minOrder: saved.minOrder ?? defaults.minOrder };
  for (const [size, price] of Object.entries(defaults.prices)) {
    const old = saved.prices?.[size];
    if (old === undefined || (size === 'a4' && old === 59)) set[`prices.${size}`] = price;
  }
  if (OLD_ANNOUNCEMENTS.includes(saved.announcementText)) set.announcementText = defaults.announcementText;

  await Product.updateMany({ description: /, printed on a single A4 sheet\.$/ }, [
    { $set: { description: { $replaceOne: { input: '$description', find: ', printed on a single A4 sheet.', replacement: ', printed in the size you choose.' } } } },
  ], { updatePipeline: true });
  for (const [slug, changes] of Object.entries(PAGE_CHANGES)) {
    const page = await Page.findOne({ slug });
    if (!page) continue;
    page.body = changes.reduce((body, [from, to]) => body.replace(from, to), page.body);
    await page.save();
  }
  // Last, so that an interrupted upgrade starts again
  await Settings.collection.updateOne({ _id: saved._id }, { $set: set, $unset: { shippingTiers: '', 'prices.customA4': '' } });
  console.log('Shop updated: four poster sizes, free delivery and a minimum order');
}
