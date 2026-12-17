import { Reveal } from './Motion';
import ProductCard from './ProductCard';

const GRID = 'grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4';

/**
 * first: the grid opens the page, so its first posters load at once and do not wait for an animation.
 * startSize: the size chosen on every card at first, when the customer filtered by size.
 * fresh: new posters get a "New" badge.
 * even: a short fixed list. Tablets show three across, so leftovers that would start a new row are hidden there.
 */
export default function ProductGrid({ products, loading, even = false, first = false, count = 8, startSize, fresh = false }) {
  if (loading && !products) {
    return (
      <div className={GRID} role="status" aria-label="Loading posters">
        {Array.from({ length: count }, (_, i) => (
          <div key={i}>
            <div className="skeleton aspect-[4/5] !rounded-2xl" />
            <div className="skeleton mt-4 h-5 w-3/4" />
            <div className="skeleton mt-3 h-9" />
            <div className="skeleton mt-2.5 h-11 !rounded-full" />
          </div>
        ))}
      </div>
    );
  }
  const full = products && products.length - (products.length % 3);
  return (
    <ul className={GRID}>
      {products?.map((p, i) => (
        <Reveal as="li" off={first && i < 4} order={i % 4} key={p._id} className={`min-w-0 ${even && full && i >= full ? 'md:max-lg:hidden' : ''}`}><ProductCard product={p} startSize={startSize} fresh={fresh} eager={first && i < 2} /></Reveal>
      ))}
    </ul>
  );
}
