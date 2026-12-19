import { Check } from 'lucide-react';
import { boundsOf, spotSize } from '../../config/room';
import { plural, rupees } from '../../utils/format';
import { mockupSrc, SpotPicture } from '../room/MockupScene';
import { wallPrices } from './walls';

/**
 * A small picture of a wall: the spots of a drawn layout on a plain wall colour, or the room photo of a mockup.
 * pictures (optional) is { [spot number]: { src, crop } } to show it filled, for the cart.
 */
export function WallThumb({ wall, pictures = {}, className = '' }) {
  if (wall.source === 'mockup' || wall.image) {
    return (
      <span className={`relative block overflow-hidden bg-surface ${className}`} style={{ aspectRatio: `${wall.image.width} / ${wall.image.height}` }}>
        <img src={mockupSrc(wall.image, 600)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        {wall.slots.map((s) => pictures[s.n] && (
          <span key={s.n} className="absolute" style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}><SpotPicture fill={pictures[s.n]} size={s.size} sizes="60px" /></span>
        ))}
      </span>
    );
  }
  const b = boundsOf(wall.slots);
  const pad = Math.max(b.w, b.h * 1.3) * 0.1;
  const view = { x: b.left - pad, y: b.top - pad, w: b.w + pad * 2, h: Math.max(b.h + pad * 2, (b.w + pad * 2) / 1.3) };
  view.y -= (view.h - (b.h + pad * 2)) / 2;
  const pct = (n, of) => `${(n / of) * 100}%`;
  return (
    <span className={`relative block overflow-hidden bg-[#EDE3D0] ${className}`} style={{ aspectRatio: `${view.w} / ${view.h}` }}>
      {wall.slots.map((s) => {
        const { w, h, panels } = spotSize(s.size);
        const box = { left: pct(s.x - w / 2 - view.x, view.w), top: pct(s.y - h / 2 - view.y, view.h), width: pct(w, view.w), height: pct(h, view.h) };
        return (
          <span key={s.n} className="absolute flex gap-[4%]" style={box}>
            {pictures[s.n] ? <span className="relative block h-full w-full bg-white shadow-[0_1px_2px_rgb(0_0_0/.25)]"><SpotPicture fill={pictures[s.n]} size={s.size} sizes="60px" /></span>
              : Array.from({ length: panels }, (_, i) => <span key={i} className="flex-1 border border-ink/70 bg-white/80" />)}
          </span>
        );
      })}
    </span>
  );
}

/** Step 1: one card per wall. Chosen = a thick black edge and a yellow tick in the corner. */
export function LayoutCards({ walls, chosen, onChoose, prices, discount }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" role="radiogroup" aria-label="Pick your wall">
      {walls.map((wall) => {
        const on = wall.key === chosen;
        const { price } = wallPrices(wall, {}, prices, discount);
        return (
          <li key={wall.key}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              data-testid={`layout-${wall.name}`}
              onClick={() => onChoose(wall.key)}
              className={`relative block w-full rounded-xl bg-white p-1.5 text-left transition-[transform,box-shadow] duration-200 active:scale-[.97] ${on ? 'border-[3px] border-ink shadow-hard-sm' : 'border-2 border-ink/15 hover:border-ink'}`}
            >
              {on && <span className="corner-badge animate-pop" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>}
              <WallThumb wall={wall} className="w-full rounded-lg !aspect-[1.3]" />
              <span className="display mt-2 block truncate px-0.5 text-[1.05rem]">{wall.name}</span>
              <span className="flex flex-wrap items-baseline justify-between gap-x-2 px-0.5 pb-0.5 text-xs text-ink-soft"><span className="whitespace-nowrap">{plural(wall.slots.length, 'poster')}</span><span className="whitespace-nowrap font-bold text-ink tabular-nums">{price ? rupees(price) : 'Price soon'}</span></span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
