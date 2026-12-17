import { Link, Navigate, useParams } from 'react-router-dom';
import Breadcrumb, { breadcrumbData } from '../components/Breadcrumb';
import { FilterBar, Results, useBrowse } from '../components/Browse';
import CategoryThumb from '../components/CategoryThumb';
import ChipRow from '../components/ChipRow';
import { Reveal } from '../components/Motion';
import Seo from '../components/Seo';
import { useStore } from '../context/StoreContext';
import { plural, rupees } from '../utils/format';
import { priceFrom } from '../utils/sizes';
import NotFound from './NotFound';

export default function Category() {
  const { slug } = useParams();
  const { categories, shopReady, moved, settings } = useStore();
  const browse = useBrowse({ category: slug });
  const category = categories.find((c) => c.slug === slug);
  const collection = category?.collection;

  if (shopReady && !category) return moved[`/category/${slug}`] ? <Navigate to={moved[`/category/${slug}`]} replace /> : <NotFound what="category" />;
  // The only category of a collection is that collection's page
  if (collection && collection.categories.length === 1) return <Navigate to={`/collections/${collection.slug}`} replace />;

  const crumbs = category ? [[collection.name, `/collections/${collection.slug}`], [category.name, `/category/${slug}`]] : [];
  const others = collection?.categories.filter((c) => c.slug !== slug) || [];
  return (
    <div className="pb-16 lg:pb-24">
      {category && <Seo title={`${category.name} posters`} canonical={`/category/${slug}`} description={`${plural(category.count, `${category.name} poster`)} from ${rupees(priceFrom(settings.prices))}. A5, A4, A3 and 13 × 19 inch prints, with free delivery across India.`} jsonLd={breadcrumbData(crumbs)} />}
      <div className="wrap min-h-[8.5rem] pt-5 lg:min-h-[11rem] lg:pt-8">
        {category && (
          <div className="animate-rise">
            <Breadcrumb items={crumbs} />
            <h1 className="page-title mt-4">{category.name}</h1>
            <p className="mt-2 text-ink-soft" role="status">{plural(browse.filtered && !browse.stale && browse.products ? browse.total : category.count, 'poster')}</p>
          </div>
        )}
      </div>
      <div className="sticky top-14 z-20 mt-2 min-h-[4rem] border-b border-line bg-white lg:top-16">
        <div className="wrap">
          {category && <ChipRow label={`Categories in ${collection.name}`} items={[{ to: `/collections/${collection.slug}`, name: 'All', count: collection.count }, ...collection.categories.map((c) => ({ to: `/category/${c.slug}`, name: c.name, count: c.count, on: c.slug === slug }))]} />}
        </div>
      </div>
      <div className="wrap pt-2"><FilterBar browse={browse} /></div>
      <div className="wrap pt-3"><Results browse={browse} /></div>

      {others.length > 0 && (
        <section className="wrap pt-16 lg:pt-24">
          <Reveal as="h2" className="section-title mb-7">You may also like</Reveal>
          <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:mx-0 lg:gap-6 lg:px-0">
            {others.map((c, i) => (
              <Reveal as="li" order={i % 6} key={c.slug} className="w-[42vw] max-w-[12rem] shrink-0 snap-start lg:w-0 lg:max-w-[18rem] lg:flex-1">
                <Link to={`/category/${c.slug}`} className="group flex h-full flex-col items-center rounded-2xl bg-surface px-4 pb-5 pt-7 text-center">
                  <span className="block w-[58%] max-w-[9rem] transition-transform duration-300 group-hover:-translate-y-1.5"><CategoryThumb category={c} className="w-full shadow-paper" sizes="150px" /></span>
                  <span className="display mt-5 text-lg leading-tight lg:text-2xl">{c.name}</span>
                  <span className="mt-1 text-sm text-ink-soft">{plural(c.count, 'poster')}</span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
