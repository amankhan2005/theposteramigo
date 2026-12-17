import { useEffect, useState } from 'react';
import { GripVertical } from 'lucide-react';
import api from '../../api/client';
import CategoryThumb from '../../components/CategoryThumb';
import Field from '../../components/Field';
import { ErrorState, Spinner } from '../../components/States';
import { Arrows, counts, CoverField, HomeRowField, toCover, useShelves } from './shelves';
import { attempt, Check, Title } from './ui';

const BLANK = { name: '', description: '', showInNav: true, featuredOnHome: false, homeOrder: 0, spotlight: false, coverImage: null };
const toBody = (d) => ({ name: d.name, description: d.description, showInNav: d.showInNav, featuredOnHome: d.featuredOnHome, homeOrder: Number(d.homeOrder) || 0, spotlight: d.spotlight, coverImage: toCover(d.coverImage) });

export default function Collections() {
  const { data, error, reload } = useShelves();
  const [list, setList] = useState([]);
  const [draft, setDraft] = useState(null);
  const [dragged, setDragged] = useState(null);
  const [into, setInto] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setList(data.collections); }, [data]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const close = () => { setDraft(null); setInto(''); };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await attempt(() => (draft._id ? api.put(`/admin/collections/${draft._id}`, toBody(draft)) : api.post('/admin/collections', toBody(draft))), 'Collection saved');
    setBusy(false);
    if (ok) { close(); reload(); }
  };
  const merge = async () => {
    const other = list.find((c) => c._id === into);
    if (!window.confirm(`Move every category of “${draft.name}” into “${other.name}” and remove “${draft.name}”? Old links will open “${other.name}”.`)) return;
    if (await attempt(() => api.post(`/admin/collections/${draft._id}/merge`, { into }), `Merged into ${other.name}`)) { close(); reload(); }
  };
  const remove = async (c) => {
    if (window.confirm(`Delete the empty collection “${c.name}”?`) && (await attempt(() => api.delete(`/admin/collections/${c._id}`), 'Collection deleted'))) reload();
  };
  const move = (from, to) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    setList(next);
    return next;
  };
  const saveOrder = async (next) => {
    if (next.every((c, i) => c._id === data.collections[i]?._id)) return;
    await attempt(() => api.put('/admin/collections/order', { ids: next.map((c) => c._id) }), 'Order saved');
    reload();
  };

  return (
    <>
      <Title action={<button className="btn-primary" onClick={() => setDraft(BLANK)}>Add collection</button>}>Collections</Title>
      {draft && (
        <form key={draft._id || 'new'} onSubmit={save} className="card mb-6 max-w-3xl space-y-4 p-5">
          <h2 className="text-lg">{draft._id ? `Edit ${draft.name}` : 'New collection'}</h2>
          <Field label="Name" required maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <Field label="One line about it" maxLength={120} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <Check label="Direct link in the menu bar (the first 4 fit)" checked={draft.showInNav} onChange={(e) => setDraft({ ...draft, showInNav: e.target.checked })} />
          <Check label="Own section on the home page with a gallery wall (one collection only)" checked={draft.spotlight} onChange={(e) => setDraft({ ...draft, spotlight: e.target.checked })} />
          <HomeRowField draft={draft} setDraft={setDraft} />
          <CoverField draft={draft} setDraft={setDraft} />
          <div className="flex gap-3"><button className="btn-primary" disabled={busy}>Save collection</button><button type="button" className="btn-outline" onClick={close}>Cancel</button></div>
          {draft._id && list.length > 1 && (
            <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
              <Field label="Merge into another collection" as="select" className="min-w-[14rem]" value={into} onChange={(e) => setInto(e.target.value)}>
                <option value="">Choose a collection</option>
                {list.filter((c) => c._id !== draft._id).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Field>
              <button type="button" className="btn-outline" disabled={!into} onClick={merge}>Merge</button>
            </div>
          )}
        </form>
      )}
      <p className="mb-3 max-w-3xl text-sm text-ink-soft">Drag to change the order, or use the arrows. This is the order of the menu and of the tiles on the home page. A collection without posters in the shop stays hidden.</p>
      <ul className="card max-w-3xl divide-y divide-line overflow-hidden">
        {list.map((c, i) => (
          <li
            key={c._id}
            draggable
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.name); setDragged(c._id); }}
            onDragOver={(e) => {
              e.preventDefault();
              const from = list.findIndex((x) => x._id === dragged);
              if (from >= 0 && from !== i) move(from, i);
            }}
            onDrop={(e) => e.preventDefault()}
            onDragEnd={() => { setDragged(null); saveOrder(list); }}
            className={`flex flex-wrap items-center gap-x-3 gap-y-1 bg-white px-3 py-2.5 ${dragged === c._id ? 'opacity-40' : ''}`}
          >
            <GripVertical size={20} className="hidden cursor-grab text-ink-soft lg:block" aria-hidden="true" />
            <Arrows name={c.name} first={i === 0} last={i === list.length - 1} onMove={(way) => saveOrder(move(i, i + way))} />
            <CategoryThumb category={c} className="w-9" />
            <span className="min-w-0 flex-1 basis-40 leading-tight">
              <span className="block font-semibold">{c.name}</span>
              <span className="text-sm text-ink-soft">{counts(c)} · {c.categories.length} categories{c.showInNav && ' · menu'}{c.featuredOnHome && ` · home row ${c.homeOrder}`}{c.spotlight && ' · gallery wall'}</span>
            </span>
            <button className="p-1 text-sm font-medium underline" onClick={() => { setDraft({ ...BLANK, ...c }); window.scrollTo({ top: 0 }); }} aria-label={`Edit ${c.name}`}>Edit</button>
            {!c.categories.length && <button className="p-1 text-sm font-medium text-error underline" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}>Delete</button>}
          </li>
        ))}
      </ul>
    </>
  );
}
