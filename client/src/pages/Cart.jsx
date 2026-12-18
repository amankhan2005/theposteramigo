import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { CartLines, CartTotals, MinimumOrder, OfferNudge, OrderButton, OrdersNote, Suggestions } from '../components/CartParts';
import { useStore } from '../context/StoreContext';
import { Reveal } from '../components/Motion';
import PageLayout from '../components/PageLayout';
import { EmptyState } from '../components/States';
import { useCart } from '../context/CartContext';
import { plural } from '../utils/format';

export default function Cart() {
  const { items, count, totals } = useCart();
  const { settings } = useStore();
  // "Buy now" on a cart below the minimum order lands here, with the reason already showing
  const { state } = useLocation();
  return (
    <PageLayout crumbs={[['Cart', '/cart']]} title="Your cart" text={count ? plural(count, 'item') : 'Nothing in it yet'} seo={{ noindex: true }}>
      <div className="wrap">
        {items.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="Nothing here yet" action={<Link to="/shop" className="btn-primary">Shop posters</Link>}>Your wall is waiting.</EmptyState>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[3fr_2fr] lg:gap-14">
            <div className="space-y-8">
              <CartLines />
              {!settings.websiteOrdersEnabled && <OrdersNote />}
              <Suggestions />
            </div>
            <Reveal as="aside" order={1} className="space-y-4 rounded-xl border border-line bg-surface p-5 lg:sticky lg:top-28 lg:self-start" aria-label="Order summary">
              <MinimumOrder />
              <OfferNudge />
              <CartTotals />
              <OrderButton explain={Boolean(state?.explain)} />
              {!totals?.minimum.add && <p className="text-center"><Link to="/shop" className="link">Add more posters</Link></p>}
            </Reveal>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
