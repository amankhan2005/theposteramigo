import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadImage } from '../../api/client';
import { formatDateTime, rupees, STATUS_LABEL } from '../../utils/format';
import { checkImageFile } from '../../utils/files';
import { imageUrl } from '../../utils/image';
import { PACK } from '../../utils/polaroid';

export const Title = ({ children, action }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">{children}</h1>{action}</div>
);

const TONES = {
  placed: 'bg-line text-ink', printing: 'bg-brand text-ink', shipped: 'bg-ink text-white',
  delivered: 'bg-white text-ink ring-1 ring-inset ring-ink', cancelled: 'bg-white text-ink-soft line-through ring-1 ring-inset ring-line',
};
export const StatusBadge = ({ status }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[status]}`}>{STATUS_LABEL[status]}</span>;

const paid = (o) => (o.paymentStatus === 'pending' ? (o.paymentMethod === 'cod' ? 'COD, collect' : 'Not paid') : o.paymentStatus === 'paid' ? 'Paid' : o.paymentStatus);

export function OrderRows({ orders }) {
  return (
    <ul className="card divide-y divide-line">
      {orders.map((o) => (
        <li key={o._id}>
          <Link to={`/admin/orders/${o._id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition hover:bg-surface md:grid-cols-[10rem_1fr_7rem_8rem_8rem]">
            <span className="font-semibold">{o.orderNumber}</span>
            <span className="order-3 min-w-0 truncate text-sm text-ink-soft md:order-none">
              {o.shippingAddress.name}, {o.shippingAddress.city} · {formatDateTime(o.createdAt)}
              {o.items.some((i) => i.size === PACK) && <span className="ml-2 font-semibold text-ink">Polaroids</span>}
              {o.items.some((i) => i.isCustom && i.size !== PACK) && <span className="ml-2 font-semibold text-ink">Custom</span>}
            </span>
            <span className="order-2 text-right font-semibold tabular-nums md:order-none">{rupees(o.total)}</span>
            <span className="order-5 hidden text-sm capitalize text-ink-soft md:order-none md:block">{paid(o)}</span>
            <span className="order-4 text-right md:order-none"><StatusBadge status={o.orderStatus} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Upload one or many images and report them to the form as { url, public_id }. */
export function ImageUploader({ images, onChange, max = 8 }) {
  const [busy, setBusy] = useState(0);
  const add = async (files) => {
    const list = [...files].slice(0, max === 1 ? 1 : max - images.length);
    const done = [];
    setBusy(list.length);
    for (const file of list) {
      const problem = checkImageFile(file);
      try {
        if (problem) throw new Error(problem);
        done.push(await uploadImage('/admin/upload', file));
      } catch (err) {
        toast.error(`${file.name}: ${err.message}`);
      }
      setBusy((n) => n - 1);
    }
    if (done.length) onChange(max === 1 ? done : [...images, ...done]);
  };
  const toFront = (i) => onChange([images[i], ...images.filter((_, n) => n !== i)]);
  return (
    <div className="flex flex-wrap gap-3">
      {images.map((img, i) => (
        <div key={img.public_id} className="relative">
          <img src={imageUrl(img.url, 240)} alt={`Image ${i + 1}`} className="h-32 w-28 rounded-lg border border-line bg-surface object-contain" />
          <button type="button" aria-label={`Remove image ${i + 1}`} onClick={() => onChange(images.filter((_, n) => n !== i))} className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white"><X size={16} /></button>
          {max > 1 && (i === 0 ? <span className="mt-1 block text-center text-xs font-semibold">Main</span> : <button type="button" className="mt-1 block w-full text-center text-xs underline" onClick={() => toFront(i)}>Make main</button>)}
        </div>
      ))}
      {(max === 1 || images.length < max) && (
        <label className="flex h-32 w-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-ink/30 text-center text-sm font-medium transition focus-within:border-ink hover:border-ink">
          <ImagePlus size={20} className="text-ink-soft" aria-hidden="true" />
          {busy ? 'Uploading…' : max === 1 && images.length ? 'Replace' : 'Add image'}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} disabled={busy > 0} className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
        </label>
      )}
    </div>
  );
}

export const Check = ({ label, ...props }) => (
  <label className="flex items-center gap-2.5 font-medium"><input type="checkbox" className="h-5 w-5 accent-ink" {...props} /> {label}</label>
);

/** Run a save and show the outcome. Returns the result, or null if it failed. */
export async function attempt(action, success) {
  try {
    const result = await action();
    if (success) toast.success(success);
    return result ?? true;
  } catch (err) {
    toast.error(err.message);
    return null;
  }
}
