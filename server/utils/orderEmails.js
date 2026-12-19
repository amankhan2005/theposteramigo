// The order emails: what they say, as MJML (compiled to HTML that works in Gmail, Outlook and phones) and as plain text.
// Everything in them comes from the order and Admin > Settings. No emoji.
import mjml2html from 'mjml';
import { env } from '../config/env.js';
import { balanceOf, inr } from './money.js';
import { escapeHtml as esc } from './misc.js';
import { lineThumb } from './emailThumbs.js';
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
  shipped: 'Shipped',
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
export const MANUAL_EMAILS = ['confirmed', 'shipped', 'delivered', 'cancelled', 'refunded', 'invoice', 'custom'];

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
export function frame({ preview, body, settings, reason = 'order' }) {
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
        <mj-text color="#8A8A8A" font-size="12px" line-height="1.5" padding-top="10px">${esc(REASONS[reason] || REASONS.order)}</mj-text>
      </mj-column>
    </mj-section>
  </mj-wrapper>
</mj-body>
</mjml>`;
}

export const textFrame = (blocks, settings, reason = 'order') => [...blocks.filter(Boolean), '--', [settings.business?.name || 'The Poster Amigo', businessAddress(settings)].filter(Boolean).join('\n'), `Instagram: ${INSTAGRAM}\n${env.siteUrl}`, REASONS[reason] || REASONS.order].join('\n\n');
export const itemsText = (order) => order.items.map((i, n) => `${n + 1}. ${i.title}${i.code ? ` (${i.code})` : ''}${sizeOf(i) ? ` – ${sizeOf(i)}` : ''} × ${i.qty} – ${inr(i.price * i.qty)}`).join('\n');
export const totalsText = (order) => totalRows(order).map(([k, v]) => `${k}: ${v}`).join('\n');
const orderLink = (order) => (order.user ? `${env.siteUrl}/account` : `${env.siteUrl}/track-order`);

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
        button(orderLink(order), order.user ? 'See your orders' : 'Track your order'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [
        `Hi ${name},`, `Thank you for your order. We have it and we are getting it ready.`,
        `Order ID: ${order.orderNumber}\nDate: ${day(order.createdAt)}\nPayment: ${paymentText(order)}${order.invoice?.number ? `\nInvoice: ${order.invoice.number} (attached)` : ''}`,
        `Your order:\n${itemsText(order)}`, totalsText(order),
        `Shipping to:\n${addressLines(order.shippingAddress).join('\n')}`,
        `What happens next:\n${next}`, `${order.user ? 'See your orders' : 'Track your order'}: ${orderLink(order)}`, supportText(settings),
      ],
    };
  },

  shipped(order, settings) {
    const name = firstName(order.shippingAddress.name);
    const window = arrivalWindow(order, settings);
    return {
      subject: `Your order ${order.orderNumber} is on its way`,
      preview: `${order.courier ? `${order.courier}` : 'The courier'}${order.trackingId ? `, tracking ID ${order.trackingId}` : ''}.`,
      body: [
        heading('Your order is on its way'),
        text(`Hi ${esc(name)}, your posters have left our studio.`),
        facts([['Order ID', order.orderNumber], ['Courier', order.courier], ['Tracking ID', order.trackingId], ['Expected delivery', window]]),
        order.trackingUrl ? button(order.trackingUrl, 'Track your parcel') : '',
        order.paymentMethod === 'cod' && balanceOf(order).due > 0 ? text(`Please keep <strong>${inr(balanceOf(order).due)}</strong> ready to pay the courier.`) : '',
        small('In the parcel'), itemRows(order, { pictures: true }),
        small('Shipping to'), address(order),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [
        `Hi ${name},`, 'Your order is on its way. Your posters have left our studio.',
        [`Order ID: ${order.orderNumber}`, order.courier && `Courier: ${order.courier}`, order.trackingId && `Tracking ID: ${order.trackingId}`, order.trackingUrl && `Track your parcel: ${order.trackingUrl}`, window && `Expected delivery: ${window}`].filter(Boolean).join('\n'),
        order.paymentMethod === 'cod' && balanceOf(order).due > 0 ? `Please keep ${inr(balanceOf(order).due)} ready to pay the courier.` : '',
        `In the parcel:\n${itemsText(order)}`, `Shipping to:\n${addressLines(order.shippingAddress).join('\n')}`, supportText(settings),
      ],
    };
  },

  delivered(order, settings) {
    const name = firstName(order.shippingAddress.name);
    const tips = lines(settings.orderEmails?.careTips);
    const review = settings.orderEmails?.reviewUrl || env.siteUrl;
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
        text('Happy with your order? A short review helps other people choose.'),
        button(review, 'Write a review'),
        divider(), text(`Something not right? Reply within 48 hours with a photo of the problem and we will fix it. ${support(settings)}`, 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [
        `Hi ${name},`, `Your order ${order.orderNumber} has been delivered. Thank you for shopping with The Poster Amigo.`,
        tips.length ? `Looking after your posters:\n${tips.map((t) => `- ${t}`).join('\n')}` : '',
        `Share your wall: put them up, take a photo and tag @theposteramigo on Instagram. ${INSTAGRAM}`,
        `Write a review: ${review}`, `Something not right? Reply within 48 hours with a photo of the problem and we will fix it.`, supportText(settings),
      ],
    };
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
  const { subject, preview, body, text: blocks } = make(order, settings, extra);
  const html = await compile(frame({ preview, body, settings, reason }), type);
  return { subject, html, text: textFrame(blocks, settings, reason) };
}
