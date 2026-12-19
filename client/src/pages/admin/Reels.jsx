import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminPath } from '../../utils/adminHost';
import { ArrowDown, ArrowUp, Search, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { imageUrl } from '../../utils/image';
import { attempt, Check, Title } from './ui';

const MAX_BYTES = 100 * 1024 * 1024;
const TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];

/** Sends one video, with progress from 0 to 100. Straight to Cloudinary when it is set up, so big files never pass through our server. */
async function sendVideo(file, onProgress) {
  const sign = await api.post('/admin/reels/sign');
  if (sign.local) {
    const form = new FormData();
    form.append('file', file);
    return api.post('/admin/reels/file', form, { timeout: 600000, onUploadProgress: (e) => e.total && onProgress(Math.round((e.loaded / e.total) * 100)) });
  }
  const form = new FormData();
  Object.entries(sign.fields).forEach(([k, v]) => form.append(k, v));
  form.append('file', file);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', sign.url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const body = JSON.parse(xhr.responseText || '{}');
      if (xhr.status >= 200 && xhr.status < 300) resolve({ public_id: body.public_id, url: body.secure_url, duration: body.duration, width: body.width, height: body.height, bytes: body.bytes });
      else reject(new Error(body.error?.message || 'The upload failed'));
    };
    xhr.onerror = () => reject(new Error('The upload failed. Check the connection and try again'));
    xhr.send(form);
  });
}

/** Search posters by name or code and link them, so the reel can show "Shop this poster". */
function ProductPicker({ value, onChange }) {
  const [q, setQ] = useState('');
  const { data } = useFetch(q.trim().length > 1 ? `/products?search=${encodeURIComponent(q.trim())}&limit=6` : null);
  return (
    <div>
      <span className="label">Posters in the video</span>
      <ul className="mb-2 flex flex-wrap gap-2">
        {value.map((p) => (
          <li key={p._id} className="chip gap-1.5 !pr-2">{p.title}<button type="button" onClick={() => onChange(value.filter((x) => x._id !== p._id))} aria-label={`Remove ${p.title}`}><X size={14} /></button></li>
        ))}
      </ul>
      {value.length < 6 && (
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a poster" aria-label="Search a poster to link" />
          {data?.products?.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 rounded-xl border border-line bg-white p-1">
              {data.products.filter((p) => !value.some((x) => x._id === p._id)).map((p) => (
                <li key={p._id}><button type="button" className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left text-sm hover:bg-brand" onClick={() => { onChange([...value, { _id: p._id, title: p.title }]); setQ(''); }}>
                  <img src={imageUrl(p.images[0]?.url, 80)} alt="" className="h-9 w-7 rounded object-cover" />{p.title} <span className="text-xs text-ink-soft">{p.code}</span>
                </button></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** The details of one reel. New ones start hidden: they show once permission is ticked and Show is on. */
function ReelForm({ reel, onSave, onCancel }) {
  const [form, setForm] = useState({
    firstName: reel.firstName || '', city: reel.city || '', instagram: reel.instagram || '',
    products: (reel.products || []).map((p) => ({ _id: p._id, title: p.title })), permission: Boolean(reel.permission), isActive: Boolean(reel.isActive),
  });
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const save = (e) => {
    e.preventDefault();
    if (form.isActive && !form.permission) return toast.error('Tick the permission box before you show this reel');
    onSave({ ...form, products: (form.products ?? []).map((p) => p._id) });
  };
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-3">
      <label className="block"><span className="label">First name</span><input className="input" value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} maxLength={40} /></label>
      <label className="block"><span className="label">City</span><input className="input" value={form.city} onChange={(e) => set({ city: e.target.value })} maxLength={40} /></label>
      <label className="block"><span className="label">Instagram (optional)</span><input className="input" value={form.instagram} onChange={(e) => set({ instagram: e.target.value })} maxLength={40} placeholder="@handle" /></label>
      <div className="sm:col-span-3"><ProductPicker value={form.products} onChange={(products) => set({ products })} /></div>
      <div className="space-y-2 sm:col-span-3">
        <Check label="The customer agreed that we may show this video on the website (required)" checked={form.permission} onChange={(e) => set({ permission: e.target.checked, ...(!e.target.checked && { isActive: false }) })} />
        <Check label="Show on the home page" checked={form.isActive} disabled={!form.permission} onChange={(e) => set({ isActive: e.target.checked })} />
      </div>
      <div className="flex gap-2 sm:col-span-3"><button className="btn-dark btn-sm">Save</button>{onCancel && <button type="button" className="btn-outline btn-sm" onClick={onCancel}>Cancel</button>}</div>
    </form>
  );
}

/** Admin > Reviews > Video reels: short customer videos for the "Fan walls" row on the home page. */
export default function Reels() {
  const { data, error, reload } = useFetch('/admin/reels');
  const [uploads, setUploads] = useState([]); // { id, name, progress, problem }
  const [editing, setEditing] = useState(null);
  const run = async (action, message) => (await attempt(action, message)) && reload();

  const add = async (files) => {
    for (const file of files) {
      const id = crypto.randomUUID();
      const problem = !TYPES.includes(file.type) ? 'Please choose an MP4, MOV or WebM video' : file.size > MAX_BYTES ? 'Videos can be up to 100 MB' : null;
      setUploads((u) => [...u, { id, name: file.name, progress: 0, problem }]);
      if (problem) continue;
      try {
        const video = await sendVideo(file, (progress) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress } : x))));
        await api.post('/admin/reels', { video, permission: false, isActive: false });
        setUploads((u) => u.filter((x) => x.id !== id));
        reload();
      } catch (err) {
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, problem: err.message } : x)));
      }
    }
  };
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const move = (i, way) => {
    const ids = data.reels.map((r) => r._id);
    [ids[i], ids[i + way]] = [ids[i + way], ids[i]];
    run(() => api.put('/admin/reels/order', { ids }));
  };
  return (
    <>
      <Title action={<label className="btn-dark cursor-pointer"><Upload size={16} aria-hidden="true" /> Upload videos<input type="file" accept="video/mp4,video/quicktime,video/webm" multiple className="sr-only" onChange={(e) => { add([...e.target.files]); e.target.value = ''; }} /></label>}>Video reels</Title>
      <p className="mb-3 text-sm"><Link to={adminPath('reviews')} className="underline">Reviews</Link> › Video reels</p>
      <p className="mb-2 max-w-2xl text-ink-soft">Short videos of customers' walls for the "Fan walls" row on the home page. They play muted and are cut to 15 seconds. Up to 100 MB each.</p>
      <p className="mb-6 text-sm font-medium">{data.shown} of {data.reels.length} showing. {data.shown < data.needed ? `The row appears on the home page once ${data.needed} reels are showing.` : 'The row is on the home page.'}</p>

      {uploads.length > 0 && (
        <ul className="mb-6 space-y-2">
          {uploads.map((u) => (
            <li key={u.id} className="card p-3 text-sm">
              <div className="flex justify-between gap-3"><span className="truncate font-medium">{u.name}</span>{u.problem ? <button type="button" className="text-ink-soft underline" onClick={() => setUploads((x) => x.filter((y) => y.id !== u.id))}>Dismiss</button> : <span className="tabular-nums">{u.progress}%</span>}</div>
              {u.problem ? <p className="mt-1 text-error">{u.problem}</p> : <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10"><div className="h-full origin-left bg-brand transition-transform" style={{ transform: `scaleX(${u.progress / 100})` }} /></div>}
            </li>
          ))}
        </ul>
      )}

      {!data.reels.length && !uploads.length && <p className="card p-5 text-ink-soft">No reels yet. Upload a few videos of customers' walls (with their permission).</p>}
      <ul className="space-y-4">
        {data.reels.map((r, i) => (
          <li key={r._id} className="card flex flex-col gap-4 p-4 sm:flex-row">
            <video src={r.links.small?.mp4 || r.links.mp4} poster={r.links.poster || undefined} muted playsInline controls preload="metadata" className="aspect-[9/16] w-32 shrink-0 rounded-lg bg-ink object-cover" />
            <div className="min-w-0 flex-1">
              {editing === r._id ? (
                <ReelForm reel={r} onCancel={() => setEditing(null)} onSave={async (body) => { if (await attempt(() => api.put(`/admin/reels/${r._id}`, { ...body, video: { public_id: r.video.public_id } }), 'Reel saved')) { setEditing(null); reload(); } }} />
              ) : (
                <>
                  <p className="font-bold">{r.firstName || 'No name yet'}{r.city && `, ${r.city}`}</p>
                  <p className="text-sm text-ink-soft">{r.products?.map((p) => p.title).join(', ') || 'No posters linked'}</p>
                  <p className="mt-1 text-sm">{r.isActive ? <span className="font-semibold text-success">Showing</span> : 'Hidden'} · {r.permission ? 'Permission given' : <span className="font-semibold text-error">No permission yet</span>}{r.video.duration ? ` · ${Math.round(r.video.duration)} s` : ''}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="btn-outline btn-sm" onClick={() => setEditing(r._id)}>Edit details</button>
                    <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={16} /></button>
                    <button className="icon-btn" disabled={i === data.reels.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={16} /></button>
                    <button className="btn-outline btn-sm !text-error" onClick={() => window.confirm('Delete this reel? The video is removed from Cloudinary too.') && run(() => api.delete(`/admin/reels/${r._id}`), 'Reel deleted')}>Delete</button>
                  </div>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
