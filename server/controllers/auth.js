import User from '../models/User.js';
import { clearAuthCookie, isAdminSession, setAuthCookie } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyGoogleCredential } from '../utils/google.js';

const USES_GOOGLE = 'This account uses Google. Please use Continue with Google.';

export async function register(req, res) {
  const { name, email, phone, password } = req.valid.body;
  const existing = await User.findOne({ email }).select('+password');
  if (existing) throw new ApiError(409, existing.password ? 'An account with this email already exists. Try logging in.' : USES_GOOGLE);
  const user = await User.create({ name, email, phone, password });
  setAuthCookie(res, user, 'password');
  res.status(201).json({ user: user.toPublic() });
}

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+password');
  if (user && !user.password) throw new ApiError(401, USES_GOOGLE);
  if (!user || !(await user.checkPassword(password))) throw new ApiError(401, 'Wrong email or password');
  setAuthCookie(res, user, 'password');
  res.json({ user: user.toPublic() });
}

const WRONG = 'Email or password is wrong';
/**
 * The admin panel's login: email and password only. The answer is the same whatever went wrong (no such account,
 * a Google-only account, a wrong password, not an admin), so it does not tell anyone which emails exist.
 */
export async function adminLogin(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+password');
  const ok = user?.password && user.role === 'admin' && (await user.checkPassword(password));
  if (!ok) throw new ApiError(401, WRONG);
  setAuthCookie(res, user, 'password');
  res.json({ user: user.toPublic() });
}

/**
 * Continue with Google. The identity comes only from the verified ID token.
 * 1. Someone who has used Google here before is found by Google's ID.
 * 2. Otherwise an account with the same (Google-verified) email gets Google linked to it.
 *    Only googleId is written, so the password, role, addresses and _id stay as they are.
 * 3. Otherwise a new customer account is made, with no password.
 */
export async function google(req, res) {
  const identity = await verifyGoogleCredential(req.valid.body.credential);
  const user = await findOrLinkGoogleUser(identity);
  setAuthCookie(res, user, 'google'); // never opens the admin panel, even for an admin's email
  res.json({ user: user.toPublic() });
}

async function findOrLinkGoogleUser({ googleId, email, name }, retry = true) {
  const known = await User.findOne({ googleId });
  if (known) return known;

  const sameEmail = await User.findOne({ email }).select('+googleId');
  if (sameEmail) {
    if (sameEmail.googleId === googleId) return sameEmail; // linked a moment ago by a parallel sign-in
    if (sameEmail.googleId) throw new ApiError(409, 'This email is linked to a different Google account. Log in with that Google account or your password.');
    const linked = await User.findOneAndUpdate({ _id: sameEmail._id, googleId: { $exists: false } }, { $set: { googleId } }, { new: true });
    if (linked) return linked;
  } else {
    try {
      return await User.create({ name, email, googleId });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  // Two sign-ins raced each other (a double click, two tabs): the other one has finished, so look again.
  if (retry) return findOrLinkGoogleUser({ googleId, email, name }, false);
  throw new ApiError(409, 'Could not sign you in with Google. Please try again.');
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ ok: true });
}

// Returns null for guests (not a 401), because every page load asks.
// adminSession: this session may use the admin panel (an admin, logged in with a password, active in the last 12 hours).
export const me = (req, res) => res.json({ user: req.user ? { ...req.user.toPublic(), adminSession: isAdminSession(req) } : null });

export async function updateMe(req, res) {
  req.user.set(req.valid.body);
  await req.user.save();
  res.json({ user: req.user.toPublic() });
}
