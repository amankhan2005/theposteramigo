import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import Field from './Field';

const MIN = 10;

/** 0 to 4, from the length and the kinds of characters. A guide only: the server needs 10 characters. */
export function passwordStrength(p) {
  if (!p) return 0;
  if (p.length < MIN) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  const repeats = /^(.)\1+$/.test(p) || /^(?:0123|1234|abcd|qwer|pass)/i.test(p);
  if (repeats) return 1;
  return Math.min(4, 1 + (kinds >= 2) + (kinds >= 3 || p.length >= 14) + (p.length >= 16 && kinds >= 3));
}
const LABELS = ['', 'Too weak', 'Fair', 'Good', 'Strong'];

export function StrengthMeter({ value }) {
  const score = passwordStrength(value);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full transition-colors ${n <= score ? (score === 1 ? 'bg-error' : score === 4 ? 'bg-success' : 'bg-ink') : 'bg-line'}`} />)}
      </div>
      <p className="mt-1 text-xs text-ink-soft">{value ? <>Strength: <strong className="text-ink">{LABELS[score]}</strong></> : `At least ${MIN} characters. A few unrelated words make a strong one.`}</p>
    </div>
  );
}

/**
 * Change the password (current one needed), or set the first one (first = true, for a Google account).
 * path: the API to send it to. After it works, every other session of the account is logged out.
 */
export default function PasswordForm({ path = '/auth/password', first = false, email, onDone }) {
  const { changePassword } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const bind = (k) => ({ name: k, value: form[k], error: errors[k], onChange: (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined, form: undefined })); } });

  const submit = async (e) => {
    e.preventDefault();
    const problems = {};
    if (!first && !form.currentPassword) problems.currentPassword = 'Type your current password';
    if (form.newPassword.length < MIN) problems.newPassword = `Use at least ${MIN} characters`;
    else if (passwordStrength(form.newPassword) < 2) problems.newPassword = 'Too easy to guess. Try a longer one, or mix in numbers and symbols.';
    if (form.confirm !== form.newPassword) problems.confirm = 'The two passwords are not the same';
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    try {
      await changePassword(path, { ...(first ? {} : { currentPassword: form.currentPassword }), newPassword: form.newPassword });
      toast.success(first ? 'Password set' : 'Password changed');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      setDone(true);
      onDone?.();
    } catch (err) {
      setErrors({ ...err.fields, ...(Object.keys(err.fields || {}).length ? {} : { form: err.message }) });
      if (err.code === 'fresh_google') onDone?.('stale');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="max-w-md space-y-4" onSubmit={submit} noValidate>
      {/* For password managers: which account this is */}
      {email && <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />}
      {!first && <Field label="Current password" type="password" autoComplete="current-password" {...bind('currentPassword')} />}
      <div>
        <Field label="New password" type="password" autoComplete="new-password" minLength={MIN} maxLength={72} {...bind('newPassword')} />
        <StrengthMeter value={form.newPassword} />
      </div>
      <Field label="Type the new password again" type="password" autoComplete="new-password" {...bind('confirm')} />
      {errors.form && <p role="alert" className="notice-error">{errors.form}</p>}
      {done && <p role="status" className="text-sm font-medium">{first ? 'Password set.' : 'Password changed.'} Every other device was logged out, and we emailed you a notice.</p>}
      <button className="btn-dark" disabled={busy}>{busy ? 'One moment…' : first ? 'Set password' : 'Change password'}</button>
    </form>
  );
}
