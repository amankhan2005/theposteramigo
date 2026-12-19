// Receipts and bills for expenses: a photo or a PDF, kept private. On Cloudinary they are "authenticated"
// files that open only through a link the API signs for a few minutes. Without Cloudinary (development)
// they are kept in server/private-uploads, which is never served.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const PRIVATE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'private-uploads', 'receipts');
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const MAX_BYTES = 10 * 1024 * 1024;

/** What the first bytes say the file is, whatever its name claims. */
function realType(buffer) {
  const hex = buffer.subarray(0, 8).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (hex === '89504e470d0a1a0a') return 'png';
  if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (buffer.toString('latin1', 0, 5) === '%PDF-') return 'pdf';
  return null;
}

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => (TYPES[file.mimetype] ? cb(null, true) : cb(new ApiError(415, 'Upload a photo (JPG, PNG, WebP) or a PDF'))),
}).single('file');

async function store(req, _res, next) {
  if (!req.file) throw new ApiError(400, 'No file was uploaded');
  const format = realType(req.file.buffer);
  if (!format) throw new ApiError(415, 'That file is not a photo or a PDF');
  const name = path.basename(req.file.originalname || `receipt.${format}`).replace(/[^\w .()-]+/g, '').slice(0, 120) || `receipt.${format}`;
  const id = crypto.randomUUID();
  if (env.cloudinaryReady) {
    const month = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 7);
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream({ folder: `receipts/${month}`, public_id: id, resource_type: 'image', type: 'authenticated', format }, (err, r) => (err ? reject(err) : resolve(r))).end(req.file.buffer);
    }).catch((err) => {
      console.error('Receipt upload failed:', err?.message || err);
      throw new ApiError(502, 'The receipt could not be uploaded. Please try again.');
    });
    req.receipt = { public_id: result.public_id, format, resourceType: 'image', name, private: true };
  } else {
    await fs.mkdir(PRIVATE_DIR, { recursive: true });
    await fs.writeFile(path.join(PRIVATE_DIR, `${id}.${format}`), req.file.buffer);
    req.receipt = { public_id: `local-receipt/${id}.${format}`, format, resourceType: 'image', name, private: true };
  }
  next();
}

export const uploadReceipt = [receive, store];

const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

/** Sends the receipt: a short-lived signed link on Cloudinary, or the file itself in development. */
export async function openReceipt(res, { public_id: id, format, name }) {
  if (id.startsWith('local-receipt/')) {
    const file = path.resolve(PRIVATE_DIR, id.slice('local-receipt/'.length));
    if (!file.startsWith(PRIVATE_DIR + path.sep)) throw new ApiError(404, 'Not found');
    res.set({ 'Content-Type': MIME[format] || 'application/octet-stream', 'Content-Disposition': `inline; filename="${name || path.basename(file)}"`, 'Cache-Control': 'private, no-store' });
    return res.send(await fs.readFile(file).catch(() => { throw new ApiError(404, 'The file is missing'); }));
  }
  if (!env.cloudinaryReady) throw new ApiError(503, 'Cloudinary is not set up');
  const url = cloudinary.utils.private_download_url(id, format, { resource_type: 'image', type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + 300 });
  res.set('Cache-Control', 'no-store');
  return res.redirect(302, url);
}
