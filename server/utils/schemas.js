import { z } from 'zod';
import { CANCEL_REASONS, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../models/Order.js';
import { EMAIL_TYPES } from '../models/EmailLog.js';
import { REQUEST_STATUSES } from '../models/OrderRequest.js';
import { AUTO_EMAILS } from '../models/Settings.js';
import { CONTENT_TYPES, CREATOR_STATUSES, FOLLOWERS, PLATFORMS } from '../models/CreatorApplication.js';
import { FAQ_TOPICS } from '../models/Faq.js';
import { VIBES } from './analyse.js';
import { SECTION_KEYS } from './homeLayout.js';
import { CAPTION_LETTERS, FILTERS, PACK } from './polaroids.js';
import { profileLink } from './profileLink.js';
import { LINE_SIZES, SIZE_KEYS, WALL, WALL_SIZES } from './sizes.js';

export const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
];

const text = (label, max, min = 1) =>
  z.string({ error: `${label} is required` }).trim().min(min, `${label} is required`).max(max, `${label} is too long`);
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const type = z.enum(['a4', 'split', 'set']);
const rupees = (label) => z.coerce.number({ error: `${label} must be a number` }).int(`${label} must be in whole rupees`);
/** An amount that can be left empty. */
const optionalRupees = (label, min) =>
  z.union([z.null(), z.literal('').transform(() => null), rupees(label).min(min).max(100000)]).default(null);
const perSize = (label, min) => z.object(Object.fromEntries(LINE_SIZES.map((size) => [size, optionalRupees(label, min)])));
const position = z.coerce.number({ error: 'Home page position must be a number' }).int().min(0).max(999).default(0);
const image = z.object({ url: z.string().min(1).max(600), public_id: z.string().min(1).max(300) });
const page = z.coerce.number().int().min(1).max(1000).catch(1);

export const phone = z
  .string({ error: 'Phone number is required' })
  .transform((v) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'));
const email = z.string({ error: 'Email is required' }).trim().toLowerCase().pipe(z.email('Enter a valid email address'));

const address = z.object({
  name: text('Name', 80),
  phone,
  email,
  address: text('Address', 300),
  landmark: z.string().trim().max(120, 'Landmark is too long').optional().default(''),
  city: text('City', 80),
  state: z.enum(STATES, { error: 'Choose your state' }),
  pincode: z.string({ error: 'Pincode is required' }).trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode'),
});

const share = z.number().min(0).max(1);
const crop = z
  .object({
    x: share, y: share, w: share.min(0.01), h: share.min(0.01),
    rotate: z.literal([0, 90, 180, 270]),
    photoW: z.number().int().min(1).max(60000),
    photoH: z.number().int().min(1).max(60000),
  })
  .refine((c) => c.x + c.w <= 1.001 && c.y + c.h <= 1.001, 'Invalid crop');

/** One photo of a polaroid pack. copies is how many times it is printed. */
const print = z.object({
  public_id: z.string().min(1).max(300),
  crop,
  filter: z.enum(FILTERS).default('original'),
  caption: z.string().trim().max(120).regex(CAPTION_LETTERS, 'Captions can use English or Hindi letters').default(''),
  copies: z.number().int().min(1).max(200),
});

/** A wall from the wall builder: which layout or mockup, and what is in each numbered spot. */
const wallSpot = z
  .object({ n: z.number().int().min(1).max(60), productId: objectId.optional(), photo: z.object({ public_id: z.string().min(1).max(300) }).optional(), crop: crop.optional() })
  .refine((s) => Boolean(s.productId) !== Boolean(s.photo), 'Every spot needs one poster or one photo');
const wall = z.object({ source: z.enum(['layout', 'mockup']), id: objectId, slots: z.array(wallSpot).max(60) });

const cartItem = z
  .object({
    productId: objectId.optional(),
    size: z.enum([...LINE_SIZES, PACK], { error: 'Choose one of our poster sizes' }),
    prints: z.array(print).min(1).max(200).optional(),
    wall: wall.optional(),
    isCustom: z.boolean().default(false),
    customImage: z.object({ public_id: z.string().min(1).max(300) }).optional(),
    crop: crop.optional(),
    qty: z.number().int().min(1).max(50, 'The most you can order of one poster is 50'),
  })
  .refine((i) => (i.size === WALL ? i.wall : i.size === PACK ? i.isCustom && i.prints : i.isCustom ? i.customImage : i.productId), 'Invalid cart item');
const items = z.array(cartItem).max(50, 'Your cart has too many different items');

const choose = (list, message) => z.enum(list, { error: message });
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
/** A number of working days that can be left empty: then the site promises nothing. */
const workingDays = z.union([z.null(), z.literal('').transform(() => null), z.coerce.number().int().min(0).max(90)]);
const from = (low, high, message) => [(d) => d[low] === null || d[high] === null || d[low] <= d[high], { message, path: [high] }];
const statusEmail = z.object({ on: z.boolean(), subject: text('Subject', 150), body: text('Email text', 4000) });

// ---------- Orders, money and emails in the admin panel
const instagramHandle = z.string().trim().max(31, 'That username is too long').regex(/^@?[A-Za-z0-9._]*$/, 'Use your Instagram username, like @theposteramigo').transform((v) => v.replace(/^@/, '').toLowerCase());
const amount = (label, max = 10000000) => z.coerce.number({ error: `${label} must be a number` }).min(0, `${label} cannot be below zero`).max(max, `${label} is too large`).transform((n) => Math.round(n * 100) / 100);
const dateInput = (label) => z.coerce.date({ error: `Enter a valid ${label}` }).refine((d) => d.getTime() > Date.UTC(2020, 0, 1) && d.getTime() < Date.now() + 366 * 24 * 3600e3, `Enter a valid ${label}`);
const optionalText = (max) => z.string().trim().max(max).optional().default('');
const listName = z.string().trim().min(1).max(40);
const adminAddress = address.extend({ email: email.or(z.literal('')).optional().default('') });
const adminItem = z
  .object({
    keep: z.number().int().min(0).max(200).optional(), // a line already on the order, by its position
    productId: objectId.optional(),
    size: z.enum([...LINE_SIZES, PACK]).optional(),
    isCustom: z.boolean().default(false),
    customImage: z.object({ public_id: z.string().min(1).max(300) }).optional(),
    crop: crop.optional(),
    extra: z.boolean().default(false), // a line typed in: name, price and quantity
    title: z.string().trim().max(120).optional(),
    price: amount('Price', 1000000).nullable().optional(), // empty = the shop price
    qty: z.coerce.number().int().min(1, 'Quantity must be 1 or more').max(500),
  })
  .refine((i) => i.keep !== undefined || (i.extra ? i.title && i.price != null : i.isCustom ? i.customImage && i.size : i.productId && i.size), 'Every line needs a poster and size, a photo, or a name and price');
const orderMoney = {
  items: z.array(adminItem).min(1, 'Add at least one item').max(100),
  discount: amount('Discount').nullable().default(null), // null = the combo offers
  extraDiscount: amount('Extra discount').default(0),
  shippingFee: amount('Delivery charge').default(0),
};
const orderFields = {
  ...orderMoney,
  customer: adminAddress.extend({ userId: objectId.optional() }),
  source: listName,
  instagramHandle: z.string().trim().max(60).regex(/^@?[\w.]*$/, 'Use the Instagram username, like @theposteramigo').transform((v) => v.replace(/^@/, '')).default(''),
  notes: optionalText(2000),
  paymentMethod: z.enum(PAYMENT_METHODS, { error: 'Choose how they pay' }),
};
const day2 = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
const ids = z.array(objectId).min(1, 'Choose at least one').max(500);
const shipping = { courier: z.string().trim().max(60).optional(), trackingId: z.string().trim().max(100).optional(), trackingUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter the full tracking link, starting with https://' })]).optional() };
const financeEntry = z.object({
  kind: z.enum(['revenue', 'expense']),
  amount: amount('Amount').refine((n) => n > 0, 'Amount must be more than zero'),
  date: dateInput('date'),
  category: listName,
  vendor: optionalText(120),
  method: z.enum(PAYMENT_METHODS).default('upi'),
  description: optionalText(1000),
  attachment: z.object({ public_id: z.string().min(1).max(300), format: z.string().max(10).optional(), resourceType: z.string().max(10).optional(), name: z.string().max(200).optional(), private: z.boolean().optional() }).nullable().optional(),
  monthly: z.boolean().default(false),
});
const period = { from: day2, to: day2 };

export const schemas = {
  id: z.object({ id: objectId }),
  pincode: z.object({ pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode') }),
  slug: z.object({ slug: z.string().max(200) }),
  register: z.object({
    name: text('Name', 80),
    email,
    phone: phone.optional().or(z.literal('').transform(() => undefined)),
    password: z.string({ error: 'Password is required' }).min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters'),
  }),
  changePassword: z.object({
    currentPassword: z.string().max(200).optional(),
    newPassword: z.string({ error: 'Choose a new password' }).min(10, 'Use at least 10 characters').max(72, 'Use at most 72 characters'),
  }),
  google: z.object({ credential: z.string({ error: 'Google sign-in did not work. Please try again.' }).min(20).max(4096) }),
  login: z.object({ email, password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200) }),
  updateMe: z.object({
    name: text('Name', 80).optional(),
    phone: phone.optional(),
    addresses: z.array(address).max(10, 'You can save up to 10 addresses').optional(),
  }),
  productQuery: z.object({
    collection: z.string().max(200).optional(),
    category: z.string().max(200).optional(),
    type: type.optional().catch(undefined),
    vibe: z.enum(VIBES).optional().catch(undefined),
    size: z.enum(SIZE_KEYS).optional().catch(undefined),
    search: z.string().trim().max(80).optional(),
    fresh: z.literal('true').optional().catch(undefined), // published in the last 30 days
    sort: z.enum(['featured', 'newest', 'price_asc', 'price_desc']).catch('featured'),
    bestSeller: z.literal('true').optional().catch(undefined),
    page,
    limit: z.coerce.number().int().min(1).max(48).catch(12),
  }),
  cart: z.object({ items }),
  createOrder: z.object({
    items: items.min(1, 'Your cart is empty'),
    shippingAddress: address,
    paymentMethod: z.enum(['razorpay', 'cod'], { error: 'Choose a payment method' }),
    // Only compared with the server total, so nobody is charged an amount they did not see.
    expectedTotal: z.number().optional(),
  }),
  verifyPayment: z.object({
    razorpay_order_id: z.string().min(1).max(100),
    razorpay_payment_id: z.string().min(1).max(100),
    razorpay_signature: z.string().min(1).max(200),
  }),
  track: z.object({
    orderId: text('Order ID', 30).transform((v) => v.toUpperCase().replace(/^#/, '').replace(/^(?!TPA-)/, 'TPA-')),
    phone,
  }),
  reviewQuery: z.object({
    product: objectId.optional(),
    withImage: z.literal('true').optional().catch(undefined),
    sort: z.enum(['newest', 'photos', 'highest']).catch('newest'),
    page,
    limit: z.coerce.number().int().min(1).max(50).catch(12),
  }),
  token: z.object({ t: z.string().min(20).max(1000) }),
  submitReviews: z.object({
    t: z.string().min(20).max(1000),
    name: text('Name', 60),
    items: z.array(z.object({
      line: z.number().int().min(0).max(200),
      rating: z.number({ error: 'Choose a star rating' }).int().min(1, 'Choose a star rating').max(5),
      comment: z.string().trim().max(500, 'Keep it under 500 characters').default(''),
      photos: z.array(z.string().min(1).max(300)).max(3, 'Add up to 3 photos').default([]),
    })).min(1, 'Rate at least one poster').max(50),
    overall: z.number().int().min(1).max(5).optional(),
    delivery: z.number().int().min(1).max(5).optional(),
    comment: z.string().trim().max(500, 'Keep it under 500 characters').default(''),
    consent: z.boolean().default(false),
  }),
  orderNumberParams: z.object({ orderNumber: z.string().trim().max(30) }),

  creator: z.object({
    name: text('Full name', 80),
    email,
    phone,
    city: text('City', 80),
    platform: choose(PLATFORMS, 'Choose your main platform'),
    profile: text('Profile link', 300),
    followers: choose(FOLLOWERS, 'Choose a range'),
    others: z.array(z.object({ platform: choose(PLATFORMS, 'Choose a platform'), profile: text('Link', 300), followers: choose(FOLLOWERS, 'Choose a range') })).max(6, 'Add up to 6 other platforms').default([]),
    averageViews: z.string().trim().max(40, 'Keep this short').default(''),
    contentTypes: z.array(z.enum(CONTENT_TYPES)).min(1, 'Choose at least one').transform((t) => [...new Set(t)]),
    idea: z.string().trim().max(500, 'Use up to 500 characters').default(''),
    agree: z.literal(true, { error: 'Please tick this box to apply' }),
    website: z.string().max(300).default(''), // the trap for robots
    sourcePage: z.string().trim().max(200).default(''),
  }).transform((a, ctx) => {
    const link = (platform, value, path) => {
      const { url, problem } = profileLink(platform, value);
      if (problem) ctx.addIssue({ code: 'custom', path, message: problem });
      return url;
    };
    return { ...a, profile: link(a.platform, a.profile, ['profile']), others: a.others.map((o, i) => ({ ...o, profile: link(o.platform, o.profile, ['others', i, 'profile']) })) };
  }),

  creatorQuery: z.object({
    search: z.string().trim().max(80).optional(),
    status: z.enum(CREATOR_STATUSES).optional().catch(undefined),
    platform: z.enum(PLATFORMS).optional().catch(undefined),
    followers: z.enum(FOLLOWERS).optional().catch(undefined),
    from: day, to: day,
    page,
    limit: z.coerce.number().int().min(1).max(100).catch(25),
  }),
  creatorStatus: z.object({ status: z.enum(CREATOR_STATUSES) }),
  creatorNote: z.object({ text: text('Note', 1000) }),
  adminFaq: z.object({
    topic: z.enum(FAQ_TOPICS.map((t) => t.key), { error: 'Choose a topic' }),
    question: text('Question', 160),
    answer: text('Answer', 2000),
    showOnHome: z.boolean().default(true),
  }),
  adminFaqOrder: z.object({ topic: z.enum(FAQ_TOPICS.map((t) => t.key)), ids: z.array(objectId).min(1).max(200) }),
  adminSample: z.object({ alt: z.string().trim().max(120).optional(), isHidden: z.boolean().optional(), framed: z.boolean().optional() }),
  packLine: z.object({ id: objectId, line: z.coerce.number().int().min(0).max(99) }),
  adminHomeRows: z.object({ rows: z.array(z.object({ kind: z.enum(['collection', 'category']), id: objectId, visible: z.boolean() })).max(300) }),
  adminHomeLayout: z.object({ sections: z.array(z.object({ key: z.enum(SECTION_KEYS), visible: z.boolean() })).max(50) }),

  adminProduct: z.object({
    title: text('Title', 120),
    description: z.string().trim().max(3000).default(''),
    category: objectId,
    categories: z.array(objectId).max(6, 'Choose up to 6 extra categories').default([]),
    type,
    price: rupees('Price').min(1).max(100000).nullable().default(null),
    // Empty = use the one from Settings, 0 = never on sale
    compareAt: perSize('Compare-at price', 0).optional(),
    images: z.array(image).min(1, 'Add at least one image').max(24, 'Add up to 24 images'),
    setSize: z.enum(['a5', 'a4', 'a3', '13x19']).optional(),
    tags: z.array(z.string().trim().toLowerCase().max(40)).max(20).default([]).transform((t) => [...new Set(t.filter(Boolean))]),
    counterpart: objectId.nullable().default(null),
    isBestSeller: z.boolean().default(false),
    featured: z.boolean().default(false),
    isActive: z.boolean().default(true),
    stockStatus: z.enum(['in_stock', 'out_of_stock']).default('in_stock'),
  })
    // Single sheets always cost the price of their size
    .refine((p) => p.type === 'set' || p.images.length <= 8, { message: 'Add up to 8 images', path: ['images'] })
    .transform((p) => ({ ...p, price: p.type === 'a4' ? null : p.price, setSize: p.type === 'set' ? p.setSize || 'a4' : undefined, categories: p.categories.filter((c) => c !== p.category) })),
  adminCollection: z.object({
    name: text('Name', 40),
    description: z.string().trim().max(120, 'Keep the description to one line').default(''),
    showInNav: z.boolean().default(true),
    featuredOnHome: z.boolean().default(false),
    homeOrder: position,
    spotlight: z.boolean().default(false),
    coverImage: image.nullable().optional(),
  }),
  adminCategory: z.object({
    name: text('Name', 40),
    collectionId: z.string({ error: 'Choose a collection' }).regex(/^[a-f\d]{24}$/i, 'Choose a collection'),
    featuredOnHome: z.boolean().default(false),
    homeOrder: position,
    coverImage: image.nullable().optional(),
  }),
  adminOrderOf: z.object({ ids: z.array(objectId).min(1).max(200) }),
  adminCategoryOrder: z.object({ collectionId: objectId, ids: z.array(objectId).min(1).max(200) }),
  adminMerge: z.object({ into: z.string({ error: 'Choose where to merge it into' }).regex(/^[a-f\d]{24}$/i, 'Choose where to merge it into') }),
  adminIds: z.object({ ids: z.array(objectId).min(1).max(1000) }),
  adminImport: z.object({ title: text('Title', 120), category: objectId, categories: z.array(objectId).max(6).default([]), featured: z.boolean().default(false) }),
  adminListQuery: z.object({
    search: z.string().trim().max(80).optional(),
    status: z.string().max(20).optional(),
    page,
    limit: z.coerce.number().int().min(1).max(100).catch(20),
  }),
  adminOrder: z.object({
    orderStatus: z.enum(ORDER_STATUSES).optional(),
    trackingId: z.string().trim().max(100).optional(),
    paymentStatus: z.enum(['pending', 'paid', 'refunded']).optional(),
  }),
  adminSettings: z.object({
    prices: z.object({
      pocket: rupees('Pocket price').min(1),
      a5: rupees('A5 price').min(1),
      a4: rupees('A4 price').min(1),
      a3: rupees('A3 price').min(1),
      '13x19': rupees('13 × 19 price').min(1),
      split: rupees('Split price, 3 × A4').min(1),
      'split-a3': optionalRupees('Split price, 3 × A3', 1),
      'split-13x19': optionalRupees('Split price, 3 × 13 × 19', 1),
      customSplit: rupees('Custom split price').min(1),
    }),
    compareAt: perSize('Compare-at price', 1).optional(),
    paper: z.string().trim().max(120, 'Paper is too long').default(''),
    offers: z
      .array(
        z.object({
          kind: z.enum(['single', 'split']).default('single'),
          label: z.string().trim().max(60).default(''),
          buy: z.coerce.number().int().min(1).max(100),
          free: z.coerce.number().int().min(1).max(100),
          bestValue: z.boolean().default(false),
          isActive: z.boolean().default(true),
        })
      )
      .max(20),
    minOrder: rupees('Minimum order').min(0).max(100000),
    polaroidsEnabled: z.boolean().optional(),
    pocket: z.object({ name: text('Pocket name', 30), active: z.boolean(), inCombo: z.boolean() }).optional(),
    wallCollectionDiscount: z.coerce.number().int().min(0, 'The wall discount cannot be below 0').max(90, 'The wall discount can be 90 % at most').optional(),
    websiteOrdersEnabled: z.boolean().optional(),
    business: z.object({
      name: text('Business name', 80),
      address: z.string().trim().max(400).default(''),
      state: z.union([z.literal(''), z.enum(STATES)]).default(''),
      phone: z.string().trim().max(30).default(''),
      email: email.or(z.literal('')).default(''),
      gstin: z.union([z.literal(''), z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN')]).default(''),
      gstRate: z.coerce.number().min(0).max(28).default(12),
      hsn: z.string().trim().max(10).default('4911'),
    }).optional(),
    emails: z.object(Object.fromEntries(AUTO_EMAILS.map(([key]) => [key, z.boolean().default(true)]))).optional(),
    orderEmails: z.object({
      nextSteps: z.string().trim().max(600).default(''),
      careTips: z.string().trim().max(1000).default(''),
      reviewUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter the full link, starting with https://' })]).default(''),
    }).optional(),
    orderSources: z.array(listName).min(1).max(20).optional(),
    revenueSources: z.array(listName).min(1).max(20).optional(),
    expenseCategories: z.array(listName).min(1).max(30).optional(),
    couriers: z.array(z.object({ name: text('Courier name', 40), trackingUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter the full tracking link, starting with https://' })]).default('') })).max(20).optional(),
    reviews: z.object({
      requestDays: z.coerce.number().int().min(0).max(60),
      reminderDays: z.coerce.number().int().min(0).max(60),
      reward: z.boolean(),
      rewardCode: z.string().trim().toUpperCase().max(30).regex(/^[A-Z0-9_-]*$/, 'Use letters, numbers and dashes only').default(''),
      rewardPercent: z.coerce.number().int().min(1).max(90),
    }).refine((r) => !r.reward || r.rewardCode, { message: 'Enter the discount code', path: ['rewardCode'] }).optional(),
    announcementText: z.string().trim().max(160),
    contactEmail: email,
    replyTime: z.string().trim().max(80, 'Reply time is too long').default(''),
    delivery: z.object({ dispatchMin: workingDays, dispatchMax: workingDays, travelMin: workingDays, travelMax: workingDays, customExtra: workingDays })
      .refine(...from('dispatchMin', 'dispatchMax', 'Dispatch: the second number must be the larger one'))
      .refine(...from('travelMin', 'travelMax', 'Delivery: the second number must be the larger one')),
    polaroids: z.object({
      packSize: z.coerce.number().int().min(1, 'Pack size must be 1 or more').max(200),
      price: rupees('Pack price').min(1),
      widthIn: z.coerce.number().min(1, 'Polaroid width must be 1 inch or more').max(7.8, 'The polaroid does not fit on an A4 sheet'),
      heightIn: z.coerce.number().min(1, 'Polaroid height must be 1 inch or more').max(11.2, 'The polaroid does not fit on an A4 sheet'),
      ratio: z.coerce.number().min(0.5, 'Choose a shape for the photo').max(2, 'Choose a shape for the photo'),
      captions: z.boolean(),
      captionMax: z.coerce.number().int().min(1).max(60, 'Captions can have up to 60 characters'),
    }),
    collab: z.object({
      perks: z.array(z.object({ title: text('Title', 60), text: z.string().trim().max(160).default('') })).min(1, 'Keep at least one').max(4, 'Show up to 4'),
      replyDays: z.coerce.number().int().min(1, 'Reply time must be 1 day or more').max(60),
      alertEmail: email.or(z.literal('')).default(''),
      approved: statusEmail,
      rejected: statusEmail,
    }),
  }),
  adminReview: z.object({
    status: z.enum(['pending', 'approved', 'hidden']).optional(),
    featured: z.boolean().optional(),
    onHomeWall: z.boolean().optional(),
    reply: z.string().trim().max(500, 'Keep the reply under 500 characters').optional(),
  }),
  adminReviewQuery: z.object({
    status: z.enum(['all', 'pending', 'approved', 'hidden']).catch('pending'),
    rating: z.coerce.number().int().min(1).max(5).optional().catch(undefined),
    photos: z.enum(['true']).optional().catch(undefined),
    search: z.string().trim().max(80).optional(),
    page,
    limit: z.coerce.number().int().min(1).max(100).catch(30),
  }),
  scheduledQuery: z.object({ status: z.enum(['scheduled', 'done', 'all']).catch('scheduled') }),
  adminOrderQuery: z.object({
    search: z.string().trim().max(80).optional(),
    status: z.enum([...ORDER_STATUSES, 'abandoned', 'open', 'to_ship']).optional().catch(undefined),
    payment: z.enum(PAYMENT_STATUSES).optional().catch(undefined),
    method: z.enum(PAYMENT_METHODS).optional().catch(undefined),
    source: z.string().trim().max(40).optional(),
    ...period,
    sort: z.enum(['newest', 'oldest', 'total_desc', 'total_asc', 'due_desc']).catch('newest'),
    page,
    limit: z.coerce.number().int().min(1).max(100).catch(25),
  }),
  adminOrderPrice: z.object(orderMoney).extend({ orderId: objectId.optional() }),
  adminNewOrder: z.object({
    ...orderFields,
    payment: z.object({ status: z.enum(['unpaid', 'partial', 'paid']), amount: amount('Amount paid').optional(), date: dateInput('payment date').optional(), reference: optionalText(100) }).default({ status: 'unpaid' }),
    sendEmail: z.boolean().default(true),
  }),
  adminEditOrder: z.object(orderFields),
  adminOrderStatus: z.object({ status: z.enum(ORDER_STATUSES), ...shipping, later: z.boolean().default(false), sendEmail: z.boolean().default(false), reason: z.enum(CANCEL_REASONS).optional(), note: optionalText(300) }),
  adminCancel: z.object({
    reason: z.enum(CANCEL_REASONS, { error: 'Choose a reason' }),
    note: optionalText(300),
    sendEmail: z.boolean().default(true),
    refund: z.object({ amount: amount('Refund').refine((n) => n > 0, 'Refund must be more than zero'), method: z.enum(PAYMENT_METHODS, { error: 'Choose how it was refunded' }), reference: optionalText(100), date: dateInput('refund date').optional() }).optional(),
  }),
  adminOrderShipping: z.object({ ...shipping, sendEmail: z.boolean().default(true) }),
  adminOrderNotes: z.object({ notes: optionalText(2000) }),
  adminBulkStatus: z.object({ ids, status: z.enum(ORDER_STATUSES), courier: z.string().trim().max(60).optional(), later: z.boolean().default(false), sendEmail: z.boolean().default(false), reason: z.enum(CANCEL_REASONS).optional(), note: optionalText(300) }),
  adminBulkIds: z.object({ ids: z.union([ids, z.string().transform((v) => v.split(',')).pipe(ids)]), format: z.enum(['4x6', 'a4']).catch('4x6'), slip: z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]).catch(false) }),
  adminPayment: z.object({ kind: z.enum(['payment', 'refund']).default('payment'), amount: amount('Amount').refine((n) => n > 0, 'Amount must be more than zero'), date: dateInput('date'), method: z.enum(PAYMENT_METHODS), reference: optionalText(100), note: optionalText(300), sendEmail: z.boolean().default(true) }),
  paymentParams: z.object({ id: objectId, paymentId: objectId }),
  emailParams: z.object({ id: objectId, type: z.enum(EMAIL_TYPES) }),
  orderRequest: z.object({
    channel: z.enum(['instagram', 'whatsapp']),
    items: items.min(1, 'Your cart is empty'),
    customer: z.object({
      name: text('Name', 80),
      phone,
      instagramHandle: instagramHandle.default(''),
      city: z.string().trim().max(80, 'City is too long').default(''),
      pincode: z.union([z.literal(''), z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode')]).default(''),
    }),
    note: optionalText(500),
    expectedTotal: z.number().optional(),
  }).refine((r) => r.channel !== 'instagram' || r.customer.instagramHandle, { path: ['customer', 'instagramHandle'], message: 'Enter your Instagram username' }),
  adminRequestQuery: z.object({
    status: z.enum(REQUEST_STATUSES).optional().catch(undefined),
    search: z.string().trim().max(80).optional(),
    page,
    limit: z.coerce.number().int().min(1).max(100).catch(25),
  }),
  adminRequestEdit: z.object({
    customer: z.object({
      name: text('Name', 80),
      phone,
      instagramHandle: instagramHandle.default(''),
      email: email.or(z.literal('')).default(''),
      city: z.string().trim().max(80).default(''),
      pincode: z.union([z.literal(''), z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode')]).default(''),
    }),
    note: optionalText(500),
  }),
  adminRequestConfirm: z.object({
    shippingAddress: address.extend({ email: email.or(z.literal('')).default('') }),
    paymentMethod: z.enum(PAYMENT_METHODS, { error: 'Choose how they pay' }),
    payment: z.object({ status: z.enum(['unpaid', 'partial', 'paid']), amount: amount('Amount paid').optional(), date: dateInput('payment date').optional(), reference: optionalText(100) }).default({ status: 'unpaid' }),
    sendEmail: z.boolean().default(true),
    notes: optionalText(2000),
  }),
  adminRequestReject: z.object({ message: optionalText(1000) }),
  adminDownloadLink: z.object({ ids }),
  fileParams: z.object({ id: objectId, key: z.string().regex(/^[\w-]{1,60}$/, 'Invalid file') }),
  downloadQuery: z.object({ t: z.string().min(10).max(8000) }),
  adminTestEmails: z.object({ types: z.array(z.enum(EMAIL_TYPES)).max(30).optional() }),
  testEmailParams: z.object({ type: z.enum(EMAIL_TYPES) }),
  adminSendEmail: z.object({ type: z.enum(EMAIL_TYPES), to: email.optional().or(z.literal('').transform(() => undefined)), subject: z.string().trim().max(150).optional(), message: z.string().trim().max(5000).optional() })
    .refine((m) => m.type !== 'custom' || (m.subject && m.message), { message: 'Write a subject and a message', path: ['message'] }),
  emailPreviewQuery: z.object({ subject: z.string().max(150).optional(), message: z.string().max(5000).optional(), status: z.enum(ORDER_STATUSES).optional().catch(undefined), courier: z.string().max(60).optional(), trackingId: z.string().max(100).optional(), trackingUrl: z.string().max(600).optional() }),
  adminEmailQuery: z.object({ status: z.enum(['problem', 'failed', 'retrying', 'sent', 'delivered', 'bounced', 'complained', 'skipped']).optional().catch(undefined), page, limit: z.coerce.number().int().min(1).max(100).catch(30) }),
  invoiceQuery: z.object({ version: z.coerce.number().int().min(1).max(1000).optional().catch(undefined) }),
  myInvoice: z.object({ orderNumber: z.string().regex(/^TPA-[A-Z0-9]{4,12}$/, 'Invalid order ID') }),
  searchQuery: z.object({ search: z.string().trim().max(80).default('') }),
  financeEntry,
  financeQuery: z.object({ kind: z.enum(['revenue', 'expense']).optional().catch(undefined), search: z.string().trim().max(80).optional(), category: z.string().trim().max(40).optional(), ...period, page, limit: z.coerce.number().int().min(1).max(100).catch(30) }),
  financeReport: z.object(period),
  financeExport: z.object({ type: z.enum(['revenue', 'expenses', 'orders']), format: z.enum(['csv', 'xlsx']).catch('csv'), ...period }),
  auditQuery: z.object({ entity: z.enum(['order', 'finance', 'email', 'settings']).optional().catch(undefined), page, limit: z.coerce.number().int().min(1).max(100).catch(50) }),
  adminLists: z.object({
    orderSources: z.array(listName).min(1).max(20),
    revenueSources: z.array(listName).min(1).max(20),
    expenseCategories: z.array(listName).min(1).max(30),
    couriers: z.array(z.object({ name: text('Courier name', 40), trackingUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter the full tracking link, starting with https://' })]).default('') })).max(20),
  }),
  cartSync: z.object({ items: z.array(cartItem).max(50) }),
  // Build your wall, room mockups, reels and sets
  adminMockup: z.object({
    name: text('Name', 60),
    kind: z.enum(['single', 'collection', 'pocket']),
    image: z.object({ url: z.string().min(1).max(600), public_id: z.string().max(300).default(''), width: z.number().int().min(1).max(20000), height: z.number().int().min(1).max(20000) }),
    slots: z.array(z.object({ n: z.number().int().min(1).max(60), x: z.number().min(0).max(100), y: z.number().min(0).max(100), w: z.number().min(0.5).max(100), h: z.number().min(0.5).max(100), size: z.enum(WALL_SIZES).default('a4') })).max(60),
    isActive: z.boolean().default(true),
  }).refine((m) => m.kind !== 'collection' || m.slots.length >= 2, { message: 'A collection needs at least 2 spots', path: ['slots'] })
    .refine((m) => m.kind === 'collection' || m.slots.length === 1, { message: 'Mark exactly one spot', path: ['slots'] }),
  adminWallLayout: z.object({
    name: text('Name', 60),
    room: z.string().trim().max(30).default('desk'),
    slots: z.array(z.object({ n: z.number().int().min(1).max(60), x: z.number().min(-200).max(200), y: z.number().min(-200).max(200), size: z.enum(WALL_SIZES) })).min(2, 'A wall needs at least 2 spots').max(60),
    isActive: z.boolean().default(true),
  }),
  adminReel: z.object({
    video: z.object({ public_id: z.string().min(1).max(300), url: z.string().max(600).optional(), duration: z.number().min(0).max(3600).optional(), width: z.number().int().optional(), height: z.number().int().optional(), bytes: z.number().int().optional() }),
    firstName: z.string().trim().max(40).default(''),
    city: z.string().trim().max(40).default(''),
    instagram: z.string().trim().max(40).transform((v) => v.replace(/^@/, '')).default(''),
    products: z.array(objectId).max(6).default([]),
    permission: z.boolean().default(false),
    isActive: z.boolean().default(false),
  }).refine((r) => !r.isActive || r.permission, { message: 'Tick the permission box before you show this reel', path: ['permission'] }),
  adminSet: z.object({ price: optionalRupees('Set price', 1), setSize: z.enum(['a5', 'a4', 'a3', '13x19']) }),
  adminPocketSheets: z.object({ ids: z.string().optional().transform((v) => (v ? v.split(',') : [])).pipe(z.array(objectId).max(500)), download: z.string().optional().transform(Boolean) }),
  adminPage: z.object({ title: text('Title', 120), body: z.string().max(30000) }),
};
