import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { forgetGoogleChoice } from '../components/GoogleButton';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => {}) // carry on as a guest
      .finally(() => setLoading(false));
  }, []);

  const submit = useCallback(async (method, path, body) => {
    const d = await api[method](path, body);
    setUser(d.user);
    return d.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login: (body) => submit('post', '/auth/login', body),
      register: (body) => submit('post', '/auth/register', body),
      google: (credential) => submit('post', '/auth/google', { credential }),
      updateProfile: (body) => submit('put', '/auth/me', body),
      logout: async () => {
        await api.post('/auth/logout');
        forgetGoogleChoice();
        setUser(null);
      },
    }),
    [user, loading, submit]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
