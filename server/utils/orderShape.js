/**
 * Orders made before a field existed do not have it, and .lean() does not fill in the schema's defaults, so an old
 * order can come back without payments, timeline and so on. Every order the admin and customer APIs send goes
 * through normalizeOrder first: lists default to [], amounts to 0 and text to ''. It never changes the database;
 * "npm run migrate-orders" fills the same fields in there.
 */
const LISTS = ['items', 'payments', 'appliedOffers', 'timeline'];
const NUMBERS = ['subtotal', 'discount', 'extraDiscount', 'shippingFee', 'total', 'amountPaid'];
const TEXTS = ['source', 'instagramHandle', 'notes', 'courier', 'trackingId', 'trackingUrl'];
const ADDRESS = ['name', 'phone', 'email', 'address', 'landmark', 'city', 'state', 'pincode'];

export const ORDER_DEFAULTS = {
  ...Object.fromEntries(LISTS.map((k) => [k, []])),
  ...Object.fromEntries(NUMBERS.map((k) => [k, 0])),
  ...Object.fromEntries(TEXTS.map((k) => [k, ''])),
  source: 'Website',
  paymentStatus: 'unpaid',
  orderStatus: 'new',
  discountSetByHand: false,
};

const list = (v) => (Array.isArray(v) ? v : []);
const number = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function normalizeItem(i) {
  if (!i || typeof i !== 'object') return { title: '', price: 0, qty: 1 };
  const item = { ...i, title: i.title ?? '', price: number(i.price), qty: number(i.qty) || 1 };
  if (i.wall) item.wall = { ...i.wall, slots: list(i.wall.slots) };
  if (i.pack) item.pack = { ...i.pack, prints: list(i.pack.prints) };
  return item;
}

/** A plain copy of the order (a Mongoose document or a lean object) with every field the pages read. */
export function normalizeOrder(doc) {
  if (!doc) return doc;
  const o = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  for (const [k, v] of Object.entries(ORDER_DEFAULTS)) {
    if (Array.isArray(v)) o[k] = list(o[k]);
    else if (typeof v === 'number') o[k] = number(o[k]);
    else if (o[k] === undefined || o[k] === null) o[k] = v;
  }
  o.items = o.items.map(normalizeItem);
  o.shippingAddress = { ...Object.fromEntries(ADDRESS.map((k) => [k, ''])), ...(o.shippingAddress || {}) };
  return o;
}
