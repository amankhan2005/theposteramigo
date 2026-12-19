import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CircleCheck, Download, Eraser, LoaderCircle, Shuffle, Star, Undo2 } from 'lucide-react';
import api from '../../api/client';
import { isSplit } from '../../config/mockup';
import { useCart, wallKeyOf } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { useWalls } from '../../hooks/useWalls';
import { cropTo } from '../../utils/crop';
import { rupees } from '../../utils/format';
import { useOnScreen } from '../../hooks/useOnScreen';
import BottomBar from '../BottomBar';
import { InstagramIcon } from '../BrandIcons';
import { TiltLabel } from '../Heading';
import { CountUp } from '../Price';
import { DragLayer, setDropHandler } from './dnd';
import Picker from './Picker';
import { useWallDraft } from './useWallDraft';
import { LayoutCards } from './WallThumb';
import WallPreview, { FilledPill, fillPicture } from './WallPreview';
import { allWalls, describe, spotRatio, wallPrices, wallTitle } from './walls';

const poster = (product) => ({ type: 'poster', product: { _id: product._id, title: product.title, code: product.code, slug: product.slug, image: product.images?.[0]?.url || product.image, type: product.type, options: product.options } });
const shuffled = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** The next empty spot after n, going round. null when the wall is full. */
const nextEmpty = (slots, fills, n) => {
  const order = [...slots].sort((a, b) => a.n - b.n);
  const after = order.filter((s) => s.n > n).concat(order.filter((s) => s.n <= n));
  return after.find((s) => !fills[s.n])?.n ?? null;
};

/** The cart line for a finished wall. The server prices it again from the layout. */
function wallItem(wall, fills, { price, full }) {
  const slots = wall.slots.map((s) => {
    const f = fills[s.n];
    return f.type === 'poster' ? { n: s.n, productId: f.product._id } : { n: s.n, photo: { public_id: f.photo.public_id }, crop: cropTo(f.photo, f.view, spotRatio(s.size)) };
  });
  const spots = wall.slots.map((s) => {
    const f = fills[s.n];
    const picture = fillPicture(f, s.size);
    return { n: s.n, size: s.size, title: f.type === 'poster' ? f.product.title : 'Your photo', code: f.product?.code, slug: f.product?.slug, image: picture.src, crop: picture.crop, isCustom: f.type === 'photo' };
  });
  return {
    size: 'wall', qty: 1, isCustom: false,
    title: `${wallTitle(wall.name)} (${wall.slots.length} posters)`,
    image: spots.find((s) => !s.isCustom)?.image || spots[0].image,
    price, fullPrice: full,
    wall: { source: wall.source, id: wall._id, name: wall.name, slots },
    spots,
  };
}

/** Price and buttons. On phones a bar with the price and the button stays at the bottom while this is out of view. */
function Summary({ wall, complete, filled, full, price, discount, hasPhoto, draft, settings, toCart, sheetOpen }) {
  const [ref, seen] = useOnScreen();
  // The bar only shows while the builder itself is on the screen (on the home page it is one section of many)
  const [near, setNear] = useState(false);
  useEffect(() => {
    const builder = ref.current?.closest('[data-testid="wall-builder"]');
    if (!builder) return undefined;
    const watch = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting));
    watch.observe(builder);
    return () => watch.disconnect();
  }, [ref]);
  return (
    <>
        <section ref={ref} className="mt-7 rounded-xl border border-line bg-white p-5" aria-label="Your wall">
          {complete ? (
            <p className="mb-3 flex items-center gap-2 font-bold" role="status"><CircleCheck size={20} className="animate-pop fill-brand" aria-hidden="true" /> Your wall is ready</p>
          ) : (
            <p className="mb-3 text-sm text-ink-soft" role="status">{wall.slots.length - filled} of {wall.slots.length} spots still empty</p>
          )}
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <p className="leading-tight"><span className="display block text-2xl">{wallTitle(wall.name)}</span><span className="text-sm text-ink-soft">{wall.slots.length} posters, free delivery</span></p>
            <p className="text-right">
              {full && <span className="mr-2 text-ink-soft line-through tabular-nums">{rupees(full)}</span>}
              {discount > 0 && <span className="badge align-middle">{discount}% off</span>}
              <span className="display block text-[2.5rem] leading-none tabular-nums" data-testid="wall-price">{price ? <CountUp value={price} /> : '₹--'}</span>
            </p>
          </div>
          {hasPhoto && (
            <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-snug">
              <input type="checkbox" checked={draft.agreed} onChange={(e) => draft.setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
              <span>The photos on this wall are mine, or I have permission to print them.</span>
            </label>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <button type="button" className="btn-dark btn-pop min-h-[3.25rem]" onClick={(e) => toCart(e)} disabled={!price} data-testid="wall-add">
              {draft.uploading ? <><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Uploading photos</> : draft.editing ? 'Update wall in cart' : 'Add wall to cart'}
            </button>
            {!settings.websiteOrdersEnabled && <button type="button" className="btn-primary btn-pop min-h-[3.25rem]" onClick={(e) => toCart(e, { instagram: true })} disabled={!price}><InstagramIcon size={18} /> Order on Instagram</button>}
          </div>
          <p className="mt-3 text-xs text-ink-soft">Combo offers do not apply on top of a wall. It counts towards the {rupees(settings.minOrder)} minimum order.</p>
        </section>
      <BottomBar shown={near && !seen && !sheetOpen}>
        <p className="shrink-0 leading-tight"><span className="block text-lg font-bold tabular-nums">{price ? rupees(price) : '₹--'}</span><span className="text-xs text-ink-soft">{filled} of {wall.slots.length} filled</span></p>
        <button type="button" className="btn-dark flex-1" onClick={(e) => toCart(e)} disabled={!price}>{complete ? 'Add wall to cart' : 'Fill every spot'}</button>
      </BottomBar>
    </>
  );
}

/**
 * Build your wall: pick a layout, fill every spot with posters or your own photos, see the whole wall, and add it to
 * the cart as one line. The same builder is on the home page and at /build-your-wall. Everything happens here,
 * without going to another page. start is a wall to open first ("layout:<id>" or "mockup:<id>").
 */
export default function WallBuilder({ start, heading = 'h2' }) {
  const { settings } = useStore();
  const { data, error } = useWalls();
  const walls = useMemo(() => allWalls(data), [data]);
  const draft = useWallDraft();
  const { add, remove, setDrawerOpen } = useCart();
  const [shake, setShake] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false); // phones: the picker is a sheet over the lower half
  const discount = data?.discount ?? settings.wallCollectionDiscount ?? 20;

  // The wall to show: the one asked for, the one being built, or the first
  useEffect(() => {
    if (!walls.length) return;
    if (start && walls.some((w) => w.key === start) && start !== draft.wallKey) draft.chooseWall(start);
    else if (!walls.some((w) => w.key === draft.wallKey)) draft.chooseWall((walls.find((w) => w.name === 'Living room') || walls[0]).key);
  }, [walls, start]); // eslint-disable-line react-hooks/exhaustive-deps

  const wall = walls.find((w) => w.key === draft.wallKey);
  const { fills, selected } = draft;
  const filled = wall ? wall.slots.filter((s) => fills[s.n]).length : 0;
  const complete = wall && filled === wall.slots.length;
  const { price, full } = wall ? wallPrices(wall, fills, settings.prices, discount) : {};
  const hasPhoto = Object.values(fills).some((f) => f.type === 'photo');
  const slotOf = (n) => wall?.slots.find((s) => s.n === n);

  const refuse = useCallback((n, text) => {
    setShake({ n, id: Date.now() });
    toast(text, { id: 'wall-refused', icon: null });
  }, []);
  /** A split spot takes only split posters, and a normal spot only normal ones. Photos fit anywhere. */
  const fits = (slot, fill) => !fill || fill.type === 'photo' || (fill.product.type === 'split') === isSplit(slot.size);

  // A tap always picks that spot (the picker moves on to the next empty spot by itself, so a toggle would surprise)
  const pick = (n) => {
    draft.select(n);
    setSheet(true);
  };
  const choose = (product) => {
    const slot = slotOf(selected) || wall.slots.find((s) => !fills[s.n] && fits(s, poster(product)));
    if (!slot) return;
    const fill = poster(product);
    if (!fits(slot, fill)) return refuse(slot.n, isSplit(slot.size) ? 'This spot needs a split poster' : 'Split posters only go in split spots');
    draft.fill(slot.n, fill);
    const next = nextEmpty(wall.slots, { ...fills, [slot.n]: fill }, slot.n);
    draft.select(next);
    if (next === null) setSheet(false);
  };

  // What a drop does: a poster from the tray fills the spot, a spot dropped on another swaps them
  useEffect(() => {
    setDropHandler((payload, n) => {
      const target = slotOf(n);
      if (!target) return;
      if (payload.kind === 'poster') {
        const fill = poster(payload.product);
        if (!fits(target, fill)) return refuse(n, isSplit(target.size) ? 'This spot needs a split poster' : 'Split posters only go in split spots');
        draft.fill(n, fill);
        return draft.select(n);
      }
      if (payload.n === n) return undefined;
      const from = slotOf(payload.n);
      if (!fits(target, fills[payload.n]) || !fits(from, fills[n])) return refuse(n, isSplit(target.size) ? 'This spot needs a split poster' : 'Split posters only go in split spots');
      draft.swap(payload.n, n);
      return draft.select(n);
    });
    return () => setDropHandler(null);
  });

  const photo = async (file) => {
    const n = selected;
    setBusy(true);
    const problem = await draft.addPhoto(n, file);
    setBusy(false);
    if (problem) toast.error(problem);
  };

  /** Fill the empty spots with the best sellers (then the favourites), without repeating a poster. */
  const fillBest = async () => {
    setBusy(true);
    try {
      const get = (q) => api.get(`/products?${q}`).then((d) => d.products);
      const needSplit = wall.slots.some((s) => isSplit(s.size) && !fills[s.n]);
      const [best, more, splits] = await Promise.all([get('bestSeller=true&type=a4&limit=48'), get('type=a4&sort=featured&limit=48'), needSplit ? get('type=split&sort=featured&limit=24') : []]);
      const used = new Set(Object.values(fills).map((f) => f.product?._id));
      const pool = { single: [...best, ...more].filter((p) => !used.has(p._id) && used.add(p._id)), split: splits.filter((p) => !used.has(p._id)) };
      const next = {};
      for (const s of wall.slots) {
        if (fills[s.n]) continue;
        const p = (isSplit(s.size) ? pool.split : pool.single).shift();
        if (p) next[s.n] = poster(p);
      }
      if (!Object.keys(next).length) toast('No more posters to add right now');
      draft.fillMany(next);
      draft.select(null);
    } catch {
      toast.error('Could not load posters. Try again.');
    } finally {
      setBusy(false);
    }
  };

  /** Mix up the posters on the wall: each moves to another spot of its own kind. An empty wall gets random favourites. */
  const shuffle = async () => {
    if (!filled) {
      setBusy(true);
      try {
        const list = shuffled((await api.get('/products?type=a4&sort=featured&limit=48')).products);
        draft.fillMany(Object.fromEntries(wall.slots.filter((s) => !isSplit(s.size)).map((s, i) => [s.n, list[i] && poster(list[i])]).filter(([, f]) => f)));
      } catch {
        toast.error('Could not load posters. Try again.');
      } finally {
        setBusy(false);
      }
      return;
    }
    const next = {};
    for (const split of [false, true]) {
      const spots = wall.slots.filter((s) => isSplit(s.size) === split);
      const moved = shuffled(spots.map((s) => fills[s.n]));
      spots.forEach((s, i) => { if (moved[i]) next[s.n] = moved[i]; });
    }
    draft.replaceAll(next);
  };

  const toCart = async (e, { instagram = false } = {}) => {
    if (!complete) {
      const first = nextEmpty(wall.slots, fills, 0);
      if (first !== null) refuse(first, `Fill every spot first: ${wall.slots.length - filled} to go`);
      return;
    }
    if (draft.uploading) return toast('Your photos are still uploading. One moment.');
    if (hasPhoto && !draft.agreed) return toast('Please tick the box about your photos first', { id: 'rights' });
    const item = wallItem(wall, fills, { price, full });
    if (draft.editing && draft.editing !== wallKeyOf(item)) remove(draft.editing);
    add(item, { from: e.currentTarget, open: true });
    draft.setEditing(null);
    if (instagram) setDrawerOpen(true);
  };

  const download = async () => {
    setBusy(true);
    try {
      const { saveWallPicture } = await import('./wallPicture');
      await saveWallPicture(wall, fills);
    } catch {
      toast.error('Could not make the picture. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (error) return <p className="rounded-xl border border-line bg-white p-6">The walls could not be loaded. Refresh the page to try again.</p>;
  if (!wall) return <div className="grid gap-6 lg:grid-cols-[3fr_2fr]"><div className="skeleton aspect-[1.25] !rounded-xl" /><div className="skeleton h-96 !rounded-xl" /></div>;

  const Heading = heading;
  const picking = selected !== null && slotOf(selected);
  const tools = [
    [Star, 'Fill with bestsellers', fillBest, filled === wall.slots.length],
    [Shuffle, 'Shuffle', shuffle, false],
    [Undo2, 'Undo', draft.undo, !draft.canUndo],
    [Eraser, 'Clear', () => { draft.clear(); draft.select(null); }, !filled],
  ];

  return (
    <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[auto_1fr]" data-testid="wall-builder">
      <DragLayer />
      {/* Phones: the heading comes first, above the wall. Computers: it heads the right column */}
      <div className="min-w-0 lg:col-start-2 lg:row-start-1">
        <TiltLabel />
        <Heading className="section-title mt-4">Build your wall</Heading>
        <p className="mt-3 max-w-md text-ink-soft">Pick a layout, fill every spot with posters or your own photos, and see the whole wall before you order.</p>
      </div>
      {/* The wall. On computers it stays in view while the list on the right scrolls */}
      <div className="min-w-0 lg:sticky lg:top-24 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <div className="relative">
          <FilledPill filled={filled} total={wall.slots.length} />
          <WallPreview wall={wall} fills={fills} selected={selected} onPick={pick} shake={shake} uploads={draft.uploads} aspect={1.25} className="box !" />
        </div>
        <p className="mt-3 text-sm text-ink-soft" data-testid="wall-size">{describe(wall)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {tools.map(([Icon, label, run, off]) => (
            <button key={label} type="button" onClick={run} disabled={off || busy} className="btn-outline btn-sm !border"><Icon size={16} aria-hidden="true" /> {label}</button>
          ))}
          <button type="button" onClick={download} disabled={!filled || busy} className="btn-outline btn-sm !border"><Download size={16} aria-hidden="true" /> Download preview</button>
        </div>
      </div>

      <div className="min-w-0 lg:col-start-2 lg:row-start-2">
        {/* Computers: the picker takes the place of the layouts. Phones: it opens as a sheet over the lower half */}
        {picking ? (
          <div className="hidden rounded-xl border border-line bg-white p-4 lg:block">
            <Picker slot={picking} fill={fills[selected]} onChoose={choose} onPhoto={photo} onView={draft.setView} onRemove={(n) => draft.remove(n)} onClose={() => draft.select(null)} busy={busy} />
          </div>
        ) : null}
        <div className={picking ? 'lg:hidden' : ''}>
          <section className="lg:mt-0" aria-labelledby="wall-step-1">
            <h3 id="wall-step-1" className="flex items-center gap-3 text-lg font-bold"><span className={`step-num ${!filled ? 'step-num-on' : ''}`} aria-hidden="true">1</span> Pick your wall</h3>
            <div className="mt-4"><LayoutCards walls={walls} chosen={wall.key} onChoose={(key) => { draft.chooseWall(key); setSheet(false); }} prices={settings.prices} discount={discount} /></div>
          </section>
          <section className="mt-7" aria-labelledby="wall-step-2">
            <h3 id="wall-step-2" className="flex items-center gap-3 text-lg font-bold"><span className={`step-num ${filled ? 'step-num-on' : ''}`} aria-hidden="true">2</span> Fill your spots</h3>
            <p className="mt-2 text-sm text-ink-soft">Tap a spot on the wall to choose a poster or your own photo for it. You can also drag posters onto spots, and drag one spot onto another to swap them.</p>
            <button type="button" className="btn-dark btn-pop mt-4" onClick={() => pick(nextEmpty(wall.slots, fills, 0) ?? wall.slots[0].n)}>{filled ? 'Fill the next spot' : 'Start with spot 1'}</button>
          </section>
        </div>

        <Summary {...{ wall, complete, filled, full, price, discount, hasPhoto, draft, settings, toCart, sheetOpen: Boolean(picking && sheet) }} />
      </div>

      {/* Phones: the picker as a sheet. The wall stays visible above it */}
      {picking && sheet && (
        <div className="fixed inset-x-0 bottom-0 z-40 max-h-[58vh] animate-sheet overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-white px-4 pb-6 pt-3 shadow-[0_-12px_30px_-12px_rgb(17_17_17/.35)] lg:hidden" role="dialog" aria-label={`Fill spot ${selected}`}>
          <span className="mx-auto mb-2 block h-1.5 w-12 rounded-full bg-ink/20" aria-hidden="true" />
          <Picker sheet slot={picking} fill={fills[selected]} onChoose={choose} onPhoto={photo} onView={draft.setView} onRemove={(n) => draft.remove(n)} onClose={() => { draft.select(null); setSheet(false); }} busy={busy} />
        </div>
      )}
    </div>
  );
}
