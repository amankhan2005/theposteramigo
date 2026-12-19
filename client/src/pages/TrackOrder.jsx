import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { PackageSearch } from 'lucide-react';
import api from '../api/client';
import { normalizeOrder } from '../utils/orderShape';
import Field from '../components/Field';
import { OrderItems, orderLine, ShippingInfo, StatusTimeline } from '../components/OrderView';
import { Reveal } from '../components/Motion';
import PageLayout, { HeaderIcon } from '../components/PageLayout';

export default function TrackOrder() {
  const { state } = useLocation();
  const [form, setForm] = useState({ orderId: state?.orderId || '', phone: state?.phone || '' });
  const [result, setResult] = useState({ order: null, error: null });
  const [busy, setBusy] = useState(false);
  // From an email: /track-order?t=... opens the order without the form
  const [params] = useSearchParams();
  const token = params.get('t');
  useEffect(() => {
    if (!token) return;
    setBusy(true);
    api.get(`/orders/view?t=${encodeURIComponent(token)}`)
      .then((res) => setResult({ order: normalizeOrder(res.order), error: null }), (error) => setResult({ order: null, error }))
      .finally(() => setBusy(false));
  }, [token]);
  const bind = (name) => ({ name, value: form[name], required: true, onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setResult({ order: normalizeOrder((await api.post('/orders/track', form)).order), error: null });
    } catch (error) {
      setResult({ order: null, error });
    } finally {
      setBusy(false);
    }
  };
  const { order, error } = result;
  return (
    <PageLayout
      crumbs={[['Track order', '/track-order']]} title="Track your order" text={token ? "Where your posters are right now." : "Enter your order ID and the phone number you ordered with."} side={<HeaderIcon icon={PackageSearch} />}
      seo={{ description: 'Check your poster order with your order ID and phone number.' }}
    >
      <div className="wrap pt-4"><div className="max-w-2xl">
        {token && busy && <div className="skeleton h-48" />}
        {token && !busy && <p className="text-sm text-ink-soft">Opened from your email. <Link className="link" to="/track-order">Track another order</Link></p>}
        {!token && <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <Field label="Order ID" placeholder="TPA-XXXXXXXX" autoCapitalize="characters" autoComplete="off" {...bind('orderId')} />
          <Field label="Phone number used for the order" type="tel" inputMode="tel" autoComplete="tel-national" {...bind('phone')} />
          <button className="btn-primary sm:col-span-2 sm:justify-self-start" disabled={busy}>{busy ? 'Checking…' : 'Track order'}</button>
        </form>}
        {error && <p role="alert" className="mt-6 notice-error">{error.message}</p>}
        {order && (
          <Reveal as="section" className={`card space-y-6 p-5 sm:p-6 ${token ? "mt-4" : "mt-8"}`} aria-live="polite">
            <div><h2 className="text-xl">{order.orderNumber}</h2><p className="text-ink-soft">{orderLine(order)}</p></div>
            <StatusTimeline status={order.orderStatus} statusAt={order.statusAt} />
            <ShippingInfo order={order} />
            {order.shippingAddress?.city && <p className="text-sm text-ink-soft">Delivering to {order.shippingAddress.city}{order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ''}</p>}
            <div className="border-t border-line pt-5"><OrderItems order={order} /></div>
          </Reveal>
        )}
      </div></div>
    </PageLayout>
  );
}
