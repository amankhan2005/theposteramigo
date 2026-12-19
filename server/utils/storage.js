import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';

export const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');

const signed = (publicId, transformation) =>
  cloudinary.url(publicId, { type: 'authenticated', sign_url: true, secure: true, transformation });

/** A small copy of a private photo, for the cart and the order page. The signature only opens this size. */
export const previewUrl = (publicId) => signed(publicId, [{ width: 960, height: 960, crop: 'limit' }, { quality: 'auto', fetch_format: 'auto' }]);

/** A review or customer photo at screen size: private ones through a link signed for that size only. */
export function photoUrl(photo, width = 1200) {
  if (!photo?.public_id) return photo?.url || '';
  if (!photo.private || photo.public_id.startsWith('local/') || !env.cloudinaryReady) return photo.url;
  return signed(photo.public_id, [{ width, height: width, crop: 'limit' }, { quality: 'auto', fetch_format: 'auto' }]);
}

/** The customer's original file. */
export async function readOriginal({ public_id: id, private: isPrivate }) {
  if (id.startsWith('local/')) return fs.readFile(localFile(id));
  const res = await fetch(isPrivate ? signed(id) : cloudinary.url(id, { secure: true }));
  if (!res.ok) throw new Error(`Could not open photo ${id}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** For the admin: the customer's original, and the same photo turned and cropped the way they chose, at full quality. */
export function printFiles({ customImage, crop }) {
  if (!customImage?.url) return undefined;
  if (customImage.public_id.startsWith('local/') || !env.cloudinaryReady) return { original: customImage.url.replace(/[^/]+$/, path.basename(customImage.public_id)) };
  const link = (steps) =>
    customImage.private ? signed(customImage.public_id, steps) : cloudinary.url(customImage.public_id, { secure: true, transformation: steps });
  const files = { original: link([{ flags: 'attachment' }]) };
  if (crop) {
    const turned = crop.rotate % 180 !== 0;
    const [w, h] = turned ? [crop.photoH, crop.photoW] : [crop.photoW, crop.photoH];
    files.print = link([
      ...(crop.rotate ? [{ angle: crop.rotate }] : []),
      { crop: 'crop', gravity: 'north_west', x: Math.round(crop.x * w), y: Math.round(crop.y * h), width: Math.round(crop.w * w), height: Math.round(crop.h * h) },
      { flags: 'attachment', quality: 100 },
    ]);
  }
  return files;
}

const localFile = (publicId) => {
  const file = path.resolve(UPLOAD_DIR, publicId.slice('local/'.length));
  if (!file.startsWith(UPLOAD_DIR + path.sep)) throw new Error('Outside the uploads folder');
  return file;
};
/** Without Cloudinary, phones get this small copy of a large photo. */
export const smallCopy = (name) => name.replace(/\.\w+$/, '-small.jpg');

/** Delete an image from wherever it lives. Never throws: a leftover file must not fail the request. Says whether it is gone. */
export async function deleteImage(publicId, { isPrivate = false } = {}) {
  if (!publicId) return true;
  try {
    if (publicId.startsWith('local/')) {
      await fs.rm(localFile(publicId), { force: true });
      await fs.rm(smallCopy(localFile(publicId)), { force: true });
      return true;
    }
    if (!env.cloudinaryReady) return false;
    const { result } = await cloudinary.uploader.destroy(publicId, { invalidate: true, type: isPrivate ? 'authenticated' : 'upload' });
    return ['ok', 'not found'].includes(result);
  } catch (err) {
    console.error(`Could not delete image ${publicId}:`, err.message);
    return false;
  }
}
