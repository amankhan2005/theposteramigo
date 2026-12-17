import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { uploadImage } from '../api/client';
import { checkImageFile } from '../utils/files';
import { formatDate } from '../utils/format';
import { imageUrl } from '../utils/image';
import Field from './Field';
import Stars, { StarInput } from './Stars';

export function ReviewCard({ review, showProduct = false }) {
  return (
    <article className="card flex h-full flex-col p-5">
      <Stars value={review.rating} />
      <p className="mt-3 whitespace-pre-line break-words">{review.comment}</p>
      {review.image?.url && (
        <img src={imageUrl(review.image.url, 480)} alt={`Photo from ${review.name}`} loading="lazy" className="mt-4 aspect-[4/3] w-full rounded-xl object-cover" />
      )}
      <p className="mt-auto pt-4 text-sm text-ink-soft">
        <span className="font-semibold text-ink">{review.name}</span>
        {showProduct && review.product && <> on <Link to={`/product/${review.product.slug}`} className="underline hover:text-ink">{review.product.title}</Link></>}
        {' · '}{formatDate(review.createdAt)}
      </p>
    </article>
  );
}

export function ReviewForm({ productId }) {
  const [rating, setRating] = useState(0);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const fileRef = useRef(null);

  const pick = (e) => {
    const file = e.target.files[0];
    const problem = file && checkImageFile(file);
    if (problem) toast.error(problem);
    setPhoto(file && !problem ? file : null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!rating) return setErrors({ rating: 'Choose a star rating' });
    setBusy(true);
    setErrors({});
    try {
      const image = photo ? await uploadImage('/upload/review', photo) : undefined;
      await api.post('/reviews', {
        product: productId, rating, name: form.get('name'), comment: form.get('comment'),
        image: image && { public_id: image.public_id },
      });
      setDone(true);
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) return <p className="card p-5" role="status">Thanks for the review! It will appear here once we have checked it.</p>;
  return (
    <form onSubmit={submit} className="card space-y-4 p-5" noValidate>
      <h3 className="text-lg">Write a review</h3>
      <div>
        <StarInput value={rating} onChange={setRating} />
        {errors.rating && <p className="text-sm text-error" role="alert">{errors.rating}</p>}
      </div>
      <Field label="Your name" name="name" autoComplete="name" maxLength={60} required error={errors.name} />
      <Field label="Your review" name="comment" as="textarea" rows={3} maxLength={1000} required error={errors.comment} />
      <div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} />
        <button type="button" className="btn-outline btn-sm" onClick={() => fileRef.current.click()}>
          <Camera size={16} aria-hidden="true" /> {photo ? 'Change photo' : 'Add a wall photo'}
        </button>
        {photo && <span className="ml-3 break-all text-sm text-ink-soft">{photo.name}</span>}
      </div>
      <button className="btn-dark" disabled={busy}>{busy ? 'Sending…' : 'Send review'}</button>
    </form>
  );
}
