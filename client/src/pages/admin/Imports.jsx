import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, TriangleAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { EmptyState, ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { plural } from '../../utils/format';
import { imageUrl } from '../../utils/image';
import { VIBES } from '../../utils/shop';
import { CategoryOptions, useShelves } from './shelves';
import { attempt, Title } from './ui';

const QUALITY = { excellent: 'Excellent', good: 'Good', fair: 'Fair', low: 'Low' };
const VIBE = Object.fromEntries(VIBES);
// File names from phones can hold pictographs. They are only left out of what is shown here.
const plain = (name = '') => name.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Join_Control}\p{Variation_Selector}]/gu, '').replace(/\s+/g, ' ').trim();

/** Imported posters that are not in the shop yet. Check the title and the category, then publish. */
export default function Imports() {
  const { data, error, reload } = useFetch('/admin/imports');
  const shelves = useShelves();
  const [list, setList] = useState(null);
  const [chosen, setChosen] = useState(new Set());
  const [show, setShow] = useState('all');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) { setList(data.products); setChosen(new Set()); } }, [data]);

  const none = shelves.data?.uncategorised?._id;
  const names = useMemo(() => new Map((shelves.data?.collections || []).flatMap((c) => (c.categories ?? []).map((x) => [x._id, `${c.name}, ${x.name}`]))), [shelves.data]);
  if (error || shelves.error) return <ErrorState error={error || shelves.error} onRetry={() => { reload(); shelves.reload(); }} />;
  if (!list || !shelves.data) return <Spinner />;

  const needsCheck = (p) => p.review.unsure || p.review.notes.length > 0;
  const ready = list.filter((p) => !needsCheck(p) && p.category !== none);
  const views = {
    all: ['All', () => true], ready: ['No remarks', (p) => ready.includes(p)], check: ['With remarks', needsCheck], unsure: ['Not sure', (p) => p.review.unsure],
    none: ['Uncategorised', (p) => p.category === none], low: ['Low print quality', (p) => p.quality?.level === 'low'],
  };
  const visible = list.filter(views[show]?.[1] || ((p) => p.category === show)).sort((a, b) => (names.get(a.category) || '').localeCompare(names.get(b.category) || '') || a.title.localeCompare(b.title));

  const change = async (p, changes) => {
    const next = { ...p, ...changes };
    if (!next.title.trim()) return;
    setList((l) => l.map((x) => (x._id === p._id ? next : x)));
    await attempt(() => api.put(`/admin/imports/${p._id}`, { title: next.title, category: next.category, categories: next.categories, featured: Boolean(next.featured) }));
  };
  const refresh = () => { reload(); shelves.reload(); };
  const publish = async (ids) => {
    setBusy(true);
    const res = await attempt(() => api.post('/admin/imports/publish', { ids }));
    setBusy(false);
    if (!res) return;
    toast.success(`${plural(res.published, 'poster')} now in the shop${res.skipped ? `. ${res.skipped} without a category stayed a draft` : ''}`);
    refresh();
  };
  const reject = async (ids) => {
    if (!window.confirm(`Leave ${plural(ids.length, 'poster')} out of the shop? The pictures are kept, and you can bring them back here.`)) return;
    if (await attempt(() => api.post('/admin/imports/reject', { ids }), 'Left out')) refresh();
  };
  const restore = async () => { if (await attempt(() => api.post('/admin/imports/restore'), 'Brought back')) refresh(); };
  const toggle = (id) => setChosen((c) => { const n = new Set(c); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const picked = [...chosen];

  return (
    <>
      <Title action={ready.length > 0 && <button className="btn-primary" disabled={busy} onClick={() => window.confirm(`Publish the ${ready.length} posters without remarks?`) && publish(ready.map((p) => p._id))}>Publish {ready.length} without remarks</button>}>Review imports</Title>
      <p className="mb-4 max-w-3xl text-ink-soft">{list.length ? `${plural(list.length, 'draft')} waiting. Customers do not see them until you publish them. Changes to titles and categories are saved at once.` : 'No drafts waiting.'}{data.rejected > 0 && <> {plural(data.rejected, 'poster')} left out. <button className="link" onClick={restore}>Bring them back</button></>}</p>
      {!list.length && <EmptyState icon={CheckCircle2} title="All done">Put new pictures in posters/new and run npm run import-new in the server folder.</EmptyState>}
      {list.length > 0 && (
        <div className="sticky top-[6.5rem] z-10 -mx-4 mb-5 flex flex-wrap items-center gap-2 border-b border-line bg-white px-4 py-3 sm:-mx-8 sm:px-8 lg:top-0">
          <select aria-label="Show" value={show} onChange={(e) => { setShow(e.target.value); setChosen(new Set()); }} className="select-pill !text-sm">
            {Object.entries(views).map(([k, [name, test]]) => <option key={k} value={k}>{name} ({list.filter(test).length})</option>)}
            <CategoryOptions shelves={shelves.data} />
          </select>
          <button className="btn-outline btn-sm" onClick={() => setChosen(picked.length === visible.length ? new Set() : new Set(visible.map((p) => p._id)))}>{picked.length === visible.length && visible.length ? 'Select none' : `Select all ${visible.length}`}</button>
          <button className="btn-primary btn-sm" disabled={!picked.length || busy} onClick={() => publish(picked)}>Publish {picked.length || ''}</button>
          <button className="btn-outline btn-sm" disabled={!picked.length} onClick={() => reject(picked)}>Leave out {picked.length || ''}</button>
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((p) => (
          <li key={p._id} className={`card flex gap-4 p-3 ${chosen.has(p._id) ? '!border-ink ring-1 ring-ink' : ''}`}>
            <label className="relative w-28 shrink-0 cursor-pointer self-start">
              <img src={imageUrl(p.images[0]?.url, 240)} alt="" loading="lazy" className="w-full rounded shadow-paper" />
              <input type="checkbox" checked={chosen.has(p._id)} onChange={() => toggle(p._id)} aria-label={`Select ${p.title}`} className="absolute left-1.5 top-1.5 h-6 w-6 accent-brand" />
            </label>
            <div className="min-w-0 flex-1 space-y-2 text-sm">
              <input defaultValue={p.title} maxLength={120} aria-label="Title" onBlur={(e) => e.target.value !== p.title && change(p, { title: e.target.value })} className="input !min-h-0 !px-2.5 !py-1.5 font-bold lg:!text-sm" />
              <select value={p.category} aria-label={`Category of ${p.title}`} onChange={(e) => change(p, { category: e.target.value, categories: (p.categories ?? []).filter((c) => c !== e.target.value) })} className="select-pill w-full !text-sm">
                {p.category === none && <option value={none}>Uncategorised</option>}
                <CategoryOptions shelves={shelves.data} />
              </select>
              <div className="flex flex-wrap gap-1.5">
                {(p.categories ?? []).map((c) => <button key={c} type="button" onClick={() => change(p, { categories: (p.categories ?? []).filter((x) => x !== c) })} className="rounded-full bg-surface px-2.5 py-1 text-xs hover:line-through" aria-label={`Remove from ${names.get(c)}`}>Also in {names.get(c)?.split(', ').at(-1)}</button>)}
                {(p.categories?.length ?? 0) < 6 && (
                  <select value="" aria-label={`Add ${p.title} to another category`} onChange={(e) => e.target.value !== p.category && change(p, { categories: [...new Set([...(p.categories ?? []), e.target.value])] })} className="rounded-full border border-dashed border-ink/30 bg-white px-2 py-1 text-xs">
                    <option value="">Add category</option><CategoryOptions shelves={shelves.data} skip={p.category} />
                  </select>
                )}
              </div>
              <p className="text-xs text-ink-soft">Print quality at A4: <strong className={p.quality?.level === 'low' ? 'text-error' : 'text-ink'}>{QUALITY[p.quality?.level]}</strong> ({p.quality?.dpi} dpi){(p.vibes?.length ?? 0) > 0 && ` · ${(p.vibes ?? []).map((v) => VIBE[v]).join(', ')}`}</p>
              {p.review.unsure && <p className="flex gap-1.5 text-xs font-medium"><TriangleAlert size={16} className="shrink-0" aria-hidden="true" /> Not sure about the title or the category</p>}
              {p.review.notes.map((n) => <p key={n} className="flex gap-1.5 text-xs"><TriangleAlert size={16} className="shrink-0" aria-hidden="true" /> {n}</p>)}
              <p className="truncate text-xs text-ink-soft" title={plain(p.review.fileName)}>{plain(p.review.fileName)}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
