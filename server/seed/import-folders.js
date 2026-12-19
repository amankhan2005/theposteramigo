// Imports the poster folders added in December 2026 (batman, spiderman, gym, weekend, new posters and the rest),
// using the titles and categories in folder-posters.js. Posters without notes go straight into the shop; the rest
// stay drafts for Admin > Review imports. The files are moved, never deleted, to posters/imported/<category>/.
//   npm run import-folders              import and move the files
//   npm run import-folders -- --stay    import, but leave the files where they are
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Product from '../models/Product.js';
import { analysePicture, hashDistance, printQuality } from '../utils/analyse.js';
import { uniqueSlug } from '../utils/misc.js';
import { ensureStructure } from '../utils/structure.js';
import { upgradeStore } from '../utils/upgrade.js';
import { folderPosters, folderSets } from './folder-posters.js';
import { findPosterFolder, moveFile, storePicture, toA4 } from './pictures.js';

const STAY = process.argv.includes('--stay');
const PICTURE = /(\.(jpe?g|png|webp|avif|gif)|\/[^/.]+|\.[^/.]*\s[^/]*)$/i; // some files have no extension, or a date where it should be
const SAME = 6; // of 64 bits
const SPLIT_SHAPE = (3 * 210) / 297;
const FOLDERS = ['batman', 'spiderman', 'spiderman1', 'anime new posters', 'gojo split poster', 'ace split poster', 'Sanji – One Piece-split', 'Cristiano Ronaldo 7', 'cr7 set of 12', 'mesi', 'weekend', 'Singer weekend', 'gym', 'new posters'];

// New categories, made once. Football and Gym & Motivation get a row on the home page (as in utils/upgrade.js).
const NEW_CATEGORIES = [
  { slug: 'football', name: 'Football', collection: 'sports', homeOrder: 3 },
  { slug: 'gym-motivation', name: 'Gym & Motivation', collection: 'sports', homeOrder: 5 },
  { slug: 'rock', name: 'Rock', collection: 'music' },
];
const SPORTS = { name: 'Sports', slug: 'sports', description: 'Matchday heroes and the grind behind them.' };

async function filesIn(folder) {
  const out = [];
  for (const d of await fs.readdir(folder, { withFileTypes: true }).catch(() => [])) {
    if (d.name.startsWith('.')) continue;
    const full = path.join(folder, d.name);
    if (d.isDirectory()) out.push(...(await filesIn(full)));
    else if (PICTURE.test(d.name)) out.push(full);
  }
  return out.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

async function ensureCategories() {
  const made = [];
  for (const c of NEW_CATEGORIES) {
    if (await Category.exists({ slug: c.slug })) continue;
    let collection = await Collection.findOne({ slug: c.collection });
    if (!collection && c.collection === 'sports') {
      const last = await Collection.findOne().sort({ navOrder: -1 }).lean();
      collection = await Collection.create({ ...SPORTS, navOrder: (last?.navOrder ?? 0) + 1 });
      made.push('Sports (collection)');
    }
    const last = await Category.findOne({ collectionId: collection._id }).sort({ sortOrder: -1 }).lean();
    await Category.create({ name: c.name, slug: c.slug, collectionId: collection._id, sortOrder: (last?.sortOrder ?? -1) + 1, featuredOnHome: c.homeOrder !== undefined, homeOrder: c.homeOrder ?? 0 });
    made.push(c.name);
  }
  return made;
}

try {
  assertEnv();
  await connectDB();
  await upgradeStore();
  await ensureStructure();
  const root = await findPosterFolder();
  const madeCategories = await ensureCategories();
  const categories = new Map((await Category.find()).map((c) => [c.slug, c]));

  // Every file, with its SHA-1
  const files = [];
  const names = await fs.readdir(root); // folder names may have stray spaces ("new posters ")
  for (const name of FOLDERS) {
    const found = names.find((n) => n.trim() === name);
    for (const file of found ? await filesIn(path.join(root, found)) : []) {
      files.push({ file, name: path.basename(file), sha: crypto.createHash('sha1').update(await fs.readFile(file)).digest('hex').slice(0, 16) });
    }
  }
  const panelOf = new Map(Object.entries(folderPosters).flatMap(([sha, e]) => (e.panels || []).map((p) => [p, e.category])));
  const setOf = new Map(folderSets.flatMap((s) => s.pictures.map((p) => [p, s.category])));

  const seen = await Product.find({ hash: { $exists: true } }).select('title hash review').lean();
  const done = new Set();
  const moves = []; // [file, folder under imported/]
  const count = { published: [], drafts: [], known: 0, duplicates: [], unknown: [] };

  for (const { file, name, sha } of files) {
    const entry = folderPosters[sha];
    if (!entry) {
      if (panelOf.has(sha)) moves.push([file, panelOf.get(sha)]);
      else if (setOf.has(sha)) moves.push([file, setOf.get(sha)]);
      else count.unknown.push(path.relative(root, file));
      continue;
    }
    if (done.has(sha)) {
      moves.push([file, 'duplicates']); // the same file in two folders (weekend and Singer weekend)
      continue;
    }
    done.add(sha);
    const category = categories.get(entry.category);
    if (!category) throw new Error(`No category "${entry.category}" for ${name}`);
    const split = Boolean(entry.split);
    const { buffer } = await toA4(file, { ...entry, ratio: split ? SPLIT_SHAPE : undefined });
    const info = await analysePicture(buffer);
    if (split) {
      const { width, height } = await sharp(buffer).metadata();
      info.quality = printQuality(width / 3, height); // each panel is one A4
    }

    const twin = seen.find((p) => hashDistance(p.hash, info.hash) <= SAME);
    if (twin) {
      const sameFile = twin.review?.fileName === name;
      if (sameFile) count.known++;
      else count.duplicates.push(`${path.relative(root, file)}  is the same picture as  "${twin.title}"`);
      moves.push([file, sameFile ? category.slug : 'duplicates']);
      continue;
    }

    const notes = entry.notes || [];
    const slug = await uniqueSlug(Product, `${entry.title} poster`);
    const product = await Product.create({
      title: entry.title,
      slug,
      description: split ? `${entry.title}, one picture across three panels, printed in the size you choose.` : `${entry.title}, printed in the size you choose.`,
      category: category._id,
      categories: (entry.extra || []).map((s) => categories.get(s)?._id).filter(Boolean),
      type: split ? 'split' : 'a4',
      images: [await storePicture(buffer, `products/${category.slug}`, slug)],
      tags: entry.tags.split(' ').filter(Boolean),
      isActive: !notes.length,
      review: { state: notes.length ? 'pending' : 'done', unsure: false, notes, fileName: name },
      ...info,
    });
    seen.push(product.toObject());
    (notes.length ? count.drafts : count.published).push({ code: product.code, title: product.title, category: category.name, notes });
    moves.push([file, category.slug]);
  }

  // Sets: one product, every picture one poster of the set
  for (const s of folderSets) {
    const category = categories.get(s.category);
    if (await Product.exists({ title: s.title, type: 'set' })) {
      count.known++;
      continue;
    }
    const pictures = s.pictures.map((sha) => files.find((f) => f.sha === sha));
    if (pictures.some((p) => !p)) {
      count.unknown.push(`${s.title}: some of its pictures are missing`);
      continue;
    }
    const slug = await uniqueSlug(Product, `${s.title} poster set`);
    const buffers = [];
    for (const p of pictures) buffers.push((await toA4(p.file, {})).buffer);
    const images = [];
    for (const [i, b] of buffers.entries()) images.push(await storePicture(b, `products/${category.slug}`, `${slug}-${i + 1}`));
    const info = await analysePicture(buffers[0]);
    const notes = s.notes || [];
    const product = await Product.create({
      title: s.title,
      slug,
      description: `${s.title}: ${images.length} posters, ${s.setSize.toUpperCase()} each, sold together.`,
      category: category._id,
      type: 'set',
      setSize: s.setSize,
      images,
      tags: s.tags.split(' ').filter(Boolean),
      isActive: !notes.length,
      review: { state: notes.length ? 'pending' : 'done', unsure: false, notes, fileName: path.basename(path.dirname(pictures[0].file)) },
      ...info,
    });
    (notes.length ? count.drafts : count.published).push({ code: product.code, title: product.title, category: category.name, notes });
  }

  const log = [];
  if (!STAY) {
    for (const [file, folder] of moves) log.push({ from: path.relative(root, file), to: path.relative(root, await moveFile(file, path.join(root, 'imported', folder))) });
    if (log.length) {
      const book = path.join(root, 'imported', 'moved-files.json');
      const before = JSON.parse(await fs.readFile(book, 'utf8').catch(() => '[]'));
      const date = new Date().toISOString().slice(0, 10);
      await fs.writeFile(book, JSON.stringify([...before, ...log.map((l) => ({ ...l, date }))], null, 1));
    }
  }

  const lines = [];
  if (madeCategories.length) lines.push(`New: ${madeCategories.join(', ')}`);
  lines.push(`${count.published.length} posters added to the shop, ${count.drafts.length} kept as drafts, ${count.known} already imported, ${count.duplicates.length} duplicates left out`);
  for (const d of count.duplicates) lines.push(`  ${d}`);
  if (count.drafts.length) {
    lines.push('', 'Drafts (Admin > Review imports):');
    for (const d of count.drafts) lines.push(`  ${d.code}  ${d.title} (${d.category}): ${d.notes.join('. ')}`);
  }
  if (count.unknown.length) {
    lines.push('', 'Not in folder-posters.js, so left where they are:');
    for (const u of count.unknown) lines.push(`  ${u}`);
  }
  if (log.length) lines.push('', `${log.length} files moved to posters/imported. The list is in posters/imported/moved-files.json`);
  console.log(lines.join('\n'));
  if (!STAY) await fs.writeFile(path.join(root, 'imported', `import-summary-${new Date().toISOString().slice(0, 10)}.txt`), `${lines.join('\n')}\n`);
} catch (err) {
  console.error('Import failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
