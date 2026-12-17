import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const COOKIE = 'tpa_token';
const MAX_AGE = 30 * 24 * 3600 * 1000;

// The shop and the API are subdomains of the same site, so SameSite=Lax cookies work.
const cookieOptions = { httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/' };

export function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: String(user._id) }, env.jwtSecret, { expiresIn: '30d' });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: MAX_AGE });
}

export const clearAuthCookie = (res) => res.clearCookie(COOKIE, cookieOptions);

/** Attach req.user when there is a valid session; guests pass straight through. */
export async function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      // Expired or tampered token: treat as a guest.
    }
    if (payload) req.user = await User.findById(payload.sub);
  }
  next();
}

export function requireUser(req, _res, next) {
  if (!req.user) throw new ApiError(401, 'Please log in to continue');
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) throw new ApiError(401, 'Please log in to continue');
  if (req.user.role !== 'admin') throw new ApiError(403, 'Admin access only');
  next();
}
