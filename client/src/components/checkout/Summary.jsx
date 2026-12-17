import { useId, useState } from 'react';
import { ChevronDown, RefreshCcw, ShieldCheck, Truck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { rupees } from '../../utils/format';
import { sizeLabel } from '../../utils/sizes';
import { CartTotals } from '../CartParts';
import LineImage from '../LineImage';

function Details() {
  const { items, totals } = useCart();
  return (
    <>
      <ul className="space-y-4">
        {items.map((item) => {
          const line = totals?.lines[item.key];
          return (
            <li key={item.key} className="flex items-center gap-4">
              <span className="relative">
                <LineImage line={item} width={160} className="h-16 w-14" />
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs font-bold tabular-nums text-white"><span className="sr-only">Quantity </span>{item.qty}</span>
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block truncate font-medium">{line?.title ?? item.title}</span>
                <span className="text-sm text-ink-soft">{sizeLabel(item)}</span>
                {line && !line.available && <span className="block text-sm font-medium text-error">{line.reason}. Please edit your cart.</span>}
              </span>
              <span className="tabular-nums">{rupees((line?.price ?? item.price) * item.qty)}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 border-t border-line pt-4"><CartTotals large /></div>
    </>
  );
}

const TRUST = [[Truck, 'Free delivery across India'], [ShieldCheck, 'Secure payment through Razorpay'], [RefreshCcw, 'Damaged on arrival? We replace it']];

/** Computers: always open beside the form, and stays in view. */
export const SideSummary = () => (
  <aside className="hidden rounded-xl bg-surface p-6 lg:sticky lg:top-6 lg:block lg:self-start" aria-label="Order summary">
    <h2 className="mb-5 text-xl">Order summary</h2>
    <Details />
    <ul className="mt-6 space-y-2.5 border-t border-line pt-5 text-sm text-ink-soft">
      {TRUST.map(([Icon, text]) => <li key={text} className="flex items-center gap-2.5"><Icon size={16} className="text-ink" aria-hidden="true" /> {text}</li>)}
    </ul>
  </aside>
);

/** Phones and tablets: one line at the top that opens. */
export function TopSummary() {
  const { totals } = useCart();
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-4 border-y border-line bg-surface lg:hidden">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="wrap flex min-h-[3.25rem] items-center gap-2 text-left font-medium">
        Order summary <ChevronDown size={20} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        <span className="ml-auto text-lg font-bold tabular-nums">{rupees(totals?.total)}</span>
      </button>
      {open && <div id={id} className="wrap animate-rise pb-5 pt-2"><Details /></div>}
    </div>
  );
}
