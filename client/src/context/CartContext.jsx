import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/client';
import { DEFAULT_SIZE } from '../config/mockup';
import { flyToCart } from '../utils/flyToCart';
import { PACK } from '../utils/polaroid';
import { firstOption } from '../utils/sizes';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const STORAGE_KEY = 'tpa_cart';
export const MAX_QTY = 50;

const keyOf = ({ isCustom, customImage, crop, productId, size, packId }) =>
  size === PACK ? `pack:${packId}` : isCustom ? `custom:${size}:${customImage.public_id}:${crop ? [crop.x, crop.y, crop.w, crop.rotate] : ''}` : `${productId}:${size}`;

// Carts saved before there were sizes have a type ("a4" or "split") and no size
const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.filter((i) => i?.qty > 0 && (i.productId || i.customImage || i.photos?.length)).map((i) => (i.size ? i : { ...i, size: i.type || DEFAULT_SIZE })).map((i) => ({ ...i, key: keyOf(i) }));
  } catch {
    return [];
  }
};

/** What the server needs to price an item. Prices are left out on purpose: the server sets them. */
export const toServerItem = ({ productId, size, isCustom, customImage, crop, qty, photos }) =>
  size === PACK ? { isCustom: true, size, qty, prints: photos.map((p) => ({ public_id: p.public_id, crop: p.crop, filter: p.filter, caption: p.caption, copies: p.copies })) } : isCustom ? { isCustom: true, size, qty, crop: crop || undefined, customImage: { public_id: customImage.public_id } } : { productId, size, qty };

export function CartProvider({ children }) {
  const [items, setItems] = useState(read);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pricing, setPricing] = useState({ totals: null, loading: false, error: null });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage can be blocked in private mode. The cart still works for this visit.
    }
  }, [items]);

  // Keep several open tabs in step.
  useEffect(() => {
    const onStorage = (e) => e.key === STORAGE_KEY && setItems(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const request = ++latest.current;
    if (!items.length) {
      setPricing({ totals: null, loading: false, error: null });
      return undefined;
    }
    setPricing((p) => ({ ...p, loading: true, error: null }));
    const timer = setTimeout(async () => {
      try {
        const totals = await api.post('/cart/price', { items: items.map(toServerItem) });
        // Ignore answers for an older version of the cart.
        if (request !== latest.current) return;
        const lines = Object.fromEntries(totals.lines.map((line) => [items[line.index].key, line]));
        setPricing({ totals: { ...totals, lines }, loading: false, error: null });
      } catch (error) {
        if (request === latest.current) setPricing((p) => ({ ...p, loading: false, error }));
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [items, attempt]);

  const add = useCallback((item, { open = true, from } = {}) => {
    const key = keyOf(item);
    setItems((list) => {
      const existing = list.find((i) => i.key === key);
      if (!existing) return [...list, { ...item, key }];
      return list.map((i) => (i.key === key ? { ...i, qty: Math.min(MAX_QTY, i.qty + item.qty) } : i));
    });
    // from: the pressed button. The poster flies to the cart first, then the cart opens.
    flyToCart(from).then(() => open && setDrawerOpen(true));
  }, []);
  /** Put an edited polaroid pack back in its place, or add it when it is no longer there. */
  const savePack = useCallback((item) => {
    const key = keyOf(item);
    setItems((list) => (list.some((i) => i.key === key) ? list.map((i) => (i.key === key ? { ...item, key, qty: i.qty } : i)) : [...list, { ...item, key }]));
    setDrawerOpen(true);
  }, []);
  const setQty = useCallback(
    (key, qty) => setItems((list) => list.map((i) => (i.key === key ? { ...i, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : i))),
    []
  );
  const remove = useCallback((key) => setItems((list) => list.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => setItems([]), []);
  const reprice = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo(
    () => ({
      items, add, savePack, setQty, remove, clear, reprice,
      count: items.reduce((n, i) => n + i.qty, 0),
      // Something in the cart can only be paid for online
      hasCustom: items.some((i) => i.isCustom),
      totals: pricing.totals, pricing: pricing.loading, priceError: pricing.error,
      drawerOpen, setDrawerOpen,
    }),
    [items, add, savePack, setQty, remove, clear, reprice, pricing, drawerOpen]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/** price is only shown until the server answers with the real one. */
export const productToCartItem = (p, { qty = 1, size = firstOption(p.options)?.size, price = p.options.find((o) => o.size === size)?.price } = {}) => ({
  productId: p._id, slug: p.slug, title: p.title, size, price, image: p.images?.[0]?.url || '', isCustom: false, qty,
});
