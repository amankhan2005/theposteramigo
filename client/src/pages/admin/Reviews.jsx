import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminPath } from '../../utils/adminHost';
import api from '../../api/client';
import { ReviewCard } from '../../components/Reviews';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import Pagination from '../../components/Pagination';
import { attempt, Title } from './ui';

export default function Reviews() {
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useFetch(`/admin/reviews?status=${status}&page=${page}`);
  const run = async (action, message) => (await attempt(action, message)) && reload();
  return (
    <>
      <Title action={<Link to={adminPath('reviews/reels')} className="btn-outline btn-sm">Video reels</Link>}>Reviews</Title>
      <div className="mb-5 flex gap-2" role="group" aria-label="Filter reviews">
        {[['pending', 'Waiting'], ['approved', 'Approved']].map(([v, l]) => <button key={v} className={`chip ${status === v ? 'chip-on' : ''}`} aria-pressed={status === v} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>)}
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && !error && <Spinner />}
      {data && !data.reviews.length && <p className="card p-5 text-ink-soft">{status === 'pending' ? 'Nothing is waiting for approval.' : 'No approved reviews yet.'}</p>}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.reviews.map((r) => (
          <li key={r._id} className="flex flex-col">
            <ReviewCard review={r} showProduct />
            <div className="mt-2.5 flex gap-2">
              <button className={r.isApproved ? 'btn-outline btn-sm' : 'btn-primary btn-sm'} onClick={() => run(() => api.patch(`/admin/reviews/${r._id}`, { isApproved: !r.isApproved }), r.isApproved ? 'Review hidden' : 'Review approved')}>{r.isApproved ? 'Hide' : 'Approve'}</button>
              <button className="btn-outline btn-sm !text-error" onClick={() => window.confirm('Delete this review for good?') && run(() => api.delete(`/admin/reviews/${r._id}`), 'Review deleted')}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </>
  );
}
