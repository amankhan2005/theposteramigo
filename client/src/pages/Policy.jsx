import { useParams } from 'react-router-dom';
import RichText from '../components/RichText';
import Seo from '../components/Seo';
import { ErrorState, Spinner } from '../components/States';
import { useFetch } from '../hooks/useFetch';
import { useStore } from '../context/StoreContext';
import { fillIn, formatDate } from '../utils/format';
import NotFound from './NotFound';

export default function Policy() {
  const { slug } = useParams();
  const { settings } = useStore();
  const { data, loading, error, reload } = useFetch(`/pages/${slug}`);
  if (error?.status === 404) return <NotFound />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <div className="min-h-screen"><Spinner /></div>;
  const { title, body, updatedAt } = data.page;
  return (
    <article className="wrap max-w-3xl py-8 sm:py-12">
      <Seo title={title} description={`${title} for orders placed with The Poster Amigo.`} />
      <h1 className="page-title animate-rise">{title}</h1>
      <p className="mb-6 mt-2 text-sm text-ink-soft">Last updated {formatDate(updatedAt)}</p>
      <RichText text={fillIn(body, settings)} />
    </article>
  );
}
