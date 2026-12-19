import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { SESSION_ENDED } from '../api/client';
import { forgetGoogleChoice } from '../components/GoogleButton';
import { ADMIN_HOST, adminPath } from '../utils/adminHost';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

/** Only a path on this site, so a link like /login?next=https://evil.example cannot send people elsewhere. */
export const safeNext = (next) => (typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : null);

/**
 * Who is logged in always comes from the server (/auth/me), never from storage in the browser.
 * When the server says the session has ended, the user is cleared at once and sent to log in again,
 * so a page never shows "Hi, name" next to "Please log in".
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const here = useRef('');
  here.current = pathname + search;
  const known = useRef(null); // the user as last confirmed, for the listeners below
  known.current = user;

  const ended = useCallback(() => {
    if (!known.current) return; // a guest was never logged in
    known.current = null;
    setUser(null);
    toast.error('Your session ended, please log in again.', { id: 'session-ended' });
    // In the admin panel, back to the admin login (email and password only)
    const login = ADMIN_HOST || here.current.startsWith('/admin') ? adminPath('login') : '/login';
    if (!here.current.startsWith(login)) navigate(`${login}?next=${encodeURIComponent(here.current)}`, { replace: true });
  }, [navigate]);

  useEffect(() => {
    api
      .get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => {}) // carry on as a guest
      .finally(() => setLoading(false));
  }, []);

  // Any request answered with 401, and a check when someone comes back to the tab (say, after 30 minutes away)
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'visible' || !known.current) return;
      api.get('/auth/me').then((d) => (d.user ? setUser(d.user) : ended())).catch(() => {});
    };
    window.addEventListener(SESSION_ENDED, ended);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener(SESSION_ENDED, ended);
      document.removeEventListener('visibilitychange', check);
    };
  }, [ended]);

  /** Log in, then ask the server who we are: if the browser did not keep the cookie, say so instead of pretending. */
  const signIn = useCallback(async (path, body) => {
    await api.post(path, body);
    const { user: me } = await api.get('/auth/me');
    if (!me) throw new Error('Your browser did not keep you logged in. Allow cookies for this site, then try again.');
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login: (body) => signIn('/auth/login', body),
      adminLogin: (body) => signIn('/auth/admin/login', body),
      register: (body) => signIn('/auth/register', body),
      google: (credential) => signIn('/auth/google', { credential }),
      /** Change (or set) the password. This browser stays logged in; every other session of the account ends. */
      changePassword: async (path, body) => {
        await api.post(path, body);
        setUser((u) => u && { ...u, hasPassword: true });
      },
      updateProfile: async (body) => {
        const d = await api.put('/auth/me', body);
        setUser(d.user);
        return d.user;
      },
      logout: async () => {
        await api.post('/auth/logout');
        forgetGoogleChoice();
        known.current = null;
        setUser(null);
      },
    }),
    [user, loading, signIn]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
