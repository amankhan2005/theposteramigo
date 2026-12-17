import { m } from 'framer-motion';
import { Navigate, useParams } from 'react-router-dom';
import Breadcrumb, { breadcrumbData } from '../components/Breadcrumb';
import { FilterBar, Results, useBrowse } from '../components/Browse';
import ChipRow from '../components/ChipRow';
import Fan from '../components/Fan';
import Seo from '../components/Seo';
import { useStore } from '../context/StoreContext';
import { plural, rupees } from '../utils/format';
import { innerCategories } from '../utils/shop';
import { priceFrom } from '../utils/sizes';
import NotFound from './NotFound';

export default function Collection() {
  const { slug } = useParams();
  const { collections, shopReady, moved, settings } = useStore();
  const browse = useBrowse({ collection: slug });
  const collection = collections.find((c) => c.slug === slug);

  if (shopReady && !collection) return moved[`/collections/${slug}`] ? <Navigate to={moved[`/collections/${slug}`]} replace /> : <NotFound what="collection" />;

  const inner = collection ? innerCategories(collection) : [];
  const crumbs = [[collection?.name || '…', `/collections/${slug}`]];
  const light = collection?.spotlight;
  return (
    <div className="pb-16 lg:pb-24">
      {collection && <Seo title={`${collection.name} posters`} canonical={`/collections/${slug}`} description={`${collection.description} ${plural(collection.count, 'poster')} from ${rupees(priceFrom(settings.prices))}, with free delivery across India.`} jsonLd={breadcrumbData(crumbs)} />}
      <section className={light ? 'bg-surface' : 'on-dark bg-ink text-white'}>
        <div className="wrap grid min-h-[26.75rem] items-center md:min-h-[17rem] gap-6 py-8 md:grid-cols-[1fr_1fr] lg:min-h-[22rem] lg:py-10">
          {collection && (
            <>
              <div className="animate-rise">
                <h1 className="display text-[clamp(2.75rem,8vw,6rem)] leading-[.95]">{collection.name}</h1>
                <p className={`mt-4 max-w-md text-lg ${light ? 'text-ink-soft' : 'text-mist'}`}>{collection.description}</p>
                <p className="mt-2 font-medium">{plural(collection.count, 'poster')}</p>
              </div>
              <m.div initial={false} whileHover="open" animate="rest" className="pb-2 pt-4">
                <Fan eager images={collection.collage} step={42} turn={4} width="min(32%, 12.5rem)" sizes="(min-width: 1024px) 210px, 34vw" />
              </m.div>
            </>
          )}
        </div>
      </section>
      {(inner.length > 0 || !collection) && (
        <div className="min-h-[4rem] sticky top-14 z-20 border-b border-line bg-white lg:top-16">
          <div className="wrap">
            {collection && <ChipRow label={`Categories in ${collection.name}`} items={[{ to: `/collections/${slug}`, name: 'All', count: collection.count, on: true }, ...inner.map((c) => ({ to: `/category/${c.slug}`, name: c.name, count: c.count }))]} />}
          </div>
        </div>
      )}
      <div className="wrap pt-5">
        <div className="max-sm:hidden"><Breadcrumb items={crumbs} /></div>
        <FilterBar browse={browse} />
      </div>
      <div className="wrap pt-4"><Results browse={browse} /></div>
    </div>
  );
}
