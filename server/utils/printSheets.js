import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import { captionSize, FILTER_MATRIX, polaroidLayout } from './polaroids.js';
import { readOriginal } from './storage.js';

const FONT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'Kalam-Regular.ttf');
const A4 = { w: 8.268, h: 11.693 };
const MARGIN = 0.2; // most printers cannot print closer to the edge
const GAP = 0.12; // at least this much between two polaroids, for the cut marks
const DPI = 400;
const pt = (inches) => inches * 72;

/** The most polaroids that fit on an A4 sheet, upright or turned, and where each one goes. */
export function sheetGrid({ widthIn, heightIn }) {
  const fit = (room, size) => Math.max(0, Math.floor((room - 2 * MARGIN + GAP) / (size + GAP)));
  const ways = [{ W: A4.w, H: A4.h }, { W: A4.h, H: A4.w }].map((page) => ({ ...page, cols: fit(page.W, widthIn), rows: fit(page.H, heightIn) }));
  const best = ways[1].cols * ways[1].rows > ways[0].cols * ways[0].rows ? ways[1] : ways[0];
  const { W, H, cols, rows } = best;
  if (!cols || !rows) throw new Error('This polaroid size does not fit on an A4 sheet');
  const spread = (room, size, n) => {
    const gap = n > 1 ? Math.min(0.32, (room - 2 * MARGIN - n * size) / (n - 1)) : 0;
    const start = (room - n * size - (n - 1) * gap) / 2;
    return { gap, at: Array.from({ length: n }, (_, i) => start + i * (size + gap)) };
  };
  const x = spread(W, widthIn, cols);
  const y = spread(H, heightIn, rows);
  return { W, H, landscape: W > H, gap: Math.min(x.gap || 1, y.gap || 1), spots: y.at.flatMap((top) => x.at.map((left) => ({ left, top }))) };
}

/** The chosen part of a photo at print size, with its filter. */
export async function printPicture(original, { crop, filter }, photo) {
  // Turn it the way the phone held it first: the customer placed the photo in that position
  let image = sharp(await sharp(original).autoOrient().toBuffer());
  if (crop.rotate) image = sharp(await image.rotate(crop.rotate).toBuffer());
  const { width, height } = await image.metadata();
  const left = Math.min(width - 1, Math.round(crop.x * width));
  const top = Math.min(height - 1, Math.round(crop.y * height));
  const area = { left, top, width: Math.max(1, Math.min(width - left, Math.round(crop.w * width))), height: Math.max(1, Math.min(height - top, Math.round(crop.h * height))) };
  image = image.extract(area).flatten({ background: '#fff' }).toColourspace('srgb').removeAlpha();
  image = sharp(await image.toBuffer()).resize({ width: Math.min(area.width, Math.round(photo.w * DPI)), height: Math.round((Math.min(area.width, photo.w * DPI) * photo.h) / photo.w), fit: 'fill' });
  if (FILTER_MATRIX[filter]) image = image.recomb(FILTER_MATRIX[filter]);
  return image.jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer();
}

/** Cut lines at the corners, just outside the paper edge, so nothing is left on the print. */
function cutMarks(doc, { left, top }, { widthIn, heightIn }, gap) {
  const off = 0.02;
  const long = Math.min(0.16, Math.max(0.03, gap / 2 - off));
  doc.lineWidth(0.5).strokeColor('#555');
  for (const [x, sx] of [[left, -1], [left + widthIn, 1]]) {
    for (const [y, sy] of [[top, -1], [top + heightIn, 1]]) {
      doc.moveTo(pt(x + sx * off), pt(y)).lineTo(pt(x + sx * (off + long)), pt(y));
      doc.moveTo(pt(x), pt(y + sy * off)).lineTo(pt(x), pt(y + sy * (off + long)));
    }
  }
  doc.stroke();
}

/**
 * Writes a print-ready PDF to a stream: A4 sheets filled with the polaroids of one pack, in the customer's order,
 * repeats included. Print it at 100 %, not "fit to page".
 */
export async function writeSheets(out, { pack, orderNumber, packName, copiesNote = '' }) {
  const grid = sheetGrid(pack);
  const layout = polaroidLayout(pack);
  const prints = pack.prints.flatMap((p) => Array(p.copies).fill(p));
  const sheets = Math.ceil(prints.length / grid.spots.length);
  // Every photo first, a few at a time. If one cannot be opened, nothing has been sent yet
  const pictures = new Map();
  const waiting = [...pack.prints];
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let p = waiting.shift(); p; p = waiting.shift()) pictures.set(p, await printPicture(await readOriginal(p.photo), p, layout.photo));
  }));
  const doc = new PDFDocument({ autoFirstPage: false, size: [pt(A4.w), pt(A4.h)], margin: 0, info: { Title: `${orderNumber} ${packName}`, Author: 'The Poster Amigo' } });
  doc.pipe(out);
  doc.registerFont('Caption', FONT);

  for (let s = 0; s < sheets; s++) {
    doc.addPage({ size: [pt(A4.w), pt(A4.h)], layout: grid.landscape ? 'landscape' : 'portrait', margin: 0 });
    const onSheet = prints.slice(s * grid.spots.length, (s + 1) * grid.spots.length);
    for (const [i, print] of onSheet.entries()) {
      const spot = grid.spots[i];
      const x = spot.left + layout.photo.x;
      const y = spot.top + layout.photo.y;
      if (Buffer.isBuffer(pictures.get(print))) pictures.set(print, doc.openImage(pictures.get(print))); // a repeated photo is stored in the file once
      doc.image(pictures.get(print), pt(x), pt(y), { width: pt(layout.photo.w), height: pt(layout.photo.h) });
      if (print.caption) {
        doc.font('Caption').fontSize(100);
        const size = pt(captionSize(layout, doc.widthOfString(print.caption) / 100));
        doc.fontSize(size).fillColor('#111');
        // 0.36 of the letter height below the middle puts the letters in the middle of the strip
        const baseline = pt(spot.top + layout.strip.y + layout.strip.h * 0.47) + size * 0.3;
        doc.text(print.caption, pt(spot.left + layout.photo.x + layout.photo.w / 2) - doc.widthOfString(print.caption) / 2, baseline, { lineBreak: false, baseline: 'alphabetic' });
      }
      cutMarks(doc, spot, pack, grid.gap);
    }
    doc.font('Helvetica').fontSize(7).fillColor('#555').text(`${orderNumber} · ${packName}${copiesNote} · sheet ${s + 1} of ${sheets} · print at 100 %`, pt(0.3), pt(0.07), { lineBreak: false });
  }
  doc.end();
}
