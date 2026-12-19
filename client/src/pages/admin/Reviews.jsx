import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeCheck, Home, MessageSquare, Star, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ADMIN, adminPath, SHOP_URL } from '../../utils/adminHost';
import api from '../../api/client';
import Stars from '../../components/Stars';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import Pagination from '../../components/Pagination';
import { formatDateTime } from '../../utils/format';
import { attempt, Title } from './ui';

const TABS = [['pending', 'Waiting'], ['approved', 'Approved'], ['hidden', 'Hidden'], ['all', 'All']];

/** Reviews from buyers: approve or hide, reply under it, feature it on the home page, or put its photo on the customer walls. */
export default function Reviews() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'pending';
  const rating = params.get('rating') || '';
  const photos = params.get('photos') || '';
  const page = Number(params.get('page')) || 1;
  const q = new URLSearchParams({ status, page: String(page), ...(rating && { rating }), ...(photos && { photos }) });
  const { data, error, reload } = useFetch(`/admin/reviews?${q}`);
  const update = (changes) => setParams(Object.fromEntries(Object.entries({ status, rating, photos, ...changes, page: changes.page || '' }).filter(([, v]) => v)));
  const patch = async (r, body, message) => {
    const res = await attempt(() => api.patch(`/admin/reviews/${r._id}`, body), message);
    if (res?.email?.status === 'sent') toast.success('Thank-you code sent');
    else if (res?.email && res.email.status !== 'sent') toast.error(`Thank-you code not sent yet: ${res.email.error}`);
    if (res) reload();
  };
  return (
    <>
      <Title action={<Link to={adminPath('reviews/reels')} className="btn-outline btn-sm">Video reels</Link>}>Reviews</Title>
      <p className="-mt-4 mb-5 text-ink-soft">Only buyers can review, from the link in their review email or from Your orders. A review shows on the shop once you approve it, and only if they allowed it.</p>
      <div className="scroll-row no-scrollbar mb-3 flex gap-2" role="group" aria-label="Status">
        {TABS.map(([v, l]) => <button key={v} className={`chip ${status === v ? 'chip-on' : ''}`} aria-pressed={status === v} onClick={() => update({ status: v })}>{l}{data?.counts?.[v] ? ` (${data.counts[v]})` : ''}</button>)}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium">Rating{' '}
          <select className="select-pill ml-1" value={rating} onChange={(e) => update({ rating: e.target.value })}>
            <option value="">Any</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
          </select>
        </label>
        <label className="inline-flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-ink" checked={photos === 'true'} onChange={(e) => update({ photos: e.target.checked ? 'true' : '' })} /> With photos</label>
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && !error && <Spinner />}
      {data && !data.reviews.length && <p className="card p-5 text-ink-soft">{status === 'pending' ? 'Nothing is waiting for approval.' : 'No reviews here.'}</p>}
      <ul className="grid gap-5 lg:grid-cols-2">
        {data?.reviews.map((r) => <li key={r._id}><AdminReview review={r} onPatch={patch} onDelete={async () => window.confirm('Delete this review and its photos for good?') && (await attempt(() => api.delete(`/admin/reviews/${r._id}`), 'Review deleted')) && reload()} /></li>)}
      </ul>
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={(p) => update({ page: String(p) })} />}
    </>
  );
}

const TONE = { pending: 'bg-brand text-ink', approved: 'bg-ink text-white', hidden: 'bg-white text-ink-soft ring-1 ring-inset ring-line' };
const NAME = { pending: 'Waiting', approved: 'Approved', hidden: 'Hidden' };

function AdminReview({ review: r, onPatch, onDelete }) {
  const [reply, setReply] = useState(r.reply?.text || '');
  const [replying, setReplying] = useState(false);
  const approved = r.status === 'approved';
  const fb = r.order?.feedback;
  return (
    <article className="card flex h-full flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Stars value={r.rating} size={18} />
        <span className="flex flex-wrap gap-1.5">
          {r.featured && <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold">Featured</span>}
          {r.onHomeWall && <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold">Customer wall</span>}
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[r.status]}`}>{NAME[r.status]}</span>
        </span>
      </div>
      <p className="mt-2 text-sm">
        <strong>{r.name}</strong>{r.verified && <span className="ml-2 inline-flex items-center gap-1"><BadgeCheck size={14} aria-hidden="true" /> Verified buyer</span>}
        <span className="block text-ink-soft">
          {r.product ? <a className="link" href={`${SHOP_URL}/product/${r.product.slug}`} target="_blank" rel="noreferrer">{r.title || r.product.title}</a> : r.title}
          {r.order && <> · <Link className="link" to={`${ADMIN}/orders/${r.order._id}`}>{r.order.orderNumber}</Link></>} · {formatDateTime(r.createdAt)}
        </span>
      </p>
      {r.comment ? <p className="mt-3 whitespace-pre-line break-words">{r.comment}</p> : <p className="mt-3 text-sm text-ink-soft">No words, just the stars.</p>}
      {r.photos?.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {r.photos.map((p) => <a key={p.url} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt={`Photo from ${r.name}`} loading="lazy" className="aspect-square w-full rounded-lg object-cover" /></a>)}
        </div>
      )}
      {fb && (fb.overall || fb.delivery || fb.comment) && (
        <p className="mt-3 rounded-lg bg-surface p-3 text-sm">
          {fb.overall && <>Overall {fb.overall}/5. </>}{fb.delivery && <>Packing and delivery {fb.delivery}/5. </>}{fb.comment && <>&ldquo;{fb.comment}&rdquo;</>}
        </p>
      )}
      {!r.consent && <p className="mt-3 text-sm font-medium text-error">They did not allow showing it, so it stays private.</p>}
      {r.reply?.text && !replying && <div className="mt-3 rounded-lg border border-line p-3 text-sm"><p className="font-semibold">Your reply{r.reply.byName ? ` (${r.reply.byName})` : ''}</p><p className="mt-1 whitespace-pre-line">{r.reply.text}</p></div>}
      {replying && (
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); onPatch(r, { reply }, reply ? 'Reply saved' : 'Reply removed').then(() => setReplying(false)); }}>
          <label className="label" htmlFor={`reply-${r._id}`}>Public reply (shown under the review)</label>
          <textarea id={`reply-${r._id}`} className="input" rows={3} maxLength={500} value={reply} onChange={(e) => setReply(e.target.value)} />
          <div className="flex gap-2"><button className="btn-dark btn-sm">Save reply</button><button type="button" className="btn-outline btn-sm" onClick={() => setReplying(false)}>Cancel</button></div>
        </form>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {!approved && r.consent && <button className="btn-primary btn-sm" onClick={() => onPatch(r, { status: 'approved' }, 'Review approved')}>Approve</button>}
        {r.status !== 'hidden' && <button className="btn-outline btn-sm" onClick={() => onPatch(r, { status: 'hidden', featured: false, onHomeWall: false }, 'Review hidden')}>Hide</button>}
        {!replying && <button className="btn-outline btn-sm" onClick={() => setReplying(true)}><MessageSquare size={15} aria-hidden="true" /> {r.reply?.text ? 'Edit reply' : 'Reply'}</button>}
        {approved && <button className="btn-outline btn-sm" aria-pressed={r.featured} onClick={() => onPatch(r, { featured: !r.featured }, r.featured ? 'No longer featured' : 'Featured on the home page')}><Star size={15} className={r.featured ? 'fill-ink' : ''} aria-hidden="true" /> {r.featured ? 'Unfeature' : 'Feature'}</button>}
        {approved && r.photos?.length > 0 && <button className="btn-outline btn-sm" aria-pressed={r.onHomeWall} onClick={() => onPatch(r, { onHomeWall: !r.onHomeWall }, r.onHomeWall ? 'Taken off the customer walls' : 'Added to the customer walls')}><Home size={15} aria-hidden="true" /> {r.onHomeWall ? 'Off customer walls' : 'Add to customer walls'}</button>}
        <button className="btn-outline btn-sm !text-error sm:ml-auto" onClick={onDelete} aria-label="Delete review"><Trash2 size={15} aria-hidden="true" /></button>
      </div>
    </article>
  );
}
