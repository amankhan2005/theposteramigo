// Read-only health check of the shop's data:  npm run check-shop
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';
import { slugify } from '../utils/misc.js';
import { UPLOAD_DIR } from '../utils/storage.js';
import { folders } from './posters.js';

const importSlugs = folders.flatMap(({ category, posters }) => posters.map(([, title]) => slugify(`${title} ${category} poster`)));

const EMOJI = /(?![©®™])[\p{Extended_Pictographic}\p{Regional_Indicator}\u{2600}-\u{27BF}\u{FE0F}]/u;
async function withEmoji(products) {
  const read = (name) => mongoose.connection.collection(name).find().toArray();
  const rows = [
    ...products.map((p) => [p.slug, [p.title, p.description, p.tags]]),
    ...(await read('pages')).map((p) => [`page ${p.slug}`, [p.title, p.body]]),
    ...(await read('categories')).map((c) => [`category ${c.slug}`, [c.name]]),
    ...(await read('faqs')).map((q) => [`question ${q.question}`, [q.question, q.answer]]),
    ...(await read('settings')).map((x) => ['settings', [x.announcementText, x.offers, x.collab]]),
  ];
  return rows.filter(([, text]) => EMOJI.test(JSON.stringify(text))).map(([name]) => name);
}

async function imageWorks(url) {
  if (url?.startsWith('/uploads/')) return fs.access(path.join(UPLOAD_DIR, url.slice('/uploads/'.length))).then(() => true, () => false);
  return fetch(url, { method: 'HEAD' }).then((r) => r.ok, () => false);
}

try {
  assertEnv();
  await connectDB();
  // Read the raw documents, so wrongly typed values are seen as they really are.
  const everything = await mongoose.connection.collection('products').find().toArray();
  const waiting = everything.filter((p) => ['pending', 'rejected'].includes(p.review?.state)); // drafts in Admin > Review imports
  const products = everything.filter((p) => !waiting.includes(p));
  const categories = await mongoose.connection.collection('categories').find().sort({ collectionId: 1, sortOrder: 1 }).toArray();
  const ids = new Set(categories.map((c) => String(c._id)));

  console.log(`\n${categories.length} categories, ${products.length} products, ${waiting.length} imported drafts`);
  console.table(
    categories.map((c) => {
      const mine = products.filter((p) => String(p.category) === String(c._id));
      return { category: c.name, page: `/category/${c.slug}`, posters: mine.length, visible: mine.filter((p) => p.isActive).length, hidden: mine.filter((p) => !p.isActive).length, drafts: waiting.filter((p) => String(p.category) === String(c._id)).length };
    })
  );

  const saved = new Map(products.map((p) => [p.slug, p]));
  const imported = importSlugs.map((s) => saved.get(s)).filter(Boolean);
  const problems = {
    'imported posters missing from the database': importSlugs.filter((s) => !saved.has(s)),
    'imported posters that are hidden': imported.filter((p) => !p.isActive).map((p) => p.slug),
    'products whose category is not a link to a real category': products.filter((p) => !(p.category instanceof mongoose.mongo.ObjectId) || !ids.has(String(p.category))).map((p) => p.slug),
    'products without an image': products.filter((p) => !p.images?.[0]?.url).map((p) => p.slug),
    'products whose image does not load': [],
    'products, pages or settings with an emoji in their text': await withEmoji(products),
  };
  for (const p of products) if (p.images?.[0]?.url && !(await imageWorks(p.images[0].url))) problems['products whose image does not load'].push(p.slug);

  console.log(`Imported posters: ${imported.length} of ${importSlugs.length} saved, ${imported.filter((p) => p.isActive).length} visible`);
  for (const [what, list] of Object.entries(problems)) console.log(`${list.length ? 'PROBLEM' : 'ok'}  ${list.length} ${what}${list.length ? `: ${list.slice(0, 5).join(', ')}` : ''}`);
  if (Object.values(problems).some((l) => l.length)) process.exitCode = 1;
} catch (err) {
  console.error('Check failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
