import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useDialog } from '../hooks/useDialog';
import { plural } from '../utils/format';
import { innerCategories } from '../utils/shop';
import CategoryThumb from './CategoryThumb';
import { customiseLinks, HELP_LINKS } from '../config/nav';

/** A collection that opens to show its categories. One without inner categories is a plain link. */
function Shelf({ collection: c, open, onToggle, onClose }) {
  const { pathname } = useLocation();
  const inner = innerCategories(c);
  const face = (
    <>
      <CategoryThumb category={c} />
      <span className="min-w-0 flex-1 text-left text-lg font-medium leading-snug">{c.name}</span>
      <span className="text-sm tabular-nums text-ink-soft" aria-label={plural(c.count, 'poster')}>{c.count}</span>
    </>
  );
  if (!inner.length) return <li><Link to={`/collections/${c.slug}`} onClick={onClose} className="flex w-full items-center gap-4 py-2 pr-9">{face}</Link></li>;
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-4 py-2">
        {face} <ChevronDown size={20} className={`shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <ul className="mb-2 ml-[1.35rem] animate-rise border-l border-line pl-[2.15rem]">
          {[{ slug: '', name: `All ${c.name}`, count: c.count }, ...inner].map((x) => {
            const to = x.slug ? `/category/${x.slug}` : `/collections/${c.slug}`;
            return (
              <li key={to}>
                <Link to={to} onClick={onClose} aria-current={pathname === to ? 'page' : undefined} className="flex items-center justify-between gap-3 py-2.5 pr-9">
                  <span className={`border-b-[3px] ${pathname === to ? 'border-brand font-semibold' : 'border-transparent'}`}>{x.name}</span>
                  <span className="text-sm tabular-nums text-ink-soft" aria-label={plural(x.count, 'poster')}>{x.count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export default function MobileMenu({ onClose, user }) {
  const ref = useDialog(true, onClose);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { collections, hasSplits, settings } = useStore();
  // Start with the collection of the page you are on
  const [open, setOpen] = useState(() => collections.find((c) => pathname === `/collections/${c.slug}` || c.categories.some((x) => pathname === `/category/${x.slug}`))?.slug);
  const search = (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q').trim();
    if (q) navigate(`/shop?search=${encodeURIComponent(q)}`);
    onClose();
  };
  const posters = [['/new', 'New arrivals'], ['/shop', 'All posters'], ...(settings.pocket?.active ? [['/pocket-posters', 'Pocket posters']] : []), ...(hasSplits ? [['/split-posters', 'Split posters']] : [])];
  const groups = [['Customise', customiseLinks(settings)], ['Help', [...HELP_LINKS, ['/account', user ? 'Account' : 'Log in']]]];
  const underline = (on) => `border-b-[3px] ${on ? 'border-brand font-semibold' : 'border-transparent'}`;

  return (
    <div className="fixed inset-0 z-50 flex animate-fade justify-end bg-ink/40 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <nav ref={ref} role="dialog" aria-modal="true" aria-label="Menu" className="flex h-[100dvh] w-full max-w-sm animate-slide flex-col bg-white">
        <div className="flex items-center gap-2 border-b border-line py-2.5 pl-4 pr-2">
          <form onSubmit={search} role="search" className="relative flex-1">
            <label htmlFor="menu-search" className="sr-only">Search posters</label>
            <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input id="menu-search" name="q" type="search" enterKeyHint="search" placeholder="Search posters" className="input !pl-10" />
          </form>
          <button data-autofocus className="icon-btn shrink-0" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-5">
          <Link to="/build-your-wall" onClick={onClose} className="btn-primary btn-pop mb-5 w-full">Build your wall</Link>
          <h2 className="eyebrow">Posters</h2>
          <ul className="mt-2">
            {collections.map((c) => <Shelf key={c.slug} collection={c} open={open === c.slug} onToggle={() => setOpen(open === c.slug ? null : c.slug)} onClose={onClose} />)}
            <li className="flex flex-wrap gap-x-6">{posters.map(([to, label]) => <NavLink key={to} to={to} onClick={onClose} className="py-3">{({ isActive }) => <span className={isActive ? underline(true) : 'link'}>{label}</span>}</NavLink>)}</li>
          </ul>
          {groups.map(([title, links]) => (
            <div key={title} className="mt-3 border-t border-line pt-4">
              <h2 className="eyebrow">{title}</h2>
              <ul className="mt-1">
                {links.map(([to, label]) => (
                  <li key={to}><NavLink to={to} onClick={onClose} className="block py-2.5 text-lg">{({ isActive }) => <span className={underline(isActive)}>{label}</span>}</NavLink></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}
