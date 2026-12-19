import { useId, useLayoutEffect, useRef } from 'react';
import { rupees } from '../utils/format';
import { EASE_CSS, stillMotion } from '../utils/motion';
import { shortName, sizeLabel } from '../utils/sizes';

/** The black fill of the chosen pill. It slides over from the pill that was chosen before. */
function Fill({ from }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const pill = ref.current.parentElement;
    const before = from.current;
    from.current = pill.offsetLeft;
    const moved = before === null ? 0 : before - pill.offsetLeft;
    if (moved && pill.offsetWidth && !stillMotion()) ref.current.animate([{ transform: `translateX(${moved}px)` }, { transform: 'none' }], { duration: 250, easing: EASE_CSS });
  }, [from]);
  return <span ref={ref} className="absolute -inset-px rounded-full bg-ink" aria-hidden="true" />;
}

// Most wanted first. A narrow card shows the first two or three and puts the rest behind "+1".
const POPULAR = ['a4', 'a3', 'pocket', 'a5', '13x19', 'split', 'split-a3', 'split-13x19', 'set'];

/**
 * One row of round size buttons. options is [{ size, price }] from the server.
 * small is for product cards: what does not fit moves behind a "+1" button, which calls onMore.
 */
export default function SizeRow({ options, value, onChange, small = false, onMore, badges = {} }) {
  const name = useId();
  const from = useRef(null);
  const rank = (size) => options.map((o) => o.size).sort((a, b) => POPULAR.indexOf(a) - POPULAR.indexOf(b)).indexOf(size);
  // 0 and 1 always fit, 2 needs a medium card, 3 a wide one (see .pills in index.css)
  // The fifth size and after are always behind the "+" button on cards
  const fits = (size) => (small ? ['', '', 'from-medium', 'from-wide'][rank(size)] ?? 'hidden' : '');
  const hidden = [options.length - 2, options.length - 3, options.length - 4]; // behind the button on a narrow, medium and wide card
  const pill = `relative flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full border-2 font-medium transition-colors duration-200 ${small ? 'h-9 px-1 text-[.8125rem]' : 'h-12 px-2'}`;
  const tucked = value && rank(value) > 1 ? rank(value) : 0;
  const more = (count, cls, on) => count > 0 && (
    <button type="button" onClick={onMore} aria-label={on ? `Size ${shortName(value)}. Show all sizes` : `Show ${count} more size${count > 1 ? 's' : ''}`} className={`${pill} ${cls} ${on ? 'border-ink bg-ink text-white' : 'border-ink/25 hover:border-ink'}`}>
      {on ? (value === 'pocket' ? 'A6' : shortName(value)) : `+${count}`}
    </button>
  );
  return (
    <div className={small ? 'pills' : ''}>
      <div role="radiogroup" aria-label={options[0]?.size.startsWith('split') ? 'Size of each panel' : 'Size'} className={`relative flex ${small ? 'gap-1.5' : 'gap-2 sm:gap-3'}`}>
        {options.map(({ size, price }) => {
          const on = size === value;
          return (
            <label key={size} className={`focus-ring-within ${pill} ${fits(size)} ${on ? 'border-ink text-white' : 'border-ink/25 hover:border-ink'}`}>
              <input type="radio" name={name} value={size} checked={on} onChange={() => onChange(size)} className="sr-only" aria-label={`${sizeLabel({ size }, { long: true })}, ${rupees(price)}`} />
              {on && <Fill from={from} />}
              <span className="relative z-10 whitespace-nowrap">{small && size === 'pocket' ? 'A6' : shortName(size)}</span>
              {badges[size] && <span className="absolute -right-1 -top-2.5 z-10 rounded-full border-2 border-ink bg-brand px-1.5 text-[10px] font-bold uppercase leading-4 text-ink">{badges[size]}</span>}
            </label>
          );
        })}
        {small && onMore && more(hidden[0], 'only-narrow', tucked > 1)}
        {small && onMore && more(hidden[1], 'only-medium', tucked > 2)}
        {small && onMore && more(hidden[2], 'only-wide', tucked > 3)}
      </div>
    </div>
  );
}
