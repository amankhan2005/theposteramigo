import { GripVertical, LoaderCircle, Pencil, RotateCw, TriangleAlert, X } from 'lucide-react';
import { cropTo, turned } from '../../utils/crop';
import QtyStepper from '../QtyStepper';
import Polaroid from './Polaroid';

// Small to look at, but easy to hit: the invisible edge around it counts too
const CORNER = "absolute z-10 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white ring-2 ring-white transition hover:bg-ink-soft before:absolute before:-inset-2 before:content-['']";

/** How sharp a photo prints on a polaroid, in dots per inch. Below 150 it starts to look soft. */
export const dpiOf = (photo, format, photoWidthIn) => Math.round((cropTo(photo, photo.view, format.ratio).w * turned(photo, photo.view.rotate).w) / photoWidthIn);

/** One photo of the pack, as it will be printed. Press it to edit, drag the handle to move it. */
export default function PhotoCard({ photo, n, format, low, room, dragged, handle, onEdit, onRemove, onRetry, onCopies }) {
  const { status, progress, copies, caption } = photo;
  const busy = status === 'opening' || status === 'uploading';
  return (
    <li data-photo={photo.id} className={`relative transition-[opacity,scale] duration-200 ${dragged ? 'z-10 scale-95 opacity-60' : ''}`}>
      <button type="button" onClick={onEdit} disabled={!photo.url} aria-label={`Edit photo ${n}${caption ? `, ${caption}` : ''}`} className="group block w-full">
        <Polaroid format={format} src={photo.url} crop={photo.url && cropTo(photo, photo.view, format.ratio)} filter={photo.filter} caption={caption} developing={status !== 'ready'}>
          {status === 'opening' && <span className="absolute inset-0 flex items-center justify-center text-ink-soft"><LoaderCircle size={24} className="animate-spin" aria-hidden="true" /></span>}
          {status === 'ready' && <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true"><span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-ink shadow-card"><Pencil size={16} /> Edit</span></span>}
          {low && status === 'ready' && <span className="badge absolute bottom-1.5 left-1.5 !flex items-center gap-1 !px-1.5 !text-xs"><TriangleAlert size={16} aria-hidden="true" /> Low quality</span>}
        </Polaroid>
      </button>
      {busy && (
        <span className="absolute inset-x-[10%] bottom-[24%] h-1.5 overflow-hidden rounded-full bg-white/80" role="progressbar" aria-label={`Uploading photo ${n}`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <span className="block h-full w-full origin-left rounded-full bg-brand transition-transform duration-200" style={{ transform: `scaleX(${Math.max(4, progress) / 100})` }} />
        </span>
      )}
      {status === 'failed' && (
        <div className="absolute inset-[6%] bottom-[20%] z-[1] flex flex-col items-center justify-center gap-2 bg-white/95 p-2 text-center text-xs leading-snug text-error" role="alert">
          {photo.error}
          {!photo.unreadable && <button type="button" onClick={onRetry} className="btn-dark btn-sm !gap-1.5 !px-3"><RotateCw size={16} aria-hidden="true" /> Try again</button>}
        </div>
      )}
      <button type="button" {...handle} className={`${CORNER} -left-2 -top-2 touch-none ${dragged ? 'cursor-grabbing' : 'cursor-grab'}`} aria-label={`Move photo ${n}. Drag it, or use the arrow keys`}><GripVertical size={16} /></button>
      <button type="button" onClick={onRemove} className={`${CORNER} -right-2 -top-2`} aria-label={`Remove photo ${n}`}><X size={16} /></button>
      <div className="mt-2.5 text-center"><QtyStepper small value={copies} max={copies + room} onChange={onCopies} label={`Copies of photo ${n}`} /></div>
    </li>
  );
}
