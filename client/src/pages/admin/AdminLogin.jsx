import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import Field from '../../components/Field';
import GoogleButton from '../../components/GoogleButton';
import Logo from '../../components/Logo';
import Seo from '../../components/Seo';
import { Spinner } from '../../components/States';
import { safeNext, useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { SHOP_URL } from '../../utils/adminHost';

/** The login of the admin subdomain: no shop header or footer, no new accounts. */
export default function AdminLogin() {
  const { user, loading, login, google } = useAuth();
  const { settings } = useStore();
  const { search } = useLocation();
  const next = safeNext(new URLSearchParams(search).get('next')) || '/';
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (user) return <Navigate to={next.startsWith('/login') ? '/' : next} replace />;

  const run = async (action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const fields = error?.fields || {};
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-ink px-4 py-10">
      <Seo title="Admin login" noindex />
      <Logo variant="light" className="h-16" />
      <div className="mt-8 w-full max-w-sm rounded-2xl border-2 border-ink bg-white p-5 shadow-[4px_4px_0_theme(colors.brand)] sm:p-6">
        <span className="tilt">Good walls. Good vibes.</span>
        <h1 className="display mt-3 text-4xl">Admin login</h1>
        <p className="mb-5 mt-1 text-sm text-ink-soft">For The Poster Amigo team.</p>
        <GoogleButton clientId={settings.googleClientId} onCredential={(credential) => run(() => google(credential))} />
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); run(() => login(body)); }}>
          <Field label="Email" name="email" type="email" autoComplete="email" required error={fields.email} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required error={fields.password} />
          {error && !Object.keys(fields).length && <p role="alert" className="notice-error">{error.message}</p>}
          <button className="btn-dark btn-pop w-full" disabled={busy}>{busy ? 'One moment…' : 'Log in'}</button>
        </form>
      </div>
      <a href={SHOP_URL || '/'} className="mt-6 text-sm font-medium text-white underline underline-offset-4">Go to the shop</a>
    </main>
  );
}
