import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Info, Pencil, Plus, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { productToCartItem, useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { plural, rupees } from '../utils/format';
import { ORDERS_NOTE } from '../utils/instagramOrder';
import RequestForm from './request/RequestForm';
import { InstagramIcon, WhatsAppIcon } from './BrandIcons';
import { imageUrl } from '../utils/image';
import { PACK } from '../utils/polaroid';
import { sizeLabel } from '../utils/sizes';
import WallLineImage from './builder/WallLineImage';
import LineImage from './LineImage';
import QtyStepper from './QtyStepper';

export function CartLines({ onNavigate }) {
  const { items, totals, setQty, remove } = useCart();
  const { settings } = useStore();
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const line = totals?.lines[item.key];
        const price = line?.price ?? item.price;
        const unavailable = line && !line.available;
        const title = line?.title ?? item.title;
        return (
          <li key={item.key} className="flex animate-rise gap-3.5 py-4">
            {item.size === 'wall' ? <WallLineImage item={item} line={line} /> : <LineImage line={item} alt={item.isCustom ? 'Your photo' : `${title} poster`} />}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {item.slug ? (
                    <Link to={`/product/${item.slug}`} onClick={onNavigate} className="font-semibold leading-snug hover:underline">{title}</Link>
                  ) : (
                    <p className="font-semibold leading-snug">{title}</p>
                  )}
                  <p className="text-sm text-ink-soft">{sizeLabel(item)} · {rupees(price)}{line?.code && <span className="ml-1.5 whitespace-nowrap text-xs tracking-wide">· {line.code}</span>}</p>
                  {item.size === 'wall' && line?.fullPrice > price && <p className="text-xs text-ink-soft"><span className="line-through">{rupees(line.fullPrice)}</span> · wall price</p>}
                  {item.size === 'wall' && <Link to={`/build-your-wall?edit=${encodeURIComponent(item.key)}`} onClick={onNavigate} className="link mt-1 inline-flex items-center gap-1.5 text-sm"><Pencil size={16} aria-hidden="true" /> Edit wall</Link>}
                  {item.packId && settings.polaroidsEnabled && <Link to={`/polaroids?edit=${item.packId}`} onClick={onNavigate} className="link mt-1 inline-flex items-center gap-1.5 text-sm"><Pencil size={16} aria-hidden="true" /> Edit pack</Link>}
                </div>
                <button className="icon-btn -mr-2 -mt-2 shrink-0 text-ink-soft" onClick={() => remove(item.key)} aria-label={`Remove ${title}, ${sizeLabel(item)}`}>
                  <Trash2 size={16} />
                </button>
              </div>
              {unavailable ? (
                <p data-problem className="mt-2 text-sm font-medium text-error">{line.reason}. {item.packId || item.size === 'wall' ? 'Edit or remove it' : 'Remove it'} to check out.</p>
              ) : (
                <div className="mt-2 flex items-center justify-between">
                  <QtyStepper small value={item.qty} onChange={(q) => setQty(item.key, q)} label={`Quantity of ${title}`} />
                  <span className="font-bold tabular-nums">{rupees(price * item.qty)}</span>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const Progress = ({ part, whole }) => (
  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
    <div className="h-full origin-left rounded-full bg-brand transition-transform duration-500" style={{ transform: `scaleX(${Math.min(1, part / whole)})` }} />
  </div>
);

/** How close the cart is to its next free poster. Waits until the minimum order is reached: one goal at a time. */
export function OfferNudge() {
  const { totals } = useCart();
  if (!totals?.nudge || totals.minimum.add > 0) return null;
  const { add, free, kind, units, freeNow } = totals.nudge;
  return (
    <div role="status">
      <p className="text-sm">
        Add {plural(add, kind === 'split' ? 'more split set' : 'more poster')} to get <strong className="font-semibold">{free} FREE</strong>
        {freeNow > 0 && <span className="text-ink-soft"> instead of {freeNow}</span>}
      </p>
      <Progress part={units} whole={units + add} />
    </div>
  );
}

/** Shown while the cart is below the minimum order. The server decides how much is missing. */
export function MinimumOrder({ onNavigate, compact = false }) {
  const { items, totals } = useCart();
  const { settings } = useStore();
  if (!totals?.minimum.add) return null;
  const { amount, add, posters } = totals.minimum;
  return (
    <div role="status" className={`rounded-xl border border-line bg-white ${compact ? 'px-3.5 py-3 text-sm' : 'p-4'}`}>
      <p>Add <strong>{rupees(add)}</strong> more to place your order <span className="whitespace-nowrap text-ink-soft">(minimum {rupees(amount)})</span></p>
      <Progress part={amount - add} whole={amount} />
      <div className={`flex flex-wrap ${compact ? 'mt-2' : 'mt-3'} items-center justify-between gap-x-4 gap-y-2`}>
        {posters > 0 && <p className="text-sm text-ink-soft">{compact ? plural(posters, 'more A4 poster') : `${plural(posters, 'more A4 poster')} will do it, offers included.`}</p>}
        <span className="flex flex-wrap gap-x-4 gap-y-2">
          {settings.polaroidsEnabled && items.some((i) => i.packId) && <Link to="/polaroids#builder" onClick={onNavigate} className={compact ? 'link text-sm' : 'btn-outline btn-sm'}>Add another polaroid pack</Link>}
          <Link to="/shop" onClick={onNavigate} className={compact ? 'link text-sm' : 'btn-outline btn-sm'}>Continue shopping</Link>
        </span>
      </div>
    </div>
  );
}

/** Four posters that are not in the cart yet. One tap adds an A4. */
export function Suggestions({ onNavigate, compact = false }) {
  const { items, add, totals } = useCart();
  const { data } = useFetch(totals?.minimum.add ? '/products?sort=featured&limit=24&type=a4' : null);
  // Remember the list, so a poster does not vanish under the finger that is adding it
  const shown = useRef(null);
  if (!shown.current && data) {
    const inCart = new Set(items.map((i) => i.productId));
    shown.current = data.products.filter((p) => !inCart.has(p._id) && p.stockStatus === 'in_stock').slice(0, 4);
  }
  if (!totals?.minimum.add || !shown.current?.length) return null;
  return (
    <section data-suggestions tabIndex={-1} aria-label="Posters you could add" className="scroll-mt-24 outline-none">
      <h3 className={compact ? 'text-base' : 'text-xl'}>Posters you could add</h3>
      <ul className={`mt-3 grid grid-cols-4 ${compact ? 'gap-2.5' : 'gap-3 sm:gap-5'}`}>
        {shown.current.map((p) => (
          <li key={p._id} className="min-w-0">
            <Link to={`/product/${p.slug}`} onClick={onNavigate} className="block overflow-hidden rounded-sm shadow-paper">
              <img src={imageUrl(p.images[0]?.url, 320)} alt={p.title} loading="lazy" className="aspect-a4 w-full object-cover transition-transform duration-300 hover:scale-105" />
            </Link>
            {!compact && <p className="mt-2 truncate text-sm font-medium">{p.title}</p>}
            <button onClick={() => add(productToCartItem(p), { open: false })} className="btn-primary btn-sm mt-2 w-full !gap-1 !px-1" aria-label={`Add ${p.title}, A4, ${rupees(p.price)}`}>
              <Plus size={16} aria-hidden="true" /> {rupees(p.price)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Why the cart cannot be ordered yet, or null. The same rules for checkout and for Instagram. */
function useOrderProblem(action) {
  const { totals } = useCart();
  const [asked, setAsked] = useState(0);
  const problem = totals?.unavailable
    ? `Something in your cart is not available any more. Remove it to ${action}.`
    : totals?.minimum.add
      ? `Our minimum order is ${rupees(totals.minimum.amount)} after offers. Add ${rupees(totals.minimum.add)} more to ${action}.`
      : null;
  /** Say why, and bring what fixes it into view. */
  const explain = (e) => {
    setAsked((n) => n + 1);
    const target = e.currentTarget.closest('[role=dialog], main')?.querySelector(totals.unavailable ? '[data-problem]' : '[data-suggestions]');
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target?.focus?.({ preventScroll: true });
  };
  return { problem, asked, setAsked, explain };
}

/** Checkout while website orders are on, otherwise the Instagram order. */
export function OrderButton(props) {
  const { settings } = useStore();
  return settings.websiteOrdersEnabled ? <CheckoutButton {...props} /> : <InstagramOrder {...props} />;
}

/** One quiet line where people decide: in the cart, on the product page and in the bar at the top. */
export const OrdersNote = ({ className = '' }) => (
  <p className={`flex items-start gap-2 text-sm text-ink-soft ${className}`}><Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{ORDERS_NOTE}</p>
);

/**
 * Order on Instagram (or WhatsApp): a short form first, then the cart is saved as a request with a code
 * (components/request/RequestForm.jsx) and the chat opens.
 */
export function InstagramOrder({ explain: startExplained = false }) {
  const { totals, pricing } = useCart();
  const { settings } = useStore();
  const { problem, asked, setAsked, explain } = useOrderProblem('order');
  const [channel, setChannel] = useState(null);
  if (startExplained && !asked && problem) setAsked(1);
  const ready = Boolean(totals) && !pricing && !problem;
  const start = (which) => (e) => {
    if (!ready) {
      if (problem) explain(e);
      return;
    }
    setChannel(which);
  };
  return (
    <div className="min-w-0 space-y-2.5">
      {asked > 0 && problem && <p key={asked} role="alert" className="notice-error animate-shake font-medium">{problem}</p>}
      <button type="button" onClick={start('instagram')} aria-disabled={!ready || undefined} className={`btn-primary min-h-[3.25rem] w-full text-lg ${ready ? '' : 'opacity-60'}`}>
        <InstagramIcon size={20} /> Order on Instagram
      </button>
      {settings.whatsappNumber && (
        <button type="button" onClick={start('whatsapp')} aria-disabled={!ready || undefined} className="btn-outline w-full">
          <WhatsAppIcon size={20} /> Order on WhatsApp
        </button>
      )}
      {channel && <RequestForm channel={channel} onClose={() => setChannel(null)} />}
    </div>
  );
}

/** Never greyed out. If the cart cannot be ordered yet, it says why and shows what to do about it. */
export function CheckoutButton({ onNavigate, explain: startExplained = false }) {
  const navigate = useNavigate();
  const { problem, asked, setAsked, explain } = useOrderProblem('check out');
  if (startExplained && !asked && problem) setAsked(1);
  const press = (e) => {
    if (!problem) {
      onNavigate?.();
      navigate('/checkout');
      return;
    }
    explain(e);
  };
  return (
    <div className="min-w-0">
      {asked > 0 && problem && <p key={asked} role="alert" className="notice-error mb-2.5 animate-shake font-medium">{problem}</p>}
      <button type="button" className="btn-primary w-full" onClick={press}><ShoppingBag size={16} aria-hidden="true" /> Checkout</button>
    </div>
  );
}

/** Every number here comes from the server. */
export function CartTotals({ large = false }) {
  const { items, totals, pricing, priceError, reprice } = useCart();
  if (priceError) {
    return (
      <div role="alert" className="notice-error">
        {priceError.message} <button type="button" className="font-semibold underline" onClick={reprice}>Try again</button>
      </div>
    );
  }
  if (!totals) return <div className="space-y-2.5" aria-hidden="true">{[1, 2, 3].map((n) => <div key={n} className="skeleton h-5" />)}</div>;
  return (
    <dl className={`space-y-1.5 tabular-nums transition-opacity ${pricing ? 'opacity-50' : ''}`} aria-busy={pricing}>
      <Row label={`Subtotal (${plural(totals.itemCount, items.some((i) => i.size === PACK) ? 'item' : 'poster')})`} value={rupees(totals.subtotal)} />
      {totals.discount > 0 && (
        <>
          <Row className="font-medium" label={totals.appliedOffers.map((o) => (o.times > 1 ? `${o.label} × ${o.times}` : o.label)).join(' + ')} value={`−${rupees(totals.discount)}`} />
          <div><dt className="sr-only">Savings</dt><dd><span className="badge">You save {rupees(totals.discount)}</span></dd></div>
        </>
      )}
      <DeliveryRow />
      <Row className={`border-t border-line pt-2.5 font-bold ${large ? 'text-2xl' : 'text-lg'}`} label="Total" value={rupees(totals.total)} />
    </dl>
  );
}

const DeliveryRow = () => <Row label={<span className="flex items-center gap-2"><Truck size={16} aria-hidden="true" /> Delivery</span>} value={<span className="badge">FREE</span>} />;

export const Row = ({ label, value, className = '' }) => (
  <div className={`flex justify-between gap-4 ${className}`}>
    <dt>{label}</dt>
    <dd className="shrink-0">{value}</dd>
  </div>
);
