import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { sheetOf, SIZES as SIZE_INFO } from '../config/mockup';
import { productToCartItem, useCart } from '../context/CartContext';
import { firstOption, shortName, sizeLabel } from '../utils/sizes';
import Modal from './Modal';
import Poster from './Poster';
import { rupees } from '../utils/format';
import Price, { CountUp } from './Price';
import SizeRow from './SizeRow';
import WallMockup from './WallMockup';

const SIZES = '(min-width: 1024px) 300px, (min-width: 768px) 31vw, 46vw';

/**
 * One poster or split set, hanging on the wall. The sizes and prices come with the product from the server.
 * Picking a size changes the poster on the wall and the price. panel gives it a white card, for black sections.
 * fresh marks posters of the last 30 days with a yellow "New".
 */
export default function ProductCard({ product, sizes = SIZES, eager = false, panel = false, fresh = false, startSize }) {
  const { add } = useCart();
  const { options = [], title, slug } = product;
  const [size, setSize] = useState(() => (options.find((o) => sheetOf(o.size) === SIZE_INFO[startSize]) || firstOption(options))?.size);
  const [sheet, setSheet] = useState(false);
  const [added, setAdded] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const option = options.find((o) => o.size === size);
  const split = product.type === 'split';
  const shown = product.type === 'set' ? product.setSize || 'a4' : size; // a set shows one of its posters
  const soldOut = product.stockStatus === 'out_of_stock' || !option;
  const src = product.images?.[0]?.url;
  const addToCart = (e) => {
    add(productToCartItem(product, { size }), { open: false, from: e.currentTarget });
    clearTimeout(timer.current);
    setAdded(true);
    timer.current = setTimeout(() => setAdded(false), 1500);
  };
  return (
    <article data-poster className="group relative flex h-full flex-col rounded-2xl border-2 border-ink bg-white p-2 pb-2.5 text-ink shadow-hard transition-[transform,box-shadow] duration-200 lg:hover:translate-x-[2px] lg:hover:translate-y-[2px] lg:hover:shadow-hard-sm" data-panel={panel || undefined}>
      <Link to={`/product/${slug}`} tabIndex={-1} data-poster-image className="relative block aspect-[4/5] overflow-hidden rounded-xl bg-surface">
        <WallMockup view="card" src={src} size={shown} fit={options.map((o) => o.size).filter((x) => x !== 'set')} eager={eager} alt={`${title}, ${split ? 'a three-panel poster' : 'a poster'} on a wall`} sizes={sizes} className="h-full w-full" />
        <span className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-surface opacity-0 transition-opacity duration-300 lg:flex lg:group-hover:opacity-100" aria-hidden="true">
          <Poster src={src} size={split ? 'split' : 'a4'} alt="" sizes="260px" gap="2%" className={`scale-95 transition-transform duration-[400ms] lg:group-hover:scale-100 ${split ? '!w-[90%]' : '!w-[78%]'}`} />
        </span>
        <span className="absolute left-2.5 top-2.5 flex gap-1.5 text-xs font-bold">
          {fresh && product.isNew && <span className="rounded-full bg-brand px-3 py-1 text-ink">New</span>}
          {option?.compareAt && <span className="rounded-full bg-ink px-3 py-1 text-white">Sale</span>}
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-1 pt-3">
        <h3 className="text-[.95rem] font-bold leading-snug lg:text-base">
          <Link to={`/product/${slug}`} title={title} className="line-clamp-2 underline-offset-4 hover:underline">{title}</Link>
        </h3>
        <p className="mt-0.5 text-sm text-ink-soft">
          {split ? 'Set of 3 panels' : product.type === 'set' ? `Set of ${product.count || ''} posters` : product.priceFrom && product.priceFrom < (option?.price ?? Infinity) ? <>from <span className="font-bold text-ink">{rupees(product.priceFrom)}</span></> : '\u00a0'}
        </p>
        <div className="buy mt-auto pt-2.5">
          <Price option={option} className="text-lg" oldClass="text-base" />
          <div className="mt-2.5"><SizeRow small options={options} value={size} onChange={setSize} onMore={() => setSheet(true)} /></div>
          <button type="button" onClick={addToCart} disabled={soldOut} className="btn-dark mt-2.5 w-full !gap-1.5 whitespace-nowrap !px-2 text-sm sm:text-base">
            {soldOut ? 'Sold out' : added ? <><Check size={20} className="animate-pop" aria-hidden="true" /> Added</> : <span>Add <span className="not-narrow">to cart </span>· <CountUp value={option.price} /></span>}
            <span className="sr-only">: {title}{option && `, ${sizeLabel({ size })}`}</span>
          </button>
        </div>
      </div>

      {sheet && (
        <Modal place="bottom" title={split ? 'Size of each panel' : 'Choose a size'} onClose={() => setSheet(false)}>
          <ul className="space-y-2.5">
            {options.map((o) => (
              <li key={o.size}>
                <button type="button" aria-pressed={o.size === size} onClick={() => { setSize(o.size); setSheet(false); }} className={`pressable flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left ${o.size === size ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink'}`}>
                  <span><strong>{shortName(o.size)}</strong> <span className={`text-sm ${o.size === size ? 'text-mist' : 'text-ink-soft'}`}>{sizeLabel(o, { long: true }).replace(/^A\d, /, '')}</span></span>
                  <Price option={o} oldClass={o.size === size ? '!text-mist' : ''} />
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </article>
  );
}
