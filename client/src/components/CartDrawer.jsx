import { Link } from 'react-router-dom';
import { ShoppingBag, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useDialog } from '../hooks/useDialog';
import { useStore } from '../context/StoreContext';
import { CartLines, CartTotals, CheckoutButton, InstagramOrder, MinimumOrder, OfferNudge, OrdersNote, Suggestions } from './CartParts';
import { EmptyState } from './States';

export default function CartDrawer() {
  const { drawerOpen, setDrawerOpen, items, count } = useCart();
  const { settings } = useStore();
  const close = () => setDrawerOpen(false);
  const ref = useDialog(drawerOpen, close);
  if (!drawerOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex animate-fade justify-end bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <section ref={ref} role="dialog" aria-modal="true" aria-label="Cart" className="flex h-[100dvh] w-full max-w-md animate-slide flex-col bg-white">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5 sm:px-5">
          <h2 className="text-xl">Your cart{count > 0 && ` (${count})`}</h2>
          <button className="icon-btn -mr-2" onClick={close} aria-label="Close cart"><X size={20} /></button>
        </div>
        {items.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="Your cart is empty" action={<Link to="/shop" onClick={close} className="btn-primary">Shop posters</Link>}>
            Your wall is waiting.
          </EmptyState>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 pb-5 sm:px-5">
              <CartLines onNavigate={close} />
              {!settings.websiteOrdersEnabled && <OrdersNote className="mt-1" />}
              <Suggestions compact onNavigate={close} />
            </div>
            <div className="space-y-3.5 border-t border-line px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-5">
              <MinimumOrder compact onNavigate={close} />
              <OfferNudge />
              <CartTotals />
              {settings.websiteOrdersEnabled ? (
                <div className="grid grid-cols-[auto_1fr] items-end gap-2.5">
                  <Link to="/cart" onClick={close} className="btn-outline">View cart</Link>
                  <CheckoutButton onNavigate={close} />
                </div>
              ) : (
                <>
                  <InstagramOrder />
                  <p className="text-center text-sm"><Link to="/cart" onClick={close} className="link">View cart</Link></p>
                </>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
