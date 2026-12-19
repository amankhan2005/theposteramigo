import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, ScanSearch, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { uploadImage } from '../../api/client';
import { wallPrices } from '../../components/builder/walls';
import { mockupSrc } from '../../components/room/MockupScene';
import { ErrorState, Spinner } from '../../components/States';
import { WALL_SIZES } from '../../config/mockup';
import { useStore } from '../../context/StoreContext';
import { useFetch } from '../../hooks/useFetch';
import { detectFrames, guessSizes } from '../../utils/detectFrames';
import { checkImageFile } from '../../utils/files';
import { rupees } from '../../utils/format';
import { sizeLabel } from '../../utils/sizes';
import { attempt, Check, Title } from './ui';

const KINDS = [['collection', 'Collection (a wall of frames)'], ['single', 'Single (one frame, for product pages)'], ['pocket', 'Pocket (one small frame)']];
const KIND_NAME = { collection: 'Collection', single: 'Single', pocket: 'Pocket' };
const round = (n) => Math.round(n * 100) / 100;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
/** Numbered top to bottom, then left to right, the way people read a wall. */
const renumber = (slots) => [...slots].sort((a, b) => (Math.abs(a.y - b.y) < 4 ? a.x - b.x : a.y - b.y)).map((s, i) => ({ ...s, n: i + 1 }));

/** The pixels of the photo, at most 1200 wide, for the frame finder. */
async function pixelsOf(src) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  const scale = Math.min(1, 1200 / img.naturalWidth);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * The photo with its spots on top. Drag a spot to move it, its corner to resize it. Positions are kept in percent
 * of the photo, so they fit any screen.
 */
function SlotEditor({ image, slots, onChange, selected, onSelect }) {
  const box = useRef(null);
  const start = (e, n, mode) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(n);
    const rect = box.current.getBoundingClientRect();
    const from = { x: e.clientX, y: e.clientY };
    const slot = slots.find((s) => s.n === n);
    const move = (ev) => {
      const dx = ((ev.clientX - from.x) / rect.width) * 100;
      const dy = ((ev.clientY - from.y) / rect.height) * 100;
      const next = mode === 'move'
        ? { x: round(clamp(slot.x + dx, 0, 100 - slot.w)), y: round(clamp(slot.y + dy, 0, 100 - slot.h)) }
        : { w: round(clamp(slot.w + dx, 1, 100 - slot.x)), h: round(clamp(slot.h + dy, 1, 100 - slot.y)) };
      onChange(slots.map((s) => (s.n === n ? { ...s, ...next } : s)));
    };
    const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };
  return (
    <div ref={box} className="relative w-full touch-none select-none overflow-hidden rounded-xl border border-ink bg-surface" style={{ aspectRatio: `${image.width} / ${image.height}` }} onPointerDown={() => onSelect(null)} data-testid="slot-editor">
      <img src={mockupSrc(image, 1600)} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      {slots.map((s) => (
        <div
          key={s.n}
          onPointerDown={(e) => start(e, s.n, 'move')}
          className={`absolute cursor-move border ${selected === s.n ? 'border-brand bg-brand/30' : 'border-ink bg-white/40'}`}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
        >
          <span className="absolute left-0.5 top-0.5 whitespace-nowrap rounded-full bg-ink px-1.5 text-[10px] font-bold leading-4 text-white">{s.n} · {sizeLabel({ size: s.size })}</span>
          <span onPointerDown={(e) => start(e, s.n, 'size')} className="absolute -bottom-1.5 -right-1.5 h-4 w-4 cursor-nwse-resize rounded-sm bg-brand" aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}

function MockupForm({ mockup, onDone }) {
  const [form, setForm] = useState(() => mockup || { name: '', kind: 'collection', image: null, slots: [], isActive: true });
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState('');
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const slot = (form.slots ?? []).find((s) => s.n === selected);

  const upload = async (file) => {
    const problem = checkImageFile(file);
    if (problem) return toast.error(problem);
    setBusy('Uploading');
    try {
      const done = await uploadImage('/admin/upload', file);
      const img = new Image();
      img.src = done.url.startsWith('http') || done.url.startsWith('/') ? done.url : `/${done.url}`;
      await img.decode();
      set({ image: { url: done.url, public_id: done.public_id, width: img.naturalWidth, height: img.naturalHeight }, slots: [] });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };
  const detect = async () => {
    setBusy('Looking for frames');
    try {
      const spots = detectFrames(await pixelsOf(mockupSrc(form.image, 1600)));
      if (!spots.length) return toast.error('No empty frames found. Add the spots by hand.');
      const sizes = guessSizes(spots);
      const found = spots.map((s, i) => ({ ...s, n: i + 1, size: sizes[i] }));
      set({ slots: form.kind === 'collection' ? found : found.slice(0, 1) });
      toast.success(`${found.length} frame${found.length > 1 ? 's' : ''} found. Check the sizes.`);
    } catch {
      toast.error('This photo could not be read. Add the spots by hand.');
    } finally {
      setBusy('');
    }
  };
  const addSpot = () => {
    const n = Math.max(0, ...(form.slots ?? []).map((s) => s.n)) + 1;
    set({ slots: [...(form.slots ?? []), { n, x: 40, y: 30, w: 14, h: 20, size: 'a4' }] });
    setSelected(n);
  };
  const changeSlot = (changes) => set({ slots: (form.slots ?? []).map((s) => (s.n === selected ? { ...s, ...changes } : s)) });
  const save = async (e) => {
    e.preventDefault();
    if (!form.image) return toast.error('Upload a room photo first');
    const body = { name: form.name, kind: form.kind, image: form.image, slots: (form.slots ?? []).map(({ n, x, y, w, h, size }) => ({ n, x, y, w, h, size })), isActive: form.isActive };
    const ok = await attempt(() => (mockup ? api.put(`/admin/mockups/${mockup._id}`, body) : api.post('/admin/mockups', body)), 'Mockup saved');
    if (ok) onDone();
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Name</span><input className="input" required value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Sofa wall" /></label>
        <label className="block"><span className="label">Type</span>
          <select className="input" value={form.kind} onChange={(e) => set({ kind: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="btn-outline btn-sm cursor-pointer">{form.image ? 'Replace photo' : 'Upload room photo'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} /></label>
        {form.image && <button type="button" className="btn-outline btn-sm" onClick={detect} disabled={Boolean(busy)}><ScanSearch size={16} aria-hidden="true" /> Find frames</button>}
        {form.image && <button type="button" className="btn-outline btn-sm" onClick={addSpot}><Plus size={16} aria-hidden="true" /> Add spot</button>}
        {(form.slots?.length ?? 0) > 1 && <button type="button" className="btn-outline btn-sm" onClick={() => { set({ slots: renumber(form.slots) }); setSelected(null); }}>Number in reading order</button>}
        {busy && <span className="text-sm text-ink-soft">{busy}…</span>}
      </div>
      {form.image && (
        <div className="grid gap-5 lg:grid-cols-[1fr_15rem]">
          <SlotEditor image={form.image} slots={form.slots} onChange={(slots) => set({ slots })} selected={selected} onSelect={setSelected} />
          <div className="card space-y-3 self-start p-4 text-sm">
            {slot ? (
              <>
                <p className="font-bold">Spot {slot.n}</p>
                <label className="block"><span className="label">Size</span>
                  <select className="input" value={slot.size} onChange={(e) => changeSlot({ size: e.target.value })}>{WALL_SIZES.map((s) => <option key={s} value={s}>{sizeLabel({ size: s }, { long: true })}</option>)}</select>
                </label>
                <label className="block"><span className="label">Number</span>
                  <input className="input" type="number" min="1" max="60" value={slot.n} onChange={(e) => { const n = Number(e.target.value); if (n >= 1 && !(form.slots ?? []).some((s) => s.n === n)) { changeSlot({ n }); setSelected(n); } }} />
                </label>
                <p className="text-ink-soft">Left {slot.x}% · top {slot.y}% · {slot.w}% × {slot.h}%</p>
                <button type="button" className="btn-outline btn-sm !text-error" onClick={() => { set({ slots: (form.slots ?? []).filter((s) => s.n !== selected) }); setSelected(null); }}><Trash2 size={16} aria-hidden="true" /> Delete spot</button>
              </>
            ) : (
              <p className="text-ink-soft">{(form.slots?.length ?? 0)} spot{(form.slots?.length ?? 0) === 1 ? '' : 's'}. Click a spot to change its size or number. Drag it to move it, and its yellow corner to resize it.</p>
            )}
          </div>
        </div>
      )}
      <Check label="Show in the shop" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
      <div className="flex gap-3"><button className="btn-dark">Save mockup</button><button type="button" className="btn-outline" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

/** Admin > Mockups: room photos with frames. Collections are walls to fill in Build your wall; Single shows on product pages. */
export default function Mockups() {
  const { settings } = useStore();
  const { data, error, reload } = useFetch('/admin/mockups');
  const [editing, setEditing] = useState(null); // a mockup, 'new' or null
  useEffect(() => { if (editing === null) reload(); }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  if (editing) return <><Title>{editing === 'new' ? 'New mockup' : `Edit ${editing.name}`}</Title><MockupForm mockup={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /></>;

  const run = async (action, message) => (await attempt(action, message)) && reload();
  const move = (list, i, way) => {
    const ids = list.map((m) => m._id);
    [ids[i], ids[i + way]] = [ids[i + way], ids[i]];
    run(() => api.put('/admin/mockups/order', { ids }));
  };
  return (
    <>
      <Title action={<button className="btn-dark" onClick={() => setEditing('new')}><Plus size={16} aria-hidden="true" /> Add mockup</button>}>Mockups</Title>
      <p className="mb-6 max-w-2xl text-ink-soft">Room photos with empty frames. Collection mockups are walls customers fill in Build your wall, at {settings.wallCollectionDiscount ?? 20}% off. The first active Single mockup is the "In a room" picture on product and custom pages.</p>
      {KINDS.map(([kind]) => {
        const list = data.mockups.filter((m) => m.kind === kind);
        if (!list.length) return null;
        return (
          <section key={kind} className="mb-8">
            <h2 className="mb-3 text-xl">{KIND_NAME[kind]}</h2>
            <ul className="space-y-3">
              {list.map((m, i) => {
                const { price } = kind === 'collection' ? wallPrices({ ...m, source: 'mockup' }, {}, settings.prices, settings.wallCollectionDiscount) : {};
                return (
                  <li key={m._id} className="card flex flex-wrap items-center gap-4 p-3">
                    <img src={mockupSrc(m.image, 300)} alt="" className="h-16 w-24 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{m.name} {!m.isActive && <span className="ml-1 rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink-soft">Hidden</span>}</p>
                      <p className="text-sm text-ink-soft">{(m.slots?.length ?? 0)} spot{(m.slots?.length ?? 0) === 1 ? '' : 's'}{kind === 'collection' && ` · ${price ? rupees(price) : 'a size has no price yet'}`}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button className="icon-btn" disabled={i === 0} onClick={() => move(list, i, -1)} aria-label={`Move ${m.name} up`}><ArrowUp size={16} /></button>
                      <button className="icon-btn" disabled={i === list.length - 1} onClick={() => move(list, i, 1)} aria-label={`Move ${m.name} down`}><ArrowDown size={16} /></button>
                      <button className="btn-outline btn-sm" onClick={() => run(() => api.put(`/admin/mockups/${m._id}`, { ...m, slots: (m.slots ?? []).map(({ n, x, y, w, h, size }) => ({ n, x, y, w, h, size })), isActive: !m.isActive }), m.isActive ? 'Hidden' : 'Shown')}>{m.isActive ? 'Hide' : 'Show'}</button>
                      <button className="btn-outline btn-sm" onClick={() => setEditing(m)}>Edit</button>
                      <button className="btn-outline btn-sm !text-error" onClick={() => window.confirm(`Delete "${m.name}"? Walls in carts that use it can no longer be ordered.`) && run(() => api.delete(`/admin/mockups/${m._id}`), 'Mockup deleted')}>Delete</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
