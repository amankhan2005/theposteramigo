import { KeyRound } from 'lucide-react';
import PasswordForm from '../../components/PasswordForm';
import { useAuth } from '../../context/AuthContext';
import { Title } from './ui';

/** Admin > Account: who is logged in, and their password. */
export default function Account() {
  const { user } = useAuth();
  return (
    <>
      <Title>Account</Title>
      <section className="card max-w-2xl p-5 sm:p-6">
        <p className="text-sm text-ink-soft">Logged in as</p>
        <p className="font-semibold">{user.name} · <span className="break-all">{user.email}</span></p>
      </section>
      <section className="card mt-6 max-w-2xl p-5 sm:p-6" aria-labelledby="password-title">
        <h2 id="password-title" className="flex items-center gap-2 text-lg"><KeyRound size={20} aria-hidden="true" /> Change password</h2>
        <p className="mb-5 mt-1 text-sm text-ink-soft">At least 10 characters. Afterwards every other browser and device is logged out, and you get an email about it.</p>
        <PasswordForm path="/admin/account/password" email={user.email} />
      </section>
    </>
  );
}
