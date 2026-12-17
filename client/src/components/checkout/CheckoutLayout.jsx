import { Suspense } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { ScrollToTop } from '../Layout';
import Logo from '../Logo';
import { ErrorBoundary, Spinner } from '../States';

/** Checkout has no menu and no footer links: only the logo, a way back to the cart, and the form. */
export default function CheckoutLayout() {
  const { count } = useCart();
  return (
    <div className="site flex min-h-screen flex-col bg-white">
      <ScrollToTop />
      <header className="border-b border-line bg-white">
        <div className="wrap flex h-16 items-center justify-between gap-4 lg:h-20">
          <Link to="/" aria-label="The Poster Amigo, home"><Logo className="h-12 lg:h-[3.75rem]" /></Link>
          <p className="flex items-center gap-2 text-sm font-medium sm:text-base"><Lock size={16} aria-hidden="true" /> Secure checkout</p>
        </div>
      </header>
      <main id="main" className="flex-1">
        {count > 0 && <div className="wrap pt-5"><Link to="/cart" className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink"><ArrowLeft size={16} className="nudge-back" aria-hidden="true" /> Back to cart</Link></div>}
        <ErrorBoundary><Suspense fallback={<Spinner />}><Outlet /></Suspense></ErrorBoundary>
      </main>
    </div>
  );
}
