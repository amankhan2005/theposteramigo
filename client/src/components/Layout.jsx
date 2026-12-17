import { Suspense, useEffect, useRef } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { useScrolled } from '../hooks/useScrolled';
import { useStore } from '../context/StoreContext';
import { whatsappLink } from '../utils/format';
import { page } from '../utils/motion';
import { WhatsAppIcon } from './BrandIcons';
import CartDrawer from './CartDrawer';
import Footer from './Footer';
import Header from './Header';
import { ErrorBoundary, Spinner } from './States';

export default function Layout() {
  const { pathname } = useLocation();
  const { settings, offline, reloadSettings, reloadCollections } = useStore();
  // On the home page it waits for a scroll, so it never covers the opening screen.
  const scrolled = useScrolled(160);
  const showChat = pathname !== '/' || scrolled;
  const makingPoster = ['/custom-print', '/polaroids'].includes(pathname); // on phones it would cover the crop tools
  // A quick fade and slide between pages. The first page is shown at once.
  const opened = useRef(false);
  const moves = !useReducedMotion() && opened.current;
  useEffect(() => { opened.current = true; }, []);
  const wa = whatsappLink(settings.whatsappNumber, 'Hi! I have a question about your posters.');
  return (
    <div className="site flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-50 rounded bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Skip to content</a>
      <ScrollToTop />
      <Header />
      {offline && <Offline onRetry={() => { reloadSettings(); reloadCollections(); }} />}
      <main id="main" className="flex-1">
        <m.div key={pathname} initial={moves ? page.initial : false} animate={page.animate} transition={page.transition}>
          <ErrorBoundary>
            {/* A full screen tall, so the footer does not jump when the page arrives */}
            <Suspense fallback={<div className="min-h-screen"><Spinner /></div>}><Outlet /></Suspense>
          </ErrorBoundary>
        </m.div>
      </main>
      <Footer />
      <CartDrawer />
      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat with us on WhatsApp"
          className={`chat fixed bottom-4 right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-white shadow-card ring-1 ring-white/25 transition hover:bg-ink/85 ${showChat ? '' : 'invisible opacity-0'} ${makingPoster ? 'max-lg:hidden' : ''}`}
        >
          <WhatsAppIcon size={24} />
        </a>
      )}
    </div>
  );
}

/** New pages start at the top; Back keeps the old position. */
function Offline({ onRetry }) {
  return (
    <div role="alert" className="border-b border-line bg-surface px-4 py-3 text-center text-sm">
      We cannot load the posters right now. <button className="link" onClick={onRetry}>Try again</button>
      {import.meta.env.DEV && <p className="mt-1 text-ink-soft">Only you see this line: the API is not running. Open a terminal in the server folder and run <code className="font-semibold text-ink">npm run dev</code>.</p>}
    </div>
  );
}

const scrollSpots = new Map(); // where each visited page was left

export function ScrollToTop() {
  const { key, pathname, hash } = useLocation();
  const type = useNavigationType();

  useEffect(() => {
    if (type !== 'POP' && !hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash, type]);

  // Going back: the posters load again first, so wait until the page is tall enough to return to the same spot.
  useEffect(() => {
    const spot = type === 'POP' ? scrollSpots.get(key) : 0;
    let frame;
    const started = performance.now();
    const stop = () => cancelAnimationFrame(frame);
    const restore = () => {
      if (document.documentElement.scrollHeight - window.innerHeight >= spot) window.scrollTo({ top: spot, behavior: 'instant' });
      else if (performance.now() - started < 4000) frame = requestAnimationFrame(restore);
    };
    if (spot) restore();
    const remember = () => scrollSpots.set(key, window.scrollY);
    window.addEventListener('scrollend', remember);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    document.addEventListener('click', remember, true); // just before a link is followed
    return () => {
      stop();
      window.removeEventListener('scrollend', remember);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      document.removeEventListener('click', remember, true);
    };
  }, [key, type]);
  return null;
}
