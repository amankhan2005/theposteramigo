// Links in emails: signed, so they open one order or one review page without a login, and nothing else.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

const sign = (payload, audience, expiresIn) => jwt.sign(payload, env.jwtSecret, { audience, expiresIn, algorithm: 'HS256' });
function check(token, audience, expired) {
  try {
    return jwt.verify(String(token || ''), env.jwtSecret, { audience, algorithms: ['HS256'] });
  } catch (err) {
    throw new ApiError(err.name === 'TokenExpiredError' ? 410 : 403, err.name === 'TokenExpiredError' ? expired : 'This link is not valid. Please use the link from your email.');
  }
}

export const REVIEW_DAYS = 30;

/** The order page (step tracker, courier, items) from any order email. Lasts a year. */
export const orderToken = (order) => sign({ sub: String(order._id) }, 'order', '365d');
export const orderLink = (order) => `${env.siteUrl}/track-order?t=${orderToken(order)}`;
export const checkOrderToken = (t) => check(t, 'order', 'This link has expired. Track your order with its order ID and phone number.').sub;

/** The review page of one order. Lasts 30 days; rating and line pre-select a star from the email. */
export const reviewToken = (order) => sign({ sub: String(order._id) }, 'review', `${REVIEW_DAYS}d`);
export function reviewLink(order, { line, rating, token = reviewToken(order) } = {}) {
  const q = new URLSearchParams({ t: token });
  if (line !== undefined) q.set('item', String(line));
  if (rating) q.set('rating', String(rating));
  return `${env.siteUrl}/review?${q}`;
}
export const checkReviewToken = (t) => check(t, 'review', 'This review link has expired. Log in and review from Your orders, or reply to our email.').sub;

/** Stops review emails to one address. Does not expire. */
export const unsubscribeLink = (email) => `${env.siteUrl}/unsubscribe?t=${sign({ sub: String(email).toLowerCase() }, 'unsubscribe', '3650d')}`;
export const checkUnsubscribeToken = (t) => check(t, 'unsubscribe', 'This link has expired.').sub;

/** The courier's tracking page: the link the admin pasted, or the courier's template with the tracking ID in it. */
export function trackingLink(order, settings) {
  if (order.trackingUrl) return order.trackingUrl;
  if (!order.trackingId || !order.courier) return '';
  const courier = (settings?.couriers || []).find((c) => (c.name || c).toLowerCase?.() === order.courier.toLowerCase());
  const template = courier?.trackingUrl || '';
  return template.includes('{id}') ? template.replaceAll('{id}', encodeURIComponent(order.trackingId)) : '';
}
