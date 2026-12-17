import CreatorApplication from '../models/CreatorApplication.js';
import Review from '../models/Review.js';
import Settings from '../models/Settings.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { button, details, emailPage, mailReady, paragraph, sendMail } from '../utils/mail.js';
import { escapeHtml, escapeRegex } from '../utils/misc.js';

const AGAIN_AFTER = 30 * 24 * 3600 * 1000;
const firstName = (name) => name.split(/\s+/)[0];
const others = (a) => a.others.map((o) => `${o.platform}: ${o.profile} (${o.followers})`).join('\n');

export async function apply(req, res) {
  const { website, agree, ...data } = req.valid.body;
  // People cannot see this field, so only a robot fills it in. It gets the normal answer.
  if (website) return res.status(201).json({ ok: true, emailed: false });
  const before = await CreatorApplication.exists({ createdAt: { $gt: new Date(Date.now() - AGAIN_AFTER) }, $or: [{ email: data.email }, { phone: data.phone }] });
  if (before) throw new ApiError(409, "You've already applied — we'll be in touch", { code: 'ALREADY_APPLIED' });

  const now = new Date();
  const application = await CreatorApplication.create({ ...data, consentAt: now, history: [{ status: 'new', at: now, by: 'Application form' }] });
  // The form does not wait for the mail server
  sendFirstEmails(application).catch((err) => console.error('Creator emails failed:', err.message));
  return res.status(201).json({ ok: true, emailed: mailReady });
}

async function sendFirstEmails(a) {
  const { collab, contactEmail } = await Settings.get();
  const days = `${collab.replyDays} working day${collab.replyDays === 1 ? '' : 's'}`;
  const own = [
    ['Name', a.name], ['Email', a.email], ['WhatsApp', `+91 ${a.phone}`], ['City', a.city], ['Main platform', a.platform], ['Profile', a.profile], ['Followers', a.followers],
    ['Other platforms', others(a)], ['Average views', a.averageViews], ['Content', a.contentTypes.join(', ')], ['Your ideas', a.idea],
  ];
  const toCreator = await sendMail({
    to: a.email,
    replyTo: contactEmail,
    subject: 'We got your collab application',
    text: `Hi ${firstName(a.name)},\n\nThank you for applying to work with The Poster Amigo. We review every application and will contact you on WhatsApp or email within ${days}.\n\nWhat you sent us:\n${own.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nInstagram: https://www.instagram.com/theposteramigo/`,
    html: emailPage({
      title: `Thank you, ${firstName(a.name)}`,
      preview: `We review every application and will contact you within ${days}.`,
      body: paragraph('We got your application to work with The Poster Amigo.')
        + paragraph(`We review every application and will contact you on WhatsApp or email within <strong>${days}</strong>.`)
        + paragraph('<strong>What you sent us</strong>') + details(own)
        + paragraph('Something not right? Reply to this email and tell us.'),
    }),
  });
  const toAdmin = await sendMail({
    to: collab.alertEmail || contactEmail,
    replyTo: a.email,
    subject: `New creator application: ${a.name}, ${a.platform} ${a.followers}`,
    text: `${own.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${env.siteUrl}/admin/creators/${a._id}`,
    html: emailPage({
      title: 'New creator application',
      preview: `${a.name}, ${a.platform}, ${a.followers} followers`,
      instagram: false,
      body: details(own.map(([k, v]) => [k === 'Your ideas' ? 'Ideas' : k, v])) + button(`${env.siteUrl}/admin/creators/${a._id}`, 'Open the application'),
    }),
  });
  const at = new Date();
  await CreatorApplication.updateOne({ _id: a._id }, { $push: { emails: { $each: [{ kind: 'confirmation', at, sent: toCreator }, { kind: 'alert', at, sent: toAdmin }] } } });
}

// ---------- Admin
function filterOf({ search, status, platform, followers, from, to }) {
  const filter = {};
  if (status) filter.status = status;
  if (platform) filter.platform = platform;
  if (followers) filter.followers = followers;
  // Days in India
  if (from || to) filter.createdAt = { ...(from && { $gte: new Date(`${from}T00:00:00+05:30`) }), ...(to && { $lte: new Date(`${to}T23:59:59.999+05:30`) }) };
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { city: rx }, { profile: rx }];
  }
  return filter;
}

export async function listApplications(req, res) {
  const { page, limit, ...query } = req.valid.query;
  const filter = filterOf(query);
  const [applications, total] = await Promise.all([
    CreatorApplication.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select('-notes -history -idea -others').lean(),
    CreatorApplication.countDocuments(filter),
  ]);
  res.json({ applications, total, page, pages: Math.ceil(total / limit) });
}

const find = async (req) => {
  const application = await CreatorApplication.findById(req.valid.params.id);
  if (!application) throw new ApiError(404, 'Application not found');
  return application;
};
export const getApplication = async (req, res) => res.json({ application: await find(req), mailReady });

const fill = (text, a) => text.replaceAll('{{first name}}', firstName(a.name)).replaceAll('{{name}}', a.name);

export async function setStatus(req, res) {
  const a = await find(req);
  const { status } = req.valid.body;
  if (status !== a.status) {
    a.status = status;
    a.history.push({ status, at: new Date(), by: req.user.name });
    const { collab, contactEmail } = await Settings.get();
    const mail = collab[status]; // only "approved" and "rejected" have one
    if (mail?.on) {
      const body = fill(mail.body, a);
      const sent = await sendMail({
        to: a.email, replyTo: contactEmail, subject: fill(mail.subject, a), text: body,
        html: emailPage({ title: fill(mail.subject, a), body: body.split(/\n{2,}/).map((p) => paragraph(escapeHtml(p).replace(/\n/g, '<br>'))).join('') }),
      });
      a.emails.push({ kind: status, at: new Date(), sent });
    }
    await a.save();
  }
  res.json({ application: a, mailReady });
}

export async function addNote(req, res) {
  const a = await find(req);
  a.notes.push({ text: req.valid.body.text, at: new Date(), by: req.user.name });
  await a.save();
  res.status(201).json({ application: a, mailReady });
}

export async function deleteApplication(req, res) {
  await (await find(req)).deleteOne();
  res.json({ ok: true });
}

/** A spreadsheet must never run what a stranger typed, so anything that looks like a formula becomes plain text. */
const cell = (value) => {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

export async function exportApplications(req, res) {
  const list = await CreatorApplication.find(filterOf(req.valid.query)).sort({ createdAt: -1 }).lean();
  const date = (d) => new Date(d).toLocaleString('en-CA', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short', hour12: false }).replace(',', '');
  const rows = [
    ['Date', 'Status', 'Name', 'Email', 'WhatsApp', 'City', 'Main platform', 'Profile', 'Followers', 'Other platforms', 'Average views', 'Content types', 'Ideas', 'Notes', 'Source page'],
    ...list.map((a) => [date(a.createdAt), a.status, a.name, a.email, `91${a.phone}`, a.city, a.platform, a.profile, a.followers, others(a), a.averageViews, a.contentTypes.join(', '), a.idea, a.notes.map((n) => `${date(n.at)} ${n.by}: ${n.text}`).join('\n'), a.sourcePage]),
  ];
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="creator-applications-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
  res.send(`﻿${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`); // the first mark makes Excel read ₹ and Hindi correctly
}

/** The numbers next to the menu in the admin. */
export async function badges(_req, res) {
  const [creators, reviews] = await Promise.all([CreatorApplication.countDocuments({ status: 'new' }), Review.countDocuments({ isApproved: false })]);
  res.json({ creators, reviews });
}
