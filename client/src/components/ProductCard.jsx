import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { rupees } from '../utils/format';
import Poster from './Poster';

const SIZES = '(min-width: 1024px) 300px, (min-width: 768px) 31vw, 46vw';

/** The lowest price of a product: its cheapest size (a split set's cheapest set, a set's own price). */
export const lowestPrice = (product) => {
  const prices = (product.options || []).map((o) => o.price).filter((p) => p > 0);
  return prices.length ? Math.min(...prices) : product.priceFrom ?? product.price ?? null;
};

/**
 * One poster, split set or set of posters: a big picture, the title, "From ₹39" and one button to the product
 * page, where the size is chosen. A poster shows in the frame of the living room photo, close up; a split set shows
 * its three panels side by side. panel gives it a white card, for black sections. fresh marks posters of the last
 * 30 days with a yellow "New". startSize opens the product page at that size (the pocket row opens Pocket).
 */
export default function ProductCard({ product, sizes = SIZES, eager = false, panel = false, fresh = false, startSize, wide = false }) {
  const { title, slug, options = [] } = product;
  const split = product.type === 'split';
  const set = product.type === 'set';
  const src = product.images?.[0]?.url;
  const from = lowestPrice(product);
  const soldOut = product.stockStatus === 'out_of_stock' || !options.length;
  const sale = options.some((o) => o.compareAt);
  const href = `/product/${slug}${startSize ? `?size=${startSize}` : ''}`;
  return (
    <article data-poster className="group relative flex h-full flex-col rounded-xl border border-line bg-white p-2 pb-2.5 text-ink transition-[transform,box-shadow] duration-200 lg:hover:-translate-y-0.5 lg:hover:shadow-lift" data-panel={panel || undefined}>
      <Link to={href} tabIndex={-1} data-poster-image className={`relative block overflow-hidden rounded-lg bg-white ${wide ? 'aspect-[16/9]' : 'aspect-[4/5]'}`}>
        {split ? (
          <span className="absolute inset-0 flex items-center justify-center bg-white">
            <Poster src={src} size="split" alt={`${title}, three panels side by side`} sizes={wide ? '(min-width: 1024px) 420px, 90vw' : sizes} eager={eager} gap="2.5%" className="!w-[90%] transition-transform duration-300 lg:group-hover:scale-[1.02]" />
          </span>
        ) : (
          // The poster itself on white, about 85% of the picture's height
          <span className="absolute inset-0 flex items-center justify-center bg-white">
            <Poster src={src} size="a4" alt={`${title}${set ? ', one poster of the set' : ''}`} sizes={sizes} eager={eager} className="!w-[75%] border border-line transition-transform duration-300 lg:group-hover:scale-[1.02]" />
          </span>
        )}
        <span className="absolute left-2.5 top-2.5 flex gap-1.5 text-xs font-bold">
          {fresh && product.isNew && <span className="rounded-full bg-brand px-3 py-1 text-ink">New</span>}
          {sale && <span className="rounded-full bg-ink px-3 py-1 text-white">Sale</span>}
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-1 pt-3">
        <h3 className="text-[.95rem] font-bold leading-snug lg:text-base">
          <Link to={href} title={title} className="line-clamp-2 underline-offset-4 hover:underline">{title}</Link>
        </h3>
        <p className="mt-0.5 text-sm text-ink-soft">
          {split ? 'Set of 3 panels · ' : set ? `Set of ${product.count || ''} posters · ` : ''}
          {from != null && <>{set ? '' : 'From '}<span className="font-bold text-ink">{rupees(from)}</span></>}
        </p>
        <div className="mt-auto pt-3">
          <Link to={href} className="btn-dark w-full !gap-1.5 whitespace-nowrap !px-2 text-sm sm:text-base" aria-label={`${soldOut ? 'Sold out' : set ? 'See the set' : 'Choose size'}: ${title}`}>
            {soldOut ? 'Sold out' : set ? 'See the set' : 'Choose size'} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
