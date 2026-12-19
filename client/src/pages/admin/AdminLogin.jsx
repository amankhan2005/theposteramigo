import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import Field from '../../components/Field';
import Logo from '../../components/Logo';
import Seo from '../../components/Seo';
import { Spinner } from '../../components/States';
import { safeNext, useAuth } from '../../context/AuthContext';
import { adminPath, SHOP_URL } from '../../utils/adminHost';

/**
 * The admin panel's login: email and password only, no Google and no new accounts. A Google session never opens
 * the admin panel (the server checks how every admin session was made), so an admin who is signed in to the shop
 * with Google still logs in here with a password.
 */
export default function AdminLogin() {
  const { user, loading, adminLogin } = useAuth();
  const { search } = useLocation();
  const home = adminPath();
  const next = safeNext(new URLSearchParams(search).get('next')) || home;
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (user?.adminSession) return <Navigate to={/login/.test(next) ? home : next} replace />;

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
      <div className="mt-8 w-full max-w-sm rounded-2xl border-2 border-ink bg-white p-5 shadow-[4px_4px_0_theme(colors.brand.DEFAULT)] sm:p-6">
        <span className="tilt">Good walls. Good vibes.</span>
        <h1 className="display mt-3 text-4xl">Admin login</h1>
        <p className="mb-5 mt-1 text-sm text-ink-soft">For The Poster Amigo team.</p>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); run(() => adminLogin(body)); }}>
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
