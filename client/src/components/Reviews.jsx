import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { formatDate } from '../utils/format';
import { imageUrl } from '../utils/image';
import Modal from './Modal';
import Stars from './Stars';

/** The photos of a review, small; a tap opens one big. */
function Photos({ photos, name }) {
  const [open, setOpen] = useState(null);
  if (!photos?.length) return null;
  return (
    <>
      <div className={`mt-4 grid gap-2 ${photos.length > 1 ? 'grid-cols-3' : ''}`}>
        {photos.map((p, i) => (
          <button key={p.url} type="button" className="overflow-hidden rounded-xl" onClick={() => setOpen(p)} aria-label={`Open photo ${i + 1} from ${name}`}>
            <img src={imageUrl(p.url, 480)} alt="" loading="lazy" className={`w-full object-cover ${photos.length > 1 ? 'aspect-square' : 'aspect-[4/3]'}`} />
          </button>
        ))}
      </div>
      {open && (
        <Modal title={`Photo from ${name}`} onClose={() => setOpen(null)}>
          <img src={imageUrl(open.url, 1200)} alt={`Photo from ${name}`} className="max-h-[75dvh] w-full rounded-xl object-contain" />
        </Modal>
      )}
    </>
  );
}

/** One review: stars, words, wall photos, who and when, Verified buyer, and the shop's reply. */
export function ReviewCard({ review, showProduct = false }) {
  const photos = review.photos || (review.image?.url ? [review.image] : []);
  return (
    <article className="card flex h-full flex-col p-5">
      <Stars value={review.rating} />
      {review.comment && <p className="mt-3 whitespace-pre-line break-words">{review.comment}</p>}
      <Photos photos={photos} name={review.name} />
      <p className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-4 text-sm text-ink-soft">
        <span className="font-semibold text-ink">{review.name}</span>
        {review.verified && <span className="inline-flex items-center gap-1 text-ink"><BadgeCheck size={15} aria-hidden="true" /> Verified buyer</span>}
        <span>
          {showProduct && review.product && <>on <Link to={`/product/${review.product.slug}`} className="underline hover:text-ink">{review.product.title}</Link> · </>}
          {formatDate(review.createdAt)}
        </span>
      </p>
      {review.reply?.text && (
        <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
          <p className="font-semibold">Reply from The Poster Amigo</p>
          <p className="mt-1 whitespace-pre-line break-words">{review.reply.text}</p>
        </div>
      )}
    </article>
  );
}

const SORTS = [['newest', 'Newest'], ['photos', 'With photos'], ['highest', 'Highest rated']];

/** A poster's reviews from real buyers, with the average. Nothing shows while there are none. */
export function ProductReviews({ productId }) {
  const [sort, setSort] = useState('newest');
  const [limit, setLimit] = useState(6);
  const { data } = useFetch(`/reviews?product=${productId}&sort=${sort}&limit=${limit}`);
  const summary = data?.summary;
  if (!summary) return null;
  return (
    <section id="reviews" className="scroll-mt-20 pt-16 lg:pt-24" aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow">What buyers say</span>
          <h2 id="reviews-title" className="section-title">Reviews</h2>
          <p className="mt-2 flex items-center gap-2"><Stars value={Math.round(summary.average)} size={18} /> <strong>{summary.average.toFixed(1)}</strong> <span className="text-ink-soft">from {summary.count} buyer{summary.count === 1 ? '' : 's'}</span></p>
        </div>
        {summary.count > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Sort reviews">
            {SORTS.filter(([v]) => v !== 'photos' || summary.photos > 0).map(([v, l]) => <button key={v} type="button" className={`chip ${sort === v ? 'chip-on' : ''}`} aria-pressed={sort === v} onClick={() => setSort(v)}>{l}</button>)}
          </div>
        )}
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.reviews.map((r) => <li key={r._id}><ReviewCard review={r} /></li>)}</ul>
      {data.total > data.reviews.length && <button type="button" className="btn-outline mt-6" onClick={() => setLimit(limit + 12)}>Show more reviews</button>}
    </section>
  );
}
