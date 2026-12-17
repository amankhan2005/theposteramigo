import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import Logo from '../../components/Logo';
import { ScrollToTop } from '../../components/Layout';
import Seo from '../../components/Seo';
import { EmptyState, ErrorBoundary, Spinner } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import Categories from './Categories';
import Collections from './Collections';
import Dashboard from './Dashboard';
import Imports from './Imports';
import OrderDetail from './OrderDetail';
import Orders from './Orders';
import Pages from './Pages';
import ProductForm from './ProductForm';
import Products from './Products';
import Reviews from './Reviews';
import Settings from './Settings';

const NAV = [['', 'Dashboard'], ['orders', 'Orders'], ['products', 'Products'], ['imports', 'Review imports'], ['collections', 'Collections'], ['categories', 'Categories'], ['reviews', 'Reviews'], ['settings', 'Settings'], ['pages', 'Pages']];

export default function Admin() {
  const { user, loading, logout } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />;
  // The server checks the role on every admin request too. This only keeps the screen tidy.
  if (user.role !== 'admin') {
    return <EmptyState title="Admins only" action={<Link to="/" className="btn-primary">Back to the shop</Link>}>Your account does not have admin access.</EmptyState>;
  }
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[14rem_1fr]">
      <Seo title="Admin" noindex />
      <ScrollToTop />
      <header className="on-dark sticky top-0 z-20 bg-ink text-white lg:h-screen">
        <div className="flex items-center justify-between px-4 pt-3 lg:block lg:px-5 lg:pt-6">
          <Link to="/admin"><Logo variant="light" className="h-11 lg:h-[4.5rem]" /></Link>
          <div className="flex gap-4 text-sm lg:absolute lg:bottom-6 lg:flex-col lg:gap-3">
            <Link to="/" className="inline-flex items-center gap-1.5 font-medium hover:underline">View shop <ExternalLink size={16} aria-hidden="true" /></Link>
            <button className="text-left font-medium text-mist hover:text-white" onClick={logout}>Log out</button>
          </div>
        </div>
        <nav aria-label="Admin" className="no-scrollbar mt-2 flex gap-1 overflow-x-auto px-3 pb-2 lg:mt-8 lg:flex-col">
          {NAV.map(([to, label]) => (
            <NavLink key={label} to={to ? `/admin/${to}` : '/admin'} end={!to} className={({ isActive }) => `shrink-0 rounded-lg px-3 py-2 font-medium transition ${isActive ? 'bg-brand text-ink' : 'hover:bg-white/10'}`}>{label}</NavLink>
          ))}
        </nav>
      </header>
      <main className="min-w-0 max-w-6xl p-4 sm:p-8">
        <ErrorBoundary key={pathname}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="products" element={<Products />} />
            <Route path="products/:id" element={<ProductForm />} />
            <Route path="imports" element={<Imports />} />
            <Route path="collections" element={<Collections />} />
            <Route path="categories" element={<Categories />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="settings" element={<Settings />} />
            <Route path="pages" element={<Pages />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
    </div>
  );
}
