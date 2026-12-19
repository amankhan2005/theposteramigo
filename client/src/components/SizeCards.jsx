import { m } from 'framer-motion';
import { Check } from 'lucide-react';
import { inches, SIZES } from '../config/mockup';
import { useStore } from '../context/StoreContext';
import { shopSizes } from '../utils/sizes';
import { scaleIn } from '../utils/motion';
import { rupees } from '../utils/format';

const BIGGEST = SIZES['13x19'].h;

/** The sheet, drawn to scale inside the outline of the largest size. */
const ToScale = ({ size, on }) => (
  <span className="relative flex h-10 shrink-0 items-end justify-center border border-dashed border-ink/20 sm:h-14" style={{ aspectRatio: `${SIZES['13x19'].w} / ${BIGGEST}` }} aria-hidden="true">
    <span className={`block border border-ink transition-colors duration-200 ${on ? 'bg-brand' : 'bg-white'}`} style={{ height: `${(SIZES[size].h / BIGGEST) * 100}%`, aspectRatio: `${SIZES[size].w} / ${SIZES[size].h}` }} />
  </span>
);

/** Choose a size: large cards with the size, the inches, the price and a drawing to scale. Pocket only while it is on. */
export default function SizeCards({ value, onChange, prices, name = 'size' }) {
  const { settings } = useStore();
  const keys = shopSizes(settings);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Size">
      {keys.map((size) => {
        const on = value === size;
        return (
          <label key={size} className={`pressable relative flex cursor-pointer items-center gap-2 rounded-xl border-2 bg-white p-2.5 transition sm:gap-3 sm:p-3 ${on ? 'border-ink shadow-hard-sm' : 'border-line hover:border-ink/50'} focus-ring-within`}>
            <input type="radio" name={name} value={size} checked={on} onChange={() => onChange(size)} className="sr-only" />
            <ToScale size={size} on={on} />
            <span className="min-w-0 leading-tight">
              <span className="block font-bold">{SIZES[size].name}</span>
              <span className="mt-0.5 block whitespace-nowrap text-xs tracking-tight text-ink-soft">{size === '13x19' ? 'inches' : size === 'pocket' ? 'A6' : inches(size)}</span>
              <span className="mt-1.5 block font-bold tabular-nums">{rupees(prices[size])}</span>
            </span>
            {on && <m.span variants={scaleIn} initial="hidden" animate="show" className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink bg-brand" aria-hidden="true"><Check size={16} /></m.span>}
          </label>
        );
      })}
    </div>
  );
}

/** The same choice as a row of pills, for small spaces. */
export function SizePills({ value, onChange, prices, name = 'size-pill', dark = false }) {
  const { settings } = useStore();
  const keys = shopSizes(settings);
  return (
    <div className={`grid gap-2 ${keys.length > 4 ? 'grid-cols-5' : 'grid-cols-4'}`} role="radiogroup" aria-label="Size">
      {keys.map((size) => {
        const on = value === size;
        const off = dark ? 'border-white/30 hover:border-white' : 'border-line bg-white hover:border-ink/50';
        return (
          <label key={size} className={`pressable cursor-pointer rounded-xl border px-1 py-2.5 text-center leading-tight transition focus-ring-within ${on ? 'border-brand bg-brand text-ink' : off}`}>
            <input type="radio" name={name} value={size} checked={on} onChange={() => onChange(size)} className="sr-only" />
            <span className="block whitespace-nowrap text-sm font-bold sm:text-base">{SIZES[size].name}</span>
            <span className="mt-0.5 block text-sm tabular-nums">{rupees(prices[size])}</span>
          </label>
        );
      })}
    </div>
  );
}
