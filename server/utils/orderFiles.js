// Admin: the full-size print files of an order, one by one or as a ZIP.
import fs from 'node:fs/promises';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import yazl from 'yazl';
import { env } from '../config/env.js';
import { pocketPrintsOf, writePocketSheets } from '../controllers/printQueue.js';
import Product from '../models/Product.js';
import { ApiError } from './ApiError.js';
import { printPicture, writeSheets } from './printSheets.js';
import { readOriginal, UPLOAD_DIR } from './storage.js';

const SIZE_NAME = { pocket: 'Pocket', a5: 'A5', a4: 'A4', a3: 'A3', '13x19': '13x19', split: 'Split-A4', 'split-a3': 'Split-A3', 'split-13x19': 'Split-13x19', set: 'Set', wall: 'Wall', pack: 'Polaroids' };
const isSplit = (size) => String(size || '').startsWith('split');

/** "Batman: The Dark Knight" -> "Batman-The-Dark-Knight", safe in every file system. */
const slug = (s) => String(s || 'Poster').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'Poster';
const two = (n) => String(n).padStart(2, '0');
const extOf = (s) => (String(s || '').match(/\.(jpe?g|png|webp|tiff?|gif|heic)(?:$|\?)/i)?.[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg');

// ---------- Reading files

/** A catalogue picture at full size, untouched: from Cloudinary (the address without any resizing), or from disk. */
async function readImage(url) {
  if (!url) throw new Error('This line has no picture');
  if (url.startsWith('/uploads/')) {
    const file = path.resolve(UPLOAD_DIR, url.slice('/uploads/'.length));
    if (!file.startsWith(UPLOAD_DIR + path.sep)) throw new Error('Outside the uploads folder');
    return fs.readFile(file);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not open ${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** The three panels of a split poster: the picture cut into three equal strips from left to right, full size. */
async function panelOf(buffer, n) {
  const image = sharp(await sharp(buffer).autoOrient().toBuffer());
  const { width, height } = await image.metadata();
  const w = Math.floor(width / 3);
  return image.extract({ left: w * n, top: 0, width: n === 2 ? width - w * 2 : w, height }).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer();
}

/** A customer's photo turned and cut the way they chose, full resolution. */
async function croppedPhoto(photo, crop) {
  const original = await readOriginal(photo);
  if (!crop) return original;
  const meta = await sharp(original).autoOrient().metadata();
  const turned = (crop.rotate || 0) % 180 !== 0;
  const w = Math.round((turned ? meta.height : meta.width) * crop.w);
  const h = Math.round((turned ? meta.width : meta.height) * crop.h);
  return printPicture(original, { crop, filter: 'original' }, { w: w / 400, h: h / 400 });
}

function streamToBuffer(write) {
  return new Promise((resolve, reject) => {
    const out = new PassThrough();
    const parts = [];
    out.on('data', (c) => parts.push(c));
    out.on('end', () => resolve(Buffer.concat(parts)));
    out.on('error', reject);
    write(out).catch(reject);
  });
}

// ---------- Which files an order has

/**
 * Every print file of an order: [{ key, line, name, label, read }]. read() gives the file's bytes.
 * Catalogue posters: the original picture (split posters: also each panel; sets: every poster of the set).
 * Customer photos: the original upload and the print file with their crop (split: each panel of it).
 * Walls: every spot. Pocket posters: also the print sheet (4 on an A4). Polaroid packs: every photo and the sheets.
 */
export async function filesOf(order) {
  const files = [];
  const setIds = order.items.filter((i) => i.size === 'set' && i.product).map((i) => i.product);
  const sets = new Map((setIds.length ? await Product.find({ _id: { $in: setIds } }).select('images').lean() : []).map((p) => [String(p._id), p]));
  const add = (line, part, label, ext, read, { title, size, qty, suffix = '' } = {}) => {
    const item = order.items[line];
    const name = `${order.orderNumber}_${two(line + 1)}_${slug(title ?? item.title)}_${SIZE_NAME[size ?? item.size] || SIZE_NAME[item.type] || 'A4'}_x${qty ?? item.qty}${suffix}.${ext}`;
    files.push({ key: `${line + 1}-${part}`, line: line + 1, label, name, read });
  };

  order.items.forEach((item, line) => {
    if (item.extra) return;
    if (item.pack?.prints?.length) {
      item.pack.prints.forEach((p, i) => add(line, `photo-${i + 1}`, `Photo ${i + 1} (original)${p.copies > 1 ? `, x${p.copies}` : ''}`, extOf(p.photo.public_id || p.photo.url), () => readOriginal(p.photo), { size: 'pack', suffix: `_photo${two(i + 1)}${p.copies > 1 ? `-x${p.copies}` : ''}` }));
      add(line, 'sheets', 'Print sheets (PDF)', 'pdf', () => streamToBuffer((out) => writeSheets(out, { pack: item.pack, orderNumber: order.orderNumber, packName: `Polaroid pack, line ${line + 1}`, copiesNote: item.qty > 1 ? ` · print this file ${item.qty} times` : '' })), { size: 'pack', suffix: '_sheets' });
      return;
    }
    if (item.wall?.slots?.length) {
      item.wall.slots.forEach((s) => {
        const meta = { title: `${item.wall.name || 'Wall'}-spot${s.n}-${s.title || ''}`, size: s.size, qty: item.qty };
        if (s.isCustom && s.customImage?.public_id) {
          add(line, `spot-${s.n}-original`, `Spot ${s.n}: customer photo (original)`, extOf(s.customImage.public_id), () => readOriginal(s.customImage), { ...meta, suffix: '_original' });
          add(line, `spot-${s.n}-print`, `Spot ${s.n}: print file (cropped)`, 'jpg', () => croppedPhoto(s.customImage, s.crop), { ...meta, suffix: '_print' });
          if (isSplit(s.size)) [0, 1, 2].forEach((n) => add(line, `spot-${s.n}-panel-${n + 1}`, `Spot ${s.n}: panel ${n + 1} of 3`, 'jpg', async () => panelOf(await croppedPhoto(s.customImage, s.crop), n), { ...meta, suffix: `_panel${n + 1}` }));
        } else if (s.image) {
          add(line, `spot-${s.n}`, `Spot ${s.n}: ${s.title || 'poster'}${s.code ? ` (${s.code})` : ''}`, extOf(s.image), () => readImage(s.image), meta);
          if (isSplit(s.size)) [0, 1, 2].forEach((n) => add(line, `spot-${s.n}-panel-${n + 1}`, `Spot ${s.n}: panel ${n + 1} of 3`, 'jpg', async () => panelOf(await readImage(s.image), n), { ...meta, suffix: `_panel${n + 1}` }));
        }
      });
      return;
    }
    if (item.isCustom && item.customImage?.public_id) {
      add(line, 'original', 'Customer photo (original upload)', extOf(item.customImage.public_id), () => readOriginal(item.customImage), { suffix: '_original' });
      add(line, 'print', 'Print file (cropped and turned)', 'jpg', () => croppedPhoto(item.customImage, item.crop), { suffix: '_print' });
      if (isSplit(item.size)) [0, 1, 2].forEach((n) => add(line, `panel-${n + 1}`, `Panel ${n + 1} of 3`, 'jpg', async () => panelOf(await croppedPhoto(item.customImage, item.crop), n), { suffix: `_panel${n + 1}` }));
    } else if (item.size === 'set') {
      const images = sets.get(String(item.product))?.images?.map((i) => i.url) || [item.image].filter(Boolean);
      images.forEach((url, n) => add(line, `set-${n + 1}`, `Poster ${n + 1} of ${images.length}`, extOf(url), () => readImage(url), { size: item.setSize || 'a4', suffix: `_poster${two(n + 1)}` }));
    } else if (item.image) {
      add(line, 'original', 'Print file (original)', extOf(item.image), () => readImage(item.image));
      if (isSplit(item.size || item.type)) [0, 1, 2].forEach((n) => add(line, `panel-${n + 1}`, `Panel ${n + 1} of 3`, 'jpg', async () => panelOf(await readImage(item.image), n), { suffix: `_panel${n + 1}` }));
    }
    if (item.size === 'pocket') {
      const prints = pocketPrintsOf(order).filter((p) => p.line === line);
      if (prints.length) add(line, 'sheet', 'Pocket print sheet (4 on A4, PDF)', 'pdf', () => streamToBuffer((out) => writePocketSheets(out, prints)), { suffix: '_sheet' });
    }
  });
  return files;
}

/** The list for the order page, without the readers. */
export const fileList = async (order) => (await filesOf(order)).map(({ key, line, label, name }) => ({ key, line, label, name }));

// ---------- Links: signed, short-lived, for one admin and the orders they asked for

export const DOWNLOAD_MINUTES = 30;
export const MAX_ZIP_ORDERS = 100;

export function downloadToken(user, ids) {
  return jwt.sign({ sub: String(user._id), ids: ids.map(String) }, env.jwtSecret, { expiresIn: `${DOWNLOAD_MINUTES}m`, audience: 'download', algorithm: 'HS256' });
}

/** The orders a download link is for. The admin must be the one it was made for (and still logged in as admin). */
export function checkToken(token, user, id) {
  let payload;
  try {
    payload = jwt.verify(String(token || ''), env.jwtSecret, { audience: 'download', algorithms: ['HS256'] });
  } catch (err) {
    throw new ApiError(403, err.name === 'TokenExpiredError' ? 'This download link has expired. Go back and press Download again.' : 'This download link is not valid.');
  }
  if (payload.sub !== String(user._id)) throw new ApiError(403, 'This download link was made for someone else.');
  if (id && !payload.ids.includes(String(id))) throw new ApiError(403, 'This download link is for other orders.');
  return payload.ids;
}

// ---------- Sending

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', tif: 'image/tiff', tiff: 'image/tiff', gif: 'image/gif', heic: 'image/heic' };
export const contentType = (name) => TYPES[name.split('.').pop()] || 'application/octet-stream';

/**
 * A ZIP of these files, streamed as it is made. Files are read one at a time (never all in memory) and stored
 * without compression, since pictures do not get smaller. A file that cannot be opened becomes a note in the ZIP.
 */
export async function sendZip(res, name, files) {
  const zip = new yazl.ZipFile();
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' });
  zip.outputStream.pipe(res);
  const problems = [];
  let stopped = false;
  res.on('close', () => { stopped = true; });
  for (const f of files) {
    if (stopped) break;
    try {
      const buffer = await f.read();
      zip.addBuffer(buffer, f.folder ? `${f.folder}/${f.name}` : f.name, { compress: false });
      // Wait while the browser catches up, so a big order does not fill the memory
      while (!stopped && zip.outputStream.readableLength + res.writableLength > 32 * 1024 * 1024) await new Promise((r) => setTimeout(r, 50));
    } catch (err) {
      problems.push(`${f.name}: ${err.message}`);
    }
  }
  if (problems.length) zip.addBuffer(Buffer.from(`These files could not be opened. Try downloading them one by one.\n\n${problems.join('\n')}\n`), 'NOT-INCLUDED.txt');
  zip.end();
}
