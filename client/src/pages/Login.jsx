import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { User } from 'lucide-react';
import Field from '../components/Field';
import GoogleButton from '../components/GoogleButton';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import { Spinner } from '../components/States';
import { safeNext, useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

export default function Login() {
  const { user, loading, login, register, google } = useAuth();
  const { settings } = useStore();
  // Where to go next: in-app state, or ?next= after a session ended. Only paths on this site are followed.
  const location = useLocation();
  const from = safeNext(location.state?.from) || safeNext(new URLSearchParams(location.search).get('next'));
  const [mode, setMode] = useState('login');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const isNew = mode === 'register';

  if (loading) return <Spinner />;
  if (user) return <Navigate to={from || (user.role === 'admin' ? '/admin' : '/account')} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (isNew ? register : login)(Object.fromEntries(new FormData(e.currentTarget)));
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const withGoogle = async (credential) => {
    setBusy('google');
    setError(null);
    try {
      await google(credential);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const fields = error?.fields || {};
  return (
    <PageLayout
      crumbs={[[isNew ? 'Create an account' : 'Log in', '/login']]} title={isNew ? 'Create an account' : 'Welcome back'} side={<HeaderIcon icon={User} />}
      text={isNew ? 'Save your address and see all your orders in one place.' : 'Log in to see your orders and saved addresses.'}
      seo={{ title: isNew ? 'Create an account' : 'Log in', noindex: true }}
    >
      <div className="wrap pt-4"><div className="card max-w-md p-5 sm:p-6">
        <GoogleButton key={`google-${mode}`} clientId={settings.googleClientId} signup={isNew} onCredential={withGoogle} />
        {busy === 'google' && <p role="status" className="-mt-2 mb-4 text-center text-sm text-ink-soft">Signing you in with Google…</p>}
        <form key={mode} onSubmit={submit} className="space-y-4">
          {isNew && <Field label="Name" name="name" autoComplete="name" required error={fields.name} />}
          <Field label="Email" name="email" type="email" autoComplete="email" required error={fields.email} />
          {isNew && <Field label="Mobile number (optional)" name="phone" type="tel" autoComplete="tel-national" error={fields.phone} />}
          <Field label="Password" name="password" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} minLength={isNew ? 8 : undefined} required error={fields.password} hint={isNew ? 'At least 8 characters' : undefined} />
          {error && !Object.keys(fields).length && <p role="alert" className="notice-error">{error.message}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy === true ? 'One moment…' : isNew ? 'Create account' : 'Log in'}</button>
        </form>
        <p className="mt-6 text-center">
          {isNew ? 'Already have an account?' : 'New here?'}{' '}
          <button className="link" onClick={() => { setMode(isNew ? 'login' : 'register'); setError(null); }}>{isNew ? 'Log in' : 'Create an account'}</button>
        </p>
      </div></div>
    </PageLayout>
  );
}
