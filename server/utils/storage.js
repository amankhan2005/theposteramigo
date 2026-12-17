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

/** For the admin: the customer's original, and the same photo turned and cropped the way they chose, at full quality. */
export function printFiles({ customImage, crop }) {
  if (!customImage?.url) return undefined;
  if (customImage.public_id.startsWith('local/') || !env.cloudinaryReady) return { original: customImage.url };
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

/** Delete an image from wherever it lives. Never throws: a leftover file must not fail the request. */
export async function deleteImage(publicId) {
  if (!publicId) return;
  try {
    if (publicId.startsWith('local/')) {
      const file = path.resolve(UPLOAD_DIR, publicId.slice('local/'.length));
      if (file.startsWith(UPLOAD_DIR + path.sep)) await fs.rm(file, { force: true });
    } else if (env.cloudinaryReady) {
      await cloudinary.uploader.destroy(publicId, { invalidate: true });
    }
  } catch (err) {
    console.error(`Could not delete image ${publicId}:`, err.message);
  }
}
