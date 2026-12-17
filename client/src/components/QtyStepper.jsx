import { Minus, Plus } from 'lucide-react';
import { MAX_QTY } from '../context/CartContext';

/** box is the large square version on the product page. */
export default function QtyStepper({ value, onChange, label = 'Quantity', small = false, box = false, max = MAX_QTY }) {
  const size = box ? 'h-12 w-14 rounded-lg' : small ? 'h-9 w-9 rounded-full' : 'h-11 w-11 rounded-full';
  const button = `${size} inline-flex items-center justify-center transition hover:bg-surface disabled:opacity-30`;
  return (
    <div className={`inline-flex items-center border ${box ? 'rounded-[10px] border-ink/40' : 'rounded-full border-ink/20'}`} role="group" aria-label={label}>
      <button type="button" className={button} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="One less"><Minus size={16} /></button>
      <span className={`text-center font-semibold tabular-nums ${box ? 'w-12 text-lg' : 'w-7'}`} aria-live="polite">{value}</span>
      <button type="button" className={button} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="One more"><Plus size={16} /></button>
    </div>
  );
}
