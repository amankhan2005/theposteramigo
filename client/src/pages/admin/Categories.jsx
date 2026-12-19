import { useEffect, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import CategoryThumb from '../../components/CategoryThumb';
import Field from '../../components/Field';
import { ErrorState, Spinner } from '../../components/States';
import { Arrows, CategoryOptions, counts, CoverField, HomeRowField, toCover, useShelves } from './shelves';
import { attempt, Title } from './ui';
import { ADMIN } from '../../utils/adminHost';

const BLANK = { name: '', collectionId: '', featuredOnHome: false, homeOrder: 0, coverImage: null };
const toBody = (d) => ({ name: d.name, collectionId: d.collectionId, featuredOnHome: d.featuredOnHome, homeOrder: Number(d.homeOrder) || 0, coverImage: toCover(d.coverImage) });

export default function Categories() {
  const { data, error, reload } = useShelves();
  const [shelves, setShelves] = useState([]);
  const [draft, setDraft] = useState(null);
  const [dragged, setDragged] = useState(null); // the category being dragged
  const [into, setInto] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setShelves(data.collections); }, [data]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const close = () => { setDraft(null); setInto(''); };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await attempt(() => (draft._id ? api.put(`/admin/categories/${draft._id}`, toBody(draft)) : api.post('/admin/categories', toBody(draft))), 'Category saved');
    setBusy(false);
    if (ok) { close(); reload(); }
  };
  const merge = async () => {
    const other = shelves.flatMap((s) => s.categories).find((c) => c._id === into);
    if (!window.confirm(`Move every poster of “${draft.name}” into “${other.name}” and remove “${draft.name}”? Old links will open “${other.name}”.`)) return;
    if (await attempt(() => api.post(`/admin/categories/${draft._id}/merge`, { into }), `Merged into ${other.name}`)) { close(); reload(); }
  };
  const remove = async (c) => {
    if (window.confirm(`Delete the empty category “${c.name}”?`) && (await attempt(() => api.delete(`/admin/categories/${c._id}`), 'Category deleted'))) reload();
  };

  /** Put a category at a place in a collection, also when it comes from another one. */
  const place = (id, shelfId, at) => {
    const category = shelves.flatMap((s) => s.categories).find((c) => c._id === id);
    const next = shelves.map((s) => {
      const rest = (s.categories ?? []).filter((c) => c._id !== id);
      if (s._id === shelfId) rest.splice(at, 0, category);
      return { ...s, categories: rest };
    });
    setShelves(next);
    return next;
  };
  const saveOrder = async (next) => {
    const changed = next.filter((s) => {
      const before = data.collections.find((x) => x._id === s._id).categories.map((c) => c._id).join();
      return (s.categories?.length ?? 0) && (s.categories ?? []).map((c) => c._id).join() !== before;
    });
    if (!changed.length) return;
    await attempt(() => Promise.all(changed.map((s) => api.put('/admin/categories/order', { collectionId: s._id, ids: (s.categories ?? []).map((c) => c._id) }))), 'Order saved');
    reload();
  };

  return (
    <>
      <Title action={<button className="btn-primary" onClick={() => setDraft(BLANK)}>Add category</button>}>Categories</Title>
      {draft && (
        <form key={draft._id || 'new'} onSubmit={save} className="card mb-6 max-w-3xl space-y-4 p-5">
          <h2 className="text-lg">{draft._id ? `Edit ${draft.name}` : 'New category'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" required maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <Field label="Collection" as="select" required value={draft.collectionId || ''} onChange={(e) => setDraft({ ...draft, collectionId: e.target.value })}>
              <option value="">Choose a collection</option>
              {shelves.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </Field>
          </div>
          <HomeRowField draft={draft} setDraft={setDraft} />
          <CoverField draft={draft} setDraft={setDraft} />
          <div className="flex gap-3"><button className="btn-primary" disabled={busy}>Save category</button><button type="button" className="btn-outline" onClick={close}>Cancel</button></div>
          {draft._id && (
            <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
              <Field label="Merge into another category" as="select" className="min-w-[14rem]" value={into} onChange={(e) => setInto(e.target.value)}>
                <option value="">Choose a category</option>
                <CategoryOptions shelves={data} skip={draft._id} />
              </Field>
              <button type="button" className="btn-outline" disabled={!into} onClick={merge}>Merge</button>
            </div>
          )}
        </form>
      )}
      <p className="mb-4 max-w-3xl text-sm text-ink-soft">Drag a category to change its place or to move it to another collection. On a phone, use the arrows and Edit. Categories without posters in the shop stay hidden.</p>
      {data.uncategorised?.drafts > 0 && <p className="card mb-5 max-w-3xl p-4 text-sm">{data.uncategorised.drafts} drafts have no category yet. <Link to={`${ADMIN}/imports`} className="link">Sort them in Review imports</Link></p>}
      <div className="grid max-w-5xl items-start gap-5 lg:grid-cols-2">
        {shelves.map((s) => (
          <section
            key={s._id}
            aria-label={s.name}
            className="card overflow-hidden"
            onDragOver={(e) => {
              e.preventDefault();
              if (dragged && !(s.categories ?? []).some((c) => c._id === dragged)) place(dragged, s._id, (s.categories?.length ?? 0));
            }}
            onDrop={(e) => e.preventDefault()}
          >
            <h2 className="border-b border-line bg-surface px-4 py-2.5 text-base">{s.name}</h2>
            <ul className="divide-y divide-line">
              {(s.categories ?? []).map((c, i) => (
                <li
                  key={c._id}
                  draggable
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.name); setDragged(c._id); }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragged && dragged !== c._id) place(dragged, s._id, i);
                  }}
                  onDragEnd={() => { setDragged(null); saveOrder(shelves); }}
                  className={`flex items-center gap-3 bg-white px-3 py-2 ${dragged === c._id ? 'opacity-40' : ''}`}
                >
                  <GripVertical size={20} className="hidden shrink-0 cursor-grab text-ink-soft lg:block" aria-hidden="true" />
                  <Arrows name={c.name} first={i === 0} last={i === (s.categories?.length ?? 0) - 1} onMove={(way) => saveOrder(place(c._id, s._id, i + way))} />
                  <CategoryThumb category={c} className="w-8" />
                  <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">{c.name}</span><span className="text-sm text-ink-soft">{counts(c)}{c.featuredOnHome && ` · home row ${c.homeOrder}`}</span></span>
                  <button className="p-1 text-sm font-medium underline" onClick={() => { setDraft({ ...BLANK, ...c }); window.scrollTo({ top: 0 }); }} aria-label={`Edit ${c.name}`}>Edit</button>
                  {c.live + c.drafts === 0 && <button className="p-1 text-sm font-medium text-error underline" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}>Delete</button>}
                </li>
              ))}
              {!(s.categories?.length ?? 0) && <li className="px-4 py-3 text-sm text-ink-soft">Empty. Drag a category here.</li>}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
