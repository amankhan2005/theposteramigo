import fs from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import Order, { CONFIRMED } from '../models/Order.js';
import { ApiError } from '../utils/ApiError.js';
import { normalizeOrder } from '../utils/orderShape.js';
import { FONTS } from '../utils/invoice.js';
import { printPicture } from '../utils/printSheets.js';
import { readOriginal, UPLOAD_DIR } from '../utils/storage.js';

/** Orders that still need printing. */
const WAITING = ['new', 'confirmed', 'printing'];
const GROUPS = [
  ['pocket', 'Pocket (A6)'], ['a5', 'A5'], ['a4', 'A4'], ['a3', 'A3'], ['13x19', '13 × 19 in'],
  ['split', 'Split, 3 × A4'], ['split-a3', 'Split, 3 × A3'], ['split-13x19', 'Split, 3 × 13 × 19 in'], ['polaroids', 'Polaroid packs'],
];

/**
 * Every print that is waiting, one line per poster, grouped by paper size. A wall becomes one line per spot,
 * and a set one line per set in the size of its posters.
 */
export function printsOf(order) {
  const base = { orderId: order._id, orderNumber: order.orderNumber, status: order.orderStatus, customer: order.shippingAddress?.name };
  return order.items.flatMap((item, line) => {
    if (item.extra) return [];
    if (item.wall) {
      return item.wall.slots.map((s) => ({ ...base, line, size: s.size, title: s.title, code: s.code, image: s.image, isCustom: Boolean(s.isCustom), customImage: s.customImage, crop: s.crop, qty: item.qty, from: `${item.wall.name}, spot ${s.n}` }));
    }
    if (item.size === 'set') return [{ ...base, line, size: item.setSize || 'a4', title: `${item.title} (set of ${item.count || '?'})`, code: item.code, image: item.image, qty: item.qty * (item.count || 1), from: 'Set: print every poster of it' }];
    return [{ ...base, line, size: item.size || item.type || 'a4', title: item.title, code: item.code, image: item.image, isCustom: item.isCustom, customImage: item.customImage, crop: item.crop, qty: item.qty }];
  });
}

export const waitingOrders = (ids) => Order.find({ $and: [CONFIRMED, { orderStatus: { $in: WAITING } }, ...(ids?.length ? [{ _id: { $in: ids } }] : [])] }).sort({ createdAt: 1 }).lean().then((orders) => orders.map(normalizeOrder));

export async function printQueue(_req, res) {
  const prints = (await waitingOrders()).flatMap(printsOf);
  const groups = GROUPS.map(([size, name]) => {
    const lines = prints.filter((p) => p.size === size).map(({ customImage, crop, ...p }) => ({ ...p, photo: customImage?.url }));
    return { size, name, count: lines.reduce((n, l) => n + l.qty, 0), lines };
  }).filter((g) => g.lines.length);
  res.json({ groups, orders: new Set(prints.map((p) => String(p.orderId))).size });
}

// ---------- Pocket print sheets: four A6 prints on one A4 sheet

const A4 = { w: 8.268, h: 11.693 };
const CELL = { w: A4.w / 2, h: A4.h / 2 }; // A6 is exactly a quarter of A4
const BORDER = 0.16; // white edge inside each print, so nothing is lost where printers cannot reach
const ART = { w: CELL.w - BORDER * 2, h: CELL.h - BORDER * 2 };
const DPI = 300;
const pt = (inches) => inches * 72;

/** The picture of a shop poster at print size, cut to fill the pocket shape from the middle. */
export async function posterPicture(url) {
  let buffer;
  if (url.startsWith('/uploads/')) buffer = await fs.readFile(path.join(UPLOAD_DIR, url.slice('/uploads/'.length)));
  else {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Could not open ${url}: ${res.status}`);
    buffer = Buffer.from(await res.arrayBuffer());
  }
  return sharp(buffer).autoOrient().resize({ width: Math.round(ART.w * DPI), height: Math.round(ART.h * DPI), fit: 'cover' }).flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer();
}

/**
 * Print-ready PDF of every pocket poster waiting (or of the chosen orders): four per A4, repeats included, with cut
 * marks on the middle lines and the order ID on each print. Print at 100 %, then cut along the middle lines.
 */
export async function pocketSheets(req, res) {
  const ids = req.valid.query.ids;
  const prints = (await waitingOrders(ids)).flatMap(printsOf).filter((p) => p.size === 'pocket');
  if (!prints.length) throw new ApiError(404, 'No pocket posters are waiting to be printed');
  await writePocketSheets(res, prints, () => {
    // Only once every picture opened, so a failure still gets a proper error message
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${req.valid.query.download ? 'attachment' : 'inline'}; filename="pocket-posters-${new Date().toISOString().slice(0, 10)}.pdf"`);
  });
}

/** The pocket lines of one order, as printsOf gives them: for "Download print file". */
export const pocketPrintsOf = (order) => printsOf(normalizeOrder(order)).filter((p) => p.size === 'pocket');

/** Writes the pocket sheets PDF of these prints (from printsOf; qty repeats them) to a stream. */
export async function writePocketSheets(out, lines, ready = () => {}) {
  const prints = lines.flatMap((p) => Array(p.qty).fill(p));

  // Each picture once, even when it is printed many times
  const pictures = new Map();
  const keyOf = (p) => p.customImage?.public_id ? `${p.customImage.public_id}:${JSON.stringify(p.crop || '')}` : p.image;
  const waiting = [...new Map(prints.map((p) => [keyOf(p), p])).values()];
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let p = waiting.shift(); p; p = waiting.shift()) {
      pictures.set(keyOf(p), p.customImage?.public_id
        ? await printPicture(await readOriginal(p.customImage), { crop: p.crop || { x: 0, y: 0, w: 1, h: 1, rotate: 0 }, filter: 'original' }, ART)
        : await posterPicture(p.image));
    }
  }));

  ready();
  const doc = new PDFDocument({ autoFirstPage: false, size: [pt(A4.w), pt(A4.h)], margin: 0, info: { Title: 'Pocket posters', Author: 'The Poster Amigo' } });
  doc.pipe(out);
  doc.registerFont('sans', FONTS.sans);
  const opened = new Map();
  const sheets = Math.ceil(prints.length / 4);
  for (let s = 0; s < sheets; s++) {
    doc.addPage({ size: [pt(A4.w), pt(A4.h)], margin: 0 });
    prints.slice(s * 4, s * 4 + 4).forEach((p, i) => {
      const left = (i % 2) * CELL.w;
      const top = Math.floor(i / 2) * CELL.h;
      const key = keyOf(p);
      if (!opened.has(key)) opened.set(key, doc.openImage(pictures.get(key)));
      doc.image(opened.get(key), pt(left + BORDER), pt(top + BORDER), { width: pt(ART.w), height: pt(ART.h) });
      // The order ID goes on the edge next to the middle line, where every printer can print
      const label = `${p.orderNumber} · ${p.code || 'Customer photo'} · ${s + 1}/${sheets}`;
      const y = i < 2 ? top + CELL.h - BORDER + 0.04 : top + 0.05;
      doc.font('sans').fontSize(5.5).fillColor('#666').text(label, pt(left + BORDER), pt(y), { width: pt(ART.w), align: 'center', lineBreak: false });
    });
    // Cut marks on the middle lines, at the edges and in the centre
    doc.lineWidth(0.5).strokeColor('#444');
    const midX = pt(A4.w / 2);
    const midY = pt(A4.h / 2);
    for (const [y0, y1] of [[0.12, 0.3], [A4.h - 0.3, A4.h - 0.12]]) doc.moveTo(midX, pt(y0)).lineTo(midX, pt(y1));
    for (const [x0, x1] of [[0.12, 0.3], [A4.w - 0.3, A4.w - 0.12]]) doc.moveTo(pt(x0), midY).lineTo(pt(x1), midY);
    doc.moveTo(midX - 6, midY).lineTo(midX + 6, midY).moveTo(midX, midY - 6).lineTo(midX, midY + 6);
    doc.stroke();
  }
  doc.end();
}

