import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Package } from 'lucide-react';
import toast from 'react-hot-toast';
import AddressFields, { EMPTY_ADDRESS, validateAddress } from '../components/AddressFields';
import { OrderItems, orderLine, StatusTimeline } from '../components/OrderView';
import { Reveal } from '../components/Motion';
import Seo from '../components/Seo';
import { EmptyState, ErrorState, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useFetch } from '../hooks/useFetch';
import { paymentLabel, STATUS_LABEL } from '../utils/format';

export default function Account() {
  const { user, loading, logout } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: '/account' }} replace />;
  return (
    <div className="wrap max-w-4xl py-8 sm:py-12">
      <Seo title="My account" noindex />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0"><h1 className="page-title animate-rise">Hi, {user.name.split(' ')[0]}</h1><p className="mt-1 break-all text-ink-soft">{user.email}</p></div>
        <div className="flex gap-2">
          {user.role === 'admin' && <Link to="/admin" className="btn-dark btn-sm">Admin panel</Link>}
          <button className="btn-outline btn-sm" onClick={() => logout().catch((e) => toast.error(e.message))}>Log out</button>
        </div>
      </div>
      <Orders />
      <Addresses />
    </div>
  );
}

function Orders() {
  const { data, loading, error, reload } = useFetch('/orders/mine');
  return (
    <Reveal as="section" className="mt-10">
      <h2 className="text-2xl">Your orders</h2>
      {loading && <div className="skeleton mt-4 h-24" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data?.orders.length === 0 && <EmptyState icon={Package} title="No orders yet" action={<Link to="/shop" className="btn-primary">Shop posters</Link>}>Orders you place while logged in show up here.</EmptyState>}
      <ul className="mt-4 space-y-3">
        {data?.orders.map((o) => (
          <li key={o.orderNumber}>
            <details className="card group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                <span><span className="block font-semibold">{o.orderNumber}</span><span className="text-sm text-ink-soft">{orderLine(o)}</span></span>
                <span className="rounded-full bg-surface px-3 py-1 text-sm font-semibold">{STATUS_LABEL[o.orderStatus]}</span>
              </summary>
              <div className="space-y-5 border-t border-line p-4 sm:p-5">
                <StatusTimeline status={o.orderStatus} />
                {o.trackingId && <p>Tracking ID: <strong className="select-all break-all">{o.trackingId}</strong></p>}
                <p className="text-ink-soft">{paymentLabel(o)}</p>
                <OrderItems order={o} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

function Addresses() {
  const { user, updateProfile } = useAuth();
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (addresses, message) => {
    setBusy(true);
    try {
      await updateProfile({ addresses: addresses.map(({ _id, ...a }) => ({ ...a, email: a.email || user.email })) });
      setDraft(null);
      toast.success(message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    const problems = validateAddress(draft);
    setErrors(problems);
    if (!Object.keys(problems).length) save([...user.addresses, draft], 'Address saved');
  };
  return (
    <Reveal as="section" className="mt-12">
      <h2 className="text-2xl">Saved addresses</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {user.addresses.map((a) => (
          <li key={a._id} className="card p-4 sm:p-5">
            <p className="font-semibold">{a.name}</p>
            <p className="break-words text-ink-soft">{a.address}<br />{a.landmark && <>{a.landmark}<br /></>}{a.city}, {a.state} {a.pincode}<br />{a.phone}</p>
            <button className="link mt-2 text-sm" disabled={busy} onClick={() => save(user.addresses.filter((x) => x._id !== a._id), 'Address removed')} aria-label={`Remove address for ${a.name} in ${a.city}`}>Remove</button>
          </li>
        ))}
      </ul>
      {draft ? (
        <form onSubmit={submit} noValidate className="card mt-4 space-y-5 p-5">
          <AddressFields value={draft} onChange={setDraft} errors={errors} setErrors={setErrors} />
          <div className="flex gap-3"><button className="btn-primary" disabled={busy}>Save address</button><button type="button" className="btn-outline" onClick={() => setDraft(null)}>Cancel</button></div>
        </form>
      ) : (
        <button className="btn-outline mt-4" onClick={() => { setErrors({}); setDraft({ ...EMPTY_ADDRESS, name: user.name, email: user.email, phone: user.phone || '' }); }}>Add an address</button>
      )}
    </Reveal>
  );
}
