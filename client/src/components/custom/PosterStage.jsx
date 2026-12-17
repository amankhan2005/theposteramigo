import { useEffect, useRef, useState } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { Frame, Maximize, Printer, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { printSize, SIZES } from '../../config/mockup';
import { useResize } from '../../hooks/useResize';
import { MAX_ZOOM } from '../../utils/crop';
import { BASE, EASE } from '../../utils/motion';
import CropPicture from '../CropPicture';
import WallMockup from '../WallMockup';
import { usePhotoPoster } from './usePhotoPoster';

const TABS = [['print', 'Print preview', Printer], ['wall', 'On the wall', Frame], ['close', 'Close-up', Maximize]];
const CORNERS = [['left-0 top-0', 'border-l-[3px] border-t-[3px] cursor-nwse-resize'], ['right-0 top-0', 'border-r-[3px] border-t-[3px] cursor-nesw-resize'], ['bottom-0 left-0', 'border-b-[3px] border-l-[3px] cursor-nesw-resize'], ['bottom-0 right-0', 'border-b-[3px] border-r-[3px] cursor-nwse-resize']];

/** The photo on its paper. Drag to move, pinch or pull a corner to crop. The corners keep the shape of the paper. */
function PrintFrame() {
  const { photo, crop, view, size, landscape, move, zoomBy, busy } = usePhotoPoster();
  const print = printSize({ size, landscape });
  const split = print.panels > 1;
  const paper = { w: print.w * print.panels, h: print.h };
  // Smaller sizes look smaller, but not so small that you cannot see them. "On the wall" is the true scale.
  const share = split ? 88 : (landscape ? 96 : 86) * Math.sqrt(SIZES[size].h / SIZES['13x19'].h);
  const width = split || landscape ? share : (share * paper.w) / paper.h;
  const sheet = useResize(`${size} ${landscape}`);
  const picture = useRef(null);
  const fingers = useRef(new Map());
  const start = useRef(null);
  const [active, setActive] = useState(false);

  const gap = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const begin = (corner) => (e) => {
    if (busy || (e.pointerType === 'mouse' && e.button)) return;
    e.stopPropagation();
    picture.current.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const box = picture.current.getBoundingClientRect();
    const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    start.current = { corner, box, middle, view, x: e.clientX, y: e.clientY, reach: Math.hypot(e.clientX - middle.x, e.clientY - middle.y), gap: fingers.current.size > 1 ? gap() : 0 };
    setActive(true);
  };
  const drag = (e) => {
    const s = start.current;
    if (!s || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.gap && fingers.current.size > 1) move({ zoom: (s.view.zoom * gap()) / s.gap });
    else if (s.corner) move({ zoom: s.view.zoom * (s.reach / Math.max(20, Math.hypot(e.clientX - s.middle.x, e.clientY - s.middle.y))) });
    else if (!s.gap) move({ cx: s.view.cx - ((e.clientX - s.x) / s.box.width) * crop.w, cy: s.view.cy - ((e.clientY - s.y) / s.box.height) * crop.h });
  };
  const end = (e) => {
    fingers.current.delete(e.pointerId);
    if (!fingers.current.size) { start.current = null; setActive(false); }
  };
  const keys = (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) { e.preventDefault(); move({ cx: view.cx + step[0] * crop.w * 0.04, cy: view.cy + step[1] * crop.h * 0.04 }); }
    if (e.key === '+' || e.key === '=') zoomBy(1.15);
    if (e.key === '-') zoomBy(1 / 1.15);
  };
  const percent = (n) => `${n * 100}%`;
  return (
    <div ref={sheet} className="relative select-none" style={{ width: `${width}%` }}>
      {/* What gets cut off, faintly, while you drag */}
      <div className={`pointer-events-none absolute transition-opacity duration-200 ${active ? 'opacity-30' : 'opacity-0'}`} style={{ left: percent(-crop.x / crop.w), top: percent(-crop.y / crop.h), width: percent(1 / crop.w), height: percent(1 / crop.h) }}>
        <CropPicture src={photo.url} crop={{ ...crop, x: 0, y: 0, w: 1, h: 1 }} />
      </div>
      <div className={`relative ${split ? '' : 'bg-white p-[2.4%] shadow-print'}`}>
        <div
          ref={picture}
          role="group"
          tabIndex={0}
          aria-label="Your photo on the poster. Drag it or use the arrow keys to move it, plus and minus to zoom."
          onPointerDown={begin(false)} onPointerMove={drag} onPointerUp={end} onPointerCancel={end} onKeyDown={keys}
          className={`relative flex touch-none ${active ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{ aspectRatio: `${paper.w} / ${paper.h}`, gap: split ? '2%' : 0 }}
        >
          {Array.from({ length: print.panels }, (_, i) => (
            <div key={i} className={`relative flex-1 overflow-hidden ${split ? 'bg-white shadow-print' : ''}`}><CropPicture src={photo.url} crop={crop} panel={i} panels={print.panels} alt={i ? '' : 'Preview of your photo as a poster'} /></div>
          ))}
          {CORNERS.map(([place, look]) => (
            <span key={place} onPointerDown={begin(true)} className={`absolute z-10 flex h-9 w-9 ${place} ${look} border-white drop-shadow-[0_0_2px_rgb(17_17_17/.9)]`} aria-hidden="true" />
          ))}
        </div>
      </div>
    </div>
  );
}

const CloseUp = () => {
  const { photo, crop } = usePhotoPoster();
  const near = { ...crop, x: crop.x + crop.w * 0.3, y: crop.y + crop.h * 0.3, w: crop.w * 0.4, h: crop.h * 0.4 };
  return <CropPicture src={photo.url} crop={near} alt="Your photo, close up" />;
};

const Tool = ({ icon: Icon, label, ...props }) => (
  <button type="button" className="icon-btn pressable disabled:opacity-30" aria-label={label} title={label} {...props}><Icon size={20} aria-hidden="true" /></button>
);

/** The live preview with its tabs and crop tools. tabs limits which views are offered. */
export default function PosterStage({ tabs = ['print', 'wall', 'close'], className = 'aspect-square', dark = false }) {
  const { photo, crop, size, landscape, view, move, zoomBy, rotate, reset } = usePhotoPoster();
  const [tab, setTab] = useState('print');
  const still = useReducedMotion();
  useEffect(() => setTab('print'), [photo.url]);
  const untouched = view.zoom === 1 && view.cx === 0.5 && view.cy === 0.5 && !view.rotate;
  return (
    <div>
      <div data-poster-image className={`relative overflow-hidden rounded-xl bg-surface text-ink ${className}`}>
        <m.div
          key={`${photo.url} ${tab}`}
          initial={still ? false : { opacity: 0, scale: tab === 'print' ? 0.85 : 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: BASE, ease: EASE }}
          className="absolute inset-0 flex items-center justify-center"
        >
          {tab === 'print' && <PrintFrame />}
          {tab === 'wall' && <WallMockup src={photo.url} crop={crop} size={size} landscape={landscape} label alt="Your photo on a wall, shown at its real size" sizes="(min-width: 1024px) 760px, 92vw" className="h-full w-full" />}
          {tab === 'close' && <CloseUp />}
        </m.div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className={`flex rounded-full p-1 ${dark ? 'bg-white/10' : 'bg-surface'}`} role="group" aria-label="Preview">
          {TABS.filter(([id]) => tabs.includes(id)).map(([id, label, Icon]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`pressable flex min-h-[2.5rem] items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors ${tab === id ? 'bg-brand text-ink' : dark ? 'text-mist hover:text-white' : 'text-ink-soft hover:text-ink'}`}>
              <Icon size={16} className="hidden sm:block" aria-hidden="true" /> {tabs.length < 3 && id === 'print' ? 'Print' : label}
            </button>
          ))}
        </div>
        <div className={`flex items-center transition-opacity duration-200 ${tab === 'print' ? '' : 'pointer-events-none invisible opacity-0'}`} role="group" aria-label="Crop tools">
          <Tool icon={ZoomOut} label="Zoom out" disabled={view.zoom <= 1} onClick={() => zoomBy(1 / 1.2)} />
          <input type="range" min="1" max={MAX_ZOOM} step="0.01" value={view.zoom} onChange={(e) => move({ zoom: Number(e.target.value) })} aria-label="Zoom" className="range w-20 sm:w-28" />
          <Tool icon={ZoomIn} label="Zoom in" disabled={view.zoom >= MAX_ZOOM} onClick={() => zoomBy(1.2)} />
          <Tool icon={RotateCw} label="Turn the photo" onClick={rotate} />
          <Tool icon={RotateCcw} label="Reset" disabled={untouched} onClick={reset} />
        </div>
      </div>
    </div>
  );
}
