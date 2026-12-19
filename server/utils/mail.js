import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resend } from 'resend';
import { env } from '../config/env.js';
import { escapeHtml } from './misc.js';

/**
 * Where emails go. In production: Resend (RESEND_API_KEY and MAIL_FROM on Render). In development without a key:
 * saved as files in server/outbox, so they can be opened in a browser. Nothing else in the app knows which it is.
 */
export const OUTBOX = process.env.MAIL_OUTBOX || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'outbox');
const { resendKey, from, replyTo: defaultReplyTo } = env.mail;
const resend = resendKey ? new Resend(resendKey) : null;
export const mailReady = Boolean(resend && from);
export const mailProvider = mailReady ? 'resend' : env.isProd ? 'none' : 'outbox';

const fileName = (subject) => `${new Date().toISOString().replace(/[:.]/g, '-')} ${subject.replace(/[^\w -]+/g, '').slice(0, 60).trim()}`;

/**
 * Send one email. Throws when it could not be sent, with a message for the admin.
 * attachments: [{ filename, content: Buffer }]. idempotencyKey: Resend sends a key only once in 24 hours.
 * Resolves to { id }: Resend's message ID, or the outbox file.
 */
export async function deliver({ to, subject, html, text, replyTo = defaultReplyTo, attachments = [], idempotencyKey, tags, headers }) {
  if (mailProvider === 'resend') {
    const { data, error } = await resend.emails.send(
      { from, to, subject, html, text, replyTo: replyTo || undefined, attachments: attachments.map((a) => ({ filename: a.filename, content: a.content })), tags, headers },
      idempotencyKey ? { idempotencyKey } : undefined
    );
    if (error) throw new Error(`Resend: ${error.message || error.name || 'the email was refused'}`);
    return { id: data.id };
  }
  if (mailProvider === 'outbox') {
    const base = path.join(OUTBOX, fileName(subject));
    await fs.mkdir(OUTBOX, { recursive: true });
    await fs.writeFile(`${base}.html`, html);
    if (text) await fs.writeFile(`${base}.txt`, `To: ${[to].flat().join(', ')}\nSubject: ${subject}\n\n${text}`);
    for (const a of attachments) await fs.writeFile(`${base} ${a.filename}`, a.content);
    return { id: `outbox:${path.basename(base)}` };
  }
  throw new Error('Email is not set up. Add RESEND_API_KEY and MAIL_FROM on Render.');
}

/** Sends an email and never throws, so a mail problem cannot break a form. Resolves to whether it was sent. */
export async function sendMail(message) {
  try {
    await deliver(message);
    return mailProvider === 'resend';
  } catch (err) {
    console.error(`Could not send the email "${message.subject}":`, err.message);
    return false;
  }
}

/** Checks a Resend webhook and returns its event. Throws when the signature is wrong. */
export function verifyWebhook(payload, headers) {
  const checker = resend || new Resend('re_unused'); // checking a signature needs only the secret
  return checker.webhooks.verify({
    payload,
    headers: { id: headers['svix-id'], timestamp: headers['svix-timestamp'], signature: headers['svix-signature'] },
    webhookSecret: env.mail.webhookSecret,
  });
}

const INK = '#111111';
const YELLOW = '#FFD400';
const GREY = '#6B6B6B';
const LINE = '#E5E5E0';
const FONT = "font-family:Rubik,system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const DISPLAY = "font-family:Anton,Impact,'Arial Narrow',Arial,sans-serif;font-weight:400";

export const paragraph = (text) => `<p style="margin:0 0 16px;${FONT};font-size:16px;line-height:1.6;color:${INK}">${text}</p>`;
export const button = (href, label) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="border-radius:999px;background:${YELLOW}"><a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 26px;${FONT};font-size:16px;font-weight:700;color:${INK};text-decoration:none">${escapeHtml(label)}</a></td></tr></table>`;
/** [[label, value], ...] as a table. Empty values are left out. */
export const details = (rows) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;border-top:1px solid ${LINE}">${rows
  .filter(([, value]) => value)
  .map(([label, value]) => `<tr><td valign="top" style="width:38%;padding:10px 12px 10px 0;border-bottom:1px solid ${LINE};${FONT};font-size:14px;color:${GREY}">${escapeHtml(label)}</td><td valign="top" style="padding:10px 0;border-bottom:1px solid ${LINE};${FONT};font-size:15px;color:${INK};word-break:break-word">${escapeHtml(value).replace(/\n/g, '<br>')}</td></tr>`)
  .join('')}</table>`;

/** The frame every email has: logo, title, text, footer. body is HTML made with the helpers above. */
export function emailPage({ title, preview = '', body, instagram = true, reason = 'You are receiving this because of a change to your account at The Poster Amigo.' }) {
  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#F4F4F0"><div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden">
<tr><td style="background:${INK};padding:22px 32px"><img src="${escapeHtml(env.siteUrl)}/brand/email-logo.png" width="130" height="54" alt="The Poster Amigo" style="display:block;border:0;color:#FFFFFF;${FONT};font-weight:700;font-size:18px"></td></tr>
<tr><td style="height:6px;line-height:6px;background:${YELLOW}">&nbsp;</td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 18px;${DISPLAY};font-size:34px;line-height:1.1;color:${INK}">${escapeHtml(title)}</h1>${body}</td></tr>
<tr><td style="background:${INK};padding:22px 32px;${FONT};font-size:14px;line-height:1.6;color:#BDBDBD">${instagram ? `Follow us on Instagram: <a href="https://www.instagram.com/theposteramigo/" style="color:${YELLOW};font-weight:700;text-decoration:none">@theposteramigo</a><br>` : ''}<a href="${escapeHtml(env.siteUrl)}" style="color:#FFFFFF;text-decoration:underline">${escapeHtml(env.siteUrl.replace(/^https?:\/\//, ''))}</a>${reason ? `<br><span style="font-size:12px;color:#8A8A8A">${escapeHtml(reason)}</span>` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}
