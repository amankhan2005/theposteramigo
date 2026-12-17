// First-time setup: makes server/.env if there is none. "npm run setup" then fills the database and imports the posters.
// An existing .env is never changed.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const file = new URL('.env', root);
const exists = await fs.access(file).then(() => true, () => false);

if (exists) {
  console.log('Using your existing server/.env');
} else {
  const values = {
    MONGO_URI: 'mongodb://127.0.0.1:27017/theposteramigo',
    JWT_SECRET: crypto.randomBytes(32).toString('hex'),
    ADMIN_PASSWORD: crypto.randomBytes(9).toString('base64url'),
  };
  let text = await fs.readFile(new URL('.env.example', root), 'utf8');
  for (const [key, value] of Object.entries(values)) text = text.replace(new RegExp(`^${key}=$`, 'm'), `${key}=${value}`);
  await fs.writeFile(file, text, { mode: 0o600 });
  console.log('Created server/.env for a MongoDB database on this computer. Your admin email and password are in that file.');
}
