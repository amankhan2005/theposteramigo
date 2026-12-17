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
  useEffect(() => { if (data) setList(data.sections); }, [data]);
  const save = async (next) => {
    setList(next);
    const res = await attempt(() => api.put('/admin/home-layout', { sections: next.map(({ key, visible }) => ({ key, visible })) }), 'Home page saved');
    if (!res) reload();
  };
  const { dragged, move, row } = useDragOrder(list || [], setList, save, (s) => s.key);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!list) return <Spinner />;
  return (
    <>
      <Title action={<a href="/" target="_blank" rel="noreferrer" className="btn-outline btn-sm">See the home page <ExternalLink size={16} aria-hidden="true" /></a>}>Home layout</Title>
      <p className="mb-4 max-w-2xl text-ink-soft">Drag to change the order, or use the arrows. The eye shows or hides a section. Changes are live at once.</p>
      <ul className="card max-w-2xl divide-y divide-line overflow-hidden">
        {list.map((s, i) => (
          <li key={s.key} {...row(s, i)} className={`flex items-center gap-3 bg-white px-3 py-2.5 ${dragged === s.key ? 'opacity-40' : ''}`}>
            <GripVertical size={20} className="hidden cursor-grab text-ink-soft lg:block" aria-hidden="true" />
            <Arrows name={s.name} first={i === 0} last={i === list.length - 1} onMove={(way) => save(move(i, i + way))} />
            <span className={`min-w-0 flex-1 leading-tight ${s.visible ? '' : 'text-ink-soft'}`}>
              <span className="block font-semibold">{s.name}</span>
              {(s.note || !s.visible) && <span className="text-sm text-ink-soft">{[!s.visible && 'Hidden', s.note].filter(Boolean).join(' · ')}</span>}
            </span>
            <button type="button" className="icon-btn" aria-pressed={s.visible} aria-label={`${s.visible ? 'Hide' : 'Show'} ${s.name}`} onClick={() => save(list.map((x) => (x.key === s.key ? { ...x, visible: !x.visible } : x)))}>{s.visible ? <Eye size={20} /> : <EyeOff size={20} className="text-ink-soft" />}</button>
          </li>
        ))}
      </ul>
    </>
  );
}
