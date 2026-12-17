import { Check } from 'lucide-react';
import { formatDate, plural, rupees, STATUS_LABEL } from '../utils/format';
import { PACK } from '../utils/polaroid';
import { sizeLabel } from '../utils/sizes';
import { Row } from './CartParts';
import LineImage from './LineImage';

const STEPS = ['placed', 'printing', 'shipped', 'delivered'];

export function StatusTimeline({ status }) {
  if (status === 'cancelled') return <p className="notice-error font-bold">This order was cancelled.</p>;
  const current = STEPS.indexOf(status);
  return (
    <ol className="grid grid-cols-4">
      {STEPS.map((step, i) => {
        const done = i <= current;
        return (
          <li key={step} className="relative flex flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
            {i > 0 && <span className={`absolute right-1/2 top-4 h-0.5 w-full ${done ? 'bg-ink' : 'bg-line'}`} aria-hidden="true" />}
            <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 ${done ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{done && <Check size={16} aria-hidden="true" />}</span>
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
        {order.items.map((i, n) => (
          <li key={n} className="flex items-center gap-3">
            <LineImage line={i} width={120} className="h-14 w-12" />
            <span className="min-w-0 flex-1 leading-snug">{i.title} <span className="whitespace-nowrap text-ink-soft">× {i.qty}</span><span className="block text-sm text-ink-soft">{sizeLabel(i)}</span></span>
            <span className="tabular-nums">{rupees(i.price * i.qty)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1.5 border-t border-line pt-4 tabular-nums">
        <Row label="Subtotal" value={rupees(order.subtotal)} />
        {order.discount > 0 && <Row className="font-medium" label={order.appliedOffers?.map((o) => o.label).join(' + ') || 'Offer discount'} value={`−${rupees(order.discount)}`} />}
        <Row label="Delivery" value={order.shippingFee ? rupees(order.shippingFee) : <span className="badge">FREE</span>} />
        <Row className="pt-1 text-lg font-bold" label="Total" value={rupees(order.total)} />
      </dl>
    </div>
  );
}

export const orderLine = (o) => `${formatDate(o.createdAt)} · ${plural(o.items.reduce((n, i) => n + i.qty, 0), o.items.some((i) => i.size === PACK) ? 'item' : 'poster')} · ${rupees(o.total)}`;
