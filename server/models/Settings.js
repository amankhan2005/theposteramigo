import mongoose from 'mongoose';
import { LINE_SIZES } from '../utils/sizes.js';

/** Raised when stored settings need a one-off change. See utils/upgrade.js. */
export const SETTINGS_VERSION = 8;

const days = (value) => ({ type: Number, default: value, min: 0 });
const email = (subject, body) => ({ on: { type: Boolean, default: false }, subject: { type: String, default: subject }, body: { type: String, default: body } });

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'store', unique: true },
    version: { type: Number, default: SETTINGS_VERSION },
    // One price per size, the same for posters from the shop and for customers' own photos.
    prices: {
      pocket: { type: Number, default: 39 },
      a5: { type: Number, default: 69 },
      a4: { type: Number, default: 79 },
      a3: { type: Number, default: 99 },
      '13x19': { type: Number, default: 119 },
      split: { type: Number, default: 249 }, // 3 × A4
      'split-a3': { type: Number, default: null }, // no price = not sold
      'split-13x19': { type: Number, default: null },
      customSplit: { type: Number, default: 329 },
    },
    // Pocket posters (A6). Sold for every single poster and every customer photo, never as a split set or a wall spot.
    pocket: {
      name: { type: String, default: 'Pocket' },
      active: { type: Boolean, default: true },
      inCombo: { type: Boolean, default: false }, // count towards the combo offers of single posters
      launchedAt: { type: Date, default: () => new Date() }, // the "New" badge shows for 30 days after this
    },
    // A wall from the wall builder costs all its spots together, less this share. Rounded to the nearest rupee.
    wallCollectionDiscount: { type: Number, default: 20, min: 0, max: 90 },
    // The old, higher price shown struck through. Empty = not on sale. A product can have its own.
    compareAt: Object.fromEntries(LINE_SIZES.map((size) => [size, { type: Number, default: null }])),
    // In the order they are shown. kind says what they count: single posters or split sets.
    offers: {
      type: [
        {
          _id: false,
          kind: { type: String, enum: ['single', 'split'], default: 'single' },
          label: String,
          buy: { type: Number, required: true, min: 1 },
          free: { type: Number, required: true, min: 1 },
          bestValue: { type: Boolean, default: false },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [
        { kind: 'single', label: 'Buy 2 Get 1 Free', buy: 2, free: 1 },
        { kind: 'single', label: 'Buy 5 Get 3 Free', buy: 5, free: 3 },
        { kind: 'single', label: 'Buy 10 Get 7 Free', buy: 10, free: 7, bestValue: true },
      ],
    },
    // Measured on the amount to pay after bundle offers. Delivery is always free.
    minOrder: { type: Number, default: 249, min: 0 },
    paper: { type: String, default: '' }, // shown on the product page when filled in
    announcementText: { type: String, default: 'Free delivery across India · Minimum order {{minimum order}}' },
    contactEmail: { type: String, default: 'hello@theposteramigo.shop' },
    replyTime: { type: String, default: 'Monday to Saturday, 10 am to 7 pm' }, // shown next to the contact buttons
    // Working days. Empty = not promised anywhere on the site
    delivery: {
      dispatchMin: days(2), dispatchMax: days(4),
      travelMin: days(4), travelMax: days(8),
      customExtra: days(1), // we check every customer photo before printing
    },
    // Packs of the customer's own photos. Orders already placed keep the size they were ordered in.
    polaroids: {
      packSize: { type: Number, default: 40, min: 1 },
      price: { type: Number, default: 189, min: 1 },
      widthIn: { type: Number, default: 3.5 },
      heightIn: { type: Number, default: 4.2 },
      ratio: { type: Number, default: 1 }, // of the photo: width divided by height
      captions: { type: Boolean, default: true },
      captionMax: { type: Number, default: 25 },
    },
    // Switches. Everything stays in the database while a switch is off, so it can come back as it was.
    polaroidsEnabled: { type: Boolean, default: false }, // custom polaroid packs: pages, menus, questions and orders
    websiteOrdersEnabled: { type: Boolean, default: false }, // false = customers send their cart on Instagram instead of checking out
    homeSections: [{ _id: false, key: String, visible: Boolean }],
    // On invoices, labels and order emails. GSTIN empty = no tax lines on invoices.
    business: {
      name: { type: String, default: 'The Poster Amigo' },
      address: { type: String, default: '' }, // several lines
      state: { type: String, default: '' }, // for CGST + SGST or IGST
      phone: { type: String, default: '' },
      email: { type: String, default: '' }, // empty = the contact email
      gstin: { type: String, default: '' },
      gstRate: { type: Number, default: 12, min: 0, max: 28 }, // prices include it
      hsn: { type: String, default: '4911' },
    },
    // Lists the admin can change. Order sources, where other revenue comes from, expense categories, couriers.
    orderSources: { type: [String], default: ['Instagram', 'WhatsApp', 'Website', 'Offline/Event', 'Other'] },
    revenueSources: { type: [String], default: ['Instagram', 'WhatsApp', 'Offline/Event', 'Wholesale', 'Collab/Sponsorship', 'Other'] },
    expenseCategories: {
      type: [String],
      default: ['Printing & paper', 'Ink', 'Packaging', 'Courier/Shipping', 'Ads & marketing', 'Software & hosting', 'Equipment', 'Creator collabs', 'Other'],
    },
    couriers: { type: [String], default: ['Delhivery', 'DTDC', 'India Post', 'Blue Dart', 'Shiprocket', 'Hand delivery'] },
    // Text in the order emails
    orderEmails: {
      nextSteps: { type: String, default: 'We check every order and print it on our own paper. When it ships, we email you the courier and tracking link.' },
      careTips: { type: String, default: 'Keep your posters out of direct sunlight so the colours stay bright.\nUse removable mounting strips or a frame, not tape on the print.\nWipe them with a dry, soft cloth.' },
      reviewUrl: { type: String, default: '' }, // empty = the shop's home page
    }, // empty = the order in utils/homeLayout.js
    collab: {
      perks: {
        type: [{ _id: false, title: String, text: String }],
        default: [
          { title: 'Posters for your setup', text: 'Pick designs that suit your room and your content.' },
          { title: 'Your own discount code for followers', text: 'Share it in your posts, reels and bio.' },
          { title: 'Get featured on our Instagram', text: 'We share your setup with our followers.' },
          { title: 'Early access to new drops', text: 'See new designs before they reach the shop.' },
        ],
      },
      replyDays: { type: Number, default: 7, min: 1 }, // working days
      alertEmail: { type: String, default: '' }, // who hears about a new application. Empty = the contact email
      approved: email('You are in, {{first name}}', 'Hi {{first name}},\n\nGood news: we would love to work with you. We will message you on WhatsApp or email with the next steps.\n\nThe Poster Amigo'),
      rejected: email('About your collab application', 'Hi {{first name}},\n\nThank you for applying and for the time you put into it. We cannot take this one forward right now.\n\nYou are welcome to apply again later.\n\nThe Poster Amigo'),
    },
  },
  { timestamps: true }
);

settingsSchema.statics.get = async function get() {
  return (
    (await this.findOne({ key: 'store' })) ||
    this.findOneAndUpdate({ key: 'store' }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
  );
};

export default mongoose.model('Settings', settingsSchema);
