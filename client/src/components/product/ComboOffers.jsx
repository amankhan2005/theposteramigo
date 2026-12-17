import { useState } from 'react';
import { ArrowRight, CheckCircle2, Tag } from 'lucide-react';
import { productToCartItem, useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { plural } from '../../utils/format';
import { Item, Reveal } from '../Motion';
import PickDrawer from './PickDrawer';

/** The combo offers from Admin > Settings that fit this product: the ones for single posters, or the ones for split sets. */
export default function ComboOffers({ product, size }) {
  const { settings } = useStore();
  const { items, add } = useCart();
  const [open, setOpen] = useState(null);
  const kind = product.type === 'split' ? 'split' : 'single';
  const word = kind === 'split' ? 'set' : 'poster';
  const offers = settings.offers.filter((o) => o.kind === kind);
  if (!offers.length) return null;

  const start = (offer) => {
    // Pressing it again only opens the list. It does not add this poster twice
    const there = items.some((i) => i.productId === product._id && i.size === size);
    if (!there) add(productToCartItem(product, { size }), { open: false });
    setOpen(offer);
  };
  return (
    <section className="mt-8" aria-labelledby="combo">
      <h2 id="combo" className="flex items-center gap-2 text-base"><Tag size={20} aria-hidden="true" /> {kind === 'split' ? 'Split poster combo offers' : 'Poster combo offers'}</h2>
      {/* Phones scroll sideways when there are three or more. Larger screens show two in a row, and an odd last one gets the full row */}
      <Reveal as="ul" kind="stagger" className={`no-scrollbar -mx-4 mt-1 grid gap-3 px-4 pb-1 pt-4 sm:mx-0 sm:grid-cols-2 sm:overflow-visible sm:px-0 ${offers.length > 2 ? 'snap-x scroll-px-4 auto-cols-[80%] grid-flow-col overflow-x-auto sm:grid-flow-row' : ''}`}>
        {offers.map((o, i) => {
          const total = o.buy + o.free;
          const own = o.label && o.label !== `Buy ${o.buy} Get ${o.free} Free`;
          return (
            <Item as="li" key={o.label + o.buy} className={`relative flex snap-start flex-col rounded-[14px] p-4 ${o.bestValue ? 'border-2 border-ink bg-surface/50' : 'border border-line bg-white'} ${i === offers.length - 1 && i % 2 === 0 ? 'sm:col-span-2' : ''}`}>
              {o.bestValue && <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3.5 py-1 text-xs font-bold text-white">Best value</span>}
              <p className="text-lg font-bold leading-snug">{own ? o.label : `Buy ${o.buy} + Get ${o.free} free`}</p>
              <p className="mt-1 font-medium leading-snug text-success">Get {plural(total, word)} at the price of {o.buy}</p>
              <button type="button" onClick={() => start(o)} className="btn-primary btn-sm group mt-3 w-fit whitespace-nowrap !rounded-[10px]">This {word} + {total - 1} more <ArrowRight size={16} className="nudge" aria-hidden="true" /></button>
            </Item>
          );
        })}
      </Reveal>
      <p className="mt-4 text-center text-sm text-ink-soft"><CheckCircle2 size={16} className="mr-1.5 inline-block align-[-3px] text-ink" aria-hidden="true" />Just add {word}s to your cart — <strong className="text-ink">offers apply automatically at checkout.</strong> Mix any designs.</p>
      {open && <PickDrawer product={product} offer={open} size={size} kind={kind} onClose={() => setOpen(null)} />}
    </section>
  );
}
