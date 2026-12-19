import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import Field from '../../components/Field';
import { BackLink, ErrorState, Spinner } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useFetch } from '../../hooks/useFetch';
import { sheetOf, SIZE_KEYS, SIZES, SPLIT_SIZES } from '../../config/mockup';
import { rupees } from '../../utils/format';
import { CategoryOptions, useShelves } from './shelves';
import { attempt, Check, ImageUploader, Title } from './ui';
import { ADMIN } from '../../utils/adminHost';

const BLANK = { title: '', description: '', category: '', categories: [], featured: false, type: 'a4', price: '', setSize: 'a4', compareAt: {}, images: [], tags: '', counterpart: '', isBestSeller: false, isActive: true, stockStatus: 'in_stock' };

export default function ProductForm() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const { settings } = useStore();
  const shelves = useShelves().data;
  const { data, error, reload } = useFetch(isNew ? null : `/admin/products/${id}`);
  const all = useFetch('/admin/products?limit=100').data?.products || [];
  const [form, setForm] = useState(isNew ? BLANK : null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    const p = data.product;
    setForm({ ...BLANK, ...p, price: p.price ?? '', compareAt: p.compareAt || {}, tags: (p.tags ?? []).join(', '), categories: p.categories || [], counterpart: p.counterpart || '' });
  }, [data]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!form) return <Spinner />;

  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const bind = (name) => ({ value: form[name], onChange: (e) => set({ [name]: e.target.value }) });

  const set_ = form.type === 'set';
  const sizes = form.type === 'split' ? SPLIT_SIZES : set_ ? [] : SIZE_KEYS;

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      title: form.title, description: form.description, category: form.category, categories: form.categories, featured: form.featured, type: form.type,
      price: form.type === 'a4' || form.price === '' ? null : Number(form.price),
      ...(set_ && { setSize: form.setSize || 'a4' }),
      compareAt: Object.fromEntries(sizes.map((size) => [size, form.compareAt[size] ?? null])),
      images: (form.images ?? []).map(({ url, public_id }) => ({ url, public_id })),
      tags: form.tags.split(','), counterpart: form.counterpart || null,
      isBestSeller: form.isBestSeller, isActive: form.isActive, stockStatus: form.stockStatus,
    };
    setBusy(true);
    const ok = await attempt(() => (isNew ? api.post('/admin/products', body) : api.put(`/admin/products/${id}`, body)), 'Product saved');
    setBusy(false);
    if (ok) navigate(`${ADMIN}/products`);
  };
  const options = all.filter((p) => p.type !== form.type && p._id !== id);

  return (
    <>
      <BackLink to={`${ADMIN}/products`}>Products</BackLink>
      <div className="mt-2"><Title>{isNew ? 'Add product' : 'Edit product'}</Title></div>
      <form onSubmit={submit} className="max-w-3xl space-y-6">
        <section>
          <h2 className="label">Images</h2>
          <ImageUploader images={form.images} max={set_ ? 24 : 8} onChange={(images) => set({ images })} />
          <p className="mt-2 text-sm text-ink-soft">{set_ ? 'One image per poster in the set, in A4 shape. The first is the cover. Up to 24.' : form.type === 'split' ? 'Upload one wide image (about 63 × 29.7). The shop cuts it into three panels.' : 'The main image should be the poster itself in A4 shape (21 × 29.7). For a sharp 13 × 19 inch print it needs at least 1950 × 2850 pixels.'}</p>
        </section>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Title" required maxLength={120} className="sm:col-span-2" {...bind('title')} />
          <Field label="Description" as="textarea" rows={3} className="sm:col-span-2" {...bind('description')} />
          <Field label="Category" as="select" required {...bind('category')}>
            <option value="">Choose a category</option>
            {shelves && <CategoryOptions shelves={shelves} />}
          </Field>
          <Field label="Type" as="select" value={form.type} onChange={(e) => set({ type: e.target.value, counterpart: '' })}>
            <option value="a4">Single poster, all five sizes</option><option value="split">Split poster</option><option value="set">Set of posters, sold whole</option>
          </Field>
          {set_ ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price of the set" type="number" min="1" inputMode="numeric" placeholder="Not sold" hint="Without a price the set is not for sale." {...bind('price')} />
              <Field label="Each poster" as="select" {...bind('setSize')}><option value="a5">A5</option><option value="a4">A4</option><option value="a3">A3</option><option value="13x19">13 × 19 in</option></Field>
            </div>
          ) : form.type === 'split'
            ? <Field label="Own price (optional)" type="number" min="1" inputMode="numeric" placeholder={String(settings.prices.split)} hint={`For 3 × A4. Leave empty to use the standard price, ${rupees(settings.prices.split)}.`} {...bind('price')} />
            : <div><p className="label">Price</p><p className="text-ink-soft">{SIZE_KEYS.map((size) => `${SIZES[size].name} ${rupees(settings.prices[size])}`).join(', ')}. Change these in Settings.</p></div>}
          <Field label="Stock" as="select" {...bind('stockStatus')}><option value="in_stock">In stock</option><option value="out_of_stock">Out of stock</option></Field>
          <Field label="Tags" placeholder="sunset, beach, retro" hint="Separate with commas. Used by search." {...bind('tags')} />
          {!set_ && (
            <Field label={`Same design as ${form.type === 'a4' ? 'a split poster' : 'a single poster'}`} as="select" hint="Links the two on the product page." {...bind('counterpart')}>
              <option value="">Not available</option>
              {options.filter((p) => p.type !== 'set').map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
            </Field>
          )}
        </div>
        {shelves && (
          <fieldset>
            <legend className="label">Also show it in (optional)</legend>
            <div className="grid max-h-64 gap-x-6 gap-y-4 overflow-y-auto rounded-xl border border-line p-4 sm:grid-cols-3">
              {shelves.collections.filter((c) => (c.categories ?? []).some((x) => x._id !== form.category)).map((c) => (
                <div key={c._id}>
                  <p className="mb-1.5 text-sm font-bold">{c.name}</p>
                  {(c.categories ?? []).filter((x) => x._id !== form.category).map((x) => (
                    <label key={x._id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="h-4 w-4 accent-ink" checked={(form.categories ?? []).includes(x._id)} onChange={(e) => set({ categories: e.target.checked ? [...(form.categories ?? []), x._id] : (form.categories ?? []).filter((v) => v !== x._id) })} /> {x.name}</label>
                  ))}
                </div>
              ))}
            </div>
          </fieldset>
        )}
        {!set_ && <fieldset>
          <legend className="label">Old price, shown struck through (optional)</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {sizes.map((size) => <Field key={size} label={form.type === 'split' ? `3 × ${sheetOf(size).name}` : SIZES[size].name} type="number" min="0" inputMode="numeric" placeholder={String(settings.compareAt?.[size] ?? 'None')} value={form.compareAt[size] ?? ''} onChange={(e) => set({ compareAt: { ...form.compareAt, [size]: e.target.value } })} />)}
          </div>
          <p className="mt-1.5 text-sm text-ink-soft">Leave empty to use the one from Settings. 0 means this product is never on sale. It must be higher than the price to show.</p>
        </fieldset>}
        <div className="flex flex-wrap gap-6">
          <Check label="Visible in shop" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
          <Check label="Pinned to the front" checked={form.featured} onChange={(e) => set({ featured: e.target.checked })} />
          <Check label="Best seller" checked={form.isBestSeller} onChange={(e) => set({ isBestSeller: e.target.checked })} />
        </div>
        <button className="btn-primary" disabled={busy || !(form.images?.length ?? 0)}>{busy ? 'Saving…' : 'Save product'}</button>
        {!(form.images?.length ?? 0) && <p className="text-sm text-ink-soft">Add at least one image to save.</p>}
      </form>
    </>
  );
}
