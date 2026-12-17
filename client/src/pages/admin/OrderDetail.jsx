import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import api from '../../api/client';
import Field from '../../components/Field';
import { Row } from '../../components/CartParts';
import { BackLink, ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime, paymentLabel, rupees, STATUS_LABEL, whatsappLink } from '../../utils/format';
import { downloadUrl } from '../../utils/image';
import { sizeLabel, sizeOf } from '../../utils/sizes';
import LineImage from '../../components/LineImage';
import { isSplit } from '../../config/mockup';
import { attempt, Title } from './ui';

export default function OrderDetail() {
  const { id } = useParams();
  const { data, error, reload } = useFetch(`/admin/orders/${id}`);
  const [order, setOrder] = useState(null);
  const [form, setForm] = useState({ orderStatus: '', trackingId: '' });
  const [busy, setBusy] = useState(false);

  const load = (o) => {
    setOrder(o);
    setForm({ orderStatus: o.orderStatus, trackingId: o.trackingId || '' });
  };
  useEffect(() => { if (data) load(data.order); }, [data]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!order) return <Spinner />;

  const save = async (changes, message) => {
    setBusy(true);
    const res = await attempt(() => api.patch(`/admin/orders/${id}`, changes), message);
    if (res) load(res.order);
    setBusy(false);
  };
  const a = order.shippingAddress;
  const unpaid = order.paymentMethod === 'razorpay' && order.paymentStatus === 'pending';
  const message = `Hi ${a.name.split(' ')[0]}, an update on your Poster Amigo order ${order.orderNumber}: ${STATUS_LABEL[order.orderStatus].toLowerCase()}.${order.trackingId ? ` Tracking ID: ${order.trackingId}` : ''}`;

  return (
    <>
      <BackLink to="/admin/orders">Orders</BackLink>
      <div className="mt-2"><Title>{order.orderNumber}</Title></div>
      <p className="-mt-4 mb-6 text-ink-soft">{formatDateTime(order.createdAt)} · {paymentLabel(order)}</p>
      {unpaid && <p className="mb-5 rounded-xl border border-ink/30 bg-surface p-4 font-medium text-ink">This order has not been paid for. Do not print it.</p>}
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="card p-5" aria-label="Items">
          <ul className="divide-y divide-line">
            {order.items.map((i, n) => (
              <li key={n} className="flex gap-4 py-4 first:pt-0">
                <LineImage line={i} alt={i.title} className="h-28 w-24" />
                <div className="min-w-0">
                  <p className="font-semibold">{i.title}</p>
                  <p className="text-sm text-ink-soft"><strong className="text-ink">{sizeLabel(i, { long: true })}</strong> · {rupees(i.price)} × <strong className="text-ink">{i.qty}</strong></p>
                  {i.isCustom && <CustomImage item={i} orderNumber={order.orderNumber} />}
                </div>
              </li>
            ))}
          </ul>
          <dl className="space-y-1.5 border-t border-line pt-4 tabular-nums">
            <Row label="Subtotal" value={rupees(order.subtotal)} />
            {order.discount > 0 && <Row label={`Discount (${order.appliedOffers.map((o) => `${o.label}${o.times > 1 ? ` × ${o.times}` : ''}`).join(', ')})`} value={`−${rupees(order.discount)}`} />}
            <Row label="Delivery" value={order.shippingFee ? rupees(order.shippingFee) : 'Free'} />
            <Row className="text-lg font-bold" label="Total" value={rupees(order.total)} />
          </dl>
          {order.razorpayPaymentId && <p className="mt-3 break-all text-sm text-ink-soft">Razorpay payment ID: {order.razorpayPaymentId}</p>}
        </section>

        <div className="space-y-6">
          <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); save(form, 'Order updated'); }}>
            <h2 className="text-lg">Update order</h2>
            <Field label="Status" as="select" value={form.orderStatus} onChange={(e) => setForm({ ...form, orderStatus: e.target.value })}>
              {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Field>
            <Field label="Tracking ID" value={form.trackingId} onChange={(e) => setForm({ ...form, trackingId: e.target.value })} />
            <button className="btn-primary w-full" disabled={busy}>Save changes</button>
            {order.paymentStatus === 'paid' && (
              <button type="button" className="btn-outline w-full" disabled={busy} onClick={() => window.confirm('Mark this order as refunded? This only updates the record. Send the money back from your Razorpay dashboard.') && save({ paymentStatus: 'refunded' }, 'Marked as refunded')}>Mark as refunded</button>
            )}
          </form>
          <section className="card p-5">
            <h2 className="text-lg">Deliver to</h2>
            <address className="mt-2 select-all break-words not-italic leading-relaxed">{a.name}<br />{a.address}<br />{a.landmark && <>Landmark: {a.landmark}<br /></>}{a.city}, {a.state} {a.pincode}<br />{a.phone}</address>
            <p className="mt-1 break-all text-ink-soft">{a.email}</p>
            <a href={whatsappLink(`91${a.phone}`, message)} target="_blank" rel="noreferrer" className="btn-outline btn-sm mt-4">WhatsApp customer</a>
          </section>
        </div>
      </div>
    </>
  );
}

/** The customer's photo. "print" is already turned and cropped, "original" is exactly what they uploaded. */
function CustomImage({ item, orderNumber }) {
  const { crop } = item;
  const { original = item.customImage.url, print } = item.files || {};
  const percent = (n) => `${Math.round(n * 100)}%`;
  return (
    <div className="mt-2 space-y-2 text-sm">
      {crop ? (
        <p>
          Print the part in the picture. Original: {crop.photoW} × {crop.photoH} px.{' '}
          {!print && <>{crop.rotate > 0 && `Turn it ${crop.rotate}° clockwise. `}Crop from {percent(crop.x)} left and {percent(crop.y)} top, {percent(crop.w)} wide and {percent(crop.h)} high.</>}
        </p>
      ) : <p>Crop from the centre to fill {isSplit(sizeOf(item)) ? 'three upright panels' : 'the sheet'}.</p>}
      <div className="flex flex-wrap gap-2">
        {print && <a href={print} download={`${orderNumber}-print`} className="btn-primary btn-sm"><Download size={16} aria-hidden="true" /> Print file</a>}
        <a href={downloadUrl(original)} download={`${orderNumber}-original`} className={`${print ? 'btn-outline' : 'btn-primary'} btn-sm`}><Download size={16} aria-hidden="true" /> Original photo</a>
      </div>
    </div>
  );
}
