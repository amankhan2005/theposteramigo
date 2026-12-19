// Adds the settings, policy pages and an admin user. The posters come from import-posters.js.
// Safe to run again: it only adds what is missing and never overwrites your edits.
//   npm run seed           everything
//   npm run create-admin   only the admin user (also resets that admin's password)
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';
import Faq from '../models/Faq.js';
import Page from '../models/Page.js';
import Settings from '../models/Settings.js';
import User from '../models/User.js';
import { ensureStructure } from '../utils/structure.js';
import { upgradeStore } from '../utils/upgrade.js';
import { pages } from './data.js';
import { faqs } from './faqs.js';

const adminOnly = process.argv.includes('--admin-only');

async function seedStore() {
  await upgradeStore();
  await Settings.get();
  await ensureStructure();
  for (const page of pages) await Page.updateOne({ slug: page.slug }, { $setOnInsert: page }, { upsert: true });
  if (!(await Faq.exists({}))) await Faq.insertMany(faqs);
  console.log('Settings, collections, questions and policy pages ready');
}

async function seedAdmin() {
  const email = ((process.env.ADMIN_EMAIL || '').split(',')[0].trim() || 'admin@theposteramigo.shop').toLowerCase();
  const existing = await User.findOne({ email });
  if (existing && !adminOnly) {
    if (existing.role === 'admin') return console.log(`Admin already exists: ${email}`);
    existing.role = 'admin';
    await existing.save();
    return console.log(`Gave admin access to the existing account: ${email}`);
  }
  const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters');
  const user = existing || new User({ name: 'Admin', email });
  user.set({ role: 'admin', password });
  await user.save();
  console.log(`Admin ${existing ? 'password reset' : 'created'}: ${email}`);
  if (!process.env.ADMIN_PASSWORD) console.log(`Admin password (shown only once): ${password}`);
}

try {
  assertEnv();
  await connectDB();
  if (!adminOnly) await seedStore();
  await seedAdmin();
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
