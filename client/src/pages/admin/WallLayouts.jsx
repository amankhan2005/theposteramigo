import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { WallThumb } from '../../components/builder/WallThumb';
import { describe, wallPrices } from '../../components/builder/walls';
import { ErrorState, Spinner } from '../../components/States';
import { WALL_SIZES } from '../../config/mockup';
import { useStore } from '../../context/StoreContext';
import { useFetch } from '../../hooks/useFetch';
import { rupees } from '../../utils/format';
import { sizeLabel } from '../../utils/sizes';
import { attempt, Check, Title } from './ui';

/**
 * One drawn wall. Spots are placed in inches from the middle of the wall (x to the right, y down); the shop
 * hangs the whole layout 6 inches above the monitor and shows it at its real size.
 */
function LayoutForm({ layout, onDone }) {
  const [form, setForm] = useState(() => layout || { name: '', slots: [{ n: 1, x: -6, y: 0, size: 'a4' }, { n: 2, x: 6, y: 0, size: 'a4' }], isActive: true });
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const change = (i, changes) => set({ slots: (form.slots ?? []).map((s, n) => (n === i ? { ...s, ...changes } : s)) });
  const save = async (e) => {
    e.preventDefault();
    const body = { name: form.name, room: 'desk', isActive: form.isActive, slots: (form.slots ?? []).map(({ n, x, y, size }) => ({ n, x: Number(x), y: Number(y), size })) };
    if (await attempt(() => (layout ? api.put(`/admin/wall-layouts/${layout._id}`, body) : api.post('/admin/wall-layouts', body)), 'Layout saved')) onDone();
  };
  return (
    <form onSubmit={save} className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <label className="block max-w-sm"><span className="label">Name</span><input className="input" required value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-ink-soft"><th className="py-1 font-medium">Spot</th><th className="font-medium">Across (in)</th><th className="font-medium">Down (in)</th><th className="font-medium">Size</th><th /></tr></thead>
          <tbody>
            {(form.slots ?? []).map((s, i) => (
              <tr key={i}>
                <td className="py-1 pr-2"><input className="input !w-16" type="number" min="1" max="60" value={s.n} onChange={(e) => change(i, { n: Number(e.target.value) })} aria-label="Spot number" /></td>
                <td className="pr-2"><input className="input !w-24" type="number" step="0.25" value={s.x} onChange={(e) => change(i, { x: e.target.value })} aria-label={`Spot ${s.n}, inches across`} /></td>
                <td className="pr-2"><input className="input !w-24" type="number" step="0.25" value={s.y} onChange={(e) => change(i, { y: e.target.value })} aria-label={`Spot ${s.n}, inches down`} /></td>
                <td className="pr-2"><select className="input" value={s.size} onChange={(e) => change(i, { size: e.target.value })} aria-label={`Spot ${s.n}, size`}>{WALL_SIZES.map((z) => <option key={z} value={z}>{sizeLabel({ size: z })}</option>)}</select></td>
                <td><button type="button" className="icon-btn" onClick={() => set({ slots: (form.slots ?? []).filter((_, n) => n !== i) })} aria-label={`Delete spot ${s.n}`}><Trash2 size={16} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="btn-outline btn-sm" onClick={() => set({ slots: [...(form.slots ?? []), { n: Math.max(0, ...(form.slots ?? []).map((s) => s.n)) + 1, x: 0, y: 0, size: 'a4' }] })}><Plus size={16} aria-hidden="true" /> Add spot</button>
        <Check label="Show in the shop" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
        <div className="flex gap-3"><button className="btn-dark">Save layout</button><button type="button" className="btn-outline" onClick={onDone}>Cancel</button></div>
      </div>
      <div className="self-start lg:sticky lg:top-6">
        <WallThumb wall={{ ...form, source: 'layout', slots: (form.slots ?? []).map((s) => ({ ...s, x: Number(s.x) || 0, y: Number(s.y) || 0 })) }} className="w-full rounded-xl border border-ink" />
        <p className="mt-2 text-sm text-ink-soft">{(form.slots?.length ?? 0) > 0 && describe({ source: 'layout', slots: (form.slots ?? []).map((s) => ({ ...s, x: Number(s.x) || 0, y: Number(s.y) || 0 })) })}</p>
      </div>
    </form>
  );
}

/** Admin > Wall layouts: the drawn walls of Build your wall, shown at real size above a desk. */
export default function WallLayouts() {
  const { settings } = useStore();
  const { data, error, reload } = useFetch('/admin/wall-layouts');
  const [editing, setEditing] = useState(null);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const done = () => { setEditing(null); reload(); };
  if (editing) return <><Title>{editing === 'new' ? 'New layout' : `Edit ${editing.name}`}</Title><LayoutForm layout={editing === 'new' ? null : editing} onDone={done} /></>;
  const run = async (action, message) => (await attempt(action, message)) && reload();
  const move = (i, way) => {
    const ids = data.layouts.map((l) => l._id);
    [ids[i], ids[i + way]] = [ids[i + way], ids[i]];
    run(() => api.put('/admin/wall-layouts/order', { ids }));
  };
  return (
    <>
      <Title action={<button className="btn-dark" onClick={() => setEditing('new')}><Plus size={16} aria-hidden="true" /> Add layout</button>}>Wall layouts</Title>
      <p className="mb-6 max-w-2xl text-ink-soft">Walls drawn at their real size above a desk. Customers pick one in Build your wall; the price is every spot's poster price, {settings.wallCollectionDiscount ?? 20}% off.</p>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.layouts.map((l, i) => {
          const wall = { ...l, source: 'layout' };
          const { price } = wallPrices(wall, {}, settings.prices, settings.wallCollectionDiscount);
          return (
            <li key={l._id} className="card p-3">
              <WallThumb wall={wall} className="w-full rounded-lg" />
              <p className="mt-2 font-bold">{l.name} {!l.isActive && <span className="ml-1 rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink-soft">Hidden</span>}</p>
              <p className="text-sm text-ink-soft">{(l.slots?.length ?? 0)} spots · {price ? rupees(price) : 'a size has no price yet'}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${l.name} up`}><ArrowUp size={16} /></button>
                <button className="icon-btn" disabled={i === data.layouts.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${l.name} down`}><ArrowDown size={16} /></button>
                <button className="btn-outline btn-sm" onClick={() => run(() => api.put(`/admin/wall-layouts/${l._id}`, { name: l.name, room: l.room, slots: (l.slots ?? []).map(({ n, x, y, size }) => ({ n, x, y, size })), isActive: !l.isActive }), l.isActive ? 'Hidden' : 'Shown')}>{l.isActive ? 'Hide' : 'Show'}</button>
                <button className="btn-outline btn-sm" onClick={() => setEditing(l)}>Edit</button>
                <button className="btn-outline btn-sm !text-error" onClick={() => window.confirm(`Delete "${l.name}"?`) && run(() => api.delete(`/admin/wall-layouts/${l._id}`), 'Layout deleted')}>Delete</button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
