import Order, { CLOSED_STATUSES, CONFIRMED } from '../models/Order.js';
import OrderRequest from '../models/OrderRequest.js';
import Review from '../models/Review.js';
import Upload from '../models/Upload.js';
import { deleteImage } from './storage.js';

const DAY = 24 * 3600 * 1000;
/** Days that customers' own photos are kept. The privacy policy and the FAQ show these numbers. */
export const KEEP_PHOTOS = { unordered: 7, finished: 60 };

const photosIn = (order) => order.items.flatMap((i) => [i.customImage?.public_id, ...(i.pack?.prints || []).map((p) => p.photo?.public_id), ...(i.wall?.slots || []).map((s) => s.customImage?.public_id)]).filter(Boolean);
const WITH_PHOTOS = { $or: [{ 'items.isCustom': true }, { 'items.wall.slots.isCustom': true }] };

/**
 * Deletes photos that were uploaded but never ordered, and the photos of orders that were delivered or cancelled long ago.
 * A photo that any other order still needs is kept.
 */
export async function cleanPhotos(now = Date.now()) {
  const ago = (days) => new Date(now - days * DAY);
  const orders = await Order.find({ ...WITH_PHOTOS, photosRemovedAt: null })
    .select('items.customImage items.pack.prints.photo items.wall.slots.customImage orderStatus paymentMethod paymentStatus source closedAt updatedAt createdAt')
    .lean();
  const confirmed = new Set((await Order.find({ $and: [WITH_PHOTOS, CONFIRMED] }).distinct('_id')).map(String));
  const isOpen = (o) => {
    if (!confirmed.has(String(o._id))) return o.createdAt > ago(KEEP_PHOTOS.unordered); // an online payment that was never finished
    return !CLOSED_STATUSES.includes(o.orderStatus) || (o.closedAt || o.updatedAt) > ago(KEEP_PHOTOS.finished);
  };
  // Order requests still waiting for the admin keep their photos too
  const requests = await OrderRequest.find({ status: 'request' }).select('items').lean();
  const needed = new Set([...orders.filter(isOpen), ...requests].flatMap(photosIn));

  let removed = 0;
  const old = Upload.find({ kind: { $in: ['custom', 'polaroid'] }, createdAt: { $lt: ago(KEEP_PHOTOS.unordered) } }).lean().cursor();
  for await (const photo of old) {
    if (needed.has(photo.public_id) || !(await deleteImage(photo.public_id, { isPrivate: photo.private }))) continue;
    await Upload.deleteOne({ _id: photo._id });
    removed++;
  }
  // Wall photos added on the review page but never sent with a review
  const kept = new Set((await Review.distinct('photos.public_id')).filter(Boolean));
  const unsent = Upload.find({ kind: 'review', private: true, createdAt: { $lt: ago(KEEP_PHOTOS.unordered) } }).lean().cursor();
  for await (const photo of unsent) {
    if (kept.has(photo.public_id) || !(await deleteImage(photo.public_id, { isPrivate: true }))) continue;
    await Upload.deleteOne({ _id: photo._id });
    removed++;
  }
  const done = orders.filter((o) => !isOpen(o)).map((o) => o._id);
  if (done.length) await Order.updateMany({ _id: { $in: done } }, { photosRemovedAt: new Date(now) }, { timestamps: false });
  return removed;
}

/** Once when the API starts, then every day. */
export function startCleanup() {
  const run = () => cleanPhotos().then((n) => n && console.log(`Deleted ${n} old customer photos`), (err) => console.error('Photo cleanup failed:', err.message));
  setTimeout(run, 60 * 1000).unref();
  setInterval(run, DAY).unref();
}
