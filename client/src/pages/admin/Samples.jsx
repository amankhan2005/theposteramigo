import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, ImagePlus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { uploadImage } from '../../api/client';
import { SamplePolaroid } from '../../components/polaroids/Polaroid';
import { ErrorState, Spinner } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useDragOrder } from '../../hooks/useDragOrder';
import { useFetch } from '../../hooks/useFetch';
import { checkImageFile, IMAGE_TYPES } from '../../utils/files';
import { attempt, Check, Title } from './ui';

/** Pictures that show what our polaroids look like. Nobody can order them. */
export default function Samples() {
  const { settings, settingsReady } = useStore();
  const { data, error, reload } = useFetch('/admin/polaroid-samples');
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(0);
  useEffect(() => { if (data) setList(data.samples); }, [data]);
  const saveOrder = async (next) => { await attempt(() => api.put('/admin/polaroid-samples/order', { ids: next.map((s) => s._id) }), 'Order saved'); reload(); };
  const { dragged, move, row } = useDragOrder(list, setList, saveOrder);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data || !settingsReady) return <Spinner />;

  const add = async (files) => {
    setBusy(files.length);
    for (const file of files) {
      try {
        const problem = checkImageFile(file);
        if (problem) throw new Error(problem);
        await uploadImage('/admin/polaroid-samples', file);
      } catch (err) {
        toast.error(`${file.name}: ${err.message}`);
      }
      setBusy((n) => n - 1);
    }
    reload();
  };
  const change = async (s, changes) => {
    setList((l) => l.map((x) => (x._id === s._id ? { ...x, ...changes } : x)));
    if (!(await attempt(() => api.patch(`/admin/polaroid-samples/${s._id}`, changes), 'Sample saved'))) reload();
  };
  const remove = async (s) => {
    if (window.confirm('Remove this sample for good?') && (await attempt(() => api.delete(`/admin/polaroid-samples/${s._id}`), 'Sample removed'))) reload();
  };
  return (
    <>
      <Title action={(
        <label className={`btn-primary cursor-pointer focus-within:ring-2 focus-within:ring-ink ${busy ? 'opacity-60' : ''}`}>
          <ImagePlus size={16} aria-hidden="true" /> {busy ? `Uploading, ${busy} left` : 'Add samples'}
          <input type="file" multiple accept={IMAGE_TYPES.join(',')} disabled={busy > 0} className="sr-only" onChange={(e) => { add([...e.target.files]); e.target.value = ''; }} />
        </label>
      )}
      >Polaroid samples</Title>
      <p className="mb-5 max-w-3xl text-ink-soft">Examples for the home page and the polaroids page, always shown with a “Sample” label. They cannot be ordered. The first 8 are used, and the shop shows placeholders while there are fewer than 4. Only use photos you are allowed to show.</p>
      {!list.length && <p className="card max-w-3xl p-5 text-ink-soft">No samples yet. Add some here, or put them in the folder posters/polaroids and run “npm run import-polaroids” in the server folder.</p>}
      <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((s, i) => (
          <li key={s._id} {...row(s, i)} className={`cursor-grab ${dragged === s._id ? 'opacity-40' : ''}`}>
            <div className={s.isHidden ? 'opacity-35' : ''}><SamplePolaroid sample={s} format={settings.polaroids} sizes="220px" /></div>
            <input defaultValue={s.alt} maxLength={120} placeholder="What is in the picture?" aria-label="Description for screen readers" className="input mt-3 !min-h-[2.25rem] !py-1.5 !text-sm" onBlur={(e) => e.target.value.trim() !== s.alt && change(s, { alt: e.target.value.trim() })} />
            <div className="mt-2 text-sm"><Check label="Has its own white frame" checked={s.framed} onChange={(e) => change(s, { framed: e.target.checked })} /></div>
            <div className="mt-1 flex justify-between max-sm:[&_.icon-btn]:w-9">
              <span className="flex">
                <button type="button" className="icon-btn disabled:opacity-25" disabled={!i} onClick={() => saveOrder(move(i, i - 1))} aria-label="Move earlier"><ArrowLeft size={16} /></button>
                <button type="button" className="icon-btn disabled:opacity-25" disabled={i === list.length - 1} onClick={() => saveOrder(move(i, i + 1))} aria-label="Move later"><ArrowRight size={16} /></button>
              </span>
              <span className="flex">
                <button type="button" className="icon-btn" aria-pressed={!s.isHidden} onClick={() => change(s, { isHidden: !s.isHidden })} aria-label={s.isHidden ? 'Show in the shop' : 'Hide from the shop'}>{s.isHidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                <button type="button" className="icon-btn text-error" onClick={() => remove(s)} aria-label="Remove sample"><Trash2 size={16} /></button>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
