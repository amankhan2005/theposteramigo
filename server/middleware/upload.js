import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import sharp from 'sharp';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { previewUrl, smallCopy, UPLOAD_DIR } from '../utils/storage.js';

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 10 * 1024 * 1024;

const cloudStorage = (folder, isPrivate) =>
  new CloudinaryStorage({
    cloudinary,
    // Cloudinary checks the real file contents against allowed_formats, not just the file name.
    params: async () => ({
      folder: folder(),
      public_id: crypto.randomUUID(),
      resource_type: 'image',
      type: isPrivate ? 'authenticated' : 'upload',
      allowed_formats: ['jpg', 'png', 'webp'],
    }),
  });

const localStorage = (folder) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(UPLOAD_DIR, folder());
      fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
    },
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}.${EXT[file.mimetype]}`),
  });

async function looksLikeImage(file) {
  const handle = await fs.promises.open(file);
  const { buffer } = await handle.read(Buffer.alloc(12), 0, 12, 0);
  await handle.close();
  return (
    buffer.subarray(0, 3).toString('hex') === 'ffd8ff' ||
    buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ||
    (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP')
  );
}

/**
 * Accept one image in the "image" field and expose it as req.image = { url, public_id, bytes, private }.
 * folder is a name, or a function that returns one.
 * isPrivate: Cloudinary only opens the file through a signed link, so nobody can reach a customer's original.
 * small: also keep a small copy for the screen. Cloudinary makes those itself.
 */
export function uploadImage(where, { isPrivate = false, small = false } = {}) {
  const folder = typeof where === 'function' ? where : () => where;
  const receive = multer({
    storage: env.cloudinaryReady ? cloudStorage(folder, isPrivate) : localStorage(folder),
    limits: { fileSize: MAX_BYTES, files: 1 },
    fileFilter: (_req, file, cb) =>
      EXT[file.mimetype] ? cb(null, true) : cb(new ApiError(415, 'Please upload a JPG, PNG or WebP image')),
  }).single('image');

  const finish = async (req, _res, next) => {
    if (!req.file) throw new ApiError(400, 'No image was uploaded');
    if (env.cloudinaryReady) {
      const public_id = req.file.filename;
      req.image = { url: isPrivate ? previewUrl(public_id) : req.file.path, public_id, bytes: req.file.size, private: isPrivate };
    } else {
      if (!(await looksLikeImage(req.file.path))) {
        await fs.promises.rm(req.file.path, { force: true });
        throw new ApiError(415, 'That file is not a valid image');
      }
      const name = path.relative(UPLOAD_DIR, req.file.path).split(path.sep).join('/');
      if (small) {
        try {
          await sharp(req.file.path).autoOrient().resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toFile(smallCopy(req.file.path));
        } catch {
          await fs.promises.rm(req.file.path, { force: true });
          throw new ApiError(415, 'We could not read that image. Try saving it again as a JPG under 10 MB.');
        }
      }
      req.image = { url: `/uploads/${small ? smallCopy(name) : name}`, public_id: `local/${name}`, bytes: req.file.size };
    }
    next();
  };

  // Cloudinary reports bad files as plain objects; turn those into a clear message.
  const explain = (err, _req, _res, next) => {
    if (err instanceof ApiError || err instanceof multer.MulterError) return next(err);
    console.error('Image upload failed:', err?.message || err);
    const badFile = err?.http_code === 400;
    next(new ApiError(badFile ? 415 : 502, badFile
      ? 'We could not read that image. Try saving it again as a JPG under 10 MB.'
      : 'Image upload failed. Please try again.'));
  };
  return [receive, finish, explain];
}
