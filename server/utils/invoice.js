// Invoices: numbers, what is printed on them, and the A4 PDF.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { nextNumber } from '../models/Counter.js';
import Invoice from '../models/Invoice.js';
import Order from '../models/Order.js';
import { normalizeOrder } from './orderShape.js';
import Settings from '../models/Settings.js';
import { balanceOf, indianNumber, rupeesInWords } from './money.js';
import { METHOD_LABEL, PAYMENT_LABEL } from './orderEmails.js';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
export const FONTS = { sans: path.join(ASSETS, 'Rubik-Regular.ttf'), medium: path.join(ASSETS, 'Rubik-Medium.ttf'), bold: path.join(ASSETS, 'Rubik-Bold.ttf'), display: path.join(ASSETS, 'Anton-Regular.ttf') };
export const LOGO = path.join(ASSETS, 'logo.png');
const IST = 5.5 * 3600 * 1000;

/** The Indian financial year a date falls in, April to March: "2026-27". */
export function financialYear(date = new Date()) {
  const d = new Date(new Date(date).getTime() + IST);
  const start = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export const invoiceNumber = (year, seq) => `TPA/${year}/${String(seq).padStart(4, '0')}`;

/** The next number of a financial year. The counter only goes up, so a number is never given twice. */
export async function nextInvoiceNumber(date = new Date()) {
  const year = financialYear(date);
  const seq = await nextNumber(`invoice-${year}`);
  return { number: invoiceNumber(year, seq), financialYear: year, seq };
}

const SIZE = { pocket: 'Pocket (A6)', set: 'Set', wall: 'Wall', a5: 'A5', a4: 'A4', a3: 'A3', '13x19': '13 × 19 in', split: '3 × A4', 'split-a3': '3 × A3', 'split-13x19': '3 × 13 × 19 in', pack: 'Pack' };
const addressLines = (a) => [a.address, a.landmark && `Landmark: ${a.landmark}`, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean);

/** Everything printed on the invoice, frozen at this moment. */
export function invoiceSnapshot(doc, settings, { number, version, date }) {
  const order = normalizeOrder(doc); // an old order may lack payments or offers
  const business = { ...(settings.business?.toObject?.() || settings.business || {}) };
  business.email ||= settings.contactEmail;
  const a = order.shippingAddress;
  const { net, due } = balanceOf(order);
  const party = { name: a.name, phone: a.phone, email: a.email || '', lines: addressLines(a), state: a.state };
  let tax = null;
  if (business.gstin) {
    const rate = Number(business.gstRate) || 0;
    const taxable = Math.round((order.total / (1 + rate / 100)) * 100) / 100;
    const amount = Math.round((order.total - taxable) * 100) / 100;
    const local = business.state && business.state === a.state;
    tax = { rate, hsn: business.hsn, taxable, amount, ...(local ? { cgst: amount / 2, sgst: amount / 2 } : { igst: amount }) };
  }
  return {
    number, version, date,
    orderNumber: order.orderNumber,
    orderDate: order.createdAt,
    business,
    billTo: party,
    shipTo: party,
    items: order.items.map((i) => ({ title: i.title, code: i.code || '', size: i.extra ? '' : SIZE[i.size] || (i.type === 'split' ? '3 × A4' : 'A4'), qty: i.qty, rate: i.price, amount: i.price * i.qty })),
    subtotal: order.subtotal,
    discount: order.discount,
    discountLabel: order.appliedOffers?.length ? order.appliedOffers.map((o) => `${o.label}${o.times > 1 ? ` × ${o.times}` : ''}`).join(', ') : 'Discount',
    extraDiscount: order.extraDiscount || 0,
    shippingFee: order.shippingFee || 0,
    total: order.total,
    paid: net,
    due,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    tax,
    // A cancelled order keeps its number (never given to another order); the invoice is stamped CANCELLED.
    cancelled: order.orderStatus === 'cancelled',
    cancelledAt: order.orderStatus === 'cancelled' ? order.cancellation?.at || new Date() : undefined,
  };
}

/**
 * Gives an order its invoice if it has none yet: a new number and version 1. Safe to call twice:
 * only one call can set the number on the order.
 */
export async function ensureInvoice(order, settings) {
  if (order.invoice?.number) return order;
  const { number, financialYear: year, seq } = await nextInvoiceNumber(order.createdAt);
  const invoice = { number, date: new Date(), version: 1 };
  const set = await Order.updateOne({ _id: order._id, 'invoice.number': { $exists: false } }, { $set: { invoice }, $push: { timeline: { at: invoice.date, type: 'invoice', text: `Invoice ${number} made` } } });
  if (!set.modifiedCount) return Order.findById(order._id);
  order.invoice = invoice;
  await Invoice.create({ order: order._id, number, financialYear: year, seq, version: 1, snapshot: invoiceSnapshot(order, settings || (await Settings.get()), invoice) });
  return Order.findById(order._id);
}

/** After the order was edited: the same number, the next version. */
export async function reissueInvoice(order, settings) {
  if (!order.invoice?.number) return ensureInvoice(order, settings);
  const last = await Invoice.findOne({ order: order._id }).sort({ version: -1 }).lean();
  const version = (last?.version || order.invoice.version || 1) + 1;
  const invoice = { number: order.invoice.number, date: new Date(), version };
  await Invoice.create({ order: order._id, number: invoice.number, financialYear: last?.financialYear || financialYear(order.createdAt), seq: last?.seq || 0, version, snapshot: invoiceSnapshot(order, settings || (await Settings.get()), invoice) });
  order.invoice = invoice;
  order.timeline.push({ at: invoice.date, type: 'invoice', text: `Invoice ${invoice.number} updated to version ${version}` });
  return order;
}

/** The saved invoice of an order (the latest version unless one is asked for). Payment details are always today's. */
export async function invoiceFor(order, version) {
  const saved = await Invoice.findOne({ order: order._id, ...(version ? { version } : {}) }).sort({ version: -1 }).lean();
  if (!saved) return null;
  const { net, due } = balanceOf(order);
  // A cancelled order owes nothing
  return { ...saved.snapshot, paid: net, due: saved.snapshot.cancelled ? 0 : due, paymentStatus: order.paymentStatus, paymentMethod: order.paymentMethod };
}

export const invoiceFileName = (inv) => `Invoice ${inv.number.replace(/\//g, '-')}${inv.version > 1 ? ` v${inv.version}` : ''}.pdf`;

// ---------- The PDF

const INK = '#111111';
const GREY = '#6B6B6B';
const LINE = '#DDDDD8';
const YELLOW = '#FFD400';
const money = (n) => `₹${indianNumber(n)}`;
const longDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

export function newPdf(options) {
  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: false, ...options });
  doc.registerFont('sans', FONTS.sans);
  doc.registerFont('bold', FONTS.bold);
  doc.registerFont('display', FONTS.display);
  doc.font('sans');
  return doc;
}

export const pdfBuffer = (doc) => new Promise((resolve, reject) => {
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  doc.on('error', reject);
  doc.end();
});

/** Draws one invoice on the current page of doc (and more pages if the items need them). */
export function drawInvoice(doc, inv) {
  const L = 40;
  const R = doc.page.width - 40;
  const W = R - L;
  const b = inv.business;

  // Header: logo and shop on the left, invoice details on the right
  doc.image(LOGO, L, 36, { width: 150 });
  doc.font('display').fontSize(26).fillColor(INK).text(b.gstin ? 'TAX INVOICE' : 'INVOICE', L, 40, { width: W, align: 'right' });
  const meta = [['Invoice no.', inv.number], ['Invoice date', longDate(inv.date)], ['Order ID', inv.orderNumber], ['Order date', longDate(inv.orderDate)]];
  if (inv.version > 1) meta.push(['Version', `${inv.version} (revised)`]);
  if (inv.cancelled) {
    meta.push(['Status', 'CANCELLED'], ['Cancelled on', longDate(inv.cancelledAt || inv.date)]);
    // A big red stamp across the page, under the text
    doc.save().rotate(-24, { origin: [doc.page.width / 2, 330] });
    doc.font('display').fontSize(78).fillColor('#C62828').opacity(0.16).text('CANCELLED', 0, 290, { width: doc.page.width, align: 'center' });
    doc.restore().opacity(1);
  }
  let y = 78;
  for (const [k, v] of meta) {
    doc.font('sans').fontSize(9).fillColor(GREY).text(k, R - 230, y, { width: 90, align: 'right' });
    doc.font('bold').fontSize(9.5).fillColor(INK).text(v, R - 135, y, { width: 135, align: 'right' });
    y += 14;
  }
  y = Math.max(y, 112) + 6;
  doc.font('bold').fontSize(11).fillColor(INK).text(b.name || 'The Poster Amigo', L, y);
  doc.font('sans').fontSize(9).fillColor(GREY);
  const own = [...(b.address || '').split('\n').map((s) => s.trim()).filter(Boolean), [b.phone, b.email].filter(Boolean).join(' · '), b.gstin && `GSTIN: ${b.gstin}`].filter(Boolean);
  doc.text(own.join('\n'), L, doc.y + 2, { width: 300, lineGap: 1.5 });
  y = Math.max(doc.y, y) + 14;
  doc.rect(L, y, W, 4).fill(YELLOW);
  y += 18;

  // Bill to and ship to
  const party = (title, p, x) => {
    doc.font('bold').fontSize(8.5).fillColor(GREY).text(title.toUpperCase(), x, y, { characterSpacing: 0.8 });
    doc.font('bold').fontSize(11).fillColor(INK).text(p.name, x, doc.y + 3, { width: W / 2 - 16 });
    doc.font('sans').fontSize(9.5).fillColor(INK).text([...p.lines, p.phone && `Phone: ${p.phone}`, p.email].filter(Boolean).join('\n'), x, doc.y + 1, { width: W / 2 - 16, lineGap: 1.5 });
    return doc.y;
  };
  y = Math.max(party('Bill to', inv.billTo, L), party('Ship to', inv.shipTo, L + W / 2)) + 18;

  // Items
  const cols = [
    { key: 'n', label: '#', w: 22 },
    { key: 'title', label: 'Item', w: W - 22 - 64 - 64 - 34 - 62 - 72 },
    { key: 'code', label: 'Code', w: 64 },
    { key: 'size', label: 'Size', w: 64 },
    { key: 'qty', label: 'Qty', w: 34, align: 'right' },
    { key: 'rate', label: 'Rate', w: 62, align: 'right' },
    { key: 'amount', label: 'Amount', w: 72, align: 'right' },
  ];
  const head = () => {
    doc.rect(L, y, W, 22).fill(INK);
    let x = L;
    for (const c of cols) {
      doc.font('bold').fontSize(8.5).fillColor('#FFFFFF').text(c.label, x + 6, y + 7, { width: c.w - 12, align: c.align || 'left' });
      x += c.w;
    }
    y += 22;
  };
  head();
  inv.items.forEach((item, i) => {
    const values = { n: String(i + 1), title: item.title, code: item.code || '–', size: item.size || '–', qty: String(item.qty), rate: money(item.rate), amount: money(item.amount) };
    doc.font('sans').fontSize(9.5);
    const h = Math.max(...cols.map((c) => doc.heightOfString(values[c.key], { width: c.w - 12 }))) + 12;
    if (y + h > doc.page.height - 200) {
      doc.addPage();
      y = 40;
      head();
    }
    let x = L;
    for (const c of cols) {
      doc.font(c.key === 'title' ? 'bold' : 'sans').fontSize(9.5).fillColor(INK).text(values[c.key], x + 6, y + 6, { width: c.w - 12, align: c.align || 'left' });
      x += c.w;
    }
    y += h;
    doc.moveTo(L, y).lineTo(R, y).lineWidth(0.5).strokeColor(LINE).stroke();
  });

  // Totals, on the right
  y += 12;
  const rows = [
    ['Subtotal', money(inv.subtotal)],
    inv.discount > 0 && [inv.discountLabel, `−${money(inv.discount)}`],
    inv.extraDiscount > 0 && ['Extra discount', `−${money(inv.extraDiscount)}`],
    ['Delivery', inv.shippingFee ? money(inv.shippingFee) : 'Free'],
  ].filter(Boolean);
  if (inv.tax) {
    rows.push([`Taxable value (HSN ${inv.tax.hsn || '4911'})`, money(inv.tax.taxable)]);
    if (inv.tax.igst !== undefined) rows.push([`IGST ${inv.tax.rate}% (included)`, money(inv.tax.igst)]);
    else rows.push([`CGST ${inv.tax.rate / 2}% (included)`, money(inv.tax.cgst)], [`SGST ${inv.tax.rate / 2}% (included)`, money(inv.tax.sgst)]);
  }
  const tx = R - 250;
  for (const [k, v] of rows) {
    doc.font('sans').fontSize(9.5).fillColor(GREY).text(k, tx, y, { width: 160 });
    doc.font('sans').fontSize(9.5).fillColor(INK).text(v, tx + 160, y, { width: 90, align: 'right' });
    y = doc.y + 4;
  }
  y += 2;
  doc.rect(tx - 8, y - 4, 258, 26).fill(YELLOW);
  doc.font('bold').fontSize(12).fillColor(INK).text('Total', tx, y + 3, { width: 120 });
  doc.text(money(inv.total), tx + 120, y + 3, { width: 130, align: 'right' });
  y += 32;
  doc.font('sans').fontSize(9).fillColor(GREY).text('Amount in words', L, y);
  doc.font('bold').fontSize(10).fillColor(INK).text(rupeesInWords(inv.total), L, doc.y + 2, { width: W });
  y = doc.y + 14;

  // Payment
  doc.moveTo(L, y).lineTo(R, y).lineWidth(0.5).strokeColor(LINE).stroke();
  y += 10;
  const pay = [['Payment', `${METHOD_LABEL[inv.paymentMethod] || inv.paymentMethod} · ${PAYMENT_LABEL[inv.paymentStatus] || inv.paymentStatus}`], ['Amount paid', money(inv.paid)], ['Balance due', money(inv.due)]];
  pay.forEach(([k, v], i) => {
    const x = L + (W / 3) * i;
    doc.font('sans').fontSize(8.5).fillColor(GREY).text(k, x, y, { width: W / 3 - 10 });
    doc.font('bold').fontSize(10).fillColor(INK).text(v, x, y + 12, { width: W / 3 - 10 });
  });
  y += 44;
  doc.font('display').fontSize(16).fillColor(INK).text('Thank you for shopping with us', L, y, { width: W });
  doc.font('sans').fontSize(9).fillColor(GREY).text(`Questions about this invoice? Write to ${b.email || 'us'}${b.phone ? ` or call ${b.phone}` : ''}. This invoice was made by computer and needs no signature.`, L, doc.y + 4, { width: W });
}

export async function invoicePdf(inv) {
  const doc = newPdf({ info: { Title: `Invoice ${inv.number}`, Author: inv.business?.name || 'The Poster Amigo' } });
  drawInvoice(doc, inv);
  return pdfBuffer(doc);
}
