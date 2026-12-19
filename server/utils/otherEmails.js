// Emails that are not about an order: order requests (Instagram, WhatsApp) and creator applications.
// Same frame and look as the order emails (utils/orderEmails.js).
import { env } from '../config/env.js';
import { inr } from './money.js';
import { sizeName } from './sizes.js';
import { button, compile, divider, facts, firstName, frame, heading, small, support, supportText, text, textFrame } from './orderEmails.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const paragraphs = (body) => body.split(/\n{2,}/).map((p) => text(esc(p.trim()).replace(/\n/g, '<br>'), 'padding-bottom="14px"')).join('');
export const fill = (s, a) => String(s || '').replaceAll('{{first name}}', firstName(a.name)).replaceAll('{{name}}', a.name);

const handleLink = (h) => (h ? `https://www.instagram.com/${h.replace(/^@/, '')}/` : '');
const lineText = (i) => `${i.title}${i.code ? ` (${i.code})` : ''}${i.size ? `, ${sizeName(i.size)}` : ''} x ${i.qty}: ${inr(i.price * i.qty)}`;

const REQUEST = {
  admin_new_request(r) {
    const c = r.customer;
    const link = `${env.adminUrl}/orders?tab=requests&request=${r._id}`;
    const via = r.channel === 'whatsapp' ? 'WhatsApp' : 'Instagram';
    return {
      subject: `New ${via} order request ${r.code}: ${inr(r.total)} from ${c.name}`,
      preview: `${r.items.length} item${r.items.length === 1 ? '' : 's'}. Confirm it when they message you.`,
      body: [
        heading(`New request ${esc(r.code)}`),
        text(`${esc(c.name)} sent an order request on the website. They will message you on ${via} with the code <strong>${esc(r.code)}</strong>. Confirm it in Orders &gt; Requests once you have their address.`),
        facts([['Request', r.code], ['Total', inr(r.total)], ['Name', c.name], ['Phone', `+91 ${c.phone}`], ['Instagram', c.instagramHandle ? `@${c.instagramHandle}` : ''], ['Email', c.email], ['City', [c.city, c.pincode].filter(Boolean).join(' ')], ['Note', r.note]].filter(([, v]) => v)),
        c.instagramHandle ? text(`<a href="${esc(handleLink(c.instagramHandle))}" style="color:#111111;font-weight:700">Open @${esc(c.instagramHandle)} on Instagram</a>`) : '',
        button(link, 'Open the request'),
        small('Items'),
        text(r.items.map((i) => esc(lineText(i))).join('<br>')),
        r.discount ? text(`Offers: -${inr(r.discount)}`) : '',
        text(`<strong>Total: ${inr(r.total)}</strong>`),
      ].join(''),
      text: [`New ${via} order request ${r.code} from ${c.name}.`, `Phone: +91 ${c.phone}`, c.instagramHandle && `Instagram: @${c.instagramHandle} (${handleLink(c.instagramHandle)})`, c.email && `Email: ${c.email}`, r.note && `Note: ${r.note}`, `Items:\n${r.items.map(lineText).join('\n')}`, `Total: ${inr(r.total)}`, `Open the request: ${link}`],
    };
  },
};

function applicationRows(a) {
  const others = (a.others || []).map((o) => `${o.platform}: ${o.profile} (${o.followers})`).join('\n');
  return [
    ['Name', a.name], ['Email', a.email], ['WhatsApp', `+91 ${a.phone}`], ['City', a.city], ['Main platform', a.platform], ['Profile', a.profile], ['Followers', a.followers],
    ['Other platforms', others], ['Average views', a.averageViews], ['Content', (a.contentTypes || []).join(', ')], ['Ideas', a.idea],
  ].filter(([, v]) => v);
}

const CREATOR = {
  creator_received(a, settings) {
    const n = settings.collab?.replyDays || 7;
    const days = `${n} working day${n === 1 ? '' : 's'}`;
    const rows = applicationRows(a);
    return {
      subject: 'We got your collab application',
      preview: `We review every application and will contact you within ${days}.`,
      body: [heading(`Thank you, ${esc(firstName(a.name))}`), text('We got your application to work with The Poster Amigo.'), text(`We review every application and will contact you on WhatsApp or email within <strong>${days}</strong>.`), small('What you sent us'), facts(rows), divider(), text('Something not right? Reply to this email and tell us.', 'font-size="14px" color="#6B6B6B"')].join(''),
      text: [`Hi ${firstName(a.name)},`, 'Thank you for applying to work with The Poster Amigo.', `We review every application and will contact you on WhatsApp or email within ${days}.`, `What you sent us:\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}`, 'Something not right? Reply to this email and tell us.'],
    };
  },
  creator_approved(a, settings) {
    const mail = settings.collab.approved;
    const body = fill(mail.body, a);
    return { subject: fill(mail.subject, a), preview: body.split('\n').find((l) => l.trim() && !/^hi /i.test(l)) || '', body: heading('Congratulations') + paragraphs(body) + button(env.siteUrl, 'Browse the posters'), text: [body] };
  },
  creator_rejected(a, settings) {
    const mail = settings.collab.rejected;
    const body = fill(mail.body, a);
    return { subject: fill(mail.subject, a), preview: 'Thank you for applying to work with The Poster Amigo.', body: heading('Thank you for applying') + paragraphs(body), text: [body] };
  },
  admin_new_creator(a) {
    const link = `${env.adminUrl}/creators/${a._id}`;
    const rows = applicationRows(a);
    return {
      subject: `New creator application: ${a.name}, ${a.platform} ${a.followers}`,
      preview: `${a.name}, ${a.platform}, ${a.followers} followers`,
      body: heading('New creator application') + facts(rows) + button(link, 'Open the application'),
      text: [rows.map(([k, v]) => `${k}: ${v}`).join('\n'), `Open the application: ${link}`],
    };
  },
};

/** { subject, html, text } for a request email. */
export async function renderRequestEmail(type, request, settings) {
  const { subject, preview, body, text: blocks } = REQUEST[type](request, settings);
  return { subject, html: await compile(frame({ preview, body, settings, reason: 'admin' }), type), text: textFrame(blocks, settings, 'admin') };
}

/** { subject, html, text } for a creator email. */
export async function renderCreatorEmail(type, application, settings) {
  const reason = type === 'admin_new_creator' ? 'admin' : 'creator';
  const { subject, preview, body, text: blocks } = CREATOR[type](application, settings);
  return { subject, html: await compile(frame({ preview, body, settings, reason }), type), text: textFrame(blocks, settings, reason) };
}

const stars = (n) => `${'\u2605'.repeat(n)}${'\u2606'.repeat(5 - n)}`;

const REVIEW = {
  /** For an approved review when the thank-you code is on in Settings > Reviews. */
  review_thanks(r, settings) {
    const { rewardCode: code, rewardPercent: percent } = settings.reviews || {};
    const name = firstName(r.name);
    return {
      subject: `Thank you for your review, ${name}`,
      preview: `Here is ${percent}% off your next order.`,
      body: [
        heading('Thank you for your review'),
        text(`Hi ${esc(name)}, thank you for reviewing <strong>${esc(r.title || 'your poster')}</strong>. As a thank-you, here is <strong>${percent}% off</strong> your next order.`),
        `<mj-text align="center" padding="16px 28px"><span style="display:inline-block;border:2px dashed #111111;border-radius:8px;padding:12px 22px;font-size:24px;font-weight:700;letter-spacing:2px">${esc(code)}</span></mj-text>`,
        text('Add the code in the note when you send your next order request, or mention it in our Instagram DM, and we take it off your total.'),
        button(env.siteUrl, 'Browse the posters'),
        divider(), text(support(settings), 'font-size="14px" color="#6B6B6B"'),
      ].join(''),
      text: [`Hi ${name},`, `Thank you for reviewing ${r.title || 'your poster'}. As a thank-you, here is ${percent}% off your next order.`, `Your code: ${code}`, 'Add the code in the note when you send your next order request, or mention it in our Instagram DM, and we take it off your total.', env.siteUrl, supportText(settings)],
    };
  },

  /** To the admin, for everything one customer sent from the review page. extra.all: the reviews of that order. */
  admin_new_review(r, settings, { all = [r], feedback, orderNumber } = {}) {
    const link = `${env.adminUrl}/reviews?status=pending`;
    const list = all.map((x) => `${stars(x.rating)}  ${x.title || 'Poster'}${x.comment ? `: ${x.comment}` : ''}${x.photos?.length ? ` (${x.photos.length} photo${x.photos.length === 1 ? '' : 's'})` : ''}`);
    return {
      subject: `New review from ${r.name}: ${stars(Math.round(all.reduce((n, x) => n + x.rating, 0) / all.length))}`,
      preview: `${all.length} poster${all.length === 1 ? '' : 's'} reviewed${orderNumber ? ` on order ${orderNumber}` : ''}.`,
      body: [
        heading('New review'),
        text(`${esc(r.name)} reviewed ${all.length === 1 ? 'a poster' : `${all.length} posters`}${orderNumber ? ` from order <strong>${esc(orderNumber)}</strong>` : ''}. It waits for you in Reviews.`),
        text(list.map(esc).join('<br>')),
        feedback ? facts([['Overall', feedback.overall ? stars(feedback.overall) : ''], ['Packing and delivery', feedback.delivery ? stars(feedback.delivery) : ''], ['Comment', feedback.comment], ['Can be shown', feedback.consent ? 'Yes' : 'No']].filter(([, v]) => v)) : '',
        button(link, 'Open Reviews'),
      ].join(''),
      text: [`${r.name} reviewed ${all.length === 1 ? 'a poster' : `${all.length} posters`}${orderNumber ? ` from order ${orderNumber}` : ''}.`, list.join('\n'), feedback?.comment && `Packing and delivery: ${feedback.comment}`, `Open Reviews: ${link}`],
    };
  },
};

/** { subject, html, text } for a review email. */
export async function renderReviewEmail(type, review, settings, extra) {
  const reason = type === 'admin_new_review' ? 'admin' : 'order';
  const { subject, preview, body, text: blocks } = REVIEW[type](review, settings, extra);
  return { subject, html: await compile(frame({ preview, body, settings, reason }), type), text: textFrame(blocks, settings, reason) };
}

export { support, supportText };
