import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FileText, KeyRound, Package, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_URL } from '../api/client';
import AddressFields, { EMPTY_ADDRESS, validateAddress } from '../components/AddressFields';
import { OrderItems, orderLine, ShippingInfo, StatusTimeline } from '../components/OrderView';
import GoogleButton from '../components/GoogleButton';
import Modal from '../components/Modal';
import PasswordForm from '../components/PasswordForm';
import { Reveal } from '../components/Motion';
import PageLayout from '../components/PageLayout';
import { EmptyState, ErrorState, PartBoundary, Spinner } from '../components/States';
import { normalizeOrder } from '../utils/orderShape';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { ADMIN_URL } from '../utils/adminHost';
import { paymentLabel, STATUS_LABEL } from '../utils/format';

export default function Account() {
  const { user, loading, logout } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent('/account')}`} replace />;
  return (
    <PageLayout
      crumbs={[['My account', '/account']]} title={`Hi, ${user.name.split(' ')[0]}`} text={user.email} seo={{ title: 'My account', noindex: true }}
      actions={<>{user.role === 'admin' && <a href={ADMIN_URL} className="btn-dark btn-sm">Admin panel</a>}<button className="btn-outline btn-sm" onClick={() => logout().catch((e) => toast.error(e.message))}>Log out</button></>}
    >
      <div className="wrap"><div className="max-w-4xl">
        <Orders />
        <Addresses />
        <Password />
      </div></div>
    </PageLayout>
  );
}

/** A delivered order: open the review page for it (a fresh signed link, so no email is needed). */
function WriteReview({ order }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const { token } = await api.post(`/orders/${order.orderNumber}/review-link`);
      navigate(`/review?t=${encodeURIComponent(token)}`);
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface p-4">
      <p>{order.reviewed ? 'Thank you for your review.' : 'How do your posters look?'}</p>
      <button type="button" className={order.reviewed ? 'btn-outline btn-sm' : 'btn-primary btn-sm'} disabled={busy} onClick={open}>{busy ? 'Opening…' : order.reviewed ? 'See or add reviews' : 'Write a review'}</button>
    </div>
  );
}

function Orders() {
  const { data, loading, error, reload } = useFetch('/orders/mine');
  return (
    <Reveal as="section" className="mt-10">
      <h2 className="text-2xl">Your orders</h2>
      {loading && <div className="skeleton mt-4 h-24" />}
      {error && error.status !== 401 && <ErrorState error={error} onRetry={reload} />}
      {data && !data.orders?.length && <EmptyState icon={Package} title="No orders yet" action={<Link to="/shop" className="btn-primary">Shop posters</Link>}>Orders you place while logged in show up here.</EmptyState>}
      <ul className="mt-4 space-y-3">
        {(data?.orders ?? []).map(normalizeOrder).map((o) => (
          <li key={o.orderNumber}>
            <PartBoundary name={o.orderNumber}><details className="card group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                <span><span className="block font-semibold">{o.orderNumber}</span><span className="text-sm text-ink-soft">{orderLine(o)}</span></span>
                <span className="rounded-full bg-surface px-3 py-1 text-sm font-semibold">{STATUS_LABEL[o.orderStatus]}</span>
              </summary>
              <div className="space-y-5 border-t border-line p-4 sm:p-5">
                <StatusTimeline status={o.orderStatus} statusAt={o.statusAt} />
                <ShippingInfo order={o} />
                {o.orderStatus === 'delivered' && <WriteReview order={o} />}
                <p className="text-ink-soft">{paymentLabel(o)}</p>
                <OrderItems order={o} />
                {o.invoice && <a href={`${API_URL}/orders/${o.orderNumber}/invoice.pdf`} className="btn-outline btn-sm"><FileText size={16} aria-hidden="true" /> Download invoice {o.invoice.number}</a>}
              </div>
            </details></PartBoundary>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

/**
 * Change password, or for an account made with Google and no password, "Set a password". Setting the first one
 * needs a fresh Google sign-in (in the last 10 minutes, checked by the server), so it starts with the Google button.
 */
function Password() {
  const { user, google } = useAuth();
  const { settings } = useStore();
  const first = !user.hasPassword;
  const [fresh, setFresh] = useState(false);
  const [error, setError] = useState(null);
  const again = async (credential) => {
    setError(null);
    try {
      await google(credential);
      setFresh(true);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Reveal as="section" className="mt-12" aria-labelledby="password-title">
      <h2 id="password-title" className="flex items-center gap-2 text-2xl"><KeyRound size={22} aria-hidden="true" /> {first ? 'Set a password' : 'Change password'}</h2>
      <div className="card mt-4 p-4 sm:p-5">
        {first && !fresh ? (
          <>
            <p className="mb-4 text-ink-soft">You sign in with Google. Add a password to also log in with your email. First, confirm it is you with Google.</p>
            {settings.googleClientId ? <div className="max-w-xs"><GoogleButton clientId={settings.googleClientId} onCredential={again} /></div> : <p className="text-sm">Google sign-in is not available right now.</p>}
            {error && <p role="alert" className="notice-error mt-3">{error}</p>}
          </>
        ) : (
          <>
            <p className="mb-4 text-ink-soft">{first ? 'Choose a password within 10 minutes.' : 'At least 10 characters.'} Every other device you are logged in on is logged out afterwards.</p>
            <PasswordForm first={first} email={user.email} onDone={(why) => why === 'stale' && setFresh(false)} />
          </>
        )}
      </div>
    </Reveal>
  );
}

function Addresses() {
  const { user, updateProfile } = useAuth();
  const [draft, setDraft] = useState(null); // the address in the dialog; _id is set when editing one
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  const save = async (addresses, message) => {
    setBusy(true);
    try {
      await updateProfile({ addresses: addresses.map(({ _id, ...a }) => ({ ...a, email: a.email || user.email })) });
      setDraft(null);
      setRemoving(null);
      toast.success(message);
    } catch (err) {
      if (err.status !== 401) toast.error(err.message); // 401: the session ended, and the login page says so
    } finally {
      setBusy(false);
    }
  };
  const open = (address) => {
    setErrors({});
    setDraft(address ? { ...EMPTY_ADDRESS, ...address } : { ...EMPTY_ADDRESS, name: user.name, email: user.email, phone: user.phone || '' });
  };
  const submit = (e) => {
    e.preventDefault();
    const problems = validateAddress(draft);
    setErrors(problems);
    if (Object.keys(problems).length) {
      e.currentTarget.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    const editing = draft._id;
    save(editing ? user.addresses.map((a) => (a._id === editing ? draft : a)) : [...user.addresses, draft], editing ? 'Address updated' : 'Address saved');
  };
  return (
    <Reveal as="section" className="mt-12">
      <h2 className="text-2xl">Saved addresses</h2>
      {user.addresses.length === 0 && <p className="mt-2 text-ink-soft">Save an address and it is filled in for you next time.</p>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {user.addresses.map((a) => (
          <li key={a._id} className="card p-4 sm:p-5">
            <p className="font-semibold">{a.name}</p>
            <p className="break-words text-ink-soft">{a.address}<br />{a.landmark && <>{a.landmark}<br /></>}{a.city}, {a.state} {a.pincode}<br />{a.phone}</p>
            {removing === a._id ? (
              <p className="mt-3 flex flex-wrap items-center gap-3 text-sm" role="group" aria-label="Remove this address?">
                <span className="font-medium">Remove this address?</span>
                <button className="btn-dark btn-sm" disabled={busy} onClick={() => save(user.addresses.filter((x) => x._id !== a._id), 'Address removed')}>Remove</button>
                <button className="link" onClick={() => setRemoving(null)}>Keep it</button>
              </p>
            ) : (
              <p className="mt-3 flex gap-5 text-sm">
                <button className="link" onClick={() => open(a)} aria-label={`Edit address for ${a.name} in ${a.city}`}>Edit</button>
                <button className="link" onClick={() => setRemoving(a._id)} aria-label={`Remove address for ${a.name} in ${a.city}`}>Remove</button>
              </p>
            )}
          </li>
        ))}
      </ul>
      {user.addresses.length < 10 && <button className="btn-outline mt-4" onClick={() => open(null)}><Plus size={16} aria-hidden="true" /> Add an address</button>}
      {draft && (
        <Modal
          title={draft._id ? 'Edit address' : 'Add an address'}
          onClose={() => !busy && setDraft(null)}
          footer={
            <div className="flex gap-3">
              <button form="address-form" className="btn-primary flex-1 sm:flex-none" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
              <button type="button" className="btn-outline" onClick={() => setDraft(null)} disabled={busy}>Cancel</button>
            </div>
          }
        >
          <form id="address-form" onSubmit={submit} noValidate className="space-y-5">
            <AddressFields value={draft} onChange={setDraft} errors={errors} setErrors={setErrors} />
          </form>
        </Modal>
      )}
    </Reveal>
  );
}
