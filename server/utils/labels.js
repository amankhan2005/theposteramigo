// Shipping labels and packing slips, as a PDF to print: 4 × 6 inch for thermal label printers, or A4 with 4 labels.
import bwipjs from 'bwip-js';
import { env } from '../config/env.js';
import { balanceOf, indianNumber } from './money.js';
import { newPdf, pdfBuffer } from './invoice.js';

const INK = '#111111';
const GREY = '#555555';
const IN = 72; // points in an inch
const SIZE = { pocket: 'Pocket (A6)', set: 'Set', wall: 'Wall', a5: 'A5', a4: 'A4', a3: 'A3', '13x19': '13 × 19 in', split: '3 × A4', 'split-a3': '3 × A3', 'split-13x19': '3 × 13 × 19 in', pack: 'Pack' };

const barcode = (text) => bwipjs.toBuffer({ bcid: 'code128', text, scale: 3, height: 11, includetext: false });
const qrcode = (text) => bwipjs.toBuffer({ bcid: 'qrcode', text, scale: 4, eclevel: 'M' });

/** One label inside the box x, y, w, h (points). Everything is sized from the box, so it fits both formats. */
async function drawLabel(doc, order, settings, { x, y, w, h }) {
  const pad = 12;
  const L = x + pad;
  const W = w - pad * 2;
  const b = settings.business || {};
  const a = order.shippingAddress;
  const { due } = balanceOf(order);
  const cod = order.paymentMethod === 'cod' && due > 0;
  const items = order.items.reduce((n, i) => n + i.qty, 0);

  doc.lineWidth(1.5).strokeColor(INK).rect(x + 4, y + 4, w - 8, h - 8).stroke();
  let cy = y + pad + 2;

  // FROM
  doc.font('bold').fontSize(7).fillColor(GREY).text('FROM', L, cy, { characterSpacing: 1 });
  doc.font('bold').fontSize(8.5).fillColor(INK).text(b.name || 'The Poster Amigo', L, doc.y + 1, { width: W });
  const from = [...(b.address || '').split('\n').map((s) => s.trim()).filter(Boolean), b.phone && `Phone: ${b.phone}`].filter(Boolean).join(', ');
  if (from) doc.font('sans').fontSize(7.5).fillColor(INK).text(from, L, doc.y, { width: W, lineGap: 0.5 });
  cy = doc.y + 6;
  doc.moveTo(x + 4, cy).lineTo(x + w - 4, cy).lineWidth(1).stroke();
  cy += 8;

  // TO
  doc.font('bold').fontSize(8).fillColor(GREY).text('TO', L, cy, { characterSpacing: 1 });
  doc.font('bold').fontSize(14).fillColor(INK).text(a.name, L, doc.y + 1, { width: W });
  doc.font('sans').fontSize(10.5).text([a.address, a.landmark && `Landmark: ${a.landmark}`, `${a.city}, ${a.state}`].filter(Boolean).join('\n'), L, doc.y + 1, { width: W, lineGap: 1 });
  doc.font('display').fontSize(30).text(`PIN ${a.pincode}`, L, doc.y + 3, { width: W });
  doc.font('bold').fontSize(12).text(`Phone: ${a.phone}`, L, doc.y + 1, { width: W });
  cy = doc.y + 8;

  // COD or prepaid, and the parcel
  const boxH = 30;
  doc.lineWidth(2).rect(L, cy, W * 0.58, boxH).stroke();
  doc.font('display').fontSize(cod ? 17 : 19).fillColor(INK).text(cod ? `COD: ₹${indianNumber(due)}` : 'PREPAID', L, cy + (cod ? 6 : 4), { width: W * 0.58, align: 'center' });
  const side = L + W * 0.58 + 8;
  doc.font('sans').fontSize(8.5).text(`Items: ${items}`, side, cy + 1, { width: W * 0.42 - 8 });
  doc.text('Weight: ________ g', side, doc.y + 4, { width: W * 0.42 - 8 });
  cy += boxH + 8;
  if (order.courier || order.trackingId) {
    doc.font('bold').fontSize(9).text([order.courier, order.trackingId && `Tracking: ${order.trackingId}`].filter(Boolean).join('  ·  '), L, cy, { width: W });
    cy = doc.y + 6;
  }

  // Barcode and QR code: the order ID, and the order in the admin panel for whoever scans it
  const bottom = y + h - pad - 22;
  const codeH = Math.min(70, bottom - cy - 4);
  if (codeH > 30) {
    const qrSize = codeH;
    doc.image(await barcode(order.orderNumber), L, cy, { width: W - qrSize - 10, height: codeH - 14 });
    doc.font('bold').fontSize(10).text(order.orderNumber, L, cy + codeH - 12, { width: W - qrSize - 10, align: 'center' });
    doc.image(await qrcode(`${env.adminUrl}/orders/${order._id}`), L + W - qrSize, cy, { width: qrSize, height: qrSize });
  }
  doc.rect(x + 4, y + h - 4 - 24, w - 8, 24).fill(INK);
  doc.font('bold').fontSize(8.5).fillColor('#FFFFFF').text('Handle with care · Posters inside · Do not fold', x + 4, y + h - 4 - 16, { width: w - 8, align: 'center' });
  doc.fillColor(INK);
}

/** A list of what goes in the box, with squares to tick while packing. */
function drawSlip(doc, order, { x, y, w, h }) {
  const L = x + 16;
  const W = w - 32;
  const a = order.shippingAddress;
  doc.font('display').fontSize(20).fillColor(INK).text('PACKING SLIP', L, y + 16, { width: W });
  doc.font('sans').fontSize(9).fillColor(GREY).text(`${order.orderNumber} · ${new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })} · ${a.name}, ${a.city}`, L, doc.y + 2, { width: W });
  let cy = doc.y + 10;
  doc.moveTo(L, cy).lineTo(L + W, cy).lineWidth(1).strokeColor(INK).stroke();
  cy += 8;
  for (const item of order.items) {
    if (cy > y + h - 60) {
      doc.font('sans').fontSize(9).text('More items continue on the next slip.', L, cy);
      break;
    }
    doc.lineWidth(1.2).rect(L, cy + 1, 11, 11).stroke();
    doc.font('bold').fontSize(10).fillColor(INK).text(`${item.qty} ×  ${item.title}`, L + 20, cy, { width: W - 20 });
    doc.font('sans').fontSize(8.5).fillColor(GREY).text([item.code, item.extra ? '' : SIZE[item.size] || 'A4', item.isCustom ? 'customer photo' : ''].filter(Boolean).join(' · '), L + 20, doc.y + 1, { width: W - 20 });
    cy = doc.y + 8;
  }
  const count = order.items.reduce((n, i) => n + i.qty, 0);
  doc.font('bold').fontSize(10).fillColor(INK).text(`${count} item${count === 1 ? '' : 's'} in total`, L, Math.max(cy, y + h - 60), { width: W });
  if (order.notes) doc.font('sans').fontSize(8.5).fillColor(GREY).text(`Note: ${order.notes}`, L, doc.y + 2, { width: W, height: 30, ellipsis: true });
}

/**
 * Labels for orders. format: "4x6" (one label per page) or "a4" (four per sheet, cut along the lines).
 * slip: add a packing slip for each order (after its label on 4 × 6, on sheets of two after the labels on A4).
 */
export async function labelsPdf(orders, settings, { format = '4x6', slip = false } = {}) {
  if (format === '4x6') {
    const doc = newPdf({ size: [4 * IN, 6 * IN], margin: 0, autoFirstPage: false, info: { Title: 'Shipping labels' } });
    for (const order of orders) {
      doc.addPage();
      await drawLabel(doc, order, settings, { x: 0, y: 0, w: 4 * IN, h: 6 * IN });
      if (slip) {
        doc.addPage();
        drawSlip(doc, order, { x: 0, y: 0, w: 4 * IN, h: 6 * IN });
      }
    }
    return pdfBuffer(doc);
  }
  const doc = newPdf({ size: 'A4', margin: 0, autoFirstPage: false, info: { Title: 'Shipping labels' } });
  const [PW, PH] = [595.28, 841.89];
  const cell = { w: PW / 2, h: PH / 2 };
  for (let i = 0; i < orders.length; i += 4) {
    doc.addPage();
    // cut lines
    doc.save().lineWidth(0.5).dash(4, { space: 4 }).strokeColor('#999999').moveTo(PW / 2, 0).lineTo(PW / 2, PH).moveTo(0, PH / 2).lineTo(PW, PH / 2).stroke().undash().restore();
    for (const [n, order] of orders.slice(i, i + 4).entries()) {
      await drawLabel(doc, order, settings, { x: (n % 2) * cell.w + 6, y: Math.floor(n / 2) * cell.h + 6, w: cell.w - 12, h: cell.h - 12 });
    }
  }
  if (slip) {
    for (let i = 0; i < orders.length; i += 2) {
      doc.addPage();
      doc.save().lineWidth(0.5).dash(4, { space: 4 }).strokeColor('#999999').moveTo(0, PH / 2).lineTo(PW, PH / 2).stroke().undash().restore();
      orders.slice(i, i + 2).forEach((order, n) => drawSlip(doc, order, { x: 20, y: n * (PH / 2) + 10, w: PW - 40, h: PH / 2 - 20 }));
    }
  }
  return pdfBuffer(doc);
}
