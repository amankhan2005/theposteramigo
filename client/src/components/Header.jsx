import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useScrolled } from '../hooks/useScrolled';
import { useDialog } from '../hooks/useDialog';
import { fillIn } from '../utils/tokens';
import { ORDERS_NOTE } from '../utils/instagramOrder';
import { useFitCount } from '../hooks/useFitCount';
import CategoryChips from './CategoryChips';
import Logo from './Logo';
import MobileMenu from './MobileMenu';
import ShopMenu from './ShopMenu';

const DIRECT_LINKS = 4;

/** The first collections as direct links. The ones that do not fit drop off the row: everything is in the Shop menu. */
function DesktopNav() {
  const { pathname } = useLocation();
  const { collections, shopReady, offline, hasSplits, settings } = useStore();
  const pages = [...(hasSplits ? [['/split-posters', 'Split Posters']] : []), ['/custom-print', 'Custom Print'], ...(settings.polaroidsEnabled ? [['/polaroids', 'Polaroids']] : [])];
  const featured = collections.filter((c) => c.showInNav).slice(0, DIRECT_LINKS);
  const { room, ruler, count } = useFitCount([featured.map((c) => c.name).join(), hasSplits]);
  const shown = featured.slice(0, count);
  // A collection is also marked while you are in one of its categories
  const here = collections.find((c) => pathname === `/collections/${c.slug}` || c.categories.some((x) => pathname === `/category/${x.slug}`));
  const inShop = pathname === '/shop' || (here && !shown.includes(here));
  const link = ([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-on' : ''}`}>{label}</NavLink>;
  return (
    <nav ref={room} aria-label="Main" className={`hidden min-w-0 flex-1 justify-center gap-6 whitespace-nowrap lg:flex xl:gap-7 ${shopReady || offline ? '' : 'invisible'}`}>
      <ShopMenu active={inShop} />
      {shown.map((c) => <Link key={c.slug} to={`/collections/${c.slug}`} aria-current={here === c ? 'page' : undefined} className={`nav-link ${here === c ? 'nav-link-on' : ''}`}>{c.name}</Link>)}
      {pages.map(link)}
      <div aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 h-0 overflow-hidden">
        <div ref={ruler} className="flex w-max gap-6 xl:gap-7">
          <span className="nav-link pr-5">Shop</span>
          {featured.map((c) => <span key={c.slug} data-optional="1" className="nav-link nav-link-on">{c.name}</span>)}
          {pages.map(([to, label]) => <span key={to} className="nav-link nav-link-on">{label}</span>)}
        </div>
      </div>
    </nav>
  );
}

const OFFER_WORDS = /(buy \d+ get \d+ free|free (?:delivery|shipping)|₹[\d,]+)/i;

const highlight = (text) => text.split(OFFER_WORDS).map((part, i) => (i % 2 ? <span key={i} className="font-bold text-brand">{part}</span> : part));

/**
 * The offer words are yellow, the rest is white. While orders are taken on Instagram, that line takes turns
 * with the usual one every 6 seconds. Both sit in the same spot, so the bar keeps the height of the longer one.
 */
function Announcement() {
  const { settings, settingsReady, offline } = useStore();
  const usual = settingsReady && fillIn(settings.announcementText, settings);
  const lines = settingsReady ? [!settings.websiteOrdersEnabled && ORDERS_NOTE, usual].filter(Boolean) : [];
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (lines.length < 2) return undefined;
    const timer = setInterval(() => setAt((n) => (n + 1) % lines.length), 6000);
    return () => clearInterval(timer);
  }, [lines.length]);
  // Hold the space while the text loads, so the page does not jump
  if (!lines.length) return settingsReady || offline ? null : <p className="bg-ink px-4 py-2 text-xs">{'\u00a0'}</p>;
  return (
    <div className="grid bg-ink px-4 py-2 text-center text-xs text-white" aria-live="off">
      {lines.map((text, i) => (
        <p key={i} className={`[grid-area:1/1] transition-[opacity,transform] duration-300 ${i === at % lines.length ? '' : 'pointer-events-none translate-y-1 opacity-0'}`} aria-hidden={i !== at % lines.length || undefined}>
          {highlight(text)}
        </p>
      ))}
    </div>
  );
}

export default function Header() {
  const { count, setDrawerOpen } = useCart();
  const { user } = useAuth();
  const scrolled = useScrolled();
  const first = useRef(count); // the badge bounces when the number changes, not when the page opens
  const [panel, setPanel] = useState(null); // "menu" | "search" | null
  const close = () => setPanel(null);

  return (
    <>
      <Announcement />
      <header className={`sticky top-0 z-30 border-b bg-white transition-colors ${scrolled ? 'border-line' : 'border-transparent'}`}>
        <div className={`wrap flex items-center justify-between gap-4 transition-[height] duration-200 lg:gap-8 ${scrolled ? 'h-14 lg:h-16' : 'h-16 lg:h-20'}`}>
          <Link to="/" aria-label="The Poster Amigo, home" className="shrink-0 justify-self-start">
            <Logo className={`transition-[height] duration-200 ${scrolled ? 'h-11 lg:h-12' : 'h-12 lg:h-[3.75rem]'}`} />
          </Link>
          <DesktopNav />
          <div className="-mr-2 flex items-center justify-self-end">
            <button className="icon-btn" onClick={() => setPanel('search')} aria-label="Search posters"><Search size={20} /></button>
            <Link to="/account" className="icon-btn !hidden lg:!inline-flex" aria-label={user ? 'My account' : 'Log in'}><User size={20} /></Link>
            <button data-cart-icon className="icon-btn relative" onClick={() => setDrawerOpen(true)} aria-label={`Open cart, ${count} item${count === 1 ? '' : 's'}`}>
              <ShoppingBag size={20} />
              {count > 0 && (
                <span key={count} className={`${count === first.current ? '' : 'bump'} absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs font-bold tabular-nums`}>{count}</span>
              )}
            </button>
            <button className="icon-btn lg:hidden" onClick={() => setPanel('menu')} aria-label="Open menu"><Menu size={20} /></button>
          </div>
        </div>
        <CategoryChips />
      </header>
      {panel === 'search' && <SearchPanel onClose={close} />}
      {panel === 'menu' && <MobileMenu onClose={close} user={user} />}
    </>
  );
}

function SearchPanel({ onClose }) {
  const ref = useDialog(true, onClose);
  const navigate = useNavigate();
  const { collections } = useStore();
  const submit = (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q').trim();
    if (q) navigate(`/shop?search=${encodeURIComponent(q)}`);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 animate-fade bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Search" className="bg-white pb-7 pt-4">
        <form onSubmit={submit} className="wrap flex items-center gap-2" role="search">
          <label htmlFor="site-search" className="sr-only">Search posters</label>
          <input id="site-search" data-autofocus name="q" type="search" enterKeyHint="search" placeholder="Try “batman” or “ferrari”" className="input" />
          <button className="btn-dark !px-5" aria-label="Search"><Search size={20} /></button>
          <button type="button" className="icon-btn shrink-0" onClick={onClose} aria-label="Close search"><X size={20} /></button>
        </form>
        <div className="wrap mt-4 flex flex-wrap gap-2">
          {collections.map((c) => (
            <Link key={c.slug} to={`/collections/${c.slug}`} onClick={onClose} className="chip">{c.name}</Link>
          ))}
        </div>
      </div>
    </div>
  );
}
