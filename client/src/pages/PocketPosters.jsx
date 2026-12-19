import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ImagePlus, LoaderCircle, StickyNote, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadImage } from '../api/client';
import { Results, useBrowse } from '../components/Browse';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { cropOf, START_VIEW } from '../utils/crop';
import { checkImageFile, IMAGE_TYPES, openPhoto, withoutHeic } from '../utils/files';
import { plural, rupees } from '../utils/format';

const MAX_PHOTOS = 12;

/**
 * Several photos at once, each a pocket poster cut from its middle. Each one is uploaded, then added to the cart
 * as its own line (one photo makes one poster). The crop can be changed later on the Custom page.
 */
function PocketPhotos() {
  const { settings } = useStore();
  const { add } = useCart();
  const input = useRef(null);
  const [photos, setPhotos] = useState([]); // { id, url, name, state: 'uploading' | 'added' | 'failed', progress, problem }
  const [agreed, setAgreed] = useState(false);
  const price = settings.prices.pocket;
  const change = (id, next) => setPhotos((list) => list.map((p) => (p.id === id ? { ...p, ...next } : p)));

  const pick = async (files) => {
    if (!agreed) return toast.error('Please tick the box first: you own these photos or may print them');
    const chosen = [...files].slice(0, MAX_PHOTOS);
    if (files.length > MAX_PHOTOS) toast(`The first ${MAX_PHOTOS} photos are added. Add more after these.`, { icon: null });
    for (const raw of chosen) {
      const id = crypto.randomUUID();
      setPhotos((list) => [...list, { id, name: raw.name, state: 'uploading', progress: 0 }]);
      try {
        const file = await withoutHeic(raw);
        const problem = checkImageFile(file);
        if (problem) throw new Error(problem);
        const shown = await openPhoto(file, 600);
        change(id, { url: shown.url });
        const done = await uploadImage('/upload/custom', file, { onProgress: (progress) => change(id, { progress }) });
        const crop = cropOf({ width: shown.width, height: shown.height }, START_VIEW, 'pocket');
        add({ isCustom: true, title: 'Custom pocket poster', size: 'pocket', qty: 1, crop, price, image: done.url, customImage: { public_id: done.public_id } }, { open: false });
        change(id, { state: 'added' });
      } catch (err) {
        change(id, { state: 'failed', problem: err.message });
      }
    }
  };

  const added = photos.filter((p) => p.state === 'added').length;
  return (
    <section className="box p-5 sm:p-6" aria-labelledby="pocket-photos">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-md">
          <span className="eyebrow">Your photos</span>
          <h2 id="pocket-photos" className="display mt-1 text-3xl">Pocket prints of your photos</h2>
          <p className="mt-2 text-ink-soft">Pick up to {MAX_PHOTOS} photos at once. Each photo makes one pocket poster, {rupees(price)} each, cut from the middle of the photo.</p>
        </div>
      </div>
      <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 accent-ink" />
        <span>These are my photos, or I have the right to print them.</span>
      </label>
      <input ref={input} type="file" accept={[...IMAGE_TYPES, '.heic', '.heif'].join(',')} multiple className="sr-only" tabIndex={-1} onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      <button type="button" className="btn-dark mt-4" onClick={() => (agreed ? input.current.click() : toast.error('Please tick the box first'))}>
        <ImagePlus size={16} aria-hidden="true" /> Upload photos from your gallery
      </button>
      {photos.length > 0 && (
        <>
          <ul className="mt-5 grid grid-cols-4 gap-3 sm:grid-cols-6">
            {photos.map((p) => (
              <li key={p.id} className="relative aspect-[41/58] overflow-hidden rounded-lg border-2 border-ink bg-surface">
                {p.url && <img src={p.url} alt="" className="h-full w-full object-cover" />}
                <span className="absolute inset-x-1 bottom-1 flex items-center justify-center rounded-full bg-white/95 px-1.5 py-0.5 text-[11px] font-bold">
                  {p.state === 'uploading' && <><LoaderCircle size={12} className="mr-1 animate-spin" aria-hidden="true" />{p.progress}%</>}
                  {p.state === 'added' && <><Check size={12} className="mr-1" aria-hidden="true" />In cart</>}
                  {p.state === 'failed' && <span className="text-error" title={p.problem}>Failed</span>}
                </span>
                {p.state === 'failed' && <button type="button" onClick={() => setPhotos((l) => l.filter((x) => x.id !== p.id))} className="icon-btn absolute right-0.5 top-0.5 !h-7 !w-7 bg-white" aria-label={`Remove ${p.name}`}><Trash2 size={14} /></button>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-soft" role="status">{plural(added, 'pocket poster')} added to your cart. To change a crop, open the photo on the <Link to="/custom" className="link">Custom page</Link>.</p>
        </>
      )}
    </section>
  );
}

/** Every poster in Pocket size (A6), with category chips. The cards start on Pocket, so one tap adds one. */
export default function PocketPosters() {
  const { settings, categories } = useStore();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const known = categories.some((c) => c.slug === category);
  const browse = useBrowse({ type: 'a4', category: known ? category : undefined, size: 'pocket' });
  const name = settings.pocket?.name || 'Pocket';
  const chips = [['', 'All'], ...categories.filter((c) => c.counts?.a4 > 0).map((c) => [c.slug, c.name])];
  const choose = (slug) => {
    const next = new URLSearchParams(params);
    slug ? next.set('category', slug) : next.delete('category');
    next.delete('page');
    setParams(next, { replace: true });
  };
  if (settings.pocket && !settings.pocket.active) {
    return (
      <PageLayout crumbs={[['Pocket posters', '/pocket-posters']]} title="Pocket posters" text="Pocket posters are not available right now." seo={{ noindex: true }}>
        <div className="wrap"><Link to="/shop" className="btn-dark">Shop all posters</Link></div>
      </PageLayout>
    );
  }
  return (
    <PageLayout
      crumbs={[['Pocket posters', '/pocket-posters']]}
      title={`${name} posters · ${rupees(settings.prices.pocket)}`}
      text="Every poster in A6, 10.5 × 14.8 cm. For desks, mirrors, lockers, notebooks and gifts."
      side={<HeaderIcon icon={StickyNote} />}
      seo={{ title: 'Pocket posters', description: `Pocket posters in A6 (10.5 × 14.8 cm) for ${rupees(settings.prices.pocket)}: DC, Marvel, anime, football, music and your own photos. Free delivery across India.` }}
      chips={(
        <div className="no-scrollbar -mx-4 flex gap-2 scroll-row px-4 py-3 sm:-mx-6 sm:px-6" role="group" aria-label="Categories">
          {chips.map(([slug, label]) => (
            <button key={slug || 'all'} type="button" aria-pressed={category === slug || (!slug && !known)} onClick={() => choose(slug)} className={`chip shrink-0 ${category === slug || (!slug && !known) ? 'chip-on' : ''}`}>{label}</button>
          ))}
        </div>
      )}
    >
      <div className="wrap mt-8 space-y-10">
        <PocketPhotos />
        <Results browse={browse} />
      </div>
    </PageLayout>
  );
}
