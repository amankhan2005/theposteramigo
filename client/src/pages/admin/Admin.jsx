import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { ExternalLink, Lock, UserRound } from 'lucide-react';
import Logo from '../../components/Logo';
import { ScrollToTop } from '../../components/Layout';
import Seo from '../../components/Seo';
import { EmptyState, ErrorBoundary, Spinner } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { useFetch } from '../../hooks/useFetch';
import { ADMIN, ADMIN_HOST, adminPath, SHOP_URL } from '../../utils/adminHost';
import Categories from './Categories';
import Collections from './Collections';
import CreatorDetail from './CreatorDetail';
import Creators from './Creators';
import Dashboard from './Dashboard';
import Faqs from './Faqs';
import HomeLayout from './HomeLayout';
import Imports from './Imports';
import OrderDetail from './OrderDetail';
import Orders from './Orders';
import Pages from './Pages';
import ProductForm from './ProductForm';
import Products from './Products';
import Reviews from './Reviews';
import Samples from './Samples';
import Settings from './Settings';
import Account from './Account';

// The order form and the money pages are the largest, so they load when opened
const OrderForm = lazy(() => import('./OrderForm'));
const Finance = lazy(() => import('./Finance'));
const Emails = lazy(() => import('./Emails'));
const Activity = lazy(() => import('./Activity'));
const Mockups = lazy(() => import('./Mockups'));
const WallLayouts = lazy(() => import('./WallLayouts'));
const Reels = lazy(() => import('./Reels'));
const PrintQueue = lazy(() => import('./PrintQueue'));

const NAV = [
  ['', 'Dashboard'], ['orders', 'Orders'], ['orders/new', 'New order'], ['print-queue', 'Print queue'], ['finance', 'Finance'], ['products', 'Products'], ['imports', 'Review imports'],
  ['collections', 'Collections'], ['categories', 'Categories'], ['polaroid-samples', 'Polaroid samples'], ['home', 'Home layout'], ['mockups', 'Mockups'], ['wall-layouts', 'Wall layouts'], ['creators', 'Creator applications'],
  ['reviews', 'Reviews'], ['faq', 'FAQ'], ['pages', 'Pages'], ['emails', 'Emails'], ['activity', 'Activity log'], ['settings', 'Settings'], ['account', 'Account'],
];

export default function Admin() {
  const { user, loading, logout } = useAuth();
  const { settings } = useStore(); // Polaroid samples is listed only while polaroids are switched on
  const { pathname } = useLocation();
  const isAdmin = user?.role === 'admin';
  const badges = useFetch(isAdmin && user.adminSession ? '/admin/badges' : null); // how many are waiting
  // On a phone the menu is one row that scrolls: keep the open page in it in view
  const nav = useRef(null);
  useEffect(() => {
    const open = nav.current?.querySelector('[aria-current]');
    if (open) nav.current.scrollTo({ left: open.offsetLeft - 16 });
  }, [pathname, isAdmin]);
  if (loading) return <Spinner />;
  // An admin signed in with Google (or idle for 12 hours) logs in again with email and password
  if (!user || (isAdmin && !user.adminSession)) return <Navigate to={`${adminPath('login')}?next=${encodeURIComponent(pathname)}`} replace />;
  // The server checks the role on every admin request too. This only keeps the screen tidy.
  if (!isAdmin) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center">
        <Seo title="Admin" noindex />
        <EmptyState icon={Lock} title="You don't have access" action={<div className="flex flex-wrap justify-center gap-3"><a href={SHOP_URL || '/'} className="btn-primary">Go to the shop</a><button className="btn-outline" onClick={logout}>Log out</button></div>}>
          You are logged in as {user.email}, which is not an admin account.
        </EmptyState>
      </main>
    );
  }
  const badgeFor = (to) => badges.data?.[to];
  return (
    <div className="admin min-h-screen lg:grid lg:grid-cols-[14rem_1fr]">
      <Seo title="Admin" noindex />
      <ScrollToTop />
      <header className="on-dark sticky top-0 z-20 bg-ink text-white lg:h-screen">
        <div className="flex items-center justify-between px-4 pt-3 lg:block lg:px-5 lg:pt-6">
          <Link to={adminPath()}><Logo variant="light" className="h-11 lg:h-[4.5rem]" /></Link>
          <div className="flex gap-4 text-sm lg:absolute lg:bottom-6 lg:flex-col lg:gap-3">
            <a href={SHOP_URL || '/'} target={ADMIN_HOST ? '_blank' : undefined} rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium hover:underline">View shop <ExternalLink size={16} aria-hidden="true" /></a>
            <Link to={adminPath('account')} className="inline-flex items-center gap-1.5 font-medium hover:underline" title={user.email}><UserRound size={16} aria-hidden="true" /> <span className="sr-only sm:not-sr-only">Account</span></Link>
            <button className="text-left font-medium text-mist hover:text-white" onClick={logout}>Log out</button>
          </div>
        </div>
        <nav ref={nav} aria-label="Admin" className="no-scrollbar relative mt-2 flex gap-1 overflow-x-auto px-3 pb-2 lg:mt-6 lg:max-h-[calc(100vh-16.5rem)] lg:flex-col lg:gap-0.5 lg:overflow-y-auto">
          {NAV.filter(([to]) => settings.polaroidsEnabled || to !== 'polaroid-samples').map(([to, label]) => (
            <NavLink key={label} to={adminPath(to)} end={!to || to === 'orders' || to === 'reviews'} className={({ isActive }) => `flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 font-medium transition ${isActive ? 'bg-brand text-ink' : 'hover:bg-white/10'}`}>
              {({ isActive }) => <>{label}{badgeFor(to) > 0 && <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums ${isActive ? 'bg-ink text-white' : 'bg-brand text-ink'}`} aria-label={`${badgeFor(to)} new`}>{badgeFor(to)}</span>}</>}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="min-w-0 max-w-6xl p-4 sm:p-8">
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="orders/new" element={<OrderForm />} />
              <Route path="orders/:id/edit" element={<OrderForm />} />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="finance" element={<Finance />} />
              <Route path="emails" element={<Emails />} />
              <Route path="activity" element={<Activity />} />
              <Route path="products" element={<Products />} />
              <Route path="products/:id" element={<ProductForm />} />
              <Route path="imports" element={<Imports />} />
              <Route path="collections" element={<Collections />} />
              <Route path="categories" element={<Categories />} />
              <Route path="polaroid-samples" element={<Samples />} />
              <Route path="home" element={<HomeLayout />} />
              <Route path="creators" element={<Creators />} />
              <Route path="creators/:id" element={<CreatorDetail onChange={badges.reload} />} />
              <Route path="faq" element={<Faqs />} />
              <Route path="reviews" element={<Reviews />} />
              <Route path="reviews/reels" element={<Reels />} />
              <Route path="mockups" element={<Mockups />} />
              <Route path="wall-layouts" element={<WallLayouts />} />
              <Route path="print-queue" element={<PrintQueue />} />
              <Route path="settings" element={<Settings />} />
              <Route path="pages" element={<Pages />} />
              <Route path="account" element={<Account />} />
              <Route path="*" element={<Navigate to={adminPath()} replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}

export { ADMIN };
