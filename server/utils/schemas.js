import { z } from 'zod';
import { ORDER_STATUSES } from '../models/Order.js';
import { CONTENT_TYPES, CREATOR_STATUSES, FOLLOWERS, PLATFORMS } from '../models/CreatorApplication.js';
import { FAQ_TOPICS } from '../models/Faq.js';
import { VIBES } from './analyse.js';
import { SECTION_KEYS } from './homeLayout.js';
import { CAPTION_LETTERS, FILTERS, PACK } from './polaroids.js';
import { profileLink } from './profileLink.js';
import { LINE_SIZES, SIZE_KEYS } from './sizes.js';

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
const type = z.enum(['a4', 'split']);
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

const cartItem = z
  .object({
    productId: objectId.optional(),
    size: z.enum([...LINE_SIZES, PACK], { error: 'Choose one of our poster sizes' }),
    prints: z.array(print).min(1).max(200).optional(),
    isCustom: z.boolean().default(false),
    customImage: z.object({ public_id: z.string().min(1).max(300) }).optional(),
    crop: crop.optional(),
    qty: z.number().int().min(1).max(50, 'The most you can order of one poster is 50'),
  })
  .refine((i) => (i.size === PACK ? i.isCustom && i.prints : i.isCustom ? i.customImage : i.productId), 'Invalid cart item');
const items = z.array(cartItem).max(50, 'Your cart has too many different items');

const choose = (list, message) => z.enum(list, { error: message });
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
/** A number of working days that can be left empty: then the site promises nothing. */
const workingDays = z.union([z.null(), z.literal('').transform(() => null), z.coerce.number().int().min(0).max(90)]);
const from = (low, high, message) => [(d) => d[low] === null || d[high] === null || d[low] <= d[high], { message, path: [high] }];
const statusEmail = z.object({ on: z.boolean(), subject: text('Subject', 150), body: text('Email text', 4000) });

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
    limit: z.coerce.number().int().min(1).max(50).catch(12),
  }),
  createReview: z.object({
    product: objectId,
    name: text('Name', 60),
    rating: z.coerce.number().int().min(1, 'Choose a star rating').max(5),
    comment: text('Review', 1000),
    image: z.object({ public_id: z.string().min(1).max(300) }).optional(),
  }),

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
    images: z.array(image).min(1, 'Add at least one image').max(8, 'Add up to 8 images'),
    tags: z.array(z.string().trim().toLowerCase().max(40)).max(20).default([]).transform((t) => [...new Set(t.filter(Boolean))]),
    counterpart: objectId.nullable().default(null),
    isBestSeller: z.boolean().default(false),
    featured: z.boolean().default(false),
    isActive: z.boolean().default(true),
    stockStatus: z.enum(['in_stock', 'out_of_stock']).default('in_stock'),
  })
    // Single sheets always cost the price of their size
    .transform((p) => ({ ...p, price: p.type === 'split' ? p.price : null, categories: p.categories.filter((c) => c !== p.category) })),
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
    websiteOrdersEnabled: z.boolean().optional(),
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
  adminReview: z.object({ isApproved: z.boolean() }),
  adminPage: z.object({ title: text('Title', 120), body: z.string().max(30000) }),
};
