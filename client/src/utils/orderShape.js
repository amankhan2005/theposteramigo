/**
 * Orders from before a field existed may lack it. The API fills them in (server/utils/orderShape.js); this does the
 * same on the page too, so an old or odd order can never blank a page: lists become [], amounts 0, text ''.
 */
const list = (v) => (Array.isArray(v) ? v : []);
const number = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function normalizeOrder(o) {
  if (!o || typeof o !== 'object') return o;
  return {
    ...o,
    items: list(o.items).map((i) => ({
      ...i,
      title: i?.title ?? '',
      price: number(i?.price),
      qty: number(i?.qty) || 1,
      ...(i?.wall && { wall: { ...i.wall, slots: list(i.wall.slots) } }),
      ...(i?.pack && { pack: { ...i.pack, prints: list(i.pack.prints) } }),
    })),
    payments: list(o.payments),
    appliedOffers: list(o.appliedOffers),
    timeline: list(o.timeline),
    subtotal: number(o.subtotal),
    discount: number(o.discount),
    extraDiscount: number(o.extraDiscount),
    shippingFee: number(o.shippingFee),
    total: number(o.total),
    amountPaid: number(o.amountPaid),
    source: o.source ?? 'Website',
    instagramHandle: o.instagramHandle ?? '',
    notes: o.notes ?? '',
    courier: o.courier ?? '',
    trackingId: o.trackingId ?? '',
    trackingUrl: o.trackingUrl ?? '',
    shippingAddress: { name: '', phone: '', email: '', address: '', landmark: '', city: '', state: '', pincode: '', ...(o.shippingAddress || {}) },
    ...(o.balance !== undefined && { balance: { paid: 0, refunded: 0, net: 0, due: 0, overpaid: 0, ...(o.balance || {}) } }),
  };
}

/** An order page's answer ({ order, emails, invoices }) with every list there. */
export const normalizeOrderView = (view) => view && { ...view, order: normalizeOrder(view.order), emails: list(view.emails), invoices: list(view.invoices), files: list(view.files), scheduled: list(view.scheduled) };
