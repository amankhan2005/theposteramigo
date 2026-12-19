// Fills in fields that older orders do not have (payments, timeline, offers, amounts…), so every order has the shape
// the admin and account pages expect. It only ever $sets a field where it is missing (or null, for lists): nothing
// that is there is changed, and it is safe to run again. The admin and customer APIs also fill these in on the fly
// (utils/orderShape.js), so this is a tidy-up, not a requirement.
//   npm run migrate-orders -- --dry-run   only counts what it would change
//   npm run migrate-orders                backs up every order to server/backups/ first, then fills them in
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';

const dryRun = process.argv.includes('--dry-run');
const BACKUPS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'backups');

// Top-level fields: where it is missing, what it becomes. Lists are also filled in where they are null.
const LISTS = ['items', 'payments', 'appliedOffers', 'timeline'];
const VALUES = { amountPaid: 0, discount: 0, extraDiscount: 0, shippingFee: 0, discountSetByHand: false, instagramHandle: '', notes: '', courier: '', trackingId: '', trackingUrl: '' };
const FIXES = [
  ...LISTS.map((field) => ({ field, match: { [field]: null }, set: { [field]: [] } })),
  ...Object.entries(VALUES).map(([field, value]) => ({ field, match: { [field]: { $exists: false } }, set: { [field]: value } })),
];
// Inside the lines: a wall without its spots, a pack without its prints
const ITEM_FIXES = [
  { field: 'items.wall.slots', match: { items: { $elemMatch: { wall: { $type: 'object' }, 'wall.slots': null } } }, set: { 'items.$[i].wall.slots': [] }, filter: { 'i.wall': { $type: 'object' }, 'i.wall.slots': null } },
  { field: 'items.pack.prints', match: { items: { $elemMatch: { pack: { $type: 'object' }, 'pack.prints': null } } }, set: { 'items.$[i].pack.prints': [] }, filter: { 'i.pack': { $type: 'object' }, 'i.pack.prints': null } },
];

async function main() {
  assertEnv();
  await connectDB();
  const orders = mongoose.connection.db.collection('orders');
  const all = [...FIXES, ...ITEM_FIXES];
  const needs = new Set();
  console.log(`Database "${mongoose.connection.db.databaseName}": ${await orders.countDocuments()} orders`);
  for (const fix of all) {
    const ids = await orders.find(fix.match, { projection: { _id: 1 } }).toArray();
    ids.forEach((o) => needs.add(String(o._id)));
    if (ids.length) console.log(`  ${fix.field}: missing on ${ids.length}`);
  }
  console.log(`${needs.size} order${needs.size === 1 ? '' : 's'} need${needs.size === 1 ? 's' : ''} fields filled in`);
  if (dryRun || !needs.size) return console.log(dryRun ? 'Dry run: nothing changed.' : 'Nothing to do.');

  // A full copy first, in MongoDB's own JSON, so it can be put back exactly with mongoimport --jsonArray
  await fs.mkdir(BACKUPS, { recursive: true });
  const file = path.join(BACKUPS, `orders-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  await fs.writeFile(file, mongoose.mongo.BSON.EJSON.stringify(await orders.find().toArray(), null, 1, { relaxed: false }), { mode: 0o600 });
  console.log(`Backed up every order to ${file}`);

  // Straight to the collection, so updatedAt stays as it was
  const fixed = new Set();
  for (const fix of all) {
    const ids = (await orders.find(fix.match, { projection: { _id: 1 } }).toArray()).map((o) => o._id);
    if (!ids.length) continue;
    await orders.updateMany({ _id: { $in: ids }, ...fix.match }, { $set: fix.set }, fix.filter ? { arrayFilters: [fix.filter] } : {});
    ids.forEach((id) => fixed.add(String(id)));
  }
  const left = (await Promise.all(all.map((f) => orders.countDocuments(f.match)))).reduce((a, b) => a + b, 0);
  console.log(`Filled in ${fixed.size} order${fixed.size === 1 ? '' : 's'}. Still missing afterwards: ${left}`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
