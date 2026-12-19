import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { ADMIN_HOST } from '../utils/adminHost';
import { useAuth } from './AuthContext';
import { DEFAULT_SIZE } from '../config/mockup';
import { flyToCart } from '../utils/flyToCart';
import { PACK } from '../utils/polaroid';
import { firstOption } from '../utils/sizes';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const STORAGE_KEY = 'tpa_cart';
const OWNER_KEY = 'tpa_cart_owner'; // whose cart is in this browser: a user id, or empty for a guest
export const MAX_QTY = 50;
const SAVE_DELAY = 500;
const RETRY_DELAYS = [2000, 5000, 10000, 30000];

/** A wall is the same line only with the same layout and the same thing in every spot (as on the server). */
export const wallKeyOf = ({ wall }) => `wall:${wall.source}:${wall.id}:${wall.slots.map((s) => `${s.n}=${s.productId || s.photo?.public_id}`).join(',')}`;

const keyOf = (item) => {
  const { isCustom, customImage, crop, productId, size, packId } = item;
  if (size === 'wall') return wallKeyOf(item);
  return size === PACK ? `pack:${packId}` : isCustom ? `custom:${size}:${customImage.public_id}:${crop ? [crop.x, crop.y, crop.w, crop.rotate] : ''}` : `${productId}:${size}`;
};

// Carts saved before there were sizes have a type ("a4" or "split") and no size
const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.filter((i) => i?.qty > 0 && (i.productId || i.customImage || i.photos?.length || i.wall?.slots?.length)).map((i) => (i.size ? i : { ...i, size: i.type || DEFAULT_SIZE })).map((i) => ({ ...i, key: keyOf(i) }));
  } catch {
    return [];
  }
};

/** What the server needs to price an item. Prices are left out on purpose: the server sets them. */
export const toServerItem = ({ productId, size, isCustom, customImage, crop, qty, photos, wall }) =>
  size === 'wall' ? { size, qty, wall: { source: wall.source, id: wall.id, slots: wall.slots.map(({ n, productId: p, photo, crop: c }) => (photo ? { n, photo: { public_id: photo.public_id }, crop: c } : { n, productId: p })) } }
    : size === PACK ? { isCustom: true, size, qty, prints: photos.map((p) => ({ public_id: p.public_id, crop: p.crop, filter: p.filter, caption: p.caption, copies: p.copies })) } : isCustom ? { isCustom: true, size, qty, crop: crop || undefined, customImage: { public_id: customImage.public_id } } : { productId, size, qty };

const owner = () => { try { return localStorage.getItem(OWNER_KEY) || ''; } catch { return ''; } };
const setOwner = (id) => { try { localStorage.setItem(OWNER_KEY, id || ''); } catch { /* private mode */ } };
// Polaroid packs stay in the browser that made them: their photos are kept there while they are edited
const isPack = (i) => i.size === PACK;
const fromServer = (list) => list.map((i) => ({ ...i, key: keyOf(i) }));
const tellRemoved = (removed) => removed?.length && toast(`Removed from your cart, no longer available: ${removed.join(', ')}`, { id: 'cart-removed', duration: 6000 });

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState(read);
  const [syncing, setSyncing] = useState(false);
  // Logged in: the cart is also kept on the server, so every device shows the same one
  const account = !ADMIN_HOST && !authLoading ? user?._id || '' : null; // null = not known yet
  const ready = useRef(false); // the server cart has been loaded for this account
  const changed = useRef(0); // goes up on every change made here; a save or load that is older is ignored
  const saved = useRef(0);
  const timer = useRef(null);
  const tries = useRef(0);
  const latestItems = useRef(items);
  latestItems.current = items;

  const keepPacks = (server) => [...fromServer(server), ...latestItems.current.filter(isPack)];

  /** Send the whole cart. Optimistic: the screen already shows it. On failure, try again a little later. */
  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const version = changed.current;
    try {
      const res = await api.put('/cart', { items: latestItems.current.filter((i) => !isPack(i)).map(toServerItem) });
      tries.current = 0;
      saved.current = Math.max(saved.current, version);
      tellRemoved(res.removed);
      if (res.removed?.length && changed.current === version) setItems(keepPacks(res.items));
    } catch (err) {
      if (err.status === 401 || err.status === 400) return; // logged out, or a cart the server cannot take
      timer.current = setTimeout(save, RETRY_DELAYS[Math.min(tries.current++, RETRY_DELAYS.length - 1)]);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** The server's cart replaces this one, unless something changed here that is not saved yet. */
  const load = useCallback(async () => {
    const version = changed.current;
    if (saved.current < version) return; // a save is on its way and has the newer cart
    try {
      const res = await api.get('/cart');
      if (changed.current !== version) return;
      tellRemoved(res.removed);
      setItems(keepPacks(res.items));
    } catch { /* keep what is on screen */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Logging in or out, or opening the shop already logged in
  useEffect(() => {
    if (account === null) return undefined;
    ready.current = false;
    clearTimeout(timer.current);
    if (!account) {
      // Logged out: this browser forgets the account's cart (it is still saved for the next login)
      if (owner()) { setItems([]); setOwner(''); }
      return undefined;
    }
    let live = true;
    const guest = owner() === '' ? latestItems.current : [];
    setSyncing(true);
    (async () => {
      try {
        // A guest cart joins the saved one; the cart of this same account is simply loaded again
        const res = guest.some((i) => !isPack(i))
          ? await api.post('/cart/merge', { items: guest.filter((i) => !isPack(i)).map(toServerItem) })
          : await api.get('/cart');
        if (!live) return;
        const packs = owner() === '' || owner() === account ? latestItems.current.filter(isPack) : [];
        setOwner(account);
        tellRemoved(res.removed);
        setItems([...fromServer(res.items), ...packs]);
        saved.current = changed.current;
        ready.current = true;
      } catch {
        if (live) { setOwner(account); ready.current = true; } // carry on; the next change saves the cart
      } finally {
        if (live) setSyncing(false);
      }
    })();
    return () => { live = false; };
  }, [account]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back to the tab (say, after adding posters on the phone): show what changed elsewhere
  useEffect(() => {
    if (!account) return undefined;
    const onShow = () => document.visibilityState === 'visible' && ready.current && load();
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('focus', onShow);
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('focus', onShow);
    };
  }, [account, load]);

  // Every change made here is saved half a second later
  useEffect(() => {
    if (!account || !ready.current || changed.current <= saved.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_DELAY);
  }, [items, account, save]);
  useEffect(() => () => clearTimeout(timer.current), []);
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
    changed.current++;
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
    changed.current++;
    setItems((list) => (list.some((i) => i.key === key) ? list.map((i) => (i.key === key ? { ...item, key, qty: i.qty } : i)) : [...list, { ...item, key }]));
    setDrawerOpen(true);
  }, []);
  const setQty = useCallback((key, qty) => {
    changed.current++;
    setItems((list) => list.map((i) => (i.key === key ? { ...i, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : i)));
  }, []);
  const remove = useCallback((key) => { changed.current++; setItems((list) => list.filter((i) => i.key !== key)); }, []);
  const clear = useCallback(() => { changed.current++; setItems([]); }, []);
  const reprice = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo(
    () => ({
      items, add, savePack, setQty, remove, clear, reprice, syncing,
      count: items.reduce((n, i) => n + i.qty, 0),
      // Something in the cart can only be paid for online
      hasCustom: items.some((i) => i.isCustom || i.wall?.slots.some((s) => s.photo)),
      totals: pricing.totals, pricing: pricing.loading, priceError: pricing.error,
      drawerOpen, setDrawerOpen,
    }),
    [items, add, savePack, setQty, remove, clear, reprice, syncing, pricing, drawerOpen]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/** price is only shown until the server answers with the real one. */
export const productToCartItem = (p, { qty = 1, size = firstOption(p.options)?.size, price = p.options.find((o) => o.size === size)?.price } = {}) => ({
  productId: p._id, slug: p.slug, title: p.title, size, price, image: p.images?.[0]?.url || '', isCustom: false, qty,
});
