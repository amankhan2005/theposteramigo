// Copies the shop from your local database to the live one (MongoDB Atlas), and its pictures from server/uploads to Cloudinary.
//
//   LOCAL_MONGO_URI=mongodb://127.0.0.1:27017/theposteramigo npm run migrate-to-atlas -- --dry-run
//   LOCAL_MONGO_URI=mongodb://127.0.0.1:27017/theposteramigo npm run migrate-to-atlas
//
// Reads from LOCAL_MONGO_URI and writes to MONGO_URI. Both come from the command line or server/.env.
// Safe to run again:
//   - Atlas is backed up first, to backups/<date>-atlas-before-migration.archive (needs mongodump, MongoDB Database Tools).
//   - Documents keep their _id, so references between them stay right. A document Atlas already has is left alone.
//   - A document whose name, slug, email or key is already taken in Atlas by another document is left out and listed.
//   - Pictures already on Cloudinary are not uploaded again.
// Options:
//   --dry-run              only say what would happen. Nothing is backed up, uploaded or written.
//   --overwrite            replace what Atlas already has with the local copy, also a document that has the same name or key
//   --overwrite=settings   the same, only for the collections named (separate several with commas)
// Never copied: "uploads", the customers' own photos. They are private, live only on the computer they were uploaded to,
// and are deleted by themselves after a few days (utils/cleanup.js).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { UPLOAD_DIR } from '../utils/storage.js';

const { MongoClient } = mongoose.mongo;
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DRY = process.argv.includes('--dry-run');
const overwriteArg = process.argv.find((a) => a === '--overwrite' || a.startsWith('--overwrite='));
const overwriting = (name) => overwriteArg === '--overwrite' || (overwriteArg?.split('=')[1] || '').split(',').includes(name);

// In this order, so that what a document points to is there before it
const COLLECTIONS = ['settings', 'collections', 'categories', 'products', 'pages', 'faqs', 'polaroidsamples', 'users', 'reviews', 'orders', 'creatorapplications'];
const SKIPPED = ['uploads'];
// Customers' photos are private: they are never put on Cloudinary as public pictures
const PRIVATE = /^\/uploads\/(custom-prints|custom-polaroids)\//;

const hidePassword = (uri) => uri.replace(/\/\/[^@/]*@/, '//***@');
const log = (...lines) => console.log(...lines);

/** Every string in a document, wherever it is. */
function strings(value, found = []) {
  if (typeof value === 'string') found.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, found));
  else if (value && typeof value === 'object' && !(value instanceof Date) && !value._bsontype) Object.values(value).forEach((v) => strings(v, found));
  return found;
}

/** The same document with some strings swapped. */
function swap(value, map) {
  if (typeof value === 'string') return map.get(value) ?? value;
  if (Array.isArray(value)) return value.map((v) => swap(v, map));
  if (value && typeof value === 'object' && !(value instanceof Date) && !value._bsontype) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v, map)]));
  return value;
}

/** mongodump of the live database. The address goes in a private file, so the password is not visible to other programs. */
async function backUp(uri, dbName) {
  const file = path.join(ROOT, 'backups', `${new Date().toISOString().slice(0, 10)}-atlas-before-migration-${Date.now()}.archive`);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const config = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'tpa-')), 'dump.yaml');
  await fs.writeFile(config, `uri: ${JSON.stringify(uri)}\n`, { mode: 0o600 });
  try {
    const run = spawnSync('mongodump', [`--config=${config}`, `--db=${dbName}`, `--archive=${file}`, '--gzip', '--quiet'], { encoding: 'utf8' });
    if (run.error?.code === 'ENOENT') throw new Error('mongodump is not installed. Install the MongoDB Database Tools, or back up Atlas yourself and run this again');
    if (run.status !== 0) throw new Error(`The backup of Atlas failed, so nothing was changed: ${run.stderr.trim()}`);
  } finally {
    await fs.rm(path.dirname(config), { recursive: true, force: true });
  }
  return path.relative(ROOT, file);
}

/** Every picture already on Cloudinary, by public_id. */
async function cloudinaryPictures() {
  const found = new Map();
  let next_cursor;
  do {
    const page = await cloudinary.api.resources({ type: 'upload', resource_type: 'image', max_results: 500, next_cursor });
    for (const r of page.resources) found.set(r.public_id, r.secure_url);
    ({ next_cursor } = page);
  } while (next_cursor);
  return found;
}

/** The unique fields of a collection in Atlas, such as slug or email, so that a clash is found before writing. */
async function uniqueKeys(collection) {
  const indexes = await collection.indexes().catch(() => []);
  return indexes.filter((i) => i.unique && Object.keys(i.key).join() !== '_id').map((i) => Object.keys(i.key));
}

let local;
let atlas;
try {
  const localUri = process.env.LOCAL_MONGO_URI;
  const atlasUri = env.mongoUri;
  if (!localUri) throw new Error('Set LOCAL_MONGO_URI, for example LOCAL_MONGO_URI=mongodb://127.0.0.1:27017/theposteramigo');
  if (!atlasUri) throw new Error('Set MONGO_URI in server/.env to the Atlas address');
  if (localUri === atlasUri) throw new Error('LOCAL_MONGO_URI and MONGO_URI are the same database');
  if (!DRY && !env.cloudinaryReady) throw new Error('Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to server/.env first');

  local = await new MongoClient(localUri, { serverSelectionTimeoutMS: 10000 }).connect();
  atlas = await new MongoClient(atlasUri, { serverSelectionTimeoutMS: 20000 }).connect();
  const from = local.db();
  const to = atlas.db();
  log(`From  ${hidePassword(localUri)}  (database "${from.databaseName}")`);
  log(`To    ${hidePassword(atlasUri)}  (database "${to.databaseName}")`);
  log(DRY ? 'Dry run: nothing is backed up, uploaded or written.\n' : '');

  if (!DRY) log(`Atlas backed up to ${await backUp(atlasUri, to.databaseName)}\n`);
  const onCloudinary = env.cloudinaryReady ? await cloudinaryPictures() : new Map();

  const present = new Set((await from.listCollections().toArray()).map((c) => c.name));
  const names = [...COLLECTIONS.filter((n) => present.has(n)), ...[...present].filter((n) => !COLLECTIONS.includes(n) && !SKIPPED.includes(n) && !n.startsWith('system.'))];
  const images = { uploaded: 0, already: 0, missing: [], private: [] };
  const replaced = new Map(); // "/uploads/products/x.jpg" and "local/products/x.jpg" -> their Cloudinary values
  const report = [];
  const clashes = [];

  /** Put one local picture on Cloudinary, in the same folders, and remember its new address. */
  async function upload(url) {
    const relative = decodeURIComponent(url.slice('/uploads/'.length).split(/[?#]/)[0]);
    const file = path.resolve(UPLOAD_DIR, relative);
    if (!file.startsWith(UPLOAD_DIR + path.sep)) return;
    if (!(await fs.access(file).then(() => true, () => false))) { images.missing.push(url); return; }
    const publicId = relative.replace(/\.[^./]+$/, '');
    let secure = onCloudinary.get(publicId);
    if (secure) images.already++;
    else if (DRY) { images.uploaded++; secure = `(Cloudinary)/${publicId}`; }
    else {
      const up = await cloudinary.uploader.upload(file, { public_id: publicId, overwrite: false, unique_filename: false, resource_type: 'image' });
      secure = up.secure_url;
      onCloudinary.set(publicId, secure);
      images.uploaded++;
    }
    replaced.set(url, secure);
    replaced.set(`local/${relative}`, publicId);
  }

  for (const name of names) {
    const docs = await from.collection(name).find().toArray();
    const target = to.collection(name);
    const keys = await uniqueKeys(target);
    const counts = { collection: name, local: docs.length, added: 0, replaced: 0, kept: 0, clashes: 0 };

    for (const doc of docs) {
      const there = await target.findOne({ _id: doc._id }, { projection: { _id: 1 } });
      if (there && !overwriting(name)) { counts.kept++; continue; }

      // Another document with the same slug, email or key, under a different _id
      const others = [];
      for (const fields of keys) {
        if (fields.some((f) => doc[f] === undefined)) continue;
        const other = await target.findOne({ ...Object.fromEntries(fields.map((f) => [f, doc[f]])), _id: { $ne: doc._id } }, { projection: { _id: 1 } });
        if (other) others.push({ _id: other._id, fields });
      }
      if (others.length && !overwriting(name)) {
        counts.clashes++;
        clashes.push(`${name}: ${others.map((o) => o.fields.map((f) => `${f} "${doc[f]}"`).join(', ')).join('; ')} is already in Atlas under another _id`);
        continue;
      }

      // Pictures first, so the document is only written with addresses that work
      const pictures = [...new Set(strings(doc).filter((s) => s.startsWith('/uploads/')))];
      for (const url of pictures) {
        if (replaced.has(url)) continue;
        if (PRIVATE.test(url)) { images.private.push(url); continue; }
        await upload(url);
      }
      const ready = swap(doc, replaced);

      if (!DRY) {
        for (const o of others) await target.deleteOne({ _id: o._id }); // only with --overwrite
        await target.replaceOne({ _id: doc._id }, ready, { upsert: true });
      }
      if (there) counts.replaced++;
      else counts.added++;
    }
    counts.atlas = DRY ? '-' : await target.countDocuments();
    report.push(counts);
  }

  log(DRY ? 'What would happen:' : 'Done:');
  console.table(report.map(({ collection, local, added, replaced, kept, clashes, atlas }) => ({ collection, local, [DRY ? 'would add' : 'added']: added, [DRY ? 'would replace' : 'replaced']: replaced, 'kept as it is in Atlas': kept, 'left out, clash': clashes, 'in Atlas now': atlas })));
  log(`Pictures: ${images.uploaded} ${DRY ? 'to upload' : 'uploaded'}, ${images.already} already on Cloudinary, ${images.missing.length} missing on this computer, ${images.private.length} private customer photos left out.`);
  if (SKIPPED.some((n) => present.has(n))) log(`Not copied: ${SKIPPED.join(', ')} (customers' own photos, private and temporary).`);
  for (const m of images.missing) log(`MISSING  ${m}`);
  for (const c of clashes) log(`CLASH    ${c}. Run with --overwrite=${c.split(':')[0]} to use the local one.`);
  if (images.missing.length) process.exitCode = 1;
} catch (err) {
  console.error('Migration failed:', err.message);
  process.exitCode = 1;
} finally {
  await local?.close();
  await atlas?.close();
}
