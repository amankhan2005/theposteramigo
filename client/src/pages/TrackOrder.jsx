import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PackageSearch } from 'lucide-react';
import api from '../api/client';
import { normalizeOrder } from '../utils/orderShape';
import Field from '../components/Field';
import { OrderItems, orderLine, StatusTimeline } from '../components/OrderView';
import { Reveal } from '../components/Motion';
import PageLayout, { HeaderIcon } from '../components/PageLayout';

export default function TrackOrder() {
  const { state } = useLocation();
  const [form, setForm] = useState({ orderId: state?.orderId || '', phone: state?.phone || '' });
  const [result, setResult] = useState({ order: null, error: null });
  const [busy, setBusy] = useState(false);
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
      crumbs={[['Track order', '/track-order']]} title="Track your order" text="Enter your order ID and the phone number you ordered with." side={<HeaderIcon icon={PackageSearch} />}
      seo={{ description: 'Check your poster order with your order ID and phone number.' }}
    >
      <div className="wrap pt-4"><div className="max-w-2xl">
        <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <Field label="Order ID" placeholder="TPA-XXXXXXXX" autoCapitalize="characters" autoComplete="off" {...bind('orderId')} />
          <Field label="Phone number used for the order" type="tel" inputMode="tel" autoComplete="tel-national" {...bind('phone')} />
          <button className="btn-primary sm:col-span-2 sm:justify-self-start" disabled={busy}>{busy ? 'Checking…' : 'Track order'}</button>
        </form>
        {error && <p role="alert" className="mt-6 notice-error">{error.message}</p>}
        {order && (
          <Reveal as="section" className="card mt-8 space-y-6 p-5 sm:p-6" aria-live="polite">
            <div><h2 className="text-xl">{order.orderNumber}</h2><p className="text-ink-soft">{orderLine(order)}</p></div>
            <StatusTimeline status={order.orderStatus} />
            {order.trackingId && <p>Tracking ID: <strong className="select-all break-all">{order.trackingId}</strong></p>}
            <div className="border-t border-line pt-5"><OrderItems order={order} /></div>
          </Reveal>
        )}
      </div></div>
    </PageLayout>
  );
}
