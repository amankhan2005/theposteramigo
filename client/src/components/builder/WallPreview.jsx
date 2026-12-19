import { Plus } from 'lucide-react';
import { isSplit } from '../../config/mockup';
import { boundsOf, BORDER_IN, ROOM, SPLIT_GAP_IN, spotSize } from '../../config/room';
import { cropTo } from '../../utils/crop';
import CropPicture from '../CropPicture';
import FadeImage from '../FadeImage';
import MockupScene, { SpotPicture } from '../room/MockupScene';
import RoomWall from '../room/RoomWall';
import { dragSource, useDragState } from './dnd';
import { fillSrc } from './useWallDraft';
import { sizeName, spotRatio, wallTitle } from './walls';

/** What a fill shows: { src, crop }. Photos are cut to the shape of their spot. */
export function fillPicture(fill, size) {
  if (!fill) return null;
  if (fill.type === 'poster') return { src: fill.product.image };
  return { src: fillSrc(fill), crop: cropTo(fill.photo, fill.view, spotRatio(size)) };
}

/** A filled spot on the true-size wall: each sheet with its white border and shadow, like a real print. */
function RoomFill({ picture, size }) {
  const s = spotSize(size);
  return (
    <span className="absolute inset-0 flex" style={{ gap: `${(SPLIT_GAP_IN / s.w) * 100}%` }}>
      {Array.from({ length: s.panels }, (_, i) => (
        <span key={i} className="wall-print relative min-w-0 flex-1 bg-white" style={{ padding: `${(BORDER_IN / s.panel.w) * 100}%` }}>
          <span className="relative block h-full w-full overflow-hidden">
            {picture.crop ? <CropPicture src={picture.src} crop={picture.crop} panel={i} panels={s.panels} /> : (
              <span className="absolute inset-y-0 block" style={{ width: `${s.panels * 100}%`, left: `${-100 * i}%` }}><FadeImage src={picture.src} alt="" sizes="240px" /></span>
            )}
          </span>
        </span>
      ))}
    </span>
  );
}

const shortSize = (size) => (size === 'split' ? '3×A4 split' : size === 'split-a3' ? '3×A3 split' : sizeName(size));

/**
 * One spot. Empty: a dashed outline with its number, a plus and its size. Filled: the poster, which can be dragged
 * onto another spot to swap. Tapping it chooses it. The yellow outline marks the chosen spot and the one under a drag.
 */
function Spot({ slot, fill, style, room, selected, over, shake, uploading, onPick, label }) {
  const picture = fillPicture(fill, slot.size);
  const split = isSplit(slot.size);
  const source = fill ? dragSource({ kind: 'spot', n: slot.n }, picture.crop ? null : picture.src) : {};
  const ring = over ? 'outline outline-[3px] outline-offset-2 outline-brand ring-4 ring-brand/40' : selected ? 'outline outline-[3px] outline-offset-2 outline-brand' : '';
  return (
    <button
      type="button"
      data-drop-spot={slot.n}
      data-testid={`spot-${slot.n}`}
      onClick={() => onPick(slot.n)}
      aria-pressed={selected}
      aria-label={`${label}: spot ${slot.n}, ${shortSize(slot.size)}, ${fill ? (fill.type === 'poster' ? fill.product.title : 'your photo') : 'empty'}`}
      {...source}
      className={`group absolute z-[1] block touch-manipulation transition-[outline-color,box-shadow] duration-150 focus-visible:z-10 ${ring} ${shake ? 'animate-shake' : ''} ${fill ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      style={{ ...style, ...source.style }}
    >
      {picture ? (
        <span key={picture.src} className="absolute inset-0 block animate-drop">
          {room ? <RoomFill picture={picture} size={slot.size} /> : <SpotPicture fill={picture} size={slot.size} sizes="200px" />}
          {uploading && <span className="absolute inset-x-[12%] bottom-[8%] h-1 overflow-hidden rounded-full bg-white/70"><span className="block h-full origin-left bg-ink transition-transform" style={{ transform: `scaleX(${uploading / 100})` }} /></span>}
        </span>
      ) : room ? (
        <span className={`absolute inset-0 flex ${split ? 'gap-[2%]' : ''}`}>
          {Array.from({ length: split ? 3 : 1 }, (_, i) => <span key={i} className="flex-1 rounded-[2px] border-2 border-dashed border-ink/55 bg-white/45 transition-colors group-hover:border-ink group-hover:bg-white/70" />)}
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-[4%] text-ink">
            <Plus className="h-[22%] max-h-8 w-auto min-h-3" strokeWidth={2.5} aria-hidden="true" />
            <span className="whitespace-nowrap rounded-full bg-white/85 px-[.5em] text-[clamp(7px,1.3cqw,13px)] font-bold leading-snug">{shortSize(slot.size)}</span>
          </span>
        </span>
      ) : (
        <span className="absolute inset-0 rounded-[2px] transition-colors group-hover:bg-brand/15" />
      )}
      <span className={`absolute -left-[0.4em] -top-[0.4em] z-10 flex h-[1.6em] min-w-[1.6em] items-center justify-center rounded-full border-[1.5px] border-ink bg-brand px-[.25em] font-bold leading-none text-ink tabular-nums ${room ? 'text-[clamp(8px,1.25cqw,13px)]' : 'text-[clamp(9px,1.4cqw,14px)]'}`} aria-hidden="true">{slot.n}</span>
    </button>
  );
}

/** "0 of 15 filled" */
export const FilledPill = ({ filled, total }) => (
  <p className="absolute left-3 top-3 z-20 rounded-full border-2 border-ink bg-white px-3 py-1 text-sm font-bold tabular-nums shadow-hard-sm" aria-live="polite">
    <span key={filled} className="inline-block animate-pop">{filled}</span> of {total} filled
  </p>
);

/**
 * The wall with its spots. Drawn layouts hang at their real size above the monitor; room photos show their own
 * frames. onPick(n) chooses a spot. shake is the number of a spot that just refused a drop.
 */
export default function WallPreview({ wall, fills, selected, onPick, shake, uploads = {}, aspect = 1.25, className = '' }) {
  const { payload, over } = useDragState();
  const label = wall.name;
  const spot = (slot, style, room) => {
    const fill = fills[slot.n];
    const up = fill?.type === 'photo' && !fill.photo.public_id ? (uploads[fill.photo.id] ?? 1) : null;
    return <Spot key={slot.n} slot={slot} fill={fill} style={style} room={room} selected={selected === slot.n} over={payload && over === slot.n} shake={shake?.n === slot.n ? shake.id : null} uploading={up} onPick={onPick} label={label} />;
  };
  if (wall.source === 'mockup') {
    return <MockupScene mockup={wall} className={`rounded-2xl ${className}`} eager>{(slot, style) => spot(slot, style, false)}</MockupScene>;
  }
  const b = boundsOf(wall.slots);
  const dx = -(b.left + b.right) / 2;
  const dy = -ROOM.aboveMonitorIn - b.bottom;
  return (
    <RoomWall fit={{ w: b.w, h: b.h }} aspect={aspect} className={`rounded-2xl ${className}`} label={`${wallTitle(wall.name)} above a desk, at real size`}>
      {(place) => wall.slots.map((slot) => {
        const { w, h } = spotSize(slot.size);
        return spot(slot, place({ left: slot.x + dx - w / 2, top: slot.y + dy - h / 2, w, h }), true);
      })}
    </RoomWall>
  );
}
