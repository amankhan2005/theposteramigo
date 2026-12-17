// Works out the colours, vibes and print quality of posters that do not have them yet:  npm run analyse
//   npm run analyse -- --all   does every poster again
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { assertEnv } from '../config/env.js';
import Product from '../models/Product.js';
import { analyseProduct } from '../utils/analyse.js';

try {
  assertEnv();
  await connectDB();
  const list = await Product.find(process.argv.includes('--all') ? {} : { hash: { $exists: false } });
  for (const p of list) await (await analyseProduct(p)).save();
  const levels = await Product.aggregate([{ $group: { _id: '$quality.level', n: { $sum: 1 } } }]);
  console.log(`${list.length} posters analysed. Print quality at A4: ${levels.map((l) => `${l.n} ${l._id || 'unknown'}`).join(', ')}`);
} catch (err) {
  console.error('Analysis failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
