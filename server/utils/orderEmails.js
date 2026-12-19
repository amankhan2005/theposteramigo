// The order emails: what they say, as MJML (compiled to HTML that works in Gmail, Outlook and phones) and as plain text.
// Everything in them comes from the order and Admin > Settings. No emoji.
import mjml2html from 'mjml';
import { env } from '../config/env.js';
import { balanceOf, inr } from './money.js';
import { escapeHtml as esc } from './misc.js';
import { lineThumb } from './emailThumbs.js';
import { orderLink as signedOrderLink, reviewLink, reviewToken, trackingLink, unsubscribeLink } from './links.js';
import { addWorkingDays } from './workingDays.js';

const INK = '#111111';
const YELLOW = '#FFD400';
const GREY = '#6B6B6B';
const LINE = '#E5E5E0';
const PAPER = '#F4F4F0';
const SANS = "Rubik, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
const DISPLAY = "Anton, Impact, 'Arial Narrow', Arial, sans-serif";
const INSTAGRAM = 'https://www.instagram.com/theposteramigo/';

export const EMAIL_NAMES = {
  confirmed: 'Order confirmed',
  printing: 'Printing',
  packed: 'Packed',
  shipped: 'Shipped',
  tracking: 'Tracking details',
  out_for_delivery: 'Out for delivery',
  review_request: 'Review request',
  review_reminder: 'Review reminder',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  payment: 'Payment received',
  refunded: 'Refunded',
  invoice: 'Invoice',
  custom: 'Custom message',
  admin_new_order: 'New order alert (to you)',
  admin_cancelled: 'Cancelled order alert (to you)',
};
/** The emails the admin can send by hand from an order page. */
export const MANUAL_EMAILS = ['confirmed', 'printing', 'packed', 'shipped', 'tracking', 'out_for_delivery', 'delivered', 'review_request', 'cancelled', 'refunded', 'invoice', 'custom'];

export const METHOD_LABEL = { upi: 'UPI', cash: 'Cash', bank: 'Bank transfer', razorpay: 'Paid online (Razorpay)', cod: 'Cash on Delivery', other: 'Other' };
export const PAYMENT_LABEL = { unpaid: 'Not paid yet', partial: 'Partly paid', paid: 'Paid', refunded: 'Refunded' };
const SIZE_LABEL = { pocket: 'Pocket (A6)', set: 'Set', wall: 'Wall', a5: 'A5', a4: 'A4', a3: 'A3', '13x19': '13 × 19 in', split: 'Split set, 3 × A4', 'split-a3': 'Split set, 3 × A3', 'split-13x19': 'Split set, 3 × 13 × 19 in', pack: 'Pack' };

const firstName = (name = '') => name.trim().split(/\s+/)[0] || 'there';
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const shortDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const paragraphs = (text = '') => text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
const lines = (text = '') => text.split('\n').map((l) => l.trim()).filter(Boolean);
const sizeOf = (item) => (item.extra ? '' : SIZE_LABEL[item.size] || (item.type === 'split' ? 'Split set' : 'A4'));


export { INSTAGRAM, firstName, day };
/** In the cancelled email: why, in words for the customer. The note is added when there is one. */
const CANCEL_WORDS = {
  'Customer asked': 'We cancelled it as you asked.',
  'Out of stock': 'We are sorry: a poster in it is out of stock, so we could not complete it.',
  'Payment not received': 'We did not receive the payment for it.',
  'Duplicate order': 'It was a copy of another order you placed, which goes ahead as normal.',
  'Address issue': 'We could not deliver to the address given.',
  Other: '',
};
const sentence = (s) => (s && !/[.!?]$/.test(s.trim()) ? `${s.trim()}.` : s?.trim());
export const cancelReasonText = (c = {}) => [CANCEL_WORDS[c.reason] ?? '', c.note && `Note: ${sentence(c.note)}`].filter(Boolean).join(' ');
const refundsSince = (order, at) => (order.payments || []).filter((p) => p.kind === 'refund' && (!at || new Date(p.createdAt || p.date) >= new Date(at).getTime() - 60e3));
const paymentById = (order, id) => (id ? (order.payments || []).find((p) => String(p._id) === String(id)) : null);

export const paymentText = (order) => {
  const { due } = balanceOf(order);
  const method = METHOD_LABEL[order.paymentMethod] || order.paymentMethod;
  if (order.paymentStatus === 'paid') return `${method}, paid`;
  if (order.paymentStatus === 'refunded') return `${method}, refunded`;
  if (order.paymentStatus === 'partial') return `${method}, ${inr(due)} still to pay`;
  return order.paymentMethod === 'cod' ? `Cash on Delivery: pay ${inr(due)} when it arrives` : `${method}, ${inr(due)} to pay`;
};

const addressLines = (a) => [a.name, a.address, a.landmark && `Landmark: ${a.landmark}`, `${a.city}, ${a.state} ${a.pincode}`, a.phone && `Phone: ${a.phone}`].filter(Boolean);

/** When it should arrive, counted from when it was shipped. Empty when the days are not set in Settings. */
export function arrivalWindow(order, settings) {
  const { travelMin, travelMax } = settings.delivery || {};
  if (travelMin == null || travelMax == null) return '';
  const from = order.shippedAt || new Date();
  const days = travelMin === travelMax ? `${travelMax}` : `${travelMin} to ${travelMax}`;
  return `${days} working days: between ${shortDay(addWorkingDays(from, travelMin))} and ${day(addWorkingDays(from, travelMax))}`;
}

/** Dispatch time, for the confirmation email. */
function dispatchText(order, settings) {
  const { dispatchMin, dispatchMax, customExtra } = settings.delivery || {};
  if (dispatchMin == null || dispatchMax == null) return '';
  const extra = order.items.some((i) => i.isCustom) ? customExtra || 0 : 0;
  const [a, b] = [dispatchMin + extra, dispatchMax + extra];
  return `It usually leaves our studio in ${a === b ? b : `${a} to ${b}`} working days.`;
}

// ---------- MJML pieces

export const text = (html, attrs = '') => `<mj-text ${attrs}>${html}</mj-text>`;
export const heading = (title) => `<mj-text font-family="${DISPLAY}" font-size="32px" line-height="1.1" padding-bottom="14px" css-class="title">${esc(title)}</mj-text>`;
export const small = (title) => `<mj-text font-size="13px" font-weight="700" color="${GREY}" padding-top="20px" padding-bottom="6px" text-transform="uppercase" letter-spacing="1px">${esc(title)}</mj-text>`;
export const button = (href, label) => `<mj-button href="${esc(href)}" background-color="${YELLOW}" color="${INK}" font-weight="700" font-size="16px" border-radius="999px" inner-padding="14px 28px" align="left">${esc(label)}</mj-button>`;
export const divider = () => `<mj-divider border-color="${LINE}" border-width="1px" padding="18px 25px" />`;

/** [[label, value]] as two columns. Values are plain text. */
export const facts = (rows) => `<mj-table padding-top="4px" padding-bottom="4px">${rows
  .filter(([, v]) => v)
  .map(([k, v]) => `<tr><td style="padding:7px 12px 7px 0;color:${GREY};font-size:14px;vertical-align:top;width:40%;border-bottom:1px solid ${LINE}">${esc(k)}</td><td style="padding:7px 0;font-size:15px;color:${INK};vertical-align:top;border-bottom:1px solid ${LINE};word-break:break-word">${esc(v).replace(/\n/g, '<br>')}</td></tr>`)
  .join('')}</mj-table>`;

/**
 * The lines with a small watermarked picture each (utils/emailThumbs.js). The pictures are never links: nothing in
 * an email leads to a full-size file.
 */
export function itemRows(order, { pictures = true } = {}) {
  return `<mj-table padding-top="0" padding-bottom="0">${order.items
    .map((i) => {
      const src = pictures ? lineThumb(i) : '';
      const picture = src
        ? `<td style="width:64px;padding:10px 12px 10px 0;vertical-align:top"><img src="${esc(src)}" width="56" alt="${esc(i.title)}" style="display:block;width:56px;max-width:56px;height:auto;border-radius:4px;background:${PAPER};border:0;outline:none;text-decoration:none"></td>`
        : pictures ? `<td style="width:64px;padding:10px 12px 10px 0"></td>` : '';
      const about = [i.code, sizeOf(i), `${inr(i.price)} × ${i.qty}`].filter(Boolean).join(' · ');
      return `<tr style="border-bottom:1px solid ${LINE}">${picture}<td style="padding:10px 0;vertical-align:top;font-size:15px;line-height:1.4;color:${INK}"><strong>${esc(i.title)}</strong><br><span style="font-size:13px;color:${GREY}">${esc(about)}</span></td><td style="padding:10px 0 10px 12px;vertical-align:top;text-align:right;font-size:15px;white-space:nowrap;color:${INK}">${inr(i.price * i.qty)}</td></tr>`;
    })
    .join('')}</mj-table>`;
}

export function totalRows(order) {
  const offer = order.appliedOffers?.length ? `Offer: ${order.appliedOffers.map((o) => `${o.label}${o.times > 1 ? ` × ${o.times}` : ''}`).join(', ')}` : 'Discount';
  const { net, due } = balanceOf(order);
  return [
    ['Subtotal', inr(order.subtotal)],
    order.discount > 0 && [offer, `−${inr(order.discount)}`],
    order.extraDiscount > 0 && ['Extra discount', `−${inr(order.extraDiscount)}`],
    ['Delivery', order.shippingFee ? inr(order.shippingFee) : 'Free'],
    ['Total', inr(order.total), true],
    net > 0 && net !== order.total && ['Paid so far', inr(net)],
    due > 0 && net > 0 && ['Balance due', inr(due), true],
  ].filter(Boolean);
}

export const totals = (order) => `<mj-table padding-top="8px">${totalRows(order)
  .map(([k, v, strong]) => `<tr><td style="padding:4px 0;font-size:${strong ? 17 : 15}px;${strong ? 'font-weight:700;' : ''}color:${strong ? INK : GREY}">${esc(k)}</td><td style="padding:4px 0;text-align:right;font-size:${strong ? 17 : 15}px;${strong ? 'font-weight:700;' : ''}color:${INK};white-space:nowrap">${esc(v)}</td></tr>`)
  .join('')}</mj-table>`;

export const address = (order) => text(addressLines(order.shippingAddress).map(esc).join('<br>'), 'font-size="15px" line-height="1.6"');

/** Where to ask for help: from Settings and the WhatsApp number on Render. */
export function support(settings) {
  const email = settings.contactEmail;
  const wa = env.whatsappNumber;
  return [
    `Questions? Reply to this email${email ? ` or write to <a href="mailto:${esc(email)}" style="color:${INK};font-weight:700">${esc(email)}</a>` : ''}${wa ? `, or message us on <a href="https://wa.me/${wa}" style="color:${INK};font-weight:700">WhatsApp</a>` : ''}.`,
    settings.replyTime ? `We reply ${esc(settings.replyTime.charAt(0).toLowerCase() + settings.replyTime.slice(1))}.` : '',
  ].filter(Boolean).join(' ');
}
export const supportText = (settings) => [
  `Questions? Reply to this email${settings.contactEmail ? ` or write to ${settings.contactEmail}` : ''}${env.whatsappNumber ? `, or message us on WhatsApp: https://wa.me/${env.whatsappNumber}` : ''}.`,
].join('\n');

/** Why someone gets an email, in the footer. */
export const REASONS = {
  order: 'You are receiving this because you placed an order with The Poster Amigo.',
  request: 'You are receiving this because you sent an order request to The Poster Amigo.',
  creator: 'You are receiving this because you applied to collaborate with The Poster Amigo.',
  admin: 'You are receiving this because you look after orders at The Poster Amigo.',
  account: 'You are receiving this because of a change to your account at The Poster Amigo.',
};
const businessAddress = (settings) => (settings.business?.address || '').split('\n').map((l) => l.trim()).filter(Boolean).join(', ');

/**
 * The frame every email has: black header with the logo (client/public/brand/email-logo.png, served by the shop),
 * a yellow line, white page, black footer with the address, Instagram, the website and why they get it.
 */
export function frame({ preview, body, settings, reason = 'order', unsubscribe = '' }) {
  const site = env.siteUrl.replace(/^https?:\/\//, '');
  const where = businessAddress(settings);
  return `<mjml lang="en-IN">
<mj-head>
  <mj-title>${esc(preview)}</mj-title>
  <mj-preview>${esc(preview)}</mj-preview>
  <mj-font name="Rubik" href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700&amp;display=swap" />
  <mj-font name="Anton" href="https://fonts.googleapis.com/css2?family=Anton&amp;display=swap" />
  <mj-attributes>
    <mj-all font-family="${SANS}" />
    <mj-text font-size="16px" line-height="1.6" color="${INK}" padding="0 28px" />
    <mj-table font-size="15px" color="${INK}" padding="0 28px" />
    <mj-button padding="10px 28px 18px" />
    <mj-section padding="0" />
  </mj-attributes>
  <mj-style>a { color: ${INK}; } @media (max-width: 480px) { .title div { font-size: 28px !important; } }</mj-style>
  <mj-raw><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></mj-raw>
</mj-head>
<mj-body background-color="${PAPER}" width="600px">
  <mj-wrapper padding="20px 10px">
    <mj-section background-color="${INK}" border-radius="16px 16px 0 0" padding="20px 0">
      <mj-column><mj-image src="${esc(env.siteUrl)}/brand/email-logo.png" alt="The Poster Amigo" width="130px" height="54px" align="left" padding="0 28px" /></mj-column>
    </mj-section>
    <mj-section background-color="${YELLOW}" padding="0"><mj-column><mj-spacer height="6px" /></mj-column></mj-section>
    <mj-section background-color="#FFFFFF" padding="30px 0 24px">
      <mj-column>${body}</mj-column>
    </mj-section>
    <mj-section background-color="${INK}" border-radius="0 0 16px 16px" padding="20px 0">
      <mj-column>
        <mj-text color="#BDBDBD" font-size="14px" line-height="1.6"><strong style="color:#FFFFFF">${esc(settings.business?.name || 'The Poster Amigo')}</strong>${where ? `<br>${esc(where)}` : ''}<br>Instagram: <a href="${INSTAGRAM}" style="color:${YELLOW};font-weight:700;text-decoration:none">@theposteramigo</a> &middot; <a href="${esc(env.siteUrl)}" style="color:#FFFFFF">${esc(site)}</a></mj-text>
        <mj-text color="#8A8A8A" font-size="12px" line-height="1.5" padding-top="10px">${esc(REASONS[reason] || REASONS.order)}${unsubscribe ? ` <a href="${esc(unsubscribe)}" style="color:#BDBDBD">Stop review emails</a> (order emails still come).` : ''}</mj-text>
      </mj-column>
    </mj-section>
  </mj-wrapper>
</mj-body>
</mjml>`;
}

export const textFrame = (blocks, settings, reason = 'order', unsubscribe = '') => [...blocks.filter(Boolean), '--', [settings.business?.name || 'The Poster Amigo', businessAddress(settings)].filter(Boolean).join('\n'), `Instagram: ${INSTAGRAM}\n${env.siteUrl}`, REASONS[reason] || REASONS.order, unsubscribe && `Stop review emails: ${unsubscribe}`].filter(Boolean).join('\n\n');
export const itemsText = (order) => order.items.map((i, n) => `${n + 1}. ${i.title}${i.code ? ` (${i.code})` : ''}${sizeOf(i) ? ` – ${sizeOf(i)}` : ''} × ${i.qty} – ${inr(i.price * i.qty)}`).join('\n');
export const totalsText = (order) => totalRows(order).map(([k, v]) => `${k}: ${v}`).join('\n');
/** The order's own page on the website (signed, no login needed). */
const orderLink = (order) => (order._id ? signedOrderLink(order) : `${env.siteUrl}/track-order`);

/** The lines a customer can review: every poster, photo or wall, not the extras typed in by the admin. */
export const reviewableLines = (order) => order.items.map((item, line) => ({ item, line })).filter(({ item }) => !item.extra);

/** Five stars, each a link to the review page with that rating chosen. Text stars work everywhere, no images. */
function starLinks(order, line, token) {
  const cells = [1, 2, 3, 4, 5].map((n) => `<td style="padding:0 2px"><a href="${esc(reviewLink(order, { line, rating: n, token }))}" title="${n} star${n === 1 ? '' : 's'}" style="font-size:28px;line-height:32px;color:${YELLOW};text-decoration:none;font-family:Arial,sans-serif">&#9733;</a></td>`);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:6px"><tr>${cells.join('')}</tr></table>`;
}

function reviewEmail(order, settings, reminder) {
  const name = firstName(order.shippingAddress.name);
  const token = reviewToken(order);
  const rows = reviewableLines(order).map(({ item, line }) => {
    const src = lineThumb(item);
    const picture = src ? `<td style="width:64px;padding:12px 12px 12px 0;vertical-align:top"><img src="${esc(src)}" width="56" alt="${esc(item.title)}" style="display:block;width:56px;height:auto;border-radius:4px;border:0"></td>` : '';
    return `<tr>${picture}<td style="padding:12px 0;vertical-align:top;border-bottom:1px solid ${LINE}"><div style="font-weight:700;font-size:15px">${esc(item.title)}</div><div style="font-size:13px;color:${GREY}">${esc([item.code, sizeOf(item)].filter(Boolean).join(' · '))}</div>${starLinks(order, line, token)}</td></tr>`;
  });
  const title = reminder ? 'A quick reminder: how do your posters look?' : 'How do your posters look?';
  return {
    subject: reminder ? `Still time to review your order ${order.orderNumber}` : `How do your posters look, ${name}?`,
    preview: 'Tap a star to rate each poster. It takes a minute.',
    body: [
      heading(title),
      text(`Hi ${esc(name)}, we hope your order <strong>${esc(order.orderNumber)}</strong> looks great on your wall. Tap a star to rate each poster: it opens a short page where you can add a few words and a photo.`),
      `<mj-table padding-top="4px" padding-bottom="0">${rows.join('')}</mj-table>`,
      button(reviewLink(order, { token }), 'Share a photo of your wall'),
      text('Your review helps other people choose, and we read every one.', 'font-size="14px" color="#6B6B6B"'),
      divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
    ].join(''),
    text: [
      `Hi ${name},`, `We hope your order ${order.orderNumber} looks great on your wall. How do your posters look?`,
      reviewableLines(order).map(({ item, line }) => `${item.title}: rate it at ${reviewLink(order, { line, token })}`).join('\n'),
      `Share a photo of your wall: ${reviewLink(order, { token })}`, supportText(settings),
    ],
    unsubscribe: order.shippingAddress?.email ? unsubscribeLink(order.shippingAddress.email) : '',
  };
}

// ---------- The emails

const TEMPLATES = {
  confirmed(order, settings) {
    const name = firstName(order.shippingAddress.name);
    const next = [settings.orderEmails?.nextSteps, dispatchText(order, settings)].filter(Boolean).join(' ');
    return {
      subject: `Order confirmed: ${order.orderNumber}`,
      preview: `Thank you, ${name}. Your order ${order.orderNumber} is confirmed.`,
      body: [
        heading('Thank you for your order'),
        text(`Hi ${esc(name)}, we have your order and we are getting it ready.`),
        facts([['Order ID', order.orderNumber], ['Date', day(order.createdAt)], ['Payment', paymentText(order)], order.invoice?.number && ['Invoice', `${order.invoice.number} (attached)`]].filter(Boolean)),
        small('Your order'), itemRows(order), totals(order),
        small('Shipping to'), address(order),
        small('What happens next'), text(esc(next)),
        button(orderLink(order), 'See your order'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [
        `Hi ${name},`, `Thank you for your order. We have it and we are getting it ready.`,
        `Order ID: ${order.orderNumber}\nDate: ${day(order.createdAt)}\nPayment: ${paymentText(order)}${order.invoice?.number ? `\nInvoice: ${order.invoice.number} (attached)` : ''}`,
        `Your order:\n${itemsText(order)}`, totalsText(order),
        `Shipping to:\n${addressLines(order.shippingAddress).join('\n')}`,
        `What happens next:\n${next}`, `See your order: ${orderLink(order)}`, supportText(settings),
      ],
    };
  },

  printing(order, settings) {
    const name = firstName(order.shippingAddress.name);
    return {
      subject: `Your posters are being printed: ${order.orderNumber}`,
      preview: 'Your order is on our printer right now.',
      body: [
        heading('Your posters are being printed'),
        text(`Hi ${esc(name)}, your order <strong>${esc(order.orderNumber)}</strong> is on our printer right now. We check every print before it is packed.`),
        small('Your order'), itemRows(order),
        button(orderLink(order), 'See your order'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [`Hi ${name},`, `Your order ${order.orderNumber} is on our printer right now. We check every print before it is packed.`, `Your order:\n${itemsText(order)}`, `See your order: ${orderLink(order)}`, supportText(settings)],
    };
  },

  packed(order, settings) {
    const name = firstName(order.shippingAddress.name);
    return {
      subject: `Your order ${order.orderNumber} is packed`,
      preview: 'It will be handed to the courier soon.',
      body: [
        heading('Your order is packed'),
        text(`Hi ${esc(name)}, your posters are printed, checked and packed. It will be handed to the courier soon, and we email you the tracking details when it ships.`),
        small('In the parcel'), itemRows(order), totals(order),
        small('Shipping to'), address(order),
        button(orderLink(order), 'See your order'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [`Hi ${name},`, 'Your posters are printed, checked and packed. It will be handed to the courier soon, and we email you the tracking details when it ships.', `In the parcel:\n${itemsText(order)}`, totalsText(order), `Shipping to:\n${addressLines(order.shippingAddress).join('\n')}`, `See your order: ${orderLink(order)}`, supportText(settings)],
    };
  },

  shipped(order, settings) {
    const name = firstName(order.shippingAddress.name);
    const window = arrivalWindow(order, settings);
    const track = trackingLink(order, settings);
    const due = order.paymentMethod === 'cod' ? balanceOf(order).due : 0;
    const later = !order.trackingId;
    return {
      subject: `Your order ${order.orderNumber} has been dispatched`,
      preview: later ? 'Your posters are on their way. Tracking details follow soon.' : `${order.courier || 'The courier'}, tracking ID ${order.trackingId}.`,
      body: [
        heading('Your order is on its way'),
        text(`Hi ${esc(name)}, your posters have left our studio${order.courier ? ` with <strong>${esc(order.courier)}</strong>` : ''}.`),
        facts([['Order ID', order.orderNumber], ['Courier', order.courier], ['Tracking ID', order.trackingId], ['Expected delivery', window]]),
        later ? text('We send you the tracking details as soon as the courier gives them to us.') : '',
        track ? button(track, 'Track your order') : button(orderLink(order), 'See your order'),
        due > 0 ? text(`Please keep <strong>${inr(due)}</strong> ready to pay the courier.`) : '',
        small('In the parcel'), itemRows(order),
        small('Shipping to'), address(order),
        track ? text(`<a href="${esc(orderLink(order))}" style="color:${INK}">See your order on our website</a>`, 'font-size="14px"') : '',
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [
        `Hi ${name},`, `Your order is on its way. Your posters have left our studio${order.courier ? ` with ${order.courier}` : ''}.`,
        [`Order ID: ${order.orderNumber}`, order.courier && `Courier: ${order.courier}`, order.trackingId && `Tracking ID: ${order.trackingId}`, track && `Track your order: ${track}`, window && `Expected delivery: ${window}`].filter(Boolean).join('\n'),
        later ? 'We send you the tracking details as soon as the courier gives them to us.' : '',
        due > 0 ? `Please keep ${inr(due)} ready to pay the courier.` : '',
        `In the parcel:\n${itemsText(order)}`, `Shipping to:\n${addressLines(order.shippingAddress).join('\n')}`, `See your order: ${orderLink(order)}`, supportText(settings),
      ],
    };
  },

  /** A tracking ID added or changed after the order shipped. extra.updated: there was one before. */
  tracking(order, settings, { updated } = {}) {
    const name = firstName(order.shippingAddress.name);
    const track = trackingLink(order, settings);
    const title = updated ? 'Updated tracking details' : 'Your tracking details are here';
    return {
      subject: `${title}: order ${order.orderNumber}`,
      preview: `${order.courier || 'Courier'}, tracking ID ${order.trackingId}.`,
      body: [
        heading(title),
        text(`Hi ${esc(name)}, ${updated ? 'the tracking details of your order have changed. Here are the new ones.' : 'here is how to follow your parcel.'}`),
        facts([['Order ID', order.orderNumber], ['Courier', order.courier], ['Tracking ID', order.trackingId], ['Expected delivery', arrivalWindow(order, settings)]]),
        track ? button(track, 'Track your order') : button(orderLink(order), 'See your order'),
        text(`<a href="${esc(orderLink(order))}" style="color:${INK}">See your order on our website</a>`, 'font-size="14px"'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [`Hi ${name},`, updated ? 'The tracking details of your order have changed.' : 'Here is how to follow your parcel.', [`Order ID: ${order.orderNumber}`, order.courier && `Courier: ${order.courier}`, `Tracking ID: ${order.trackingId}`, track && `Track your order: ${track}`].filter(Boolean).join('\n'), `See your order: ${orderLink(order)}`, supportText(settings)],
    };
  },

  out_for_delivery(order, settings) {
    const name = firstName(order.shippingAddress.name);
    const track = trackingLink(order, settings);
    const due = order.paymentMethod === 'cod' ? balanceOf(order).due : 0;
    return {
      subject: `Out for delivery today: order ${order.orderNumber}`,
      preview: 'Your posters arrive today.',
      body: [
        heading('Your posters arrive today'),
        text(`Hi ${esc(name)}, your order <strong>${esc(order.orderNumber)}</strong> is out for delivery. Please keep your phone close: the courier may call.`),
        due > 0 ? text(`Please keep <strong>${inr(due)}</strong> ready to pay the courier.`) : '',
        track ? button(track, 'Track your order') : button(orderLink(order), 'See your order'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [`Hi ${name},`, `Your order ${order.orderNumber} is out for delivery. Please keep your phone close: the courier may call.`, due > 0 ? `Please keep ${inr(due)} ready to pay the courier.` : '', track ? `Track your order: ${track}` : `See your order: ${orderLink(order)}`, supportText(settings)],
    };
  },

  delivered(order, settings) {
    const name = firstName(order.shippingAddress.name);
    const tips = lines(settings.orderEmails?.careTips);
    return {
      subject: `Delivered: your order ${order.orderNumber}`,
      preview: 'Your posters have arrived. Thank you for shopping with us.',
      body: [
        heading('Your posters have arrived'),
        text(`Hi ${esc(name)}, thank you for shopping with The Poster Amigo. We hope they look great on your wall.`),
        tips.length ? small('Looking after your posters') : '',
        tips.length ? text(`<ul style="margin:0;padding-left:20px">${tips.map((t) => `<li style="margin:0 0 6px">${esc(t)}</li>`).join('')}</ul>`) : '',
        small('Share your wall'),
        text('Put them up, take a photo and tag <strong>@theposteramigo</strong> on Instagram. We share our favourite walls.'),
        button(INSTAGRAM, 'Open our Instagram'),
        text(`In a few days we will ask how they look. You can also <a href="${esc(reviewLink(order))}" style="color:${INK};font-weight:700">write a review now</a>.`, 'font-size="14px"'),
        divider(), text(`Something not right? Reply within 48 hours with a photo of the problem and we will fix it. ${support(settings)}`, 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [
        `Hi ${name},`, `Your order ${order.orderNumber} has been delivered. Thank you for shopping with The Poster Amigo.`,
        tips.length ? `Looking after your posters:\n${tips.map((t) => `- ${t}`).join('\n')}` : '',
        `Share your wall: put them up, take a photo and tag @theposteramigo on Instagram. ${INSTAGRAM}`,
        `Write a review: ${reviewLink(order)}`, 'Something not right? Reply within 48 hours with a photo of the problem and we will fix it.', supportText(settings),
      ],
    };
  },

  review_request(order, settings) {
    return reviewEmail(order, settings, false);
  },

  review_reminder(order, settings) {
    return reviewEmail(order, settings, true);
  },

  cancelled(order, settings) {
    const name = firstName(order.shippingAddress.name);
    const c = order.cancellation || {};
    const why = cancelReasonText(c);
    const refunds = refundsSince(order, c.at);
    const refunded = refunds.reduce((n, r) => n + r.amount, 0);
    const { net } = balanceOf(order);
    const last = refunds[refunds.length - 1];
    const money = refunded > 0
      ? `We have refunded ${inr(refunded)} by ${METHOD_LABEL[last.method] || last.method}${last.reference ? ` (reference ${last.reference})` : ''}. Bank and UPI refunds usually show in your account within 5 to 7 working days.`
      : net > 0
        ? `You paid ${inr(net)}. We will refund it the same way you paid, usually within 5 to 7 working days, and email you when it is sent.`
        : 'Nothing was charged for this order, so there is nothing to pay.';
    return {
      subject: `Your order ${order.orderNumber} was cancelled`,
      preview: why || money,
      body: [
        heading('Your order was cancelled'),
        text(`Hi ${esc(name)}, your order <strong>${esc(order.orderNumber)}</strong> has been cancelled.`),
        why ? text(esc(why), 'padding-top="10px"') : '',
        small('Your money'), text(esc(money)),
        small('The order'), itemRows(order), totals(order),
        divider(), text(`Changed your mind, or something not right? ${support(settings)}`, 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [`Hi ${name},`, `Your order ${order.orderNumber} has been cancelled.`, why, `Your money: ${money}`, `The order:\n${itemsText(order)}`, totalsText(order), supportText(settings)],
    };
  },

  payment(order, settings, { event } = {}) {
    const name = firstName(order.shippingAddress.name);
    const p = paymentById(order, event) || (order.payments || []).filter((x) => x.kind === 'payment').at(-1);
    const { due } = balanceOf(order);
    const how = p ? `${METHOD_LABEL[p.method] || p.method}${p.reference ? `, reference ${p.reference}` : ''}` : '';
    const left = due > 0 ? `${inr(due)} is still to pay.` : 'Your order is fully paid. Thank you.';
    return {
      subject: `Payment received for order ${order.orderNumber}`,
      preview: `We received ${p ? inr(p.amount) : 'your payment'}. ${left}`,
      body: [
        heading('Thank you for your payment'),
        text(`Hi ${esc(name)}, we received your payment for order <strong>${esc(order.orderNumber)}</strong>.`),
        facts([['Order ID', order.orderNumber], p && ['Amount', inr(p.amount)], p && ['Paid by', how], p && ['Date', day(p.date)], ['Order total', inr(order.total)], ['Still to pay', due > 0 ? inr(due) : 'Nothing']].filter(Boolean)),
        text(esc(left)),
        button(orderLink(order), order.user ? 'See your orders' : 'Track your order'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [`Hi ${name},`, `We received your payment for order ${order.orderNumber}.`, p && `Amount: ${inr(p.amount)}\nPaid by: ${how}\nDate: ${day(p.date)}`, `Order total: ${inr(order.total)}`, left, supportText(settings)],
    };
  },

  refunded(order, settings, { event } = {}) {
    const name = firstName(order.shippingAddress.name);
    const refunds = (order.payments || []).filter((p) => p.kind === 'refund');
    const last = paymentById(order, event) || refunds[refunds.length - 1];
    const amount = last ? last.amount : 0;
    const how = last ? `${METHOD_LABEL[last.method] || last.method}${last.reference ? `, reference ${last.reference}` : ''}` : '';
    return {
      subject: `Your refund for order ${order.orderNumber}`,
      preview: `We have refunded ${inr(amount)}.`,
      body: [heading('Your refund is on its way'), text(`Hi ${esc(name)}, we have refunded <strong>${inr(amount)}</strong> for order <strong>${esc(order.orderNumber)}</strong>.`), facts([['Order ID', order.orderNumber], ['Refunded', inr(amount)], ['Sent by', how], last && ['Date', day(last.date)]].filter(Boolean)), text('Bank and UPI refunds usually show in your account within 5 to 7 working days.'), divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"')].join(''),
      text: [`Hi ${name},`, `We have refunded ${inr(amount)} for order ${order.orderNumber}.`, how && `Sent by: ${how}`, 'Bank and UPI refunds usually show in your account within 5 to 7 working days.', supportText(settings)],
    };
  },

  invoice(order, settings) {
    const name = firstName(order.shippingAddress.name);
    return {
      subject: `Invoice ${order.invoice?.number || ''} for order ${order.orderNumber}`.replace(/\s+/g, ' '),
      preview: 'Your invoice is attached.',
      body: [heading('Your invoice'), text(`Hi ${esc(name)}, your invoice for order <strong>${esc(order.orderNumber)}</strong> is attached as a PDF.`), facts([['Invoice', order.invoice?.number], ['Order ID', order.orderNumber], ['Total', inr(order.total)], ['Payment', paymentText(order)]]), divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"')].join(''),
      text: [`Hi ${name},`, `Your invoice for order ${order.orderNumber} is attached as a PDF.`, `Invoice: ${order.invoice?.number || ''}\nTotal: ${inr(order.total)}\nPayment: ${paymentText(order)}`, supportText(settings)],
    };
  },

  custom(order, settings, { subject, message }) {
    return {
      subject,
      preview: paragraphs(message)[0]?.slice(0, 120) || subject,
      body: [heading(subject), ...paragraphs(message).map((p) => text(esc(p).replace(/\n/g, '<br>'), 'padding-bottom="14px"')), facts([['Order ID', order.orderNumber]]), divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"')].join(''),
      text: [...paragraphs(message), `Order ID: ${order.orderNumber}`, supportText(settings)],
    };
  },

  admin_new_order(order, settings) {
    const a = order.shippingAddress;
    const link = `${env.adminUrl}/orders/${order._id}`;
    const count = order.items.reduce((n, i) => n + i.qty, 0);
    return {
      subject: `New order ${order.orderNumber}: ${inr(order.total)} from ${a.name} (${order.source})`,
      preview: `${count} item${count === 1 ? '' : 's'}, ${paymentText(order)}`,
      body: [
        heading('New order'),
        facts([['Order ID', order.orderNumber], ['Source', `${order.source}${order.instagramHandle ? ` (@${order.instagramHandle.replace(/^@/, '')})` : ''}`], ['Customer', `${a.name}\n${a.phone}${a.email ? `\n${a.email}` : ''}`], ['Payment', paymentText(order)], ['Notes', order.notes]]),
        button(link, 'Open the order'),
        small('Items'), itemRows(order), totals(order),
        small('Ship to'), address(order),
      ].join(''),
      text: [`New order ${order.orderNumber} (${order.source})`, `Customer: ${a.name}, ${a.phone}${a.email ? `, ${a.email}` : ''}`, `Payment: ${paymentText(order)}`, `Items:\n${itemsText(order)}`, totalsText(order), `Ship to:\n${addressLines(a).join('\n')}`, `Open the order: ${link}`],
    };
  },

  admin_cancelled(order) {
    const a = order.shippingAddress;
    const c = order.cancellation || {};
    const link = `${env.adminUrl}/orders/${order._id}`;
    const { net } = balanceOf(order);
    const refunded = refundsSince(order, c.at).reduce((n, r) => n + r.amount, 0);
    const money = refunded > 0 ? `Refunded ${inr(refunded)}` : net > 0 ? `${inr(net)} paid, refund still to do` : 'Nothing was paid';
    return {
      subject: `Cancelled: ${order.orderNumber}, ${inr(order.total)} from ${a.name}`,
      preview: `${c.reason || 'Cancelled'}. ${money}.`,
      body: [
        heading('Order cancelled'),
        facts([['Order ID', order.orderNumber], ['Reason', [c.reason, c.note].filter(Boolean).join(': ')], ['Cancelled by', c.byName], ['Money', money], ['Customer', `${a.name}\n${a.phone}${a.email ? `\n${a.email}` : ''}`]]),
        button(link, 'Open the order'),
        small('Items'), itemRows(order), totals(order),
      ].join(''),
      text: [`Order ${order.orderNumber} was cancelled.`, `Reason: ${[c.reason, c.note].filter(Boolean).join(': ')}`, c.byName && `Cancelled by: ${c.byName}`, `Money: ${money}`, `Items:\n${itemsText(order)}`, totalsText(order), `Open the order: ${link}`],
    };
  },
};

/** Turns MJML into HTML. Warnings are logged, never shown to anyone. */
export async function compile(mjml, name) {
  const { html, errors } = await mjml2html(mjml, { validationLevel: 'soft', minify: false, keepComments: false });
  if (errors?.length) console.warn(`Email "${name}" has MJML warnings:`, errors.map((e) => e.formattedMessage).join('; '));
  return html;
}

/**
 * { subject, html, text } for one email about an order. extra: { subject, message } for a custom message,
 * { event } for a payment or refund (the payment's id).
 */
export async function renderOrderEmail(type, order, settings, extra = {}) {
  const make = TEMPLATES[type];
  if (!make) throw new Error(`Unknown email: ${type}`);
  const reason = type.startsWith('admin_') ? 'admin' : 'order';
  const { subject, preview, body, text: blocks, unsubscribe } = make(order, settings, extra);
  // Every customer email leads to the order's page on the website
  const link = reason === 'order' && order._id ? orderLink(order) : '';
  const more = link && !body.includes(esc(link)) ? text(`<a href="${esc(link)}" style="color:${INK}">See your order on our website</a>`, 'font-size="14px" padding-top="12px"') : '';
  const html = await compile(frame({ preview, body: body + more, settings, reason, unsubscribe }), type);
  const plain = link && !blocks.join('\n').includes(link) ? [...blocks, `See your order: ${link}`] : blocks;
  return { subject, html, text: textFrame(plain, settings, reason, unsubscribe), unsubscribe };
}
