// Puts the pictures in "posters/polaroids" on the website as sample polaroids. They only show customers what
// the prints look like: they are never products. Change them in Admin > Polaroid samples.
// The files are moved, never deleted, to posters/polaroids/imported/.
//   npm run import-polaroids
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';
import PolaroidSample from '../models/PolaroidSample.js';
import { hashDistance, pictureHash } from '../utils/analyse.js';
import { findPosterFolder, moveFile, storePicture } from './pictures.js';

const PICTURE = /\.(jpe?g|png|webp|avif)$/i;

/** True when the picture already has a white polaroid border: light, even edges on all sides and a thicker one at the bottom. */
async function hasFrame(buffer) {
  const { data, info } = await sharp(buffer).flatten({ background: '#fff' }).greyscale().resize(100, 120, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const light = (x0, y0, x1, y1) => {
    let count = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) count += data[(y * info.width + x) * info.channels] > 215;
    return count / ((x1 - x0) * (y1 - y0));
  };
  return light(1, 1, 99, 3) > 0.92 && light(1, 3, 3, 117) > 0.92 && light(97, 3, 99, 117) > 0.92 && light(4, 108, 96, 118) > 0.75;
}

try {
  assertEnv();
  await connectDB();
  // "polaroids", or the same word in capitals or without the s
  const posters = await findPosterFolder();
  const own = (await fs.readdir(posters, { withFileTypes: true })).find((f) => f.isDirectory() && /^polaroids?$/i.test(f.name));
  const folder = path.join(posters, own?.name || 'polaroids');
  await fs.mkdir(folder, { recursive: true });
  const all = (await fs.readdir(folder, { withFileTypes: true })).filter((f) => f.isFile() && !f.name.startsWith('.')).map((f) => f.name);
  const known = (await PolaroidSample.find().select('hash').lean()).map((s) => s.hash).filter(Boolean);
  let sortOrder = ((await PolaroidSample.findOne().sort({ sortOrder: -1 }).lean())?.sortOrder ?? -1) + 1;
  let added = 0;
  for (const name of all.sort()) {
    if (!PICTURE.test(name)) { console.log(`Skipped, not a picture we can read: ${name}`); continue; }
    const file = path.join(folder, name);
    const hash = await pictureHash(file);
    if (known.some((h) => hashDistance(h, hash) <= 3)) console.log(`Already there: ${name}`);
    else {
      const buffer = await sharp(file).autoOrient().flatten({ background: '#fff' }).resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
      const { url, public_id } = await storePicture(buffer, 'polaroids/samples', `sample-${hash}`);
      await PolaroidSample.create({ url, public_id, hash, framed: await hasFrame(buffer), sortOrder: sortOrder++ });
      known.push(hash);
      added++;
    }
    await moveFile(file, path.join(folder, 'imported'));
  }
  console.log(all.length ? `${added} sample polaroids added. The files are in ${path.join(folder, 'imported')}` : `No pictures in ${folder}. Put some there and run this again.`);
} catch (err) {
  console.error('Import failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
