import { Link } from 'react-router-dom';
import Seo from '../components/Seo';

export default function NotFound({ what = 'page' }) {
  return (
    <div className="wrap flex flex-col items-center py-20 text-center sm:py-28">
      <Seo title="Not found" noindex />
      <p className="mb-3 font-medium text-ink-soft">404</p>
      <h1 className="page-title animate-rise">There is nothing on this wall</h1>
      <p className="mt-3 text-ink-soft">We could not find that {what}. It may have moved or been taken down.</p>
      <Link to="/shop" className="btn-primary mt-7">Shop posters</Link>
    </div>
  );
}
