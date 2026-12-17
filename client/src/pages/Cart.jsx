import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { CartLines, CartTotals, CheckoutButton, MinimumOrder, OfferNudge, Suggestions } from '../components/CartParts';
import { Reveal } from '../components/Motion';
import Seo from '../components/Seo';
import { EmptyState } from '../components/States';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { items, totals } = useCart();
  // "Buy now" on a cart below the minimum order lands here, with the reason already showing
  const { state } = useLocation();
  return (
    <div className="wrap py-8 sm:py-12">
      <Seo title="Your cart" noindex />
      <h1 className="page-title">Your cart</h1>
      {items.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="Nothing here yet" action={<Link to="/shop" className="btn-primary">Shop posters</Link>}>Your wall is waiting.</EmptyState>
      ) : (
        <div className="mt-4 grid gap-8 lg:grid-cols-[3fr_2fr] lg:gap-14">
          <div className="space-y-8">
            <CartLines />
            <Suggestions />
          </div>
          <Reveal as="aside" order={1} className="space-y-4 rounded-xl border border-line bg-surface p-5 lg:sticky lg:top-28 lg:self-start" aria-label="Order summary">
            <MinimumOrder />
            <OfferNudge />
            <CartTotals />
            <CheckoutButton explain={Boolean(state?.explain)} />
            {!totals?.minimum.add && <p className="text-center"><Link to="/shop" className="link">Add more posters</Link></p>}
          </Reveal>
        </div>
      )}
    </div>
  );
}
