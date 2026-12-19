import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { innerCategories } from '../utils/shop';
import CategoryThumb from './CategoryThumb';

/**
 * A header button with a panel under it. Opens on hover, click or keyboard; Escape or a press outside closes it.
 * wide: the panel spans the page (the posters menu), otherwise it hangs under the button.
 */
export function NavMenu({ label, id, active, wide = false, children }) {
  const { key } = useLocation();
  const [open, setOpen] = useState(false);
  const pinned = useRef(false); // opened by click or keyboard, so leaving with the mouse does not close it
  const timer = useRef();
  const root = useRef(null);
  const button = useRef(null);

  const close = () => {
    clearTimeout(timer.current);
    pinned.current = false;
    setOpen(false);
  };
  useEffect(close, [key]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      close();
      button.current?.focus();
    };
    const onPress = (e) => !root.current?.contains(e.target) && close();
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress);
    };
  }, [open]);

  // A short delay either way, so crossing the menu by accident does nothing
  const hover = (next) => (e) => {
    if (e.pointerType !== 'mouse' || pinned.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), next ? 80 : 180);
  };

  return (
    <div
      ref={root}
      className={wide ? undefined : 'relative'}
      onPointerEnter={hover(true)}
      onPointerLeave={hover(false)}
      onBlur={(e) => e.relatedTarget && !root.current.contains(e.relatedTarget) && close()}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          clearTimeout(timer.current);
          if (open && pinned.current) return close();
          pinned.current = true;
          return setOpen(true);
        }}
        className={`nav-link inline-flex items-center gap-1 ${active ? 'nav-link-on' : ''}`}
      >
        {label} <ChevronDown size={16} aria-hidden="true" className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (wide ? (
        <div id={id} className="absolute inset-x-0 top-full animate-fade whitespace-normal border-y-2 border-ink bg-white">{children}</div>
      ) : (
        <div id={id} className="absolute left-1/2 top-full z-10 mt-2 w-64 -translate-x-1/2 animate-fade whitespace-normal rounded-2xl border-2 border-ink bg-white p-2 shadow-hard">{children}</div>
      ))}
    </div>
  );
}

const MORE = [['/shop', 'Shop all posters'], ['/new', 'New arrivals'], ['/pocket-posters', 'Pocket posters'], ['/split-posters', 'Split posters'], ['/wall-collections', 'Wall collections']];

/** "Posters" in the header: every collection with its categories, then the other ways to shop. */
export default function ShopMenu({ active }) {
  const { collections, settings, hasSplits } = useStore();
  const more = MORE.filter(([to]) => (to !== '/pocket-posters' || settings.pocket?.active) && (to !== '/split-posters' || hasSplits));
  return (
    <NavMenu label="Posters" id="shop-menu" active={active} wide>
      <div className="wrap max-h-[calc(100vh-7rem)] overflow-y-auto py-8">
        <ul className="grid grid-cols-4 gap-x-6 gap-y-8 xl:grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))]">
          {collections.map((c) => (
            <li key={c.slug} className="min-w-0">
              <Link to={`/collections/${c.slug}`} className="group block">
                <CategoryThumb category={c} className="w-14 shadow-paper transition-transform duration-200 group-hover:-translate-y-1" />
                <span className="mt-3 block font-bold leading-snug underline-offset-4 group-hover:underline">{c.name}</span>
              </Link>
              <ul className="mt-2 text-sm">
                {(innerCategories(c).length ? innerCategories(c) : [{ slug: '', name: 'All posters', count: c.count }]).map((x) => (
                  <li key={x.slug}>
                    <Link to={x.slug ? `/category/${x.slug}` : `/collections/${c.slug}`} className="flex items-baseline justify-between gap-2 py-1 text-ink-soft hover:text-ink hover:underline">
                      {x.name}<span className="text-xs tabular-nums" aria-label={`${x.count} posters`}>{x.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-2 border-t border-line pt-5">
          {more.map(([to, label]) => <li key={to}><Link to={to} className="group inline-flex items-center gap-1.5 font-bold underline decoration-2 underline-offset-4 hover:decoration-brand">{label} <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link></li>)}
        </ul>
      </div>
    </NavMenu>
  );
}

/** A short list under a header button: "Customise" and "Help". */
export function ListMenu({ label, id, links, active }) {
  return (
    <NavMenu label={label} id={id} active={active}>
      <ul>
        {links.map(([to, name, text]) => (
          <li key={to}>
            <Link to={to} className="block rounded-xl px-3 py-2.5 hover:bg-brand">
              <span className="block font-bold">{name}</span>
              {text && <span className="block text-sm text-ink-soft">{text}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </NavMenu>
  );
}
