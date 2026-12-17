import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { UPLOAD_DIR } from './storage.js';

export const VIBES = ['dark', 'colourful', 'minimal', 'pastel', 'black-white'];

// A4 in inches. 220 dots per inch and more is excellent, below 100 looks soft from close by.
const A4 = { w: 8.27, h: 11.69 };
const LEVELS = [[220, 'excellent'], [150, 'good'], [100, 'fair'], [0, 'low']];

/** Print sharpness at A4. The same steps as for customers' own photos. */
export function printQuality(width, height) {
  const dpi = Math.round(Math.min(width / A4.w, height / A4.h));
  return { dpi, level: LEVELS.find(([min]) => dpi >= min)[1] };
}

/** 64 bits that stay nearly the same when a picture is resized or saved again. Written as 16 hex digits. */
export async function pictureHash(input) {
  const px = await sharp(input).rotate().greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let bits = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += px[y * 9 + x] > px[y * 9 + x + 1] ? '1' : '0';
  return BigInt(`0b${bits}`).toString(16).padStart(16, '0');
}

/** How many of the 64 bits differ. Up to 6 means: the same picture. */
export function hashDistance(a, b) {
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let n = 0;
  for (; x; x &= x - 1n) n++;
  return n;
}

const hex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const toRgb = (colour) => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));

/** Hue in degrees, saturation and lightness from 0 to 1. */
export function hsl([r, g, b]) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
}

/** One of 9 colour families, so that a grid can avoid two red posters side by side. */
export function colourFamily(colours = []) {
  // The first real colour says more about a poster than its black or white background
  const list = colours.map((c) => hsl(toRgb(c)));
  const lead = list.find(({ s, l }) => s > 0.25 && l > 0.15 && l < 0.9);
  if (!lead) return !list.length || list[0].l < 0.5 ? 'black' : 'white';
  return ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'][[15, 42, 70, 165, 255, 290, 345].findIndex((end) => lead.h < end)] || 'red';
}

/**
 * What the shop needs to know about a picture: its three main colours, its vibes, how sharp it prints,
 * and a score for picking covers (sharp and colourful pictures win).
 */
export async function analysePicture(input) {
  const { width, height } = await sharp(input).metadata();
  const { data, info } = await sharp(input).rotate().flatten({ background: '#fff' }).resize(72, 72, { fit: 'inside' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const pixels = [];
  for (let i = 0; i < data.length; i += info.channels) pixels.push([data[i], data[i + 1], data[i + 2]]);

  // Group similar colours, then take the biggest groups that do not look alike
  const groups = new Map();
  for (const p of pixels) {
    const key = p.map((v) => v >> 5).join();
    const g = groups.get(key) || groups.set(key, { n: 0, sum: [0, 0, 0] }).get(key);
    g.n += 1;
    p.forEach((v, i) => { g.sum[i] += v; });
  }
  const ranked = [...groups.values()]
    .map(({ n, sum }) => ({ n, rgb: sum.map((v) => v / n) }))
    .map((g) => ({ ...g, weight: g.n * (0.6 + hsl(g.rgb).s) })) // a strong colour counts for more than grey
    .sort((a, b) => b.weight - a.weight);
  const top = [];
  for (const g of ranked) {
    if (top.length === 3) break;
    if (top.every((t) => Math.hypot(...t.rgb.map((v, i) => v - g.rgb[i])) > 60)) top.push(g);
  }
  top.sort((a, b) => b.n - a.n);

  const all = pixels.map(hsl);
  const mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;
  const light = mean(pixels.map(([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255));
  const chroma = pixels.map((p) => (Math.max(...p) - Math.min(...p)) / 255);
  const strong = chroma.filter((c) => c > 0.35).length / pixels.length;
  const spread = (list) => Math.sqrt(mean(list.map((v) => (v - mean(list)) ** 2)));
  const rg = pixels.map(([r, g]) => r - g);
  const yb = pixels.map(([r, g, b]) => (r + g) / 2 - b);
  const colourful = Math.hypot(spread(rg), spread(yb)) + 0.3 * Math.hypot(mean(rg), mean(yb));
  const biggest = Math.max(...[...groups.values()].map((g) => g.n)) / pixels.length;
  const hues = new Set(all.filter(({ s, l }) => s > 0.3 && l > 0.15 && l < 0.9).map(({ h }) => Math.floor(h / 40)));

  const grey = chroma.filter((c) => c < 0.14).length / pixels.length > 0.82;
  const vibes = [];
  if (light < 0.36) vibes.push('dark');
  if (!grey && colourful > 50 && strong > 0.3) vibes.push('colourful');
  if (biggest > 0.36) vibes.push('minimal');
  if (!grey && light > 0.6 && mean(chroma) > 0.06 && mean(chroma) < 0.36) vibes.push('pastel');
  if (grey) vibes.push('black-white');

  const quality = printQuality(width, height);
  return {
    dominantColors: top.map((g) => hex(g.rgb)),
    vibes,
    quality,
    coverScore: Math.round(Math.min(quality.dpi, 220) / 2.2 + Math.min(colourful, 110) / 1.1 - Math.abs(light - 0.5) * 60),
    hash: await pictureHash(input),
  };
}

/** The picture of a saved product, from this computer or from Cloudinary. */
export async function readPicture(url) {
  if (url.startsWith('/uploads/')) return fs.readFile(path.join(UPLOAD_DIR, url.slice('/uploads/'.length)));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Picture answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Never throws: a product without these details still sells. */
export async function analyseProduct(product) {
  try {
    product.set(await analysePicture(await readPicture(product.images[0].url)));
  } catch (err) {
    console.error(`Could not analyse the picture of ${product.slug}:`, err.message);
  }
  return product;
}
