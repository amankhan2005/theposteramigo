// Imports everything in "posters/new" as drafts, using the titles and categories in new-posters.js.
// You check and publish them in Admin > Review imports. Pictures that are not in the list yet become
// "Uncategorised" drafts. The files are moved, never deleted, to posters/imported/<category>/.
//   npm run import-new              import and move the files
//   npm run import-new -- --stay    import, but leave the files where they are
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { analysePicture, hashDistance } from '../utils/analyse.js';
import { uniqueSlug } from '../utils/misc.js';
import { ensureStructure } from '../utils/structure.js';
import { upgradeStore } from '../utils/upgrade.js';
import { newPosters } from './new-posters.js';
import { findPosterFolder, storePicture, toA4 } from './pictures.js';

const STAY = process.argv.includes('--stay');
const PICTURE = /\.(jpe?g|png|webp|avif)$/i;
const SAME = 6; // of 64 bits

const readable = (name) => name.replace(/\.\w+$/, '').replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

async function move(file, folder) {
  await fs.mkdir(folder, { recursive: true });
  const { name, ext } = path.parse(file);
  for (let n = 1; ; n++) {
    const to = path.join(folder, n === 1 ? name + ext : `${name}-${n}${ext}`);
    if (await fs.access(to).then(() => true, () => false)) continue; // never write over another file
    await fs.rename(file, to);
    return to;
  }
}

/** On a new computer the files have already been moved, so look in both places. */
async function findFiles(root) {
  const places = [path.join(root, 'new')];
  const done = path.join(root, 'imported');
  for (const d of await fs.readdir(done, { withFileTypes: true }).catch(() => [])) if (d.isDirectory() && d.name !== 'duplicates') places.push(path.join(done, d.name));
  const files = [];
  for (const place of places) {
    const names = (await fs.readdir(place).catch(() => [])).filter((n) => PICTURE.test(n) && !n.startsWith('.'));
    files.push(...names.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((n) => path.join(place, n)));
  }
  return files;
}

try {
  assertEnv();
  await connectDB();
  await upgradeStore();
  await ensureStructure();
  const root = await findPosterFolder();
  const isNew = (file) => path.dirname(file) === path.join(root, 'new');
  const categories = new Map((await Category.find()).map((c) => [c.slug, c]));
  const seen = await Product.find({ hash: { $exists: true } }).select('title hash review images').lean();
  const log = [];
  const count = { added: 0, known: 0, duplicates: [], unsorted: 0, low: 0, unsure: 0 };

  for (const file of await findFiles(root)) {
    const fileName = path.basename(file);
    const sha = crypto.createHash('sha1').update(await fs.readFile(file)).digest('hex').slice(0, 16);
    const entry = newPosters[sha] || { title: readable(fileName) || 'Untitled poster', category: 'uncategorised', tags: '', unsure: true, notes: ['New file. Give it a title and a category'] };
    const category = categories.get(entry.category) || categories.get('uncategorised');
    const { buffer } = await toA4(file, entry);
    const info = await analysePicture(buffer);

    const twin = seen.find((p) => hashDistance(p.hash, info.hash) <= SAME);
    if (twin) {
      const sameFile = twin.review?.fileName === fileName;
      if (sameFile) count.known++;
      else count.duplicates.push(`${fileName}  is the same picture as  "${twin.title}"`);
      if (isNew(file) && !STAY) log.push({ from: fileName, to: path.relative(root, await move(file, path.join(root, 'imported', sameFile ? category.slug : 'duplicates'))) });
      continue;
    }

    const slug = await uniqueSlug(Product, `${entry.title} poster`);
    const product = await Product.create({
      title: entry.title,
      slug,
      description: `${entry.title}, printed in the size you choose.`,
      category: category._id,
      categories: (entry.extra || []).map((s) => categories.get(s)?._id).filter(Boolean),
      type: 'a4',
      images: [await storePicture(buffer, `products/${category.slug}`, slug)],
      tags: entry.tags.split(' ').filter(Boolean),
      isActive: false,
      review: { state: 'pending', unsure: Boolean(entry.unsure), notes: entry.notes || [], fileName },
      ...info,
    });
    seen.push(product.toObject());
    count.added++;
    if (category.slug === 'uncategorised') count.unsorted++;
    if (entry.unsure) count.unsure++;
    if (info.quality.level === 'low') count.low++;
    if (isNew(file) && !STAY) log.push({ from: fileName, to: path.relative(root, await move(file, path.join(root, 'imported', category.slug))) });
  }

  if (log.length) {
    const book = path.join(root, 'imported', 'moved-files.json');
    const before = JSON.parse(await fs.readFile(book, 'utf8').catch(() => '[]'));
    await fs.writeFile(book, JSON.stringify([...before, ...log.map((l) => ({ ...l, date: new Date().toISOString().slice(0, 10) }))], null, 1));
  }
  console.log(`${count.added} drafts added, ${count.known} already imported, ${count.duplicates.length} duplicates left out`);
  for (const d of count.duplicates) console.log(`  ${d}`);
  console.log(`${count.unsorted} uncategorised, ${count.unsure} unsure, ${count.low} below 100 dpi at A4`);
  if (log.length) console.log(`${log.length} files moved to posters/imported. The list is in posters/imported/moved-files.json`);
  if (count.added) console.log('Nothing is in the shop yet. Publish the drafts in Admin > Review imports.');
} catch (err) {
  console.error('Import failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
