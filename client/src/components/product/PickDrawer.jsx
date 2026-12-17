import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Minus, Plus, ShoppingBag } from 'lucide-react';
import { isSplit } from '../../config/mockup';
import { productToCartItem, useCart } from '../../context/CartContext';
import { useFetch } from '../../hooks/useFetch';
import { plural, rupees } from '../../utils/format';
import { shortName, sizeLabel } from '../../utils/sizes';
import Modal from '../Modal';
import Poster from '../Poster';
import { ErrorState } from '../States';

/** Opened from a combo offer: choose the other posters. Everything already in the cart of the same kind counts. */
export default function PickDrawer({ product, offer, size, kind, onClose }) {
  const { items, totals } = useCart();
  const navigate = useNavigate();
  const { data, error, reload } = useFetch(`/products/${product.slug}/picks`);
  const need = offer.buy + offer.free - 1;
  const units = items.filter((i) => isSplit(i.size) === (kind === 'split')).reduce((n, i) => n + i.qty, 0);
  const picked = Math.max(0, units - 1); // this poster is the first one
  const done = picked >= need;
  const alone = data?.products.length === 0;
  const free = totals?.groups?.[kind].free ?? 0; // worked out by the server
  return (
    <Modal
      place="right"
      title={`Pick ${need} more`}
      onClose={onClose}
      footer={
        <div role="status">
          {done ? (
            <p className="flex animate-rise items-center gap-2 text-lg font-bold"><CheckCircle2 size={24} className="animate-pop rounded-full bg-brand" aria-hidden="true" /> Offer unlocked <span className="ml-auto text-sm font-medium text-ink-soft">{free} free</span></p>
          ) : (
            <p className="flex items-baseline justify-between gap-3"><strong>{picked} of {need} added</strong><span className="text-sm text-ink-soft">{free} free unlocked</span></p>
          )}
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden="true"><div className="h-full origin-left rounded-full bg-brand transition-transform duration-[400ms]" style={{ transform: `scaleX(${Math.min(1, picked / need)})` }} /></div>
          {done && <button type="button" className="btn-primary mt-4 w-full animate-rise" onClick={() => { onClose(); navigate('/cart'); }}><ShoppingBag size={16} aria-hidden="true" /> Go to cart</button>}
        </div>
      }
    >
      <p className="mb-4 text-sm text-ink-soft">Buy {offer.buy}, get {offer.free} free. Mix any designs and sizes. The lowest-priced {kind === 'split' ? 'sets' : 'posters'} are the free ones.</p>
      {error && <ErrorState error={error} onRetry={reload} />}
      {alone && <p className="mb-5 rounded-xl bg-surface p-4">This is our only {kind === 'split' ? 'split set' : 'poster'} right now, so add as many of it as you like, in any size.</p>}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4">
        {!data && !error && Array.from({ length: 6 }, (_, i) => <li key={i}><div className="skeleton aspect-a4" /><div className="skeleton mt-3 h-9 !rounded-full" /></li>)}
        {(alone ? [product] : data?.products)?.map((p) => <Pick key={p._id} product={p} startSize={size} />)}
      </ul>
    </Modal>
  );
}

function Pick({ product, startSize }) {
  const { items, add, setQty, remove } = useCart();
  const { options, title } = product;
  const [size, setSize] = useState(options.some((o) => o.size === startSize) ? startSize : options[0]?.size);
  const line = items.find((i) => i.productId === product._id && i.size === size);
  if (!options.length) return null;
  const step = 'flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface';
  return (
    <li className="flex min-w-0 animate-rise flex-col" data-poster>
      <div className={`flex items-center ${isSplit(size) ? 'aspect-[4/3]' : ''}`} data-poster-image><Poster src={product.images[0]?.url} size={isSplit(size) ? 'split' : 'a4'} alt="" sizes="180px" /></div>
      <p className="mb-2 mt-2.5 line-clamp-2 text-sm font-bold leading-snug">{title}</p>
      <div className="mt-auto space-y-2">
        <select value={size} onChange={(e) => setSize(e.target.value)} aria-label={`Size of ${title}`} className="select-pill w-full !text-sm">
          {options.map((o) => <option key={o.size} value={o.size}>{shortName(o.size)}, {rupees(o.price)}</option>)}
        </select>
        {line ? (
          <div className="flex h-9 items-center justify-between rounded-full border border-ink" role="group" aria-label={`${title}, ${plural(line.qty, 'piece')} in your cart`}>
            <button type="button" className={step} aria-label={`One less ${title}`} onClick={() => (line.qty > 1 ? setQty(line.key, line.qty - 1) : remove(line.key))}><Minus size={16} /></button>
            <span className="font-bold tabular-nums">{line.qty}</span>
            <button type="button" className={step} aria-label={`One more ${title}`} onClick={() => setQty(line.key, line.qty + 1)}><Plus size={16} /></button>
          </div>
        ) : (
          <button type="button" className="btn-dark btn-sm w-full" onClick={() => add(productToCartItem(product, { size }), { open: false })} aria-label={`Add ${title}, ${sizeLabel({ size })}`}><Plus size={16} aria-hidden="true" /> Add</button>
        )}
      </div>
    </li>
  );
}
