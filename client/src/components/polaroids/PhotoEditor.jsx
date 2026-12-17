import { ChevronLeft, ChevronRight, ImagePlus, RotateCcw, RotateCw, Trash2, TriangleAlert, ZoomIn } from 'lucide-react';
import { useCropGestures } from '../../hooks/useCropGestures';
import { useFileDrop } from '../../hooks/useFileDrop';
import { cropTo, MAX_ZOOM, START_VIEW } from '../../utils/crop';
import { cleanCaption, FILTERS, filterStyle } from '../../utils/polaroid';
import CropPicture from '../CropPicture';
import Modal from '../Modal';
import Polaroid from './Polaroid';

/** Edit one polaroid: place the photo, turn it, choose a filter and write on it. Every change is kept at once. */
export default function PhotoEditor({ photo, n, total, format, rules, low, accept, actions, onStep, onClose }) {
  const { view, filter, caption } = photo;
  const crop = cropTo(photo, view, format.ratio);
  const move = (changes) => actions.moveView(photo.id, changes);
  const { active, props } = useCropGestures({ view, crop, move });
  const { browse, field } = useFileDrop(([file]) => actions.replace(photo.id, file), { accept });
  const changed = JSON.stringify(view) !== JSON.stringify(START_VIEW);
  const tool = 'btn-outline btn-sm';
  return (
    <Modal
      place="wide" title={`Photo ${n} of ${total}`} onClose={onClose}
      footer={(
        <div className="flex items-center gap-2">
          <button type="button" className="icon-btn border border-ink/25 disabled:opacity-30" disabled={n === 1} onClick={() => onStep(-1)} aria-label="Previous photo"><ChevronLeft size={20} /></button>
          <button type="button" className="icon-btn border border-ink/25 disabled:opacity-30" disabled={n === total} onClick={() => onStep(1)} aria-label="Next photo"><ChevronRight size={20} /></button>
          <button type="button" className="btn-primary ml-auto min-w-[8rem]" onClick={onClose}>Done</button>
        </div>
      )}
    >
      {field}
      <div className="grid items-center gap-6 md:grid-cols-[1fr_1fr] md:gap-10">
        <div className="flex justify-center rounded-xl bg-surface p-5 sm:p-8">
          <Polaroid format={format} caption={caption} className="max-w-[15rem] sm:max-w-[20rem] lg:max-w-[23rem]">
            {/* The photo moves under the frame. What you see is what we print */}
            <div {...props} aria-label="Your photo. Drag it or use the arrow keys to move it, plus and minus to zoom." className={`absolute inset-0 select-none touch-none ${active ? 'cursor-grabbing' : 'cursor-grab'}`} style={{ filter: filterStyle(filter) }}>
              <CropPicture src={photo.url} crop={crop} alt={`Photo ${n}`} />
            </div>
          </Polaroid>
        </div>
        <div className="space-y-5">
          {rules.captions && (
            <div>
              <div className="flex items-baseline justify-between"><label htmlFor="caption" className="label">Caption (optional)</label><span className="text-sm tabular-nums text-ink-soft">{[...caption].length}/{rules.captionMax}</span></div>
              <input id="caption" className="input" value={caption} autoComplete="off" placeholder="Goa, March 2026" onChange={(e) => actions.setCaption(photo.id, cleanCaption(e.target.value, rules.captionMax))} />
            </div>
          )}
          <fieldset>
            <legend className="label">Filter</legend>
            <div className="grid grid-cols-3 gap-2.5">
              {FILTERS.map(([key, name, css]) => (
                <label key={key} className={`focus-ring-within pressable cursor-pointer overflow-hidden rounded-xl border text-center text-xs font-medium sm:text-sm ${filter === key ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/50'}`}>
                  <input type="radio" name="filter" value={key} checked={filter === key} onChange={() => actions.setFilter(photo.id, key)} className="sr-only" />
                  <span className="relative block aspect-[4/3] overflow-hidden bg-line" style={{ filter: css }} aria-hidden="true"><img src={photo.url} alt="" className="h-full w-full object-cover" /></span>
                  <span className="block py-1.5">{name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="zoom">Zoom</label>
            <div className="flex items-center gap-3"><ZoomIn size={20} className="shrink-0 text-ink-soft" aria-hidden="true" /><input id="zoom" type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} onChange={(e) => move({ zoom: Number(e.target.value) })} className="range w-full" /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={tool} onClick={() => move({ rotate: (view.rotate + 90) % 360, cx: 0.5, cy: 0.5 })}><RotateCw size={16} aria-hidden="true" /> Rotate</button>
            <button type="button" className={tool} disabled={!changed} onClick={() => move(START_VIEW)}><RotateCcw size={16} aria-hidden="true" /> Reset</button>
            <button type="button" className={tool} onClick={browse}><ImagePlus size={16} aria-hidden="true" /> Replace</button>
            <button type="button" className={`${tool} !border-transparent !text-error hover:!bg-error hover:!text-white`} onClick={() => { onClose(); actions.remove(photo.id); }}><Trash2 size={16} aria-hidden="true" /> Remove</button>
          </div>
          {low && <p className="flex gap-2.5 rounded-xl bg-brand/25 p-3.5 text-sm" role="status"><TriangleAlert size={20} className="shrink-0" aria-hidden="true" /> This part of the photo is small, so it can print soft. Zoom out, or use the original instead of a screenshot or a WhatsApp copy.</p>}
        </div>
      </div>
    </Modal>
  );
}
