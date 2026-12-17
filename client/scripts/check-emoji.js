// Fails if there is an emoji anywhere in the client or server source:  npm run check-emoji
// The site uses lucide-react icons only. "npm run build" runs this first.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SKIP = new Set(['node_modules', 'dist', 'uploads', '.vite']);
const TEXT = /\.(jsx?|mjs|css|html|json|svg|md|txt|example)$/;
// Pictographs, dingbats (ticks, crosses, hearts, stars), flags, skin tones and the "show as emoji" mark. Not ©, ® or ™.
const EMOJI = /(?![©®™])[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\u{2600}-\u{27BF}\u{FE0F}\u{20E3}]/u;

async function* files(path) {
  const info = await stat(path).catch(() => null); // the server folder may not be there when only the client is deployed
  if (!info) return;
  if (info.isFile()) { if (TEXT.test(path)) yield path; return; }
  for (const name of await readdir(path)) if (!SKIP.has(name) && name !== 'package-lock.json') yield* files(join(path, name));
}

let found = 0;
let checked = 0;
for (const start of ['client', 'server', 'README.md']) {
  for await (const file of files(join(ROOT, start))) {
    checked += 1;
    (await readFile(file, 'utf8')).split('\n').forEach((line, i) => {
      const match = line.match(EMOJI);
      if (!match) return;
      found += 1;
      console.error(`${relative(ROOT, file)}:${i + 1}  U+${match[0].codePointAt(0).toString(16).toUpperCase()}  ${line.trim().slice(0, 100)}`);
    });
  }
}
console.log(found ? `\n${found} line${found > 1 ? 's' : ''} with emoji. Use a lucide-react icon or plain words.` : `No emoji in ${checked} files`);
process.exitCode = found ? 1 : 0;
