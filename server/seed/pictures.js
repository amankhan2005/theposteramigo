// Shared by the import scripts: find the poster folder, make a picture A4 and store it.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { UPLOAD_DIR } from '../utils/storage.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const A4 = 210 / 297;

export async function findPosterFolder() {
  // The folder name may have stray spaces around it.
  const name = (await fs.readdir(ROOT)).find((n) => n.trim().toLowerCase() === 'posters');
  if (!name) throw new Error('No "posters" folder found at the top of the project');
  return path.join(ROOT, name);
}

/** The most typical colour of a thin strip along one edge, and how much the strip varies. */
async function edge(image, { width, height }, side) {
  const t = Math.max(2, Math.round(Math.min(width, height) * 0.012));
  const area = { top: { left: 0, top: 0, width, height: t }, bottom: { left: 0, top: height - t, width, height: t }, left: { left: 0, top: 0, width: t, height }, right: { left: width - t, top: 0, width: t, height } }[side];
  const strip = await sharp(image).extract(area).png().toBuffer();
  const { channels } = await sharp(strip).stats();
  const { data, info } = await sharp(strip).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const median = (c) => {
    const values = [];
    for (let i = c; i < data.length; i += info.channels) values.push(data[i]);
    return values.sort((a, b) => a - b)[values.length >> 1];
  };
  return { colour: [0, 1, 2].map(median), noise: Math.max(...channels.slice(0, 3).map((c) => c.stdev)) };
}

/**
 * Make a picture exactly A4 in shape, or another shape (ratio: width / height), like three A4s side by side for a split.
 *   "cut" from the centre, "top" / "bottom" cut away the other end, "fill" adds space in the colour of the edge,
 *   "fill-top" adds all of it at the top.
 *   Without a choice: plain edges are filled, so that no text gets lost, and the rest is cut from the centre.
 */
export async function toA4(file, { trim = [0, 0, 0, 0], fit, ratio: shape = A4 } = {}) {
  const upright = await sharp(file).rotate().flatten({ background: '#fff' }).toColourspace('srgb').png().toBuffer();
  const full = await sharp(upright).metadata();
  const [l, t, r, b] = trim.map((v, i) => Math.round(v * (i % 2 ? full.height : full.width)));
  const size = { width: full.width - l - r, height: full.height - t - b };
  const image = await sharp(upright).extract({ left: l, top: t, ...size }).png().toBuffer();
  const ratio = size.width / size.height;
  const wide = ratio > shape;

  let how = fit;
  const sides = wide ? ['top', 'bottom'] : ['left', 'right'];
  const edges = await Promise.all(sides.map((s) => edge(image, size, s)));
  if (!how) how = Math.abs(ratio / shape - 1) > 0.035 && edges.every((e) => e.noise < 16) ? 'fill' : 'cut';

  let out = sharp(image);
  if (how.startsWith('fill')) {
    const missing = wide ? Math.round(size.width / shape) - size.height : Math.round(size.height * shape) - size.width;
    const parts = how === 'fill-top' && wide ? [missing, 0] : [Math.floor(missing / 2), Math.ceil(missing / 2)];
    for (const [i, side] of sides.entries()) {
      if (!parts[i]) continue;
      const [red, green, blue] = edges[i].colour;
      out = sharp(await out.extend({ [side]: parts[i], background: { r: red, g: green, b: blue } }).png().toBuffer());
    }
  } else {
    const keep = wide ? { width: Math.round(size.height * shape), height: size.height } : { width: size.width, height: Math.round(size.width / shape) };
    const spare = size.height - keep.height;
    out = out.extract({ ...keep, left: Math.round((size.width - keep.width) / 2), top: how === 'top' ? 0 : how === 'bottom' ? spare : Math.round(spare / 2) });
  }
  const buffer = await sharp(await out.png().toBuffer()).resize({ width: Math.round(3508 * Math.min(shape, 3 * A4)), height: 3508, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer();
  return { buffer, how };
}

/** Save a picture in Cloudinary, or in server/uploads when Cloudinary is not set up. folder is like "products/pop". */
export async function storePicture(buffer, folder, name) {
  if (env.cloudinaryReady) {
    const send = () => new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder, public_id: name, overwrite: true, timeout: 180000 }, (err, res) => (err ? reject(new Error(err.message)) : resolve(res)))
        .end(buffer);
    });
    for (let tries = 1; ; tries++) {
      try {
        const up = await send();
        return { url: up.secure_url, public_id: up.public_id };
      } catch (err) {
        if (tries === 4) throw err;
        console.log(`  Upload of ${name} failed (${err.message}), trying again`);
        await new Promise((r) => setTimeout(r, 5000 * tries));
      }
    }
  }
  await fs.mkdir(path.join(UPLOAD_DIR, folder), { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, folder, `${name}.jpg`), buffer);
  return { url: `/uploads/${folder}/${name}.jpg`, public_id: `local/${folder}/${name}.jpg` };
}

/** Moves a file into a folder. It never writes over another file, and it returns the new place. */
export async function moveFile(file, folder) {
  await fs.mkdir(folder, { recursive: true });
  const { name, ext } = path.parse(file);
  for (let n = 1; ; n++) {
    const to = path.join(folder, n === 1 ? name + ext : `${name}-${n}${ext}`);
    if (await fs.access(to).then(() => true, () => false)) continue; // never write over another file
    await fs.rename(file, to);
    return to;
  }
}
