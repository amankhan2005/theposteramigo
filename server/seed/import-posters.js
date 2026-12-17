// Adds the images in the project's "posters" folder to the shop, using the list in posters.js.
// Safe to run again: posters that are already in the shop are left as they are.
//   npm run import-posters
import path from 'node:path';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { connectDB } from '../config/db.js';
import { assertEnv, env } from '../config/env.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { slugify } from '../utils/misc.js';
import { analysePicture } from '../utils/analyse.js';
import { categoryOf, ensureStructure } from '../utils/structure.js';
import { upgradeStore } from '../utils/upgrade.js';
import { findPosterFolder, storePicture } from './pictures.js';
import { folders, skipped } from './posters.js';

const A4_INCHES = { w: 8.27, h: 11.69 };

async function prepare(file, crop) {
  const image = sharp(file).rotate();
  const { width, height } = await sharp(file).metadata();
  const [l, t, r, b] = (crop || [0, 0, 0, 0]).map((v, i) => Math.round(v * (i % 2 ? height : width)));
  const area = { left: l, top: t, width: width - l - r, height: height - t - b };
  const buffer = await image
    .extract(area)
    .resize({ width: 2480, height: 3508, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' })
    .jpeg({ quality: 92 })
    .toBuffer();
  return { buffer, dpi: Math.round(Math.min(area.width / A4_INCHES.w, area.height / A4_INCHES.h)) };
}

/** New arrivals first, then one from each category in turn, so "newest" shows a mix. */
function inDisplayOrder() {
  const rows = folders.flatMap(({ folder, category, posters }) =>
    posters.map(([file, title, tags, options = {}], i) => ({ folder, category, file, title, tags, i, ...options }))
  );
  return rows.sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)) || a.i - b.i);
}

try {
  assertEnv();
  await connectDB();
  await upgradeStore();
  await ensureStructure();
  const source = await findPosterFolder();
  const categories = new Map((await Category.find()).map((c) => [c.slug, c]));
  const soft = [];
  let added = 0;
  let existing = 0;
  let moved = 0;

  for (const [rank, p] of inDisplayOrder().entries()) {
    const slug = slugify(`${p.title} ${p.category} poster`);
    const { buffer, dpi } = await prepare(path.join(source, p.folder, p.file), p.crop);
    if (dpi < 150) soft.push({ title: p.title, dpi });

    const home = categoryOf(p.category, slugify(p.title));
    const category = categories.get(home) || categories.get('uncategorised'); // the category may have been merged or deleted since
    const saved = await Product.findOne({ slug });
    if (saved) {
      // Saved on this computer before Cloudinary was set up: move the picture there.
      if (env.cloudinaryReady && saved.images[0]?.public_id.startsWith('local/products/')) {
        saved.images.set(0, await storePicture(buffer, `products/${home}`, slug));
        await saved.save();
        moved++;
      }
      existing++;
      continue;
    }
    await Product.create({
      title: p.title,
      slug,
      description: `${p.title}, printed in the size you choose.`,
      category: category._id,
      isActive: category.slug !== 'uncategorised',
      type: 'a4',
      images: [await storePicture(buffer, `products/${home}`, slug)],
      ...(await analysePicture(buffer)),
      tags: p.tags.split(' '),
      isBestSeller: Boolean(p.best),
      createdAt: new Date(Date.now() - rank * 60000),
      publishedAt: new Date(Date.now() - rank * 60000),
    });
    added++;
  }
  console.log(`${added} posters added, ${existing} already in the shop`);
  if (moved) console.log(`${moved} pictures moved to Cloudinary`);

  console.log(`\nLeft out ${Object.keys(skipped).length} files:`);
  for (const [file, why] of Object.entries(skipped)) console.log(`  ${file} ${why}`);
  if (soft.length) {
    console.log(`\n${soft.length} posters are below 150 dpi at A4 and will not print sharply. Replace them with larger files:`);
    for (const s of soft.sort((a, b) => a.dpi - b.dpi)) console.log(`  ${String(s.dpi).padStart(3)} dpi  ${s.title}`);
  }
} catch (err) {
  console.error('Import failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
