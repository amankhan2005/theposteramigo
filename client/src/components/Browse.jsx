import { Link, useSearchParams } from 'react-router-dom';
import { SearchX, X } from 'lucide-react';
import { SIZE_KEYS } from '../config/mockup';
import { useStore } from '../context/StoreContext';
import { useProductPages } from '../hooks/useProductPages';
import { shortName } from '../utils/sizes';
import { VIBES } from '../utils/shop';
import ProductGrid from './ProductGrid';
import { EmptyState, ErrorState } from './States';

const SORTS = [['featured', 'Featured'], ['newest', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low']];

/**
 * The posters of a page and its filters. fixed is what the page itself is about, such as { collection: 'aesthetic' }.
 * The filters live in the URL, so the Back button and shared links work.
 */
export function useBrowse(fixed) {
  const [params, setParams] = useSearchParams();
  const pick = (name, allowed) => (allowed.includes(params.get(name)) ? params.get(name) : '');
  const usual = fixed.fresh ? 'newest' : 'featured'; // the order without a choice
  const sort = pick('sort', SORTS.map(([v]) => v)) || usual;
  const vibe = pick('vibe', VIBES.map(([v]) => v));
  const size = fixed.size || pick('size', SIZE_KEYS);
  const type = fixed.type || pick('type', ['a4', 'split']);
  const search = params.get('search') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  // Keep this order in step with index.html, which asks for the first page early
  const query = new URLSearchParams({ sort, limit: 12 });
  for (const [k, v] of Object.entries({ collection: fixed.collection, category: fixed.category, type, search, vibe, size, fresh: fixed.fresh })) if (v) query.set(k, v);
  const list = useProductPages(query.toString(), page);

  const update = (changes, options) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ page: '', ...changes })) v ? next.set(k, v) : next.delete(k);
    setParams(next, options);
  };
  return { ...list, sort, usual, fresh: fixed.fresh, vibe, size, type, search, page, update, filtered: Boolean(vibe || size || search || (type && !fixed.type)) };
}

const Pick = ({ id, label, value, onChange, width, children }) => (
  <span className="shrink-0">
    <label htmlFor={id} className="sr-only">{label}</label>
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`select-pill !text-sm max-sm:!bg-[position:right_.6rem_center] max-sm:!pl-3 max-sm:!pr-7 ${width} ${value && id !== 'sort' ? '!border-ink' : ''}`}>{children}</select>
  </span>
);

/** Vibe, size, kind and order. */
export function FilterBar({ browse, kinds = false }) {
  const { sort, usual, vibe, size, type, search, update } = browse;
  const { hasSplits } = useStore();
  return (
    <div className="no-scrollbar -mx-4 flex items-center gap-2 scroll-row px-4 py-3 sm:-mx-6 sm:px-6" role="group" aria-label="Filters">
      {search && <button type="button" className="chip gap-1.5" onClick={() => update({ search: '' })}>Clear search <X size={16} aria-hidden="true" /></button>}
      <Pick id="vibe" label="Vibe" width="max-sm:w-[6.5rem]" value={vibe} onChange={(v) => update({ vibe: v })}>
        <option value="">Any vibe</option>
        {VIBES.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
      </Pick>
      <Pick id="size" label="Size" width="max-sm:w-[6.25rem]" value={size} onChange={(v) => update({ size: v })}>
        <option value="">Any size</option>
        {SIZE_KEYS.map((s) => <option key={s} value={s}>{shortName(s)}</option>)}
      </Pick>
      {kinds && (hasSplits || type) && (
        <Pick id="type" label="Kind of poster" width="max-sm:w-[8rem]" value={type} onChange={(v) => update({ type: v })}>
          <option value="">Single and split</option><option value="a4">Single posters</option><option value="split">Split sets</option>
        </Pick>
      )}
      {(vibe || size) && <button type="button" className="link shrink-0 px-1 text-sm" onClick={() => update({ vibe: '', size: '' })}>Clear</button>}
      <span className="ml-auto flex items-center text-sm sm:pl-2">
        <Pick id="sort" label="Sort by" width="max-sm:w-[6.75rem]" value={sort} onChange={(v) => update({ sort: v === usual ? '' : v })}>
          {SORTS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
        </Pick>
      </span>
    </div>
  );
}

/** The grid with "Load more". empty is shown when there is nothing and no filter is on. */
export function Results({ browse, empty }) {
  const { products, stale, total, hasMore, loading, error, reload, page, size, fresh, update, filtered } = browse;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (products && !stale && !products.length) {
    if (!filtered && empty) return empty;
    return (
      <EmptyState icon={SearchX} title="Nothing matches" action={<button type="button" className="btn-dark" onClick={() => update({ vibe: '', size: '', type: '', search: '' })}>Clear the filters</button>}>
        Try another word or filter, or <Link to="/custom" className="link">print your own</Link>.
      </EmptyState>
    );
  }
  return (
    <>
      <div className={`transition-opacity duration-200 ${stale && products ? 'opacity-40' : ''}`}>
        <h2 className="sr-only">Posters</h2>
        <ProductGrid key={size} first fresh={fresh} startSize={size} products={products} loading={loading} count={12} />
      </div>
      {hasMore && (
        <div className="mt-14 flex flex-col items-center gap-3">
          <p className="text-sm text-ink-soft">Showing {products.length} of {total}</p>
          <button className="btn-outline" disabled={loading} onClick={() => update({ page: String(page + 1) }, { replace: true, preventScrollReset: true })}>{loading ? 'Loading…' : 'Load more'}</button>
        </div>
      )}
    </>
  );
}
