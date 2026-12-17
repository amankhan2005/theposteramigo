import User from '../models/User.js';
import { clearAuthCookie, setAuthCookie } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';

export async function register(req, res) {
  const { name, email, phone, password } = req.valid.body;
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists. Try logging in.');
  const user = await User.create({ name, email, phone, password });
  setAuthCookie(res, user);
  res.status(201).json({ user: user.toPublic() });
}

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.checkPassword(password))) throw new ApiError(401, 'Wrong email or password');
  setAuthCookie(res, user);
  res.json({ user: user.toPublic() });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ ok: true });
}

// Returns null for guests (not a 401), because every page load asks.
export const me = (req, res) => res.json({ user: req.user?.toPublic() ?? null });

export async function updateMe(req, res) {
  req.user.set(req.valid.body);
  await req.user.save();
  res.json({ user: req.user.toPublic() });
}
