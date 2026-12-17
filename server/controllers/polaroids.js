import { Readable } from 'node:stream';
import yazl from 'yazl';
import Order from '../models/Order.js';
import PolaroidSample from '../models/PolaroidSample.js';
import { ApiError } from '../utils/ApiError.js';
import { writeSheets } from '../utils/printSheets.js';
import { deleteImage, readOriginal } from '../utils/storage.js';

const forShop = ({ _id, url, alt, framed }) => ({ _id, url, alt, framed });
export const shownSamples = async () => (await PolaroidSample.find({ isHidden: false }).sort({ sortOrder: 1, createdAt: 1 }).limit(24).lean()).map(forShop);
export const listSamples = async (_req, res) => res.json({ samples: await shownSamples() });

// ---------- Admin > Polaroid samples
export const adminSamples = async (_req, res) => res.json({ samples: await PolaroidSample.find().sort({ sortOrder: 1, createdAt: 1 }).lean() });

export async function addSample(req, res) {
  const last = await PolaroidSample.findOne().sort({ sortOrder: -1 }).lean();
  const { url, public_id } = req.image;
  res.status(201).json({ sample: await PolaroidSample.create({ url, public_id, sortOrder: (last?.sortOrder ?? -1) + 1 }) });
}

export async function updateSample(req, res) {
  const sample = await PolaroidSample.findByIdAndUpdate(req.valid.params.id, req.valid.body, { returnDocument: 'after' });
  if (!sample) throw new ApiError(404, 'Sample not found');
  res.json({ sample });
}

export async function reorderSamples(req, res) {
  await PolaroidSample.bulkWrite(req.valid.body.ids.map((_id, sortOrder) => ({ updateOne: { filter: { _id }, update: { sortOrder } } })));
  res.json({ ok: true });
}

export async function deleteSample(req, res) {
  const sample = await PolaroidSample.findByIdAndDelete(req.valid.params.id);
  if (!sample) throw new ApiError(404, 'Sample not found');
  await deleteImage(sample.public_id);
  res.json({ ok: true });
}

// ---------- Admin > Orders: print files of a pack
async function packOf(req) {
  const { id, line } = req.valid.params;
  const order = await Order.findById(id).lean();
  const item = order?.items[line];
  if (!item?.pack?.prints?.length) throw new ApiError(404, 'This order has no polaroids here');
  if (order.photosRemovedAt) throw new ApiError(410, 'The photos of this order have been deleted');
  const packs = order.items.map((i, n) => (i.pack?.prints?.length ? n : -1)).filter((n) => n >= 0);
  return { order, item, number: packs.indexOf(line) + 1, of: packs.length };
}

/** If something goes wrong halfway, cut the connection: a broken download is better than a file that looks complete. */
async function stream(res, name, type, write) {
  res.set({ 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' });
  try {
    await write();
  } catch (err) {
    console.error(`${name} failed:`, err.message);
    if (res.headersSent) return res.destroy(err);
    for (const h of ['Content-Disposition', 'Content-Type']) res.removeHeader(h);
    throw new ApiError(502, 'We could not open every photo of this pack. Please try again.');
  }
}

export async function printSheets(req, res) {
  const { order, item, number, of } = await packOf(req);
  const name = `${order.orderNumber}-polaroids${of > 1 ? `-${number}` : ''}.pdf`;
  await stream(res, name, 'application/pdf', () => writeSheets(res, {
    pack: item.pack, orderNumber: order.orderNumber, packName: `Polaroid pack ${number} of ${of}`, copiesNote: item.qty > 1 ? ` · print this file ${item.qty} times` : '',
  }));
}

export async function originalPhotos(req, res) {
  const { id } = req.valid.params;
  const order = await Order.findById(id).lean();
  const packs = order?.items.filter((i) => i.pack?.prints?.length) || [];
  if (!packs.length) throw new ApiError(404, 'This order has no polaroids');
  if (order.photosRemovedAt) throw new ApiError(410, 'The photos of this order have been deleted');
  await stream(res, `${order.orderNumber}-photos.zip`, 'application/zip', async () => {
    const zip = new yazl.ZipFile();
    const done = new Promise((resolve, reject) => {
      zip.on('error', reject);
      res.on('close', resolve);
    });
    for (const [p, { pack, qty }] of packs.entries()) {
      for (const [i, print] of pack.prints.entries()) {
        const copies = print.copies * qty;
        const ext = print.photo.public_id.match(/\.(jpg|png|webp)$/)?.[1] || 'jpg';
        const name = `${packs.length > 1 ? `pack-${p + 1}/` : ''}${String(i + 1).padStart(2, '0')}${copies > 1 ? `-x${copies}` : ''}.${ext}`;
        // Opened one by one, when it is its turn. Photos do not get smaller, so they are only packed together
        zip.addReadStreamLazy(name, { compress: false }, (cb) => readOriginal(print.photo).then((file) => cb(null, Readable.from([file])), cb));
      }
    }
    zip.end();
    zip.outputStream.pipe(res);
    await done;
  });
}
