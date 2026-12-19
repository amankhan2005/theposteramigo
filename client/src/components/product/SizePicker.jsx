import { isSplit, panelOf, printSize, SIZES } from '../../config/mockup';
import { rupees } from '../../utils/format';

const round = (n) => Math.round(n * 10) / 10;

/** "Pocket (A6)", "A4", "3 × A3" */
export const sizeName = (size) => (isSplit(size) ? `3 × ${SIZES[panelOf(size)].name}` : size === 'pocket' ? 'Pocket (A6)' : SIZES[size]?.name || size);

/** "8.3 × 11.7 in"; a split set gives the size of all three panels together. */
export function sizeInches(size) {
  const p = printSize({ size });
  return `${round(p.totalW)} × ${round(p.h)} in${isSplit(size) ? ', all 3' : ''}`;
}

/**
 * The sizes of a poster on its page, as big buttons: the name, the size in inches under it and the price,
 * for example "A4 · 8.3 × 11.7 in · ₹79". badges: { size: "New" }.
 */
export default function SizePicker({ options, value, onChange, badges = {} }) {
  return (
    <div className={`grid gap-2.5 ${options.length > 2 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`} role="radiogroup" aria-label="Size">
      {options.map((o) => {
        const on = o.size === value;
        return (
          <label key={o.size} className={`pressable focus-ring-within relative flex cursor-pointer flex-col rounded-xl border-2 px-3 py-2.5 leading-tight transition ${on ? 'border-ink bg-ink text-white shadow-hard-sm' : 'border-line bg-white hover:border-ink/60'}`}>
            <input type="radio" name="product-size" value={o.size} checked={on} onChange={() => onChange(o.size)} className="sr-only" />
            <span className="text-lg font-bold">{sizeName(o.size)}</span>
            <span className={`mt-0.5 text-sm ${on ? 'text-white/75' : 'text-ink-soft'}`}>{sizeInches(o.size)}</span>
            <span className="mt-1.5 flex items-baseline gap-1.5 font-bold tabular-nums">
              {rupees(o.price)}
              {o.compareAt > o.price && <s className={`text-sm font-normal ${on ? 'text-white/60' : 'text-ink-soft'}`}>{rupees(o.compareAt)}</s>}
            </span>
            {badges[o.size] && <span className="absolute -top-2.5 right-2 rounded-full border-2 border-ink bg-brand px-2 text-[11px] font-bold uppercase text-ink">{badges[o.size]}</span>}
          </label>
        );
      })}
    </div>
  );
}
