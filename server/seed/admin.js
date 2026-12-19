// Make an admin, or reset an admin's password, by answering questions: no ADMIN_EMAIL or ADMIN_PASSWORD needed.
//   npm run admin
// It asks for the email, then the password twice without showing it. A new email gets a new admin account; an
// existing account becomes an admin and gets the new password. Every session of that account ends (tokenVersion).
// The password is never printed, logged or saved anywhere except as a bcrypt hash in the database.
// It needs MONGO_URI (server/.env) to know which database to change, and says which one it changed.
import readline from 'node:readline';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import User from '../models/User.js';

const MIN = 10;
const MAX = 72; // bcrypt reads at most 72 bytes

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer.trim()); }));
}

/** Reads a line without echoing it: nothing typed appears on screen. */
function askHidden(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('Run this in a terminal, so the password can be typed in without showing it.');
  stdout.write(question);
  return new Promise((resolve, reject) => {
    let typed = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const done = (fn) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      stdout.write('\n');
      fn();
    };
    function onData(chunk) {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') return done(() => resolve(typed));
        if (ch === '\u0003') return done(() => reject(new Error('Stopped. Nothing was changed.')));
        if (ch === '\u007f' || ch === '\b') typed = typed.slice(0, -1);
        else if (ch >= ' ') typed += ch;
      }
      return undefined;
    }
    stdin.on('data', onData);
  });
}

async function main() {
  if (!env.mongoUri) throw new Error('MONGO_URI is missing. Put it in server/.env first.');
  const email = (await ask('Admin email: ')).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That is not an email address. Nothing was changed.');

  let password;
  for (;;) {
    password = await askHidden(`Password (at least ${MIN} characters, hidden): `);
    if (password.length < MIN) { console.log(`Too short: use at least ${MIN} characters.`); continue; }
    if (Buffer.byteLength(password) > MAX) { console.log(`Too long: use at most ${MAX} characters.`); continue; }
    if ((await askHidden('Type it again: ')) === password) break;
    console.log('The two did not match. Try again.');
  }

  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  const { host } = mongoose.connection;
  const where = `database "${mongoose.connection.name}" on ${host}`;
  const user = await User.findOne({ email }).select('+password');
  if (user) {
    const was = user.role;
    user.role = 'admin';
    user.password = password; // hashed with bcrypt when saved
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.passwordChangedAt = new Date();
    await user.save();
    console.log(was === 'admin' ? `Password reset for the admin ${email} (${where}). Their other sessions are logged out.` : `${email} is now an admin, with the new password (${where}).`);
  } else {
    const name = (await ask('Name (Enter for "Admin"): ')) || 'Admin';
    await User.create({ name, email, password, role: 'admin', passwordChangedAt: new Date() });
    console.log(`Admin account made for ${email} (${where}).`);
  }
  console.log(`Log in at ${env.adminUrl} with this email and password.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
