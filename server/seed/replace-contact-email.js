// One-time: replaces the old contact email (hello@theposteramigo.shop) with the new one (theposteramigo@gmail.com)
// everywhere the shop shows it: settings (contact email, business email, collab alert email, email texts), policy
// pages, FAQ answers and the business details printed on invoices. Logs (emails sent, audit) are history and stay.
//   npm run replace-contact-email -- --dry-run   only counts what it would change
//   npm run replace-contact-email                backs up the documents it changes to server/backups/ first
import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';
import { CONTACT_EMAIL } from '../models/Settings.js';

const OLD = /hello@theposteramigo\.shop/gi;
const HAS_OLD = /hello@theposteramigo\.shop/i;
const dryRun = process.argv.includes('--dry-run');
const BACKUPS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'backups');
const COLLECTIONS = ['settings', 'pages', 'faqs', 'invoices'];

/** Every string in the document that has the old address: [path, new value]. */
function changesIn(value, at = '') {
  if (typeof value === 'string') return HAS_OLD.test(value) ? [[at, value.replace(OLD, CONTACT_EMAIL)]] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => changesIn(v, `${at}.${i}`));
  if (value && typeof value === 'object' && !(value instanceof Date) && !(value instanceof mongoose.Types.ObjectId) && !Buffer.isBuffer(value) && value._bsontype === undefined) {
    return Object.entries(value).flatMap(([k, v]) => changesIn(v, at ? `${at}.${k}` : k));
  }
  return [];
}

async function main() {
  assertEnv();
  dns.setServers(['8.8.8.8', '1.1.1.1']); // some networks cannot look up Atlas's SRV record
  await connectDB();
  const db = mongoose.connection.db;
  console.log(`Database "${db.databaseName}"${dryRun ? ' (dry run: nothing is changed)' : ''}`);
  const backup = {};
  let total = 0;
  for (const name of COLLECTIONS) {
    const docs = await db.collection(name).find({}).toArray();
    let changedDocs = 0;
    for (const doc of docs) {
      const changes = changesIn(doc).filter(([p]) => p !== '_id');
      if (!changes.length) continue;
      changedDocs++;
      console.log(`  ${name} ${doc.slug || doc.number || doc._id}: ${changes.map(([p]) => p).join(', ')}`);
      if (!dryRun) {
        (backup[name] ||= []).push(doc);
        await db.collection(name).updateOne({ _id: doc._id }, { $set: Object.fromEntries(changes) });
      }
    }
    console.log(`${name}: ${changedDocs} of ${docs.length} ${dryRun ? 'would change' : 'changed'}`);
    total += changedDocs;
  }
  if (!dryRun && total) {
    await fs.mkdir(BACKUPS, { recursive: true });
    const file = path.join(BACKUPS, `contact-email-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    await fs.writeFile(file, JSON.stringify(backup, null, 2));
    console.log(`Backup of the ${total} documents before the change: ${file}`);
  }
  console.log(`${total} document${total === 1 ? '' : 's'} ${dryRun ? 'would change' : 'changed'}.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
