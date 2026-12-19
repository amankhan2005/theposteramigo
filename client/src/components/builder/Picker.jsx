import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ImagePlus, LoaderCircle, RotateCw, Search, Trash2, TriangleAlert, X, ZoomIn, ZoomOut } from 'lucide-react';
import api from '../../api/client';
import { isSplit } from '../../config/mockup';
import { spotSize } from '../../config/room';
import { useStore } from '../../context/StoreContext';
import { useCropGestures } from '../../hooks/useCropGestures';
import { useDebounced } from '../../hooks/useDebounced';
import { useFileDrop } from '../../hooks/useFileDrop';
import { cropTo, MAX_ZOOM, tidyTo, turned } from '../../utils/crop';
import { IMAGE_TYPES } from '../../utils/files';
import { imageUrl } from '../../utils/image';
import CropPicture from '../CropPicture';
import { dragSource } from './dnd';
import { fillSrc } from './useWallDraft';
import { sizeName, spotRatio } from './walls';

const PAGE = 24;

/** Posters for the tray: single posters for a normal spot, split posters for a split spot. */
function usePosters({ split, search, category }) {
  const [state, setState] = useState({ list: [], page: 1, pages: 1, loading: true, error: null });
  const query = `type=${split ? 'split' : 'a4'}&sort=featured&limit=${PAGE}${search ? `&search=${encodeURIComponent(search)}` : ''}${category ? `&category=${category}` : ''}`;
  const load = async (page, keep) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api.get(`/products?${query}&page=${page}`);
      setState((s) => ({ list: keep ? [...s.list, ...data.products] : data.products, page, pages: data.pages, loading: false, error: null }));
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error }));
    }
  };
  useEffect(() => { load(1, false); }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, more: state.page < state.pages ? () => load(state.page + 1, true) : null, retry: () => load(1, false) };
}

/** Posters: search, category chips and thumbnails. Tap one to fill the chosen spot, or drag it onto any spot. */
function PosterTray({ split, onChoose }) {
  const { categories } = useStore();
  const [typed, setTyped] = useState('');
  const search = useDebounced(typed.trim(), 300);
  const [category, setCategory] = useState('');
  const { list, loading, error, more, retry } = usePosters({ split, search, category });
  const chips = useMemo(() => categories.filter((c) => (split ? c.counts.split : c.counts.a4) > 0).sort((a, b) => b.count - a.count).slice(0, 12), [categories, split]);
  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Search posters</span>
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
        <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={split ? 'Search split posters' : 'Search posters, e.g. batman'} className="input !rounded-full !pl-10" />
      </label>
      {chips.length > 0 && (
        <div className="no-scrollbar -mx-1 mt-3 flex gap-2 scroll-row px-1 pb-1" role="group" aria-label="Categories">
          {[{ slug: '', name: 'All' }, ...chips].map((c) => (
            <button key={c.slug || 'all'} type="button" aria-pressed={category === c.slug} onClick={() => setCategory(c.slug)} className={`chip !min-h-[2.25rem] ${category === c.slug ? 'chip-on' : ''}`}>{c.name}</button>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-soft">{split ? 'This spot takes a split poster: one picture across three panels.' : 'Tap a poster to put it in the spot, or drag it onto any spot.'}</p>
      {error ? (
        <p className="mt-3 text-sm">Could not load posters. <button type="button" className="link" onClick={retry}>Try again</button></p>
      ) : (
        <ul className={`mt-3 grid gap-2 ${split ? 'grid-cols-2' : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4'}`} data-testid="tray">
          {list.map((p) => (
            <li key={p._id}>
              <button type="button" onClick={() => onChoose(p)} {...dragSource({ kind: 'poster', product: p }, imageUrl(p.images[0]?.url, 160))} className="group block w-full touch-manipulation text-left" title={p.title} data-testid="tray-poster">
                <span className={`relative block overflow-hidden rounded-md border-2 border-transparent bg-surface transition-[border-color,transform] duration-150 group-hover:-translate-y-0.5 group-hover:border-ink ${split ? 'aspect-[2.2]' : 'aspect-a4'}`}>
                  <img src={imageUrl(p.images[0]?.url, 240)} alt="" loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
                </span>
                <span className="mt-1 block truncate text-[.75rem] leading-tight">{p.title}</span>
              </button>
            </li>
          ))}
          {loading && Array.from({ length: list.length ? 3 : 8 }, (_, i) => <li key={`s${i}`} className={`skeleton ${split ? 'aspect-[2.2]' : 'aspect-a4'}`} />)}
        </ul>
      )}
      {!loading && !error && !list.length && <p className="mt-3 text-sm text-ink-soft">No posters found. Try another word.</p>}
      {more && !loading && <button type="button" className="btn-outline btn-sm mt-3 w-full" onClick={more}>Show more posters</button>}
    </div>
  );
}

/** How sharp a photo prints in a spot, in dots per inch of the paper. */
const dpiIn = (photo, view, size) => {
  const crop = cropTo(photo, view, spotRatio(size));
  return Math.round((crop.w * turned(photo, view.rotate).w) / spotSize(size).w);
};

/** The photo in its spot's shape: drag to move it, pinch or use the slider to zoom. */
function CropBox({ fill, size, onView }) {
  const ratio = spotRatio(size);
  const { photo, view } = fill;
  const crop = cropTo(photo, view, ratio);
  const move = (changes) => onView(tidyTo(photo, { ...view, ...changes }, ratio));
  const { active, props } = useCropGestures({ view, crop, move });
  const split = isSplit(size);
  return (
    <div>
      <div className="mx-auto max-w-[17rem]">
        <div {...props} aria-label="Your photo in the spot. Drag to move it, plus and minus to zoom." className={`relative touch-none overflow-hidden rounded-md border-2 border-ink bg-white ${active ? 'cursor-grabbing' : 'cursor-grab'}`} style={{ aspectRatio: ratio }}>
          <CropPicture src={fillSrc(fill)} crop={crop} />
          {/* Where a split photo is cut into its three panels */}
          {split && [1, 2].map((i) => <span key={i} className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white" style={{ left: `${(i * 100) / 3}%` }} aria-hidden="true" />)}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-1">
        <button type="button" className="icon-btn" aria-label="Zoom out" disabled={view.zoom <= 1} onClick={() => move({ zoom: view.zoom / 1.2 })}><ZoomOut size={18} /></button>
        <input type="range" min="1" max={MAX_ZOOM} step="0.01" value={view.zoom} onChange={(e) => move({ zoom: Number(e.target.value) })} aria-label="Zoom" className="range w-28" />
        <button type="button" className="icon-btn" aria-label="Zoom in" disabled={view.zoom >= MAX_ZOOM} onClick={() => move({ zoom: view.zoom * 1.2 })}><ZoomIn size={18} /></button>
        <button type="button" className="icon-btn" aria-label="Turn the photo" onClick={() => move({ rotate: (view.rotate + 90) % 360, cx: 0.5, cy: 0.5 })}><RotateCw size={18} /></button>
      </div>
    </div>
  );
}

/** Your photo: upload one for this spot, then place it. A split spot cuts a wide photo into three panels. */
function PhotoTab({ n, size, fill, onPhoto, onView, busy }) {
  const { browse, field, over, area } = useFileDrop(([file]) => onPhoto(file), { accept: [...IMAGE_TYPES, 'image/heic', 'image/heif'], label: 'Choose a photo for this spot' });
  const split = isSplit(size);
  const photo = fill?.type === 'photo' ? fill : null;
  const dpi = photo && dpiIn(photo.photo, photo.view, size);
  return (
    <div {...area}>
      {field}
      {photo ? (
        <>
          <CropBox fill={photo} size={size} onView={(view) => onView(n, view)} />
          {dpi < 100 && <p className="mt-3 flex items-start gap-2 rounded-lg bg-brand/25 p-2.5 text-sm"><TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> This photo is small for a {sizeName(size)} spot ({dpi} dpi). It may print soft. Send the original if you can.</p>}
          <button type="button" className="btn-outline btn-sm mt-3 w-full" onClick={browse} disabled={busy}><ImagePlus size={16} aria-hidden="true" /> Use another photo</button>
        </>
      ) : (
        <button type="button" onClick={browse} disabled={busy} className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${over ? 'border-ink bg-brand/20' : 'border-ink/40 hover:border-ink'}`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-ink bg-brand">{busy ? <LoaderCircle size={20} className="animate-spin" aria-hidden="true" /> : <ImagePlus size={20} aria-hidden="true" />}</span>
          <span className="font-bold">Upload a photo</span>
          <span className="text-sm text-ink-soft">{split ? 'A wide (landscape) photo works best: it is cut into three panels.' : 'From your gallery. It fills this spot straight away.'}</span>
        </button>
      )}
    </div>
  );
}

/**
 * The picker for one spot: Posters or Your photo. back closes it (on computers it shows the layouts again).
 * onChoose(product) fills the spot with a poster; the builder then moves on to the next empty spot.
 */
export default function Picker({ slot, fill, onChoose, onPhoto, onView, onRemove, onClose, busy, sheet = false }) {
  const [tab, setTab] = useState(fill?.type === 'photo' ? 'photo' : 'posters');
  useEffect(() => setTab(fill?.type === 'photo' ? 'photo' : 'posters'), [slot.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const split = isSplit(slot.size);
  return (
    <section aria-label={`Fill spot ${slot.n}`} className={`${sheet ? '' : 'animate-slide'} [animation-duration:.25s]`} data-testid="picker">
      <div className="flex items-center justify-between gap-3">
        {!sheet && <button type="button" onClick={onClose} className="group inline-flex min-h-[2.5rem] items-center gap-1.5 text-sm font-bold"><ArrowLeft size={16} className="nudge-back" aria-hidden="true" /> Back to layouts</button>}
        <p className="flex items-center gap-2 text-sm font-bold">
          <span className="flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-ink bg-brand px-1 tabular-nums">{slot.n}</span>
          {split ? `${sizeName(slot.size)}` : `Spot ${slot.n} · ${sizeName(slot.size)}`}
        </p>
        <div className="flex items-center">
          {fill && <button type="button" className="icon-btn" aria-label={`Empty spot ${slot.n}`} title="Remove" onClick={() => onRemove(slot.n)}><Trash2 size={18} /></button>}
          {sheet && <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 rounded-full border-2 border-ink p-1" role="tablist" aria-label="Fill with">
        {[['posters', 'Posters'], ['photo', 'Your photo']].map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-[2.5rem] rounded-full text-sm font-bold transition-colors ${tab === id ? 'bg-ink text-white' : 'hover:bg-surface'}`}>{name}</button>
        ))}
      </div>
      <div className="mt-4">
        {tab === 'posters' ? <PosterTray split={split} onChoose={onChoose} /> : <PhotoTab n={slot.n} size={slot.size} fill={fill} onPhoto={onPhoto} onView={onView} busy={busy} />}
      </div>
    </section>
  );
}
