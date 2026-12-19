import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, Check, Loader2, Star, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { uploadImage } from '../api/client';
import { InstagramIcon } from '../components/BrandIcons';
import Field from '../components/Field';
import PageLayout from '../components/PageLayout';
import { compressPhoto, IMAGE_TYPES } from '../utils/files';

const MAX_PHOTOS = 3;
const MAX_WORDS = 500;
const WORDS = ['', 'Not good', 'Could be better', 'Good', 'Very good', 'Love it'];

/** Five big stars to tap. */
function Stars({ value, onChange, label, name, size = 34 }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer rounded-lg p-1 focus-within:outline focus-within:outline-2 focus-within:outline-ink">
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
            <span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
            <Star size={size} strokeWidth={1.6} className={n <= value ? 'fill-brand text-ink' : 'text-ink/30'} aria-hidden="true" />
          </label>
        ))}
        {value > 0 && <span className="ml-2 text-sm font-medium">{WORDS[value]}</span>}
      </div>
    </fieldset>
  );
}

/** The review page from the review email (or Your orders): every poster of the order, then the order as a whole. */
export default function Review() {
  const [params] = useSearchParams();
  const token = params.get('t') || '';
  const [page, setPage] = useState(null);
  const [error, setError] = useState(null);
  const [lines, setLines] = useState({}); // line -> { rating, comment, photos: [{ id, url, busy }] }
  const [name, setName] = useState('');
  const [overall, setOverall] = useState(0);
  const [delivery, setDelivery] = useState(0);
  const [comment, setComment] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (!token) { setError({ message: 'This link is not complete. Please open it again from your email.' }); return; }
    api.get(`/reviews/order?t=${encodeURIComponent(token)}`).then((res) => {
      setPage(res);
      setName(res.name || '');
      // A star tapped in the email arrives already chosen
      const item = Number(params.get('item'));
      const rating = Number(params.get('rating'));
      const start = {};
      for (const l of res.lines) if (!l.review) start[l.line] = { rating: l.line === item && rating >= 1 && rating <= 5 ? rating : 0, comment: '', photos: [] };
      setLines(start);
      if (params.get('item')) setTimeout(() => document.getElementById(`line-${item}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
    }, setError);
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const edit = (line, changes) => setLines((all) => ({ ...all, [line]: { ...all[line], ...(typeof changes === 'function' ? changes(all[line]) : changes) } }));

  const addPhotos = async (line, files) => {
    const room = MAX_PHOTOS - lines[line].photos.length;
    for (const file of [...files].slice(0, room)) {
      const key = `${Date.now()}-${Math.random()}`;
      edit(line, (l) => ({ photos: [...l.photos, { key, url: URL.createObjectURL(file), busy: true }] }));
      try {
        const small = await compressPhoto(file);
        const { public_id: id } = await uploadImage(`/reviews/upload?t=${encodeURIComponent(token)}`, small);
        edit(line, (l) => ({ photos: l.photos.map((p) => (p.key === key ? { ...p, id, busy: false } : p)) }));
      } catch (err) {
        toast.error(err.message);
        edit(line, (l) => ({ photos: l.photos.filter((p) => p.key !== key) }));
      }
    }
    if (files.length > room) toast(`Up to ${MAX_PHOTOS} photos for each poster.`);
  };

  const rated = Object.entries(lines).filter(([, l]) => l.rating);
  const uploading = Object.values(lines).some((l) => l.photos.some((p) => p.busy));
  const submit = async (e) => {
    e.preventDefault();
    if (!rated.length) return toast.error('Tap the stars for at least one poster.');
    setBusy(true);
    try {
      const res = await api.post('/reviews', {
        t: token, name, consent, comment, ...(overall && { overall }), ...(delivery && { delivery }),
        items: rated.map(([line, l]) => ({ line: Number(line), rating: l.rating, comment: l.comment, photos: l.photos.map((p) => p.id).filter(Boolean) })),
      });
      setDone(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const layout = (children, title = 'How do your posters look?', text) => (
    <PageLayout crumbs={[['Review', '/review']]} title={title} text={text} seo={{ title: 'Review your posters', noindex: true }}>
      <div className="wrap pt-4"><div className="max-w-2xl">{children}</div></div>
    </PageLayout>
  );

  if (error) {
    return layout(
      <div className="card space-y-4 p-5 sm:p-6">
        <p role="alert" className="notice-error">{error.message}</p>
        <div className="flex flex-wrap gap-2"><Link to="/account" className="btn-primary">Log in to Your orders</Link><Link to="/contact" className="btn-outline">Contact us</Link></div>
      </div>,
      'Review your posters',
    );
  }
  if (!page) return layout(<div className="skeleton h-72" aria-label="Loading" />);

  if (done) {
    return layout(
      <div className="card space-y-5 p-5 text-center sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand"><Check size={28} aria-hidden="true" /></span>
        <h2 className="text-2xl">Thank you, {name.split(' ')[0] || 'friend'}!</h2>
        <p className="text-ink-soft">{done.saved ? 'Your review is with us. We read every one, and it shows on the website once we have checked it.' : 'You had already reviewed these posters. Thank you!'}</p>
        <p>Share your wall on Instagram and tag <strong>@theposteramigo</strong>. We love seeing where our posters end up.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <a href="https://www.instagram.com/theposteramigo/" target="_blank" rel="noreferrer" className="btn-primary"><InstagramIcon size={18} /> Open Instagram</a>
          <Link to="/shop" className="btn-outline">Browse more posters</Link>
        </div>
      </div>,
      'Thank you',
    );
  }

  const open = page.lines.filter((l) => !l.review);
  return layout(
    <form onSubmit={submit} className="space-y-6">
      <p className="text-ink-soft">Order {page.orderNumber}. It takes a minute: tap the stars, and add a photo of your wall if you like.</p>
      {page.lines.filter((l) => l.review).length > 0 && (
        <ul className="card divide-y divide-line">
          {page.lines.filter((l) => l.review).map((l) => (
            <li key={l.line} className="flex items-center gap-3 p-4">
              {l.thumb && <img src={l.thumb} alt="" className="h-14 w-11 rounded object-cover" />}
              <span className="min-w-0 flex-1"><span className="block font-medium">{l.title}</span><span className="text-sm text-ink-soft">You gave it {l.review.rating} star{l.review.rating > 1 ? 's' : ''}. Thank you!</span></span>
            </li>
          ))}
        </ul>
      )}
      {open.map((l) => {
        const v = lines[l.line];
        if (!v) return null;
        return (
          <section key={l.line} id={`line-${l.line}`} className="card scroll-mt-24 space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-4">
              {l.thumb && <img src={l.thumb} alt="" className="h-20 w-16 shrink-0 rounded-md object-cover shadow-sm" />}
              <div className="min-w-0"><h2 className="text-lg leading-snug">{l.title}</h2><p className="text-sm text-ink-soft">{[l.size, l.code].filter(Boolean).join(' · ')}</p></div>
            </div>
            <Stars name={`rating-${l.line}`} label="Your rating" value={v.rating} onChange={(rating) => edit(l.line, { rating })} />
            <Field as="textarea" rows={3} maxLength={MAX_WORDS} label="Tell us more (optional)" placeholder="How does it look on your wall? How is the print?" value={v.comment} onChange={(e) => edit(l.line, { comment: e.target.value })} hint={`${v.comment.length}/${MAX_WORDS}`} />
            <div>
              <p className="label">Photos of your wall (optional, up to {MAX_PHOTOS})</p>
              <div className="flex flex-wrap gap-3">
                {v.photos.map((p) => (
                  <div key={p.key} className="relative h-24 w-24 overflow-hidden rounded-xl border border-line">
                    <img src={p.url} alt="Your wall photo" className="h-full w-full object-cover" />
                    {p.busy && <span className="absolute inset-0 flex items-center justify-center bg-white/70"><Loader2 className="animate-spin" size={22} aria-label="Uploading" /></span>}
                    {!p.busy && <button type="button" className="absolute right-1 top-1 rounded-full bg-ink p-1 text-white" onClick={() => edit(l.line, (x) => ({ photos: x.photos.filter((q) => q.key !== p.key) }))} aria-label="Remove photo"><X size={14} aria-hidden="true" /></button>}
                  </div>
                ))}
                {v.photos.length < MAX_PHOTOS && <PhotoButton onPick={(files) => addPhotos(l.line, files)} />}
              </div>
              <p className="mt-2 text-xs text-ink-soft">Photos stay private until we approve your review.</p>
            </div>
          </section>
        );
      })}

      {open.length > 0 && (
        <section className="card space-y-5 p-5 sm:p-6">
          <h2 className="text-lg">Your order overall</h2>
          <Stars name="overall" label="Overall (optional)" value={overall} onChange={setOverall} size={28} />
          <Stars name="delivery" label="How was packing and delivery? (optional)" value={delivery} onChange={setDelivery} size={28} />
          <Field as="textarea" rows={2} maxLength={MAX_WORDS} label="Anything we could do better? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <Field label="Your name, as shown with the review" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} hint="Only your first name is shown on the website" />
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-ink" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>You can show my review and photos on your website and Instagram.<span className="block text-sm text-ink-soft">Without this, only we see your review.</span></span>
          </label>
          <button className="btn-primary w-full sm:w-auto" disabled={busy || uploading || !rated.length}>{busy ? 'Sending…' : uploading ? 'Uploading photos…' : 'Send my review'}</button>
          {!rated.length && <p className="text-sm text-ink-soft">Tap the stars for at least one poster to send.</p>}
        </section>
      )}
      {!open.length && <p className="card p-5">You have reviewed every poster in this order. Thank you! <Link className="link" to="/shop">Browse more posters</Link></p>}
    </form>,
  );
}

function PhotoButton({ onPick }) {
  const input = useRef(null);
  return (
    <>
      <button type="button" className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-sm text-ink-soft hover:border-ink hover:text-ink" onClick={() => input.current.click()}>
        <Camera size={22} aria-hidden="true" /> Add photo
      </button>
      <input ref={input} type="file" multiple accept={[...IMAGE_TYPES, '.heic', '.heif'].join(',')} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { onPick(e.target.files); e.target.value = ''; }} />
    </>
  );
}
