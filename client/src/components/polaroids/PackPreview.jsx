import { useState } from 'react';
import wall from '../../assets/mockups/wall-desk-768.webp';
import { cropTo } from '../../utils/crop';
import Modal from '../Modal';
import Polaroid from './Polaroid';

const SAG = 3; // how deep the string hangs, % of the width
const TILTS = [-2.5, 1.5, -1, 2.5, -1.8, 1, 2, -1.4];

/** Pictures on strings with clips, on the wall of the true-size desk photo (its top part is bare wall). */
function OnTheWall({ prints, card }) {
  const [across] = useState(() => (window.matchMedia('(min-width: 640px)').matches ? 8 : 4));
  const rows = Array.from({ length: Math.ceil(prints.length / across) }, (_, r) => prints.slice(r * across, (r + 1) * across));
  return (
    <div className="overflow-hidden rounded-xl bg-photoWall bg-cover bg-top px-[3%] pb-[4%] pt-[5%]" style={{ backgroundImage: `url("${wall}")` }}>
      {rows.map((row, r) => (
        <div key={r} className="relative mb-[2.5%]">
          <svg viewBox="0 0 100 4" className="absolute inset-x-0 top-0 w-full overflow-visible" aria-hidden="true"><path d={`M-4 0 Q50 ${SAG * 2} 104 0`} fill="none" strokeWidth=".22" className="stroke-ink/70" /></svg>
          <ul className="flex">
            {row.map((p, i) => {
              const t = (i + 0.5) / across;
              return (
                <li key={i} className="relative px-[.7%]" style={{ width: `${100 / across}%`, marginTop: `${SAG * 4 * t * (1 - t)}%` }}>
                  <div className="origin-top" style={{ rotate: `${TILTS[(i + r * 3) % TILTS.length]}deg` }}>
                    <span className="absolute left-1/2 top-0 z-10 h-[9%] w-[7%] -translate-x-1/2 -translate-y-1/3 rounded-sm bg-brand shadow-card" aria-hidden="true" />
                    {card(p)}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** All prints of a pack, repeats included. */
export default function PackPreview({ pack, packSize, format, onClose }) {
  const [view, setView] = useState('grid');
  const photos = pack.photos.filter((p) => p.url);
  const inOrder = photos.flatMap((p) => Array(p.copies).fill(p));
  // On the wall the repeats hang apart from each other: first one of every photo, then the second copies, and so on
  const rounds = Array.from({ length: Math.max(1, ...photos.map((p) => p.copies)) }, (_, n) => photos.filter((p) => p.copies > n)).flat();
  const card = (p) => <Polaroid format={format} src={p.url} crop={cropTo(p, p.view, format.ratio)} filter={p.filter} caption={p.caption} />;
  return (
    <Modal place="wide" title="Your pack" onClose={onClose} footer={<button type="button" className="btn-dark w-full sm:w-auto" onClick={onClose}>Back to my pack</button>}>
      <div className="mb-5 flex gap-2" role="group" aria-label="View">
        {[['grid', `All ${packSize}`], ['wall', 'On the wall']].map(([key, name]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={`chip ${view === key ? 'chip-on' : ''}`}>{name}</button>)}
      </div>
      {view === 'wall' ? <OnTheWall prints={rounds} card={card} /> : (
        <ul className="grid grid-cols-4 gap-2 rounded-xl bg-surface p-3 sm:grid-cols-8 sm:gap-3 sm:p-5">
          {inOrder.map((p, i) => <li key={i}>{card(p)}</li>)}
          {Array.from({ length: Math.max(0, packSize - inOrder.length) }, (_, i) => <li key={`empty-${i}`} className="border border-dashed border-ink/25" style={{ aspectRatio: `${format.widthIn} / ${format.heightIn}` }} aria-hidden="true" />)}
        </ul>
      )}
    </Modal>
  );
}
