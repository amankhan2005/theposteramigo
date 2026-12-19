import { Check } from 'lucide-react';
import { formatDate, plural, rupees, STATUS_LABEL } from '../utils/format';
import { PACK } from '../utils/polaroid';
import { sizeLabel } from '../utils/sizes';
import { Row } from './CartParts';
import LineImage from './LineImage';

const STEPS = ['new', 'printing', 'shipped', 'delivered'];
// The shop has more steps than customers need to see: confirmed counts as placed, packed as printing
const STEP_OF = { new: 0, confirmed: 0, printing: 1, packed: 1, shipped: 2, delivered: 3 };

export function StatusTimeline({ status }) {
  if (status === 'cancelled') return <p className="notice-error font-bold">This order was cancelled.</p>;
  if (status === 'returned') return <p className="notice-error font-bold">This order was returned.</p>;
  const current = STEP_OF[status] ?? 0;
  return (
    <ol className="grid grid-cols-4">
      {STEPS.map((step, i) => {
        const done = i <= current;
        return (
          <li key={step} className="relative flex flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
            {i > 0 && <span className={`absolute right-1/2 top-4 h-0.5 w-full ${done ? 'bg-ink' : 'bg-line'}`} aria-hidden="true" />}
            <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border ${done ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{done && <Check size={16} aria-hidden="true" />}</span>
            <span className={`mt-2 text-sm leading-tight ${i === current ? 'font-semibold' : 'text-ink-soft'}`}>{STATUS_LABEL[step]}</span>
          </li>
        );
      })}
    </ol>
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
