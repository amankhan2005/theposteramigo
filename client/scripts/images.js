// Makes the small, fast web versions of the room photos. Run "npm run images" after you replace any of these:
//   src/assets/hero/hero-bg.jpg                     home page banner
//   src/assets/hero/hero-bg-mobile.jpg              banner on phones (optional)
//   src/assets/sections/build-your-wall-bg.jpg      "Build your wall"
//   src/assets/sections/custom-print-bg.jpg         "Your photo, as a poster"
//   src/assets/mockups/wall-desk.png                the true-size wall (desk and monitor), see src/config/room.js
//   src/assets/mockups/room-frame.jpg               the living room with one frame, see src/config/frame.js
import { access, readdir, rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import sharp from 'sharp';

const at = (path) => new URL(`../src/assets/${path}`, import.meta.url).pathname;
const exists = (path) => access(at(path)).then(() => true, () => false);

// Without hero-bg-mobile.jpg, phones get this part of hero-bg.jpg: the poster wall. Fractions of the picture.
const MOBILE_CROP = { left: 0.468, top: 0, width: 0.532, height: 0.93 };

async function make(source, name, widths, crop) {
  const file = at(source);
  let input = sharp(file);
  if (crop) {
    const { width, height } = await sharp(file).metadata();
    const area = { left: crop.left * width, top: crop.top * height, width: crop.width * width, height: crop.height * height };
    input = input.extract(Object.fromEntries(Object.entries(area).map(([k, v]) => [k, Math.floor(v)])));
  }
  const buffer = await input.png().toBuffer();
  const folder = dirname(at(name));
  for (const old of await readdir(folder)) if (new RegExp(`^${basename(name)}-\\d+\\.(avif|webp)$`).test(old)) await rm(`${folder}/${old}`);
  for (const size of widths) {
    const image = sharp(buffer).resize({ width: size, withoutEnlargement: true }); // never enlarged
    // Full colour detail keeps the red posters sharp
    const avif = await image.clone().avif({ quality: 62, chromaSubsampling: '4:4:4', effort: 6 }).toFile(at(`${name}-${size}.avif`));
    const webp = await image.clone().webp({ quality: 80, smartSubsample: true, effort: 6 }).toFile(at(`${name}-${size}.webp`));
    console.log(`${name}-${size}  ${avif.width}x${avif.height}  avif ${Math.round(avif.size / 1024)} KB, webp ${Math.round(webp.size / 1024)} KB`);
  }
}

await make('hero/hero-bg.jpg', 'hero/hero-bg', [1280, 1920]);
if (await exists('hero/hero-bg-mobile.jpg')) await make('hero/hero-bg-mobile.jpg', 'hero/hero-phone', [480, 800]);
else await make('hero/hero-bg.jpg', 'hero/hero-phone', [480, 800], MOBILE_CROP);
await make('sections/build-your-wall-bg.jpg', 'sections/build-your-wall-bg', [960, 1920]);
await make('sections/custom-print-bg.jpg', 'sections/custom-print-bg', [640, 1280]);
// Three small sample photos for the Custom Print page, cut from the "Build your wall" photo
const EXAMPLES = { camera: [205, 285, 390, 260], ivy: [60, 25, 220, 330], headphones: [1515, 375, 150, 225] };
for (const [name, [left, top, width, height]] of Object.entries(EXAMPLES)) {
  await sharp(at('sections/build-your-wall-bg.jpg')).extract({ left, top, width, height }).resize({ height: 330 }).webp({ quality: 82 }).toFile(at(`sections/example-${name}.webp`));
}
await make('mockups/wall-desk.png', 'mockups/wall-desk', [768, 1536]);
await make('mockups/room-frame.jpg', 'mockups/room-frame', [576, 1152]);
