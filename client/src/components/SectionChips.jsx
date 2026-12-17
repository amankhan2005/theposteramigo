import { useEffect, useRef, useState } from 'react';

const EDGE = 170; // the site header plus the chips, and a little air

/** Chips that scroll to a section of the page and follow along while you read. items is [[id, name], ...]. */
export default function SectionChips({ items, label }) {
  const [current, setCurrent] = useState(items[0]?.[0]);
  const row = useRef(null);
  const ids = items.map(([id]) => id).join();
  useEffect(() => {
    let frame;
    const look = () => {
      frame = null;
      const list = ids.split(',');
      const atEnd = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 4;
      const passed = list.filter((id) => document.getElementById(id)?.getBoundingClientRect().top < EDGE);
      setCurrent(atEnd && passed.length ? passed.at(-1) : passed.at(-1) || list[0]);
    };
    const onScroll = () => { frame ??= requestAnimationFrame(look); };
    look();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [ids]);
  useEffect(() => {
    const chip = row.current?.querySelector('[aria-current]');
    if (chip) row.current.scrollTo({ left: chip.offsetLeft - (row.current.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [current]);
  const go = (id) => (e) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    window.history.replaceState(window.history.state, '', `#${id}`);
  };
  return (
    <nav aria-label={label}>
      <div ref={row} className="no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 py-3 sm:-mx-6 sm:px-6">
        {items.map(([id, name]) => <a key={id} href={`#${id}`} onClick={go(id)} aria-current={current === id ? 'true' : undefined} className={`chip ${current === id ? 'chip-on' : ''}`}>{name}</a>)}
      </div>
    </nav>
  );
}
