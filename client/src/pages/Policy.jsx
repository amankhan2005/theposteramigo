import { useParams } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import RichText, { headingsOf } from '../components/RichText';
import { ErrorState, Spinner } from '../components/States';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { useHashScroll } from '../hooks/useHashScroll';
import { formatDate } from '../utils/format';
import { fillIn } from '../utils/tokens';
import NotFound from './NotFound';

/** The policies and the About page. Their text comes from Admin > Pages. */
export default function Policy({ page }) {
  const { slug = page } = useParams();
  const { settings, settingsReady, offline } = useStore();
  const { data, loading, error, reload } = useFetch(`/pages/${slug}`);
  const ready = Boolean(data && !loading && (settingsReady || offline));
  useHashScroll(ready);
  if (error?.status === 404) return <NotFound />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!ready) return <div className="min-h-screen"><Spinner /></div>;
  const { title, body, updatedAt } = data.page;
  const text = fillIn(body, settings);
  const contents = headingsOf(text);
  return (
    <PageLayout
      crumbs={[[title, page ? `/${page}` : `/policies/${slug}`]]} title={title} text={page ? 'Who we are and how we work.' : `Last updated ${formatDate(updatedAt)}`}
      seo={{ description: page ? 'Who is behind The Poster Amigo and how we print our posters.' : `${title} for orders placed with The Poster Amigo.` }}
    >
      <div className="wrap grid gap-x-16 pt-6 lg:grid-cols-[15rem_1fr] lg:pt-10">
        {contents.length > 1 ? (
          <nav aria-label="On this page" className="hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto">
            <p className="text-sm font-bold">On this page</p>
            <ol className="mt-3 border-l border-line text-[.95rem]">
              {contents.map(([id, name]) => <li key={id}><a href={`#${id}`} className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 leading-snug text-ink-soft transition hover:border-brand hover:text-ink">{name}</a></li>)}
            </ol>
          </nav>
        ) : <span className="max-lg:hidden" />}
        <article className="min-w-0"><RichText text={text} /></article>
      </div>
    </PageLayout>
  );
}
