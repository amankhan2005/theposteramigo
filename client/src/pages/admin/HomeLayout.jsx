import { useEffect, useState } from 'react';
import { ExternalLink, Eye, EyeOff, GripVertical } from 'lucide-react';
import api from '../../api/client';
import { ErrorState, Spinner } from '../../components/States';
import { useDragOrder } from '../../hooks/useDragOrder';
import { useFetch } from '../../hooks/useFetch';
import { Arrows } from './shelves';
import { attempt, Title } from './ui';

export default function HomeLayout() {
  const { data, error, reload } = useFetch('/admin/home-layout');
  const [list, setList] = useState(null);
  const [rows, setRows] = useState(null);
  useEffect(() => { if (data) { setList(data.sections); setRows(data.rows); } }, [data]);
  const save = async (next) => {
    setList(next);
    const res = await attempt(() => api.put('/admin/home-layout', { sections: next.map(({ key, visible }) => ({ key, visible })) }), 'Home page saved');
    if (!res) reload();
  };
  const saveRows = async (next) => {
    setRows(next);
    const res = await attempt(() => api.put('/admin/home-layout/rows', { rows: next.map(({ kind, id, visible }) => ({ kind, id, visible })) }), 'Rows saved');
    if (res) setRows(res.rows);
    else reload();
  };
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!list || !rows) return <Spinner />;
  return (
    <>
      <Title action={<a href="/" target="_blank" rel="noreferrer" className="btn-outline btn-sm">See the home page <ExternalLink size={16} aria-hidden="true" /></a>}>Home layout</Title>
      <p className="mb-4 max-w-2xl text-ink-soft">Drag to change the order, or use the arrows. The eye shows or hides a section. Changes are live at once.</p>
      <OrderList items={list} setItems={setList} onSave={save} idOf={(s) => s.key} describe={(s) => [!s.visible && 'Hidden', s.note]} />

      <h2 className="mt-10 text-xl">Category rows</h2>
      <p className="mb-4 mt-1 max-w-2xl text-ink-soft">Each shown collection or category gets its own row of posters, with “View all”, in this order. A row without posters in the shop is left out by itself.</p>
      <OrderList items={rows} setItems={setRows} onSave={saveRows} idOf={(r) => `${r.kind}:${r.id}`} describe={(r) => [r.note, `${r.live} in the shop`, r.visible && !r.live && 'Not shown until it has posters']} />
    </>
  );
}

/** A list to put in order, with an eye to show or hide each item. */
function OrderList({ items, setItems, onSave, idOf, describe }) {
  const { dragged, move, row } = useDragOrder(items, setItems, onSave, idOf);
  return (
    <ul className="card max-w-2xl divide-y divide-line overflow-hidden">
      {items.map((s, i) => (
        <li key={idOf(s)} {...row(s, i)} className={`flex items-center gap-3 bg-white px-3 py-2.5 ${dragged === idOf(s) ? 'opacity-40' : ''}`}>
          <GripVertical size={20} className="hidden cursor-grab text-ink-soft lg:block" aria-hidden="true" />
          <Arrows name={s.name} first={i === 0} last={i === items.length - 1} onMove={(way) => onSave(move(i, i + way))} />
          <span className={`min-w-0 flex-1 leading-tight ${s.visible ? '' : 'text-ink-soft'}`}>
            <span className="block font-semibold">{s.name}</span>
            {describe(s).filter(Boolean).length > 0 && <span className="text-sm text-ink-soft">{describe(s).filter(Boolean).join(' · ')}</span>}
          </span>
          <button type="button" className="icon-btn" aria-pressed={s.visible} aria-label={`${s.visible ? 'Hide' : 'Show'} ${s.name}`} onClick={() => onSave(items.map((x) => (idOf(x) === idOf(s) ? { ...x, visible: !x.visible } : x)))}>{s.visible ? <Eye size={20} /> : <EyeOff size={20} className="text-ink-soft" />}</button>
        </li>
      ))}
    </ul>
  );
}
