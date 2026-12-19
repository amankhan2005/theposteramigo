import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Faq from '../models/Faq.js';
import Page from '../models/Page.js';
import Counter from '../models/Counter.js';
import Mockup from '../models/Mockup.js';
import WallLayout from '../models/WallLayout.js';
import Order, { CONFIRMED } from '../models/Order.js';
import Product, { productCode } from '../models/Product.js';
import EmailLog, { dropOldEmailIndex } from '../models/EmailLog.js';
import Settings, { COLLAB_APPROVED, COLLAB_REJECTED, DEFAULT_COURIERS, SETTINGS_VERSION } from '../models/Settings.js';
import { pages } from '../seed/data.js';
import { faqs } from '../seed/faqs.js';
import { ensureInvoice } from './invoice.js';
import { categoryOf, ensureStructure } from './structure.js';
import { STARTING_LAYOUTS, STARTING_MOCKUPS } from './wallLayouts.js';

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
 * Only values that are still the original defaults change. Orders are only changed by version 7, which moves them
 * to the new statuses and records the money already received as payments.
 */
export async function upgradeStore() {
  const version = async () => {
    const saved = await Settings.collection.findOne({ key: 'store' });
    return saved ? saved.version ?? 1 : SETTINGS_VERSION; // a new shop starts with the defaults
  };
  if ((await version()) < 2) await addSizes();
  if ((await version()) < 3) await addComboOffers();
  if ((await version()) < 4) await addCollections();
  if ((await version()) < 5) await addPolaroids();
  if ((await version()) < 6) await instagramOrders();
  if ((await version()) < 7) await orderManagement();
  if ((await version()) < 8) await pocketAndWalls();
  if ((await version()) < 9) await splitSection();
  if ((await version()) < 10) await automaticEmails();
  if ((await version()) < 11) await courierLinks();
  await dropOldEmailIndex();
  await EmailLog.createIndexes();
  await giveProductCodes(); // also after an import that ran with older code
}

const OLD_COLLAB = {
  approved: 'Hi {{first name}},\n\nGood news: we would love to work with you. We will message you on WhatsApp or email with the next steps.\n\nThe Poster Amigo',
  rejected: 'Hi {{first name}},\n\nThank you for applying and for the time you put into it. We cannot take this one forward right now.\n\nYou are welcome to apply again later.\n\nThe Poster Amigo',
};

/**
 * Version 10: every automatic email is on (each has its own switch now), the collab approved and rejected emails
 * are on and get the new text, unless their text was already changed by hand.
 */
async function automaticEmails() {
  const saved = await Settings.collection.findOne({ key: 'store' });
  const set = { version: 10, 'collab.approved.on': true, 'collab.rejected.on': true };
  for (const [key, fresh] of [['approved', COLLAB_APPROVED], ['rejected', COLLAB_REJECTED]]) {
    const old = saved?.collab?.[key];
    if (!old?.body || old.body === OLD_COLLAB[key]) Object.assign(set, { [`collab.${key}.subject`]: fresh.subject, [`collab.${key}.body`]: fresh.body });
  }
  await Settings.collection.updateOne({ key: 'store' }, { $set: set });
  console.log('Upgraded the settings to version 10: automatic emails, collab emails on');
}

/** Version 9: the Split posters section shows on the home page, right after New posters. */
async function splitSection() {
  const saved = await Settings.collection.findOne({ key: 'store' });
  const rest = (saved.homeSections || []).filter((s) => s.key !== 'splits');
  const at = rest.findIndex((s) => s.key === 'newPosters') + 1;
  const homeSections = at > 0 ? [...rest.slice(0, at), { key: 'splits', visible: true }, ...rest.slice(at)] : [...rest, { key: 'splits', visible: true }];
  await Settings.collection.updateOne({ _id: saved._id }, { $set: { version: 9, homeSections } });
  console.log('Shop updated: Split posters on the home page');
}

const HOME_ORDER_V8 = ['hero', 'aestheticStrip', 'newPosters', 'pocketPosters', 'buildWall', 'reels', 'collections', 'featured', 'customPhoto', 'faq', 'collab'];
// One row per category on the home page, in this order, once it has posters
const ROWS_V8 = ['dc', 'marvel', 'anime', 'football', 'music', 'gym-motivation', 'cars'];

/**
 * Version 8: pocket posters (₹39), A4 at ₹79, Build your wall with its starting layouts and the two room mockups,
 * customer reels, and the new home page order. Orders keep the prices they were placed at.
 */
async function pocketAndWalls() {
  const saved = await Settings.collection.findOne({ key: 'store' });
  const set = { version: 8, homeSections: HOME_ORDER_V8.map((key) => ({ key, visible: true })) };
  if (saved.prices?.a4 === 89) set['prices.a4'] = 79;
  if (saved.prices?.pocket === undefined) set['prices.pocket'] = 39;
  if (!saved.pocket) set.pocket = { name: 'Pocket', active: true, inCombo: false, launchedAt: new Date() };
  if (saved.wallCollectionDiscount === undefined) set.wallCollectionDiscount = 20;
  if (!(await WallLayout.exists({}))) await WallLayout.insertMany(STARTING_LAYOUTS);
  if (!(await Mockup.exists({}))) await Mockup.insertMany(STARTING_MOCKUPS);
  // New questions go after the others of their topic
  for (const [topic, question] of [['sizes', 'What is a pocket poster?'], ['offers', 'Do offers work on pocket posters?'], ['offers', 'How is a wall from Build your wall priced?']]) {
    if (await Faq.exists({ question })) continue;
    const last = await Faq.findOne({ topic }).sort({ sortOrder: -1 }).lean();
    await Faq.create({ topic, question, answer: faqs.find((q) => q.question === question).answer, sortOrder: (last?.sortOrder ?? 0) + 1, showOnHome: false });
  }
  await Faq.updateMany({ answer: /\(\/custom-print\)/ }, [{ $set: { answer: { $replaceAll: { input: '$answer', find: '(/custom-print)', replacement: '(/custom)' } } } }], { updatePipeline: true });
  await changePages({ terms: [['Posters come in four sizes: A5 (5.8 × 8.3 in),', 'Posters come in five sizes: Pocket (4.1 × 5.8 in), A5 (5.8 × 8.3 in),']] });
  await Collection.updateMany({}, { featuredOnHome: false });
  await Category.updateMany({}, { featuredOnHome: false });
  for (const [homeOrder, slug] of ROWS_V8.entries()) {
    const found = (await Category.exists({ slug, collectionId: { $ne: null } })) ? Category : Collection;
    await found.updateOne({ slug }, { featuredOnHome: true, homeOrder });
  }
  await Settings.collection.updateOne({ _id: saved._id }, { $set: set });
  console.log('Shop updated: pocket posters, Build your wall, reels and the new home page');
}

/**
 * Version 7: orders are managed in the admin panel. New statuses ("placed" is now "New"), payments recorded on
 * each order, where each order came from, a timeline, and an invoice number for every real order, oldest first.
 */
async function orderManagement() {
  const orders = Order.collection;
  await orders.updateMany({ orderStatus: 'placed' }, { $set: { orderStatus: 'new' } });
  await orders.updateMany({ paymentStatus: { $in: ['pending', 'failed'] } }, { $set: { paymentStatus: 'unpaid' } });
  await orders.updateMany({ source: { $exists: false } }, { $set: { source: 'Website' } });
  // Money already received becomes a payment, dated when it was received as nearly as we know
  for await (const o of orders.find({ paymentStatus: { $in: ['paid', 'refunded'] }, 'payments.0': { $exists: false } })) {
    const cod = o.paymentMethod === 'cod';
    const paidOn = cod ? o.closedAt || o.updatedAt : o.createdAt;
    const payments = [{ _id: new Order.base.Types.ObjectId(), kind: 'payment', amount: o.total, date: paidOn, method: cod ? 'cod' : 'razorpay', reference: o.razorpayPaymentId || '', note: 'Recorded before payments were kept on orders', createdAt: paidOn, updatedAt: paidOn }];
    if (o.paymentStatus === 'refunded') payments.push({ _id: new Order.base.Types.ObjectId(), kind: 'refund', amount: o.total, date: o.updatedAt, method: cod ? 'cash' : 'razorpay', reference: '', note: 'Recorded before payments were kept on orders', createdAt: o.updatedAt, updatedAt: o.updatedAt });
    await orders.updateOne({ _id: o._id }, { $set: { payments, amountPaid: o.paymentStatus === 'paid' ? o.total : 0 } });
  }
  await orders.updateMany({ amountPaid: { $exists: false } }, { $set: { amountPaid: 0 } });
  await orders.updateMany({ 'timeline.0': { $exists: false } }, [{ $set: { timeline: [{ at: '$createdAt', type: 'created', text: 'Order placed on the website' }] } }], { updatePipeline: true });
  const settings = await Settings.get();
  const real = await Order.find({ $and: [CONFIRMED, { 'invoice.number': { $exists: false }, orderStatus: { $ne: 'cancelled' } }] }).sort({ createdAt: 1, _id: 1 });
  for (const order of real) await ensureInvoice(order, settings);
  await Settings.collection.updateOne({ key: 'store' }, { $set: { version: 7 } });
  console.log(`Shop updated: order management (${real.length} invoices numbered)`);
}

/** Every poster gets a short code (TPA-0001…), oldest first, so customers can name it in a DM. */
async function giveProductCodes() {
  const missing = await Product.find({ code: { $exists: false } }).sort({ createdAt: 1, _id: 1 }).select('_id').lean();
  const highest = async () => {
    const [last] = await Product.find({ code: /^TPA-\d+$/ }).select('code').lean().then((all) => all.map((p) => Number(p.code.slice(4))).sort((a, b) => b - a));
    return last || 0;
  };
  let n = await highest();
  for (const { _id } of missing) await Product.updateOne({ _id, code: { $exists: false } }, { code: productCode(++n) });
  // The counter never goes back, so a code is never given twice
  await Counter.updateOne({ _id: 'product' }, { $max: { seq: await highest() } }, { upsert: true });
  if (missing.length) console.log(`Product codes given to ${missing.length} posters`);
}

const HOW_TO_ORDER = 'How do I place an order?';
// The rows under "Shop by collection", in this order, when they have posters. Admin > Home layout changes them.
const ROWS = ['dc', 'marvel', 'cars', 'anime', 'music', 'movies-series', 'sports', 'gym-motivation', 'quotes-motivation'];

/** Version 6: orders on Instagram, polaroids switched off, and the new home page. */
async function instagramOrders() {
  const settings = await Settings.get();
  settings.set({ polaroidsEnabled: false, websiteOrdersEnabled: false });
  settings.homeSections = HOME_ORDER_V6.map((key) => ({ key, visible: true }));
  settings.version = 6;
  // The others wait below the chosen rows in Admin > Home layout
  await Collection.updateMany({}, { featuredOnHome: false, homeOrder: 100 });
  await Category.updateMany({}, { featuredOnHome: false, homeOrder: 100 });
  for (const [homeOrder, slug] of ROWS.entries()) {
    // A category wins over a collection of the same name (DC and Marvel are categories of Superheroes)
    const found = (await Category.findOne({ slug, collectionId: { $ne: null } })) && !(await Collection.exists({ slug })) ? Category : Collection;
    await found.updateOne({ slug }, { featuredOnHome: true, homeOrder });
  }
  await Faq.updateMany({ question: HOW_TO_ORDER }, { answer: faqs.find((q) => q.question === HOW_TO_ORDER).answer });
  await settings.save();
  console.log('Shop updated: orders on Instagram, polaroids off, new home page');
}
const HOME_ORDER_V6 = ['hero', 'aestheticStrip', 'newPosters', 'collections', 'featured', 'faq', 'collab'];

// Sentences of the starting pages that say more now, or show a value from Settings
const NEWER_PAGES = {
  shipping: [
    ['Orders are printed and packed within 2 to 4 working days. Custom prints can take one extra day, because', 'Orders are printed and packed within {{dispatch time}}. Orders with your own photos can take {{custom extra time}} more, because'],
    ['most orders arrive in 4 to 8 working days.', 'most orders arrive in {{delivery time}}.'],
  ],
  refunds: [['Custom posters are made from your own photo. They can', 'Custom posters and polaroid packs are made from your own photos. They can']],
  privacy: [
    ['- Photos you upload for custom prints or reviews', '- Photos you upload for custom posters, polaroid packs or reviews\n- What you fill in on the Creator collab form, such as your contact details, profile links and follower range'],
    ['We use photos uploaded for custom prints only to print your order. We do not post or share them.', 'We use photos uploaded for custom posters and polaroids only to print your order. We do not post or share them. Photos that are uploaded but never ordered are deleted after {{unordered photo days}}. Photos of an order are deleted {{delivered photo days}} after it is delivered.'],
    ['## Who we share data with', '## Creator applications\nWe use your application only to decide on a collaboration and to contact you about it on WhatsApp or email. Ask us any time to delete it.\n\n## Who we share data with'],
    ['and our hosting and image storage providers.', 'and our hosting, email and image storage providers.'],
  ],
  terms: [
    ['Frames are not included.\n', 'Frames are not included. A polaroid pack has {{polaroid count}} prints of your own photos, {{polaroid size}} each.\n'],
    ['and the lowest-priced posters are the free ones.', 'and the lowest-priced posters are the free ones. Offers do not apply to polaroid packs.'],
    ['Orders with your own photo are paid online', 'Orders with your own photos are paid online'],
  ],
  contact: [['Monday to Saturday, 10 am to 7 pm.', '{{reply time}}.']],
};
async function changePages(all) {
  for (const [slug, changes] of Object.entries(all)) {
    const page = await Page.findOne({ slug });
    if (!page) continue;
    page.body = changes.reduce((body, [from, to]) => body.replace(from, () => to), page.body);
    await page.save();
  }
}

/** Version 5: polaroid packs, questions in the database, an About page and an order for the home page. */
async function addPolaroids() {
  await changePages(NEWER_PAGES);
  const about = pages.find((p) => p.slug === 'about');
  await Page.updateOne({ slug: 'about' }, { $setOnInsert: about }, { upsert: true });
  if (!(await Faq.exists({}))) await Faq.insertMany(faqs);
  // The rows are DC, Marvel and Cars now. Aesthetic has a section of its own
  await Collection.updateMany({ slug: { $in: ['anime', 'aesthetic'] } }, { featuredOnHome: false });
  // New settings start with their defaults
  const settings = await Settings.get();
  settings.version = 5;
  for (const part of ['delivery', 'polaroids', 'collab', 'replyTime']) settings.markModified(part);
  await settings.save();
  console.log('Shop updated: polaroids, questions, About page and home layout');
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
  await changePages(PAGE_CHANGES);
  // Last, so that an interrupted upgrade starts again
  await Settings.collection.updateOne({ _id: saved._id }, { $set: set, $unset: { shippingTiers: '', 'prices.customA4': '' } });
  console.log('Shop updated: four poster sizes, free delivery and a minimum order');
}

/**
 * Version 11: couriers get their tracking page (the list was names only), and the new emails get their default
 * switches (printing and out for delivery start off, the rest on). Reviews from before were not tied to an order.
 */
async function courierLinks() {
  const saved = await Settings.collection.findOne({ key: 'store' });
  const known = new Map(DEFAULT_COURIERS.map((c) => [c.name.toLowerCase(), c]));
  const names = (saved?.couriers || []).map((c) => (typeof c === 'string' ? c : c?.name)).filter(Boolean);
  const couriers = names.length ? names.map((name) => ({ name, trackingUrl: known.get(name.toLowerCase())?.trackingUrl || '' })) : DEFAULT_COURIERS;
  for (const c of DEFAULT_COURIERS) if (!couriers.some((x) => x.name.toLowerCase() === c.name.toLowerCase())) couriers.splice(couriers.length - (couriers.at(-1)?.name === 'Hand delivery' ? 1 : 0), 0, c);
  const set = { version: 11, couriers };
  for (const [key, on] of [['printing', false], ['out_for_delivery', false], ['packed', true], ['tracking', true], ['review_request', true], ['review_reminder', true], ['review_thanks', true], ['admin_new_review', true]]) {
    if (saved?.emails?.[key] === undefined) set[`emails.${key}`] = on;
  }
  await Settings.collection.updateOne({ key: 'store' }, { $set: set });
  // Old reviews: approved or waiting, written on the product page by anyone
  await mongoose.connection.collection('reviews').updateMany({ status: { $exists: false } }, [{ $set: { status: { $cond: ['$isApproved', 'approved', 'pending'] }, verified: false, consent: true } }]);
  console.log('Upgraded the settings to version 11: courier tracking links, status and review emails');
}
