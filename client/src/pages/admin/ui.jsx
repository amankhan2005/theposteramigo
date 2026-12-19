import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadImage } from '../../api/client';
import { formatDateTime, rupees } from '../../utils/format';
import { checkImageFile } from '../../utils/files';
import { imageUrl } from '../../utils/image';
import { PACK } from '../../utils/polaroid';
import { ADMIN } from '../../utils/adminHost';

export const Title = ({ children, action }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">{children}</h1>{action}</div>
);

/** Admin names of order statuses, in the order an order moves through them. */
export const STATUS = { new: 'New', confirmed: 'Confirmed', printing: 'Printing', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };
/** The usual way through. Out for delivery is optional, so the next step after Shipped is Delivered. */
export const FLOW = ['new', 'confirmed', 'printing', 'packed', 'shipped', 'delivered'];
export const nextStatus = (status) => (status === 'out_for_delivery' ? 'delivered' : FLOW[FLOW.indexOf(status) + 1]);
/** The email each status sends (when its switch in Settings > Emails is on). */
export const STATUS_EMAIL = { confirmed: 'confirmed', printing: 'printing', packed: 'packed', shipped: 'shipped', out_for_delivery: 'out_for_delivery', delivered: 'delivered' };
/** Courier names from Settings > Couriers (older settings kept plain names). */
export const courierNames = (couriers = []) => couriers.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean);
/** "Mark packed", the words on the Next step button. */
export const markAs = (status) => `Mark ${STATUS[status]?.toLowerCase()}`;
export const PAYMENT = { unpaid: 'Unpaid', partial: 'Partly paid', paid: 'Paid', refunded: 'Refunded' };
/** Every email the log can show, including the automatic ones that cannot be sent by hand. */
export const EMAIL_NAMES = {
  confirmed: 'Order confirmed', invoice: 'Invoice', printing: 'Printing', packed: 'Packed', shipped: 'Shipped', tracking: 'Tracking details', out_for_delivery: 'Out for delivery', delivered: 'Delivered',
  review_request: 'Review request', review_reminder: 'Review reminder', review_thanks: 'Review: thank-you code', admin_new_review: 'New review alert (to you)', cancelled: 'Cancelled', payment: 'Payment received', refunded: 'Refunded', custom: 'Custom message',
  admin_new_order: 'New order alert (to you)', admin_cancelled: 'Cancelled order alert (to you)', admin_new_request: 'New request alert (to you)', admin_new_creator: 'New creator alert (to you)',
  creator_received: 'Creator: application received', creator_approved: 'Creator: approved', creator_rejected: 'Creator: not this time',
};
export const METHODS = { upi: 'UPI', cash: 'Cash', bank: 'Bank transfer', razorpay: 'Razorpay', cod: 'Cash on Delivery', other: 'Other' };

const TONES = {
  new: 'bg-brand text-ink', confirmed: 'bg-line text-ink', printing: 'bg-line text-ink', packed: 'bg-ink/10 text-ink ring-1 ring-inset ring-ink/30',
  shipped: 'bg-ink text-white', out_for_delivery: 'bg-ink text-brand', delivered: 'bg-white text-ink ring-1 ring-inset ring-ink', cancelled: 'bg-white text-ink-soft line-through ring-1 ring-inset ring-line', returned: 'bg-white text-ink-soft ring-1 ring-inset ring-line',
};
export const StatusBadge = ({ status }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[status] || ''}`}>{STATUS[status] || status}</span>;
const PAY_TONES = { unpaid: 'text-error ring-error/50', partial: 'text-ink ring-ink/40', paid: 'text-ink-soft ring-line', refunded: 'text-ink-soft ring-line line-through' };
export const PaymentBadge = ({ status }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${PAY_TONES[status] || ''}`}>{PAYMENT[status] || status}</span>;

/** A row per order: number, who, when, total, what is still owed, payment and status. select: optional checkboxes. */
export function OrderRows({ orders, selected, onSelect }) {
  return (
    <ul className="card divide-y divide-line">
      {orders.map((o) => (
        <li key={o._id} className="flex items-stretch">
          {selected && (
            <label className="flex shrink-0 cursor-pointer items-center pl-3 sm:pl-4">
              <input type="checkbox" className="h-5 w-5 accent-ink" checked={selected.has(o._id)} onChange={() => onSelect(o._id)} aria-label={`Choose ${o.orderNumber}`} />
            </label>
          )}
          <Link to={`${ADMIN}/orders/${o._id}`} className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-3 py-3 transition hover:bg-surface sm:px-4 md:grid-cols-[9.5rem_1fr_6.5rem_6.5rem_6.5rem]">
            <span className="font-semibold">{o.orderNumber}</span>
            <span className="order-3 min-w-0 truncate text-sm text-ink-soft md:order-none">
              {o.shippingAddress?.name}, {o.shippingAddress?.city} · {formatDateTime(o.createdAt)} · {o.source}{o.instagramHandle ? ` @${o.instagramHandle}` : ''}
              {o.items?.some((i) => i.size === PACK) && <span className="ml-2 font-semibold text-ink">Polaroids</span>}
              {o.items?.some((i) => i.isCustom && i.size !== PACK) && <span className="ml-2 font-semibold text-ink">Photo</span>}
            </span>
            <span className="order-2 text-right tabular-nums md:order-none"><span className="font-semibold">{rupees(o.total)}</span>{o.due > 0 && o.paymentStatus !== 'refunded' && <span className="block text-xs text-error">{rupees(o.due)} due</span>}</span>
            <span className="order-5 md:order-none md:text-right"><PaymentBadge status={o.paymentStatus} /></span>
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
