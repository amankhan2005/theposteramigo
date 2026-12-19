import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';
import Mockup from '../models/Mockup.js';
import Product from '../models/Product.js';
import Reel from '../models/Reel.js';
import Settings from '../models/Settings.js';
import WallLayout from '../models/WallLayout.js';
import { ApiError } from '../utils/ApiError.js';
import { audit } from '../utils/orderOps.js';
import { deleteImage, UPLOAD_DIR } from '../utils/storage.js';

/** Reels the customer allowed and the admin switched on. The home page section needs at least 3. */
export const SHOWN_REELS = { isActive: true, permission: true };
export const MIN_REELS = 3;

// ---------- Build your wall

/** Every wall that can be built, in the admin's order: drawn layouts and room photos with frames. */
export async function listWalls(_req, res) {
  const [settings, layouts, mockups] = await Promise.all([
    Settings.get(),
    WallLayout.find({ isActive: true }).sort({ order: 1, createdAt: 1 }).lean(),
    Mockup.find({ isActive: true }).sort({ order: 1, createdAt: 1 }).lean(),
  ]);
  const tidy = ({ _id, name, room, kind, image, slots }) => ({ _id, name, room, kind, image, slots });
  res.json({ discount: settings.wallCollectionDiscount ?? 20, layouts: layouts.map(tidy), mockups: mockups.map(tidy) });
}

// ---------- Reels: short muted videos of customers' walls

/**
 * Links to the reel at phone size: 9:16, no sound, the first 15 seconds, in MP4 and WebM, and its first frame.
 * The same steps are made when the video is uploaded (eager), so the first visitor does not wait for them.
 */
const REEL_STEPS = (width) => [{ audio_codec: 'none', duration: 15, aspect_ratio: '9:16', crop: 'fill', width }, { quality: 'auto' }];
export const EAGER = [480, 360].flatMap((w) => ['mp4', 'webm'].map((format) => `ac_none,ar_9:16,c_fill,du_15,w_${w}/q_auto/${format}`)).join('|');
export function reelLinks(video) {
  if (video.public_id.startsWith('local/')) return { mp4: video.url, webm: null, small: { mp4: video.url, webm: null }, poster: null };
  const link = (width, format) => cloudinary.url(video.public_id, { resource_type: 'video', secure: true, format, transformation: REEL_STEPS(width) });
  return {
    mp4: link(480, 'mp4'),
    webm: link(480, 'webm'),
    small: { mp4: link(360, 'mp4'), webm: link(360, 'webm') },
    poster: cloudinary.url(video.public_id, { resource_type: 'video', secure: true, format: 'jpg', transformation: [{ start_offset: 0, aspect_ratio: '9:16', crop: 'fill', width: 480 }, { quality: 'auto' }] }),
  };
}

const forShop = (r) => ({
  _id: r._id,
  firstName: r.firstName,
  city: r.city,
  instagram: r.instagram,
  ...reelLinks(r.video),
  products: (r.products || []).filter((p) => p?.isActive).map((p) => ({ _id: p._id, title: p.title, slug: p.slug, image: p.images?.[0]?.url })),
});

export async function listReels(_req, res) {
  const reels = await Reel.find(SHOWN_REELS).sort({ order: 1, createdAt: -1 }).limit(24).populate('products', 'title slug images isActive').lean();
  res.json({ reels: reels.length >= MIN_REELS ? reels.map(forShop) : [] });
}

// ---------- Admin: mockups

export async function adminMockups(_req, res) {
  res.json({ mockups: await Mockup.find().sort({ kind: 1, order: 1, createdAt: 1 }).lean() });
}

export async function createMockup(req, res) {
  const last = await Mockup.findOne({ kind: req.valid.body.kind }).sort({ order: -1 }).lean();
  const mockup = await Mockup.create({ ...req.valid.body, order: (last?.order ?? -1) + 1 });
  await audit(req.user, 'mockup.create', 'settings', { id: mockup._id, label: `Mockup "${mockup.name}" added` });
  res.status(201).json({ mockup });
}

export async function updateMockup(req, res) {
  const mockup = await Mockup.findById(req.valid.params.id);
  if (!mockup) throw new ApiError(404, 'Mockup not found');
  const oldImage = mockup.image?.public_id;
  mockup.set(req.valid.body);
  await mockup.save();
  if (oldImage && oldImage !== mockup.image.public_id) await deleteImage(oldImage);
  await audit(req.user, 'mockup.update', 'settings', { id: mockup._id, label: `Mockup "${mockup.name}" changed` });
  res.json({ mockup });
}

export async function deleteMockup(req, res) {
  const mockup = await Mockup.findByIdAndDelete(req.valid.params.id);
  if (!mockup) throw new ApiError(404, 'Mockup not found');
  await deleteImage(mockup.image?.public_id);
  await audit(req.user, 'mockup.delete', 'settings', { id: mockup._id, label: `Mockup "${mockup.name}" deleted` });
  res.json({ ok: true });
}

/** ids in their new order. */
const reorder = (Model) => async (req, res) => {
  await Promise.all(req.valid.body.ids.map((id, order) => Model.updateOne({ _id: id }, { order })));
  res.json({ ok: true });
};
export const reorderMockups = reorder(Mockup);

// ---------- Admin: drawn wall layouts

export async function adminLayouts(_req, res) {
  res.json({ layouts: await WallLayout.find().sort({ order: 1, createdAt: 1 }).lean() });
}

export async function createLayout(req, res) {
  const last = await WallLayout.findOne().sort({ order: -1 }).lean();
  const layout = await WallLayout.create({ ...req.valid.body, order: (last?.order ?? -1) + 1 });
  await audit(req.user, 'layout.create', 'settings', { id: layout._id, label: `Wall layout "${layout.name}" added` });
  res.status(201).json({ layout });
}

export async function updateLayout(req, res) {
  const layout = await WallLayout.findByIdAndUpdate(req.valid.params.id, req.valid.body, { returnDocument: 'after', runValidators: true });
  if (!layout) throw new ApiError(404, 'Wall layout not found');
  await audit(req.user, 'layout.update', 'settings', { id: layout._id, label: `Wall layout "${layout.name}" changed` });
  res.json({ layout });
}

export async function deleteLayout(req, res) {
  const layout = await WallLayout.findByIdAndDelete(req.valid.params.id);
  if (!layout) throw new ApiError(404, 'Wall layout not found');
  await audit(req.user, 'layout.delete', 'settings', { id: layout._id, label: `Wall layout "${layout.name}" deleted` });
  res.json({ ok: true });
}
export const reorderLayouts = reorder(WallLayout);

// ---------- Admin: reels

const adminReel = (r) => ({ ...r, links: reelLinks(r.video) });

export async function adminReels(_req, res) {
  const reels = await Reel.find().sort({ order: 1, createdAt: -1 }).populate('products', 'title slug code images').lean();
  res.json({ reels: reels.map(adminReel), shown: reels.filter((r) => r.isActive && r.permission).length, needed: MIN_REELS });
}

/**
 * The browser sends the video straight to Cloudinary, so a 100 MB file never passes through this server.
 * This signs that one upload: where it goes, and the muted 15-second copies to make straight away.
 * Without Cloudinary (on a computer, while building the site) the video goes to /admin/reels/file instead.
 */
export function signReelUpload(_req, res) {
  if (!env.cloudinaryReady) return res.json({ local: true });
  const params = { timestamp: Math.round(Date.now() / 1000), folder: 'reels', public_id: crypto.randomUUID(), eager: EAGER, eager_async: 'true', allowed_formats: 'mp4,mov,webm' };
  const signature = cloudinary.utils.api_sign_request(params, env.cloudinary.api_secret);
  res.json({ url: `https://api.cloudinary.com/v1_1/${env.cloudinary.cloud_name}/video/upload`, fields: { ...params, signature, api_key: env.cloudinary.api_key } });
}

const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
/** Only while building the site on a computer: Cloudinary is not set up, so keep the video in server/uploads. */
export const receiveLocalReel = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(UPLOAD_DIR, 'reels');
      fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
    },
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}.${VIDEO_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => (VIDEO_TYPES[file.mimetype] ? cb(null, true) : cb(new ApiError(415, 'Please upload an MP4, MOV or WebM video'))),
}).single('file');

export function localReel(req, res) {
  if (env.cloudinaryReady) throw new ApiError(400, 'Videos go to Cloudinary');
  if (!req.file) throw new ApiError(400, 'No video was uploaded');
  const name = `reels/${req.file.filename}`;
  res.status(201).json({ public_id: `local/${name}`, url: `/uploads/${name}`, bytes: req.file.size });
}

/** Check that a video really is on Cloudinary, and read its length and shape from there. */
async function videoDetails(video) {
  if (video.public_id.startsWith('local/')) return video;
  if (!env.cloudinaryReady) throw new ApiError(400, 'Cloudinary is not set up');
  try {
    const found = await cloudinary.api.resource(video.public_id, { resource_type: 'video' });
    return { public_id: found.public_id, url: found.secure_url, duration: found.duration, width: found.width, height: found.height, bytes: found.bytes };
  } catch {
    throw new ApiError(400, 'That video could not be found on Cloudinary. Upload it again');
  }
}

export async function createReel(req, res) {
  const last = await Reel.findOne().sort({ order: -1 }).lean();
  const reel = await Reel.create({ ...req.valid.body, video: await videoDetails(req.valid.body.video), order: (last?.order ?? -1) + 1 });
  await audit(req.user, 'reel.create', 'settings', { id: reel._id, label: `Reel from ${reel.firstName || 'a customer'} added` });
  res.status(201).json({ reel });
}

export async function updateReel(req, res) {
  const reel = await Reel.findById(req.valid.params.id);
  if (!reel) throw new ApiError(404, 'Reel not found');
  const { video, ...rest } = req.valid.body;
  reel.set(rest); // the video itself is never swapped: delete the reel and upload a new one
  await reel.save();
  await audit(req.user, 'reel.update', 'settings', { id: reel._id, label: `Reel from ${reel.firstName || 'a customer'} changed` });
  res.json({ reel });
}

/** Deletes the reel and its video on Cloudinary. */
export async function deleteReel(req, res) {
  const reel = await Reel.findById(req.valid.params.id);
  if (!reel) throw new ApiError(404, 'Reel not found');
  const id = reel.video.public_id;
  let removed = true;
  if (id.startsWith('local/')) removed = await deleteImage(id);
  else if (env.cloudinaryReady) {
    try {
      const { result } = await cloudinary.uploader.destroy(id, { resource_type: 'video', invalidate: true });
      removed = ['ok', 'not found'].includes(result);
    } catch {
      removed = false;
    }
  }
  if (!removed) throw new ApiError(502, 'Cloudinary did not delete the video. Try again in a minute');
  await reel.deleteOne();
  await audit(req.user, 'reel.delete', 'settings', { id: reel._id, label: `Reel from ${reel.firstName || 'a customer'} deleted` });
  res.json({ ok: true });
}
export const reorderReels = reorder(Reel);

// ---------- Admin: sets (Settings > Sets)

export async function adminSets(_req, res) {
  const sets = await Product.find({ type: 'set' }).sort({ createdAt: -1 }).select('title code slug price setSize images isActive').lean();
  res.json({ sets: sets.map(({ images, ...s }) => ({ ...s, count: images.length, image: images[0]?.url })) });
}

export async function updateSet(req, res) {
  const set = await Product.findOneAndUpdate({ _id: req.valid.params.id, type: 'set' }, req.valid.body, { returnDocument: 'after', runValidators: true });
  if (!set) throw new ApiError(404, 'Set not found');
  await audit(req.user, 'set.update', 'settings', { id: set._id, label: `Set "${set.title}": ${set.price ? `₹${set.price}` : 'no price'}` });
  res.json({ ok: true });
}
