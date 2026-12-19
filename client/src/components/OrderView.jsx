import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDate, plural, rupees, STATUS_LABEL } from '../utils/format';
import { PACK } from '../utils/polaroid';
import { sizeLabel } from '../utils/sizes';
import { Row } from './CartParts';
import LineImage from './LineImage';

const STEPS = ['confirmed', 'printing', 'packed', 'shipped', 'delivered'];
// A new order counts as confirmed; out for delivery is still the Shipped step, with its own words
const STEP_OF = { new: 0, confirmed: 0, printing: 1, packed: 2, shipped: 3, out_for_delivery: 3, delivered: 4 };
const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** Confirmed → Printing → Packed → Shipped → Delivered, with the date of each step that is done. */
export function StatusTimeline({ status, statusAt = {} }) {
  if (status === 'cancelled') return <p className="notice-error font-bold">This order was cancelled{statusAt.cancelled ? ` on ${formatDate(statusAt.cancelled)}` : ''}.</p>;
  if (status === 'returned') return <p className="notice-error font-bold">This order was returned.</p>;
  const current = STEP_OF[status] ?? 0;
  return (
    <ol className="grid grid-cols-5" aria-label="Order progress">
      {STEPS.map((step, i) => {
        const done = i <= current;
        const label = step === 'shipped' && status === 'out_for_delivery' ? 'Out for delivery' : STATUS_LABEL[step];
        const at = step === 'shipped' && status === 'out_for_delivery' ? statusAt.out_for_delivery || statusAt.shipped : statusAt[step];
        return (
          <li key={step} className="relative flex flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
            {i > 0 && <span className={`absolute right-1/2 top-4 h-0.5 w-full ${done ? 'bg-ink' : 'bg-line'}`} aria-hidden="true" />}
            <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border ${done ? 'border-ink bg-ink text-white' : 'border-line bg-white'} ${i === current && step !== 'delivered' ? 'ring-4 ring-brand' : ''}`}>{done && <Check size={16} aria-hidden="true" />}</span>
            <span className={`mt-2 text-xs leading-tight sm:text-sm ${i === current ? 'font-semibold' : 'text-ink-soft'}`}>{label}</span>
            {done && at && <span className="mt-0.5 text-[11px] leading-tight text-ink-soft sm:text-xs">{shortDate(at)}</span>}
            <span className="sr-only">{done ? (i === current ? ', current step' : ', done') : ', not yet'}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Courier, tracking ID with a copy button, and the courier's own tracking page. */
export function ShippingInfo({ order }) {
  const [copied, setCopied] = useState(false);
  if (!['shipped', 'out_for_delivery', 'delivered'].includes(order.orderStatus)) return null;
  if (!order.courier && !order.trackingId) return <p className="text-sm text-ink-soft">Your parcel is on its way. We email you the tracking details as soon as the courier gives them to us.</p>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.trackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy. Press and hold the tracking ID to copy it.');
    }
  };
  return (
    <div className="rounded-xl border border-line p-4">
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[8rem_1fr]">
        {order.courier && <><dt className="text-ink-soft">Courier</dt><dd className="font-semibold">{order.courier}</dd></>}
        {order.trackingId && (
          <>
            <dt className="text-ink-soft">Tracking ID</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="select-all break-all font-semibold">{order.trackingId}</span>
              <button type="button" className="btn-outline btn-sm" onClick={copy}>{copied ? <><Check size={15} aria-hidden="true" /> Copied</> : <><Copy size={15} aria-hidden="true" /> Copy</>}</button>
            </dd>
          </>
        )}
      </dl>
      {order.trackingLink && <a className="btn-primary mt-4 w-full sm:w-auto" href={order.trackingLink} target="_blank" rel="noreferrer">Track on courier site <ExternalLink size={16} aria-hidden="true" /></a>}
      {!order.trackingLink && order.trackingId && <p className="mt-3 text-sm text-ink-soft">Use this tracking ID on {order.courier ? `the ${order.courier} website` : "the courier's website"}.</p>}
    </div>
  );
}

export function OrderItems({ order }) {
  return (
    <div>
      <ul className="space-y-3">
        {(order.items ?? []).map((i, n) => (
          <li key={n} className="flex items-center gap-3">
            <LineImage line={i} width={120} className="h-14 w-12" />
            <span className="min-w-0 flex-1 leading-snug">{i.title} <span className="whitespace-nowrap text-ink-soft">× {i.qty}</span><span className="block text-sm text-ink-soft">{sizeLabel(i)}</span></span>
            <span className="tabular-nums">{rupees(i.price * i.qty)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1.5 border-t border-line pt-4 tabular-nums">
        <Row label="Subtotal" value={rupees(order.subtotal)} />
        {order.discount > 0 && <Row className="font-medium" label={order.appliedOffers?.map((o) => o.label).join(' + ') || 'Discount'} value={`−${rupees(order.discount)}`} />}
        {order.extraDiscount > 0 && <Row label="Extra discount" value={`−${rupees(order.extraDiscount)}`} />}
        <Row label="Delivery" value={order.shippingFee ? rupees(order.shippingFee) : <span className="badge">FREE</span>} />
        <Row className="pt-1 text-lg font-bold" label="Total" value={rupees(order.total)} />
      </dl>
    </div>
  );
}

export const orderLine = (o) => {
  const items = o.items ?? [];
  return `${formatDate(o.createdAt)} · ${plural(items.reduce((n, i) => n + (i.qty || 0), 0), items.some((i) => i.size === PACK) ? 'item' : 'poster')} · ${rupees(o.total || 0)}`;
};
