import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

// Google's own library: it checks the signature against Google's published keys (cached),
// that the token was made for our client ID, that Google issued it, and that it has not expired.
export const googleClient = new OAuth2Client();

/**
 * Turn the ID token from the "Continue with Google" button into a verified identity.
 * Nothing else the browser sends about the person is trusted.
 */
export async function verifyGoogleCredential(idToken) {
  if (!env.googleClientId) throw new ApiError(503, 'Google sign-in is not available right now. Please use your email and password.');
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken, audience: env.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Google sign-in did not work. Please try again.');
  }
  if (!payload?.sub || !payload.email) throw new ApiError(401, 'Google sign-in did not work. Please try again.');
  if (payload.email_verified !== true) throw new ApiError(401, 'Your Google account’s email address is not verified yet. Verify it with Google, or sign up with your email and password.');
  return {
    googleId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: (payload.name || payload.given_name || payload.email.split('@')[0]).trim().slice(0, 80),
  };
}
