import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { FilterBar, Results, useBrowse } from '../components/Browse';
import ChipRow from '../components/ChipRow';
import PageLayout from '../components/PageLayout';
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

  const found = products && !stale && total > 0;
  const crumbs = fixedType ? [['Split posters', '/split-posters']] : search ? [['All posters', '/shop'], ['Search', '/shop']] : [['All posters', '/shop']];
  return (
    <PageLayout
      crumbs={crumbs} title={title}
      text={found ? `${plural(total, 'poster')}${fixedType ? `, from ${rupees(settings.prices.split)} a set` : ''}` : '\u00a0'}
      seo={{
        canonical: fixedType ? '/split-posters' : '/shop',
        noindex: Boolean(search),
        description: fixedType
          ? `One design across three panels, from ${rupees(settings.prices.split)} a set. Free delivery across India.`
          : `Shop posters from ${rupees(priceFrom(settings.prices, settings))}. Pocket, A5, A4, A3 and 13 × 19 inch prints, with free delivery across India.`,
      }}
      chips={!fixedType && <ChipRow label="Collections" items={[{ to: '/shop', name: 'All', on: !search }, { to: '/new', name: 'New' }, ...collections.map((c) => ({ to: `/collections/${c.slug}`, name: c.name, count: c.count }))]} />}
    >
      <div className={`wrap pt-2 ${fixedType && !hasSplits ? 'hidden' : ''}`}><FilterBar browse={browse} kinds={!fixedType} /></div>
      <div className="wrap pt-3">
        <Results
          browse={browse}
          empty={fixedType
            ? <EmptyState title="New split posters are on the way" action={<Link to="/custom" className="btn-primary">Print your own split</Link>}>Until then, we can turn your own photo into a three-panel split for {rupees(settings.prices.customSplit)}.</EmptyState>
            : undefined}
        />
      </div>
    </PageLayout>
  );
}
