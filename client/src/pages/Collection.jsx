import { m } from 'framer-motion';
import { Navigate, useParams } from 'react-router-dom';
import { FilterBar, Results, useBrowse } from '../components/Browse';
import ChipRow from '../components/ChipRow';
import Fan from '../components/Fan';
import PageLayout from '../components/PageLayout';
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
  return (
    <PageLayout
      crumbs={crumbs} title={collection?.name}
      text={collection && <>{collection.description} <span className="whitespace-nowrap">{plural(browse.filtered && !browse.stale && browse.products ? browse.total : collection.count, 'poster')}</span></>}
      side={collection?.collage.length > 1 && (
        <m.div initial={false} whileHover="open" animate="rest" className="w-[23rem] pb-5 pt-2"><Fan eager images={collection.collage} step={42} turn={4} width="8rem" sizes="130px" /></m.div>
      )}
      seo={collection && { title: `${collection.name} posters`, canonical: `/collections/${slug}`, description: `${collection.description} ${plural(collection.count, 'poster')} from ${rupees(priceFrom(settings.prices, settings))}, with free delivery across India.` }}
      chips={collection && !inner.length ? null : collection ? <ChipRow label={`Categories in ${collection.name}`} items={[{ to: `/collections/${slug}`, name: 'All', count: collection.count, on: true }, ...inner.map((c) => ({ to: `/category/${c.slug}`, name: c.name, count: c.count }))]} /> : ' '}
    >
      <div className="wrap pt-2"><FilterBar browse={browse} /></div>
      <div className="wrap pt-3"><Results browse={browse} /></div>
    </PageLayout>
  );
}
