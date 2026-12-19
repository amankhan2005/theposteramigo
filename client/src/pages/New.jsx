import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { FilterBar, Results, useBrowse } from '../components/Browse';
import ChipRow from '../components/ChipRow';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import { EmptyState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { plural, rupees } from '../utils/format';
import { priceFrom } from '../utils/sizes';

/** Every poster of the last 30 days, newest first. */
export default function New() {
  const { collections, settings } = useStore();
  const browse = useBrowse({ fresh: true });
  const ready = browse.products && !browse.stale && browse.total > 0;
  return (
    <PageLayout
      crumbs={[['New posters', '/new']]} title="New posters" side={<HeaderIcon icon={Sparkles} />}
      text={ready ? `${plural(browse.total, 'poster')} from the last 30 days, newest first` : 'Everything from the last 30 days, newest first'}
      seo={{ description: `The latest posters at The Poster Amigo, from ${rupees(priceFrom(settings.prices, settings))}. New designs every week, with free delivery across India.` }}
      chips={<ChipRow label="Collections" items={[{ to: '/shop', name: 'All' }, { to: '/new', name: 'New', on: true }, ...collections.map((c) => ({ to: `/collections/${c.slug}`, name: c.name, count: c.count }))]} />}
    >
      <div className="wrap pt-2"><FilterBar browse={browse} /></div>
      <div className="wrap pt-3">
        <Results browse={browse} empty={<EmptyState icon={Sparkles} title="The next drop is on its way" action={<Link to="/shop" className="btn-primary">Shop all posters</Link>}>Nothing new in the last 30 days. Follow us on Instagram to hear about it first.</EmptyState>} />
      </div>
    </PageLayout>
  );
}
