import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const COOKIE = 'tpa_token';
const MAX_AGE = 30 * 24 * 3600 * 1000;
/** The admin panel logs you out after this long without an admin request. */
export const ADMIN_IDLE_SECONDS = 12 * 3600;
const REFRESH_AFTER = 5 * 60; // renew the admin activity time at most this often

// The shop and the API are subdomains of the same site, so SameSite=Lax cookies work.
const cookieOptions = { httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/' };
const now = () => Math.floor(Date.now() / 1000);

/**
 * The session cookie. It records how the person logged in ("password" or "google"), at, when they logged in, and
 * act, when they last used the admin panel. Only a password login opens the admin panel. v is the account's
 * tokenVersion: changing the password raises it, which ends every older session.
 */
export function setAuthCookie(res, user, method, { act = now(), at = now() } = {}) {
  const token = jwt.sign({ sub: String(user._id), m: method, act, at, v: user.tokenVersion || 0 }, env.jwtSecret, { expiresIn: '30d' });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: MAX_AGE });
}

export const clearAuthCookie = (res) => res.clearCookie(COOKIE, cookieOptions);

/** Attach req.user (and req.auth: how and when) when there is a valid session; guests pass straight through. */
export async function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      // Expired or tampered token: treat as a guest.
    }
    if (payload) {
      const user = await User.findById(payload.sub);
      // A session from before the last password change is over. Sessions from before v existed are version 0.
      if (user && (payload.v || 0) === (user.tokenVersion || 0)) {
        req.user = user;
        // Sessions from before the login method was recorded count as unknown, so they never open the admin panel
        req.auth = { method: payload.m || 'unknown', act: payload.act || payload.iat, at: payload.at || payload.iat };
      }
    }
  }
  next();
}

/** An admin account, logged in with email and password, active in the last 12 hours. */
export const isAdminSession = (req) =>
  req.user?.role === 'admin' && req.auth?.method === 'password' && now() - req.auth.act <= ADMIN_IDLE_SECONDS;

export function requireUser(req, _res, next) {
  if (!req.user) throw new ApiError(401, 'Please log in to continue');
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) throw new ApiError(401, 'Please log in to continue');
  if (req.user.role !== 'admin') throw new ApiError(403, 'Admin access only');
  if (req.auth?.method !== 'password') throw new ApiError(401, 'The admin panel needs a login with your email and password');
  if (!isAdminSession(req)) throw new ApiError(401, 'Your admin session ended. Please log in again.');
  if (now() - req.auth.act > REFRESH_AFTER) setAuthCookie(res, req.user, 'password', { at: req.auth.at }); // still active: 12 more hours
  next();
}
