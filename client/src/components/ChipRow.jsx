import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

/** One scrolling row of round links: [{ to, name, count, on }]. The chosen one is kept in view. */
export default function ChipRow({ items, label, className = '' }) {
  const row = useRef(null);
  const chosen = items.find((i) => i.on)?.to;
  useEffect(() => {
    const chip = row.current?.querySelector('[aria-current]');
    if (chip) row.current.scrollTo({ left: chip.offsetLeft - (row.current.clientWidth - chip.offsetWidth) / 2 });
  }, [chosen, items.length]);
  return (
    <nav aria-label={label} className={className}>
      <div ref={row} className="no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 py-3 sm:-mx-6 sm:px-6">
        {items.map(({ to, name, count, on }) => (
          <Link key={to} to={to} aria-current={on ? 'page' : undefined} className={`chip gap-2 ${on ? 'chip-on' : ''}`}>
            {name}{count !== undefined && <span className={`text-xs font-normal tabular-nums ${on ? 'text-mist' : 'text-ink-soft'}`}>{count}</span>}
          </Link>
        ))}
      </div>
    </nav>
  );
}
