import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/** Refuse state-changing requests from other websites (CSRF protection on top of SameSite cookies). */
export function sameOriginOnly(req, _res, next) {
  const { origin } = req.headers;
  const safe = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (!safe && origin && !env.clientUrls.includes(origin)) throw new ApiError(403, 'Origin not allowed');
  next();
}

const limiter = (minutes, limit, message, extra = {}) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message },
    ...extra,
  });

// Indian mobile networks put many customers behind one IP address, so the shopping limits are generous.
export const apiLimiter = limiter(15, 2000, 'Too many requests. Please wait a few minutes.');
export const orderLimiter = limiter(15, 60, 'Too many orders from this network. Please try again shortly.');
export const trackLimiter = limiter(15, 60, 'Too many lookups. Please try again in a few minutes.');
export const uploadLimiter = limiter(60, 80, 'Too many uploads. Please try again later.');
export const packLimiter = limiter(60, 600, 'Too many uploads. Please try again later.'); // a pack is 40 photos
export const creatorLimiter = limiter(60, 10, 'Too many applications from this network. Please try again later.');
export const reviewLimiter = limiter(60, 20, 'Too many reviews. Please try again later.');
// Only failed attempts count, so one shared network does not lock real customers out.
export const authLimiter = limiter(15, 20, 'Too many failed attempts. Please try again in 15 minutes.', {
  skipSuccessfulRequests: true,
});
// The admin login: 5 failed tries in 15 minutes from one network, then a wait.
export const adminLoginLimiter = limiter(15, 5, 'Too many attempts. Please try again in 15 minutes.', {
  skipSuccessfulRequests: true,
});
