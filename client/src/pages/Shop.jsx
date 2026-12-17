import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { FilterBar, Results, useBrowse } from '../components/Browse';
import ChipRow from '../components/ChipRow';
import Seo from '../components/Seo';
import { EmptyState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { plural, rupees } from '../utils/format';
import { priceFrom } from '../utils/sizes';

/** All posters, search results, and the split posters page (fixedType). */
export default function Shop({ fixedType }) {
  const [params] = useSearchParams();
  const { collections, hasSplits, settings } = useStore();
  const browse = useBrowse({ type: fixedType });
  const { search, total, products, stale } = browse;
  const title = search ? `Results for “${search}”` : fixedType ? 'Split posters' : 'All posters';

  // Old links, /shop?category=cars, open the category page
  const old = params.get('category');
  if (!fixedType && old) return <Navigate to={`/category/${old}`} replace />;

  return (
    <div className="pb-16 lg:pb-24">
      <Seo
        title={title}
        canonical={fixedType ? '/split-posters' : '/shop'}
        noindex={Boolean(search)}
        description={fixedType
          ? `One design across three panels, from ${rupees(settings.prices.split)} a set. Free delivery across India.`
          : `Shop posters from ${rupees(priceFrom(settings.prices))}. A5, A4, A3 and 13 × 19 inch prints, with free delivery across India.`}
      />
      <div className="wrap animate-rise pb-3 pt-8 lg:pt-14">
        <h1 className="page-title break-words">{title}</h1>
        <p className="mt-2 min-h-[1.5rem] text-ink-soft" role="status">
          {products && !stale && total > 0 && plural(total, 'poster')}
          {products && !stale && fixedType && total > 0 && `, from ${rupees(settings.prices.split)} a set`}
        </p>
      </div>
      <div className={`wrap ${fixedType && !hasSplits ? 'hidden' : ''}`}>
        {!fixedType && <ChipRow label="Collections" className="max-lg:hidden" items={[{ to: '/shop', name: 'All', on: !search }, ...collections.map((c) => ({ to: `/collections/${c.slug}`, name: c.name, count: c.count }))]} />}
        <FilterBar browse={browse} kinds={!fixedType} />
      </div>
      <div className="wrap pt-4">
        <Results
          browse={browse}
          empty={fixedType
            ? <EmptyState title="New split posters are on the way" action={<Link to="/custom-print" className="btn-primary">Print your own split</Link>}>Until then, we can turn your own photo into a three-panel split for {rupees(settings.prices.customSplit)}.</EmptyState>
            : undefined}
        />
      </div>
    </div>
  );
}
