import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ImagePlus, Plus, Search, Trash2, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { uploadImage } from '../../api/client';
import AddressFields, { EMPTY_ADDRESS, pickAddress, validateAddress } from '../../components/AddressFields';
import Field from '../../components/Field';
import { Row } from '../../components/CartParts';
import { BackLink, ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { useDebounced } from '../../hooks/useDebounced';
import { ADMIN } from '../../utils/adminHost';
import { checkImageFile } from '../../utils/files';
import { rupees } from '../../utils/format';
import { imageUrl } from '../../utils/image';
import { sizeLabel } from '../../utils/sizes';
import { Check, METHODS, Title } from './ui';

const SIZE_NAMES = { a5: 'A5', a4: 'A4', a3: 'A3', '13x19': '13 × 19 in', split: 'Split, 3 × A4', 'split-a3': 'Split, 3 × A3', 'split-13x19': 'Split, 3 × 13 × 19 in' };
const PHOTO_SIZES = ['a5', 'a4', 'a3', '13x19', 'split'];
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
let uid = 0;
const line = (fields) => ({ id: ++uid, qty: 1, price: '', ...fields });


/** Lines in the shape the API takes. A price left empty means the shop price. */
const toApi = (l) => {
  const price = l.price === '' || l.price === null ? null : Number(l.price);
  if (l.keep !== undefined) return { keep: l.keep, qty: Number(l.qty), price };
  if (l.extra) return { extra: true, title: l.title, qty: Number(l.qty), price: Number(l.price) || 0 };
  if (l.isCustom) return { isCustom: true, size: l.size, customImage: { public_id: l.customImage.public_id }, qty: Number(l.qty), price };
  return { productId: l.productId, size: l.size, qty: Number(l.qty), price };
};

export default function OrderForm() {
  const { id } = useParams(); // set when editing
  const navigate = useNavigate();
  const settings = useFetch('/admin/settings').data?.settings;
  const existing = useFetch(id ? `/admin/orders/${id}` : null);
  const [customer, setCustomer] = useState({ ...EMPTY_ADDRESS, userId: undefined });
  const [errors, setErrors] = useState({});
  const [lines, setLines] = useState([]);
  const [money, setMoney] = useState({ discount: '', byHand: false, extraDiscount: '', shippingFee: '' });
  const [meta, setMeta] = useState({ source: 'Instagram', instagramHandle: '', notes: '', paymentMethod: 'upi' });
  const [payment, setPayment] = useState({ status: 'unpaid', amount: '', date: today(), reference: '' });
  const [sendEmail, setSendEmail] = useState(true);
  const [priced, setPriced] = useState(null);
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  // Editing: start from the order as it is
  useEffect(() => {
    const o = existing.data?.order;
    if (!o || loaded.current) return;
    loaded.current = true;
    setCustomer({ ...pickAddress(o.shippingAddress), userId: o.user || undefined });
    setLines((o.items ?? []).map((i, n) => line({ keep: n, title: i.title, code: i.code, size: i.size, image: i.image, extra: i.extra, isCustom: i.isCustom, qty: i.qty, price: String(i.price), shopPrice: i.price })));
    setMoney({ discount: o.discountSetByHand ? String(o.discount) : '', byHand: o.discountSetByHand, extraDiscount: o.extraDiscount ? String(o.extraDiscount) : '', shippingFee: o.shippingFee ? String(o.shippingFee) : '' });
    setMeta({ source: o.source, instagramHandle: o.instagramHandle || '', notes: o.notes || '', paymentMethod: o.paymentMethod });
  }, [existing.data]);

  // Live prices from the server, the same maths it uses when saving
  const body = useMemo(() => ({
    items: lines.map(toApi),
    discount: money.byHand ? Number(money.discount) || 0 : null,
    extraDiscount: Number(money.extraDiscount) || 0,
    shippingFee: Number(money.shippingFee) || 0,
  }), [lines, money]);
  const priceKey = useDebounced(JSON.stringify(body), 350);
  useEffect(() => {
    const b = JSON.parse(priceKey);
    if (!b.items.length || b.items.some((i) => i.extra && !i.title)) { setPriced(null); return undefined; }
    let live = true;
    api.post('/admin/orders/price', { ...b, orderId: id }).then((r) => live && setPriced(r), (err) => live && setPriced({ error: err.message }));
    return () => { live = false; };
  }, [priceKey, id]);

  if (existing.error) return <ErrorState error={existing.error} onRetry={existing.reload} />;
  if (id && !existing.data) return <Spinner />;
  if (id && !existing.data.order.editable) return <ErrorState error={{ message: 'This order has left the studio, so it can no longer be changed.' }} />;

  const setLine = (lid, changes) => setLines((ls) => ls.map((l) => (l.id === lid ? { ...l, ...changes } : l)));
  const totals = priced?.totals;

  const submit = async (e) => {
    e.preventDefault();
    const problems = validateAddress(customer, ['phone', 'name', 'pincode', 'city', 'state', 'address', ...(customer.email ? ['email'] : [])]);
    setErrors(problems);
    if (Object.keys(problems).length) { toast.error('Check the customer details'); document.querySelector('[aria-invalid="true"]')?.focus(); return; }
    if (!lines.length) { toast.error('Add at least one item'); return; }
    setBusy(true);
    const { userId, ...address } = customer;
    const payload = { ...body, customer: { ...address, ...(userId ? { userId } : {}) }, ...meta };
    try {
      if (id) {
        await api.put(`/admin/orders/${id}`, payload);
        toast.success('Order updated');
        navigate(`${ADMIN}/orders/${id}`);
      } else {
        const res = await api.post('/admin/orders', { ...payload, sendEmail: sendEmail && Boolean(customer.email), payment: { status: payment.status, amount: payment.status === 'partial' ? Number(payment.amount) : undefined, date: payment.date, reference: payment.reference } });
        toast.success(`Order ${res.order.orderNumber} saved${res.emailed ? ', confirmation emailed' : ''}`);
        navigate(`${ADMIN}/orders/${res.order._id}`);
      }
    } catch (err) {
      setErrors(Object.fromEntries(Object.entries(err.fields || {}).map(([k, v]) => [k.replace(/^customer\./, ''), v])));
      toast.error(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <BackLink to={id ? `${ADMIN}/orders/${id}` : `${ADMIN}/orders`}>{id ? existing.data.order.orderNumber : 'Orders'}</BackLink>
      <div className="mt-2"><Title>{id ? `Edit ${existing.data.order.orderNumber}` : 'New order'}</Title></div>
      {!id && <p className="-mt-4 mb-6 text-ink-soft">For orders from Instagram, WhatsApp, events or anywhere else.</p>}
      {id && <p className="-mt-4 mb-6 text-ink-soft">Changes are logged on the order. If it has an invoice, a new version is made with the same number.</p>}
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <h2 className="text-lg">Customer</h2>
            <CustomerSearch onPick={(c) => { setCustomer({ ...pickAddress(c), userId: c.userId }); setErrors({}); if (c.instagramHandle) setMeta((m) => ({ ...m, instagramHandle: c.instagramHandle })); }} />
            {customer.userId && <p className="mt-3 flex items-center gap-2 text-sm"><UserRound size={16} aria-hidden="true" /> The order goes into their account. <button type="button" className="link" onClick={() => setCustomer((c) => ({ ...c, userId: undefined }))}>Do not link</button></p>}
            <div className="mt-4"><AddressFields value={customer} onChange={setCustomer} errors={errors} setErrors={setErrors} /></div>
            <p className="mt-2 text-sm text-ink-soft">Email is optional. Without one, no emails are sent.</p>
          </section>

          <section className="card p-5">
            <h2 className="text-lg">Items</h2>
            <PosterSearch onPick={(p) => setLines((ls) => [...ls, line({ productId: p._id, title: p.title, code: p.code, image: p.image, options: p.options, size: ((p.options ?? []).find((o) => o.size === 'a4') || p.options[0]).size })])} />
            {lines.length > 0 && (
              <ul className="mt-4 divide-y divide-line">
                {lines.map((l, n) => {
                  const shop = priced?.lines?.[n];
                  return (
                    <li key={l.id} className="grid grid-cols-[3.5rem_1fr_auto] gap-3 py-3">
                      {l.image ? <img src={imageUrl(l.image, 120)} alt="" className="h-16 w-14 rounded-md bg-surface object-cover" /> : <span className="flex h-16 w-14 items-center justify-center rounded-md bg-surface text-xs text-ink-soft">{l.extra ? 'Extra' : ''}</span>}
                      <div className="min-w-0">
                        {l.extra ? (
                          <input className="input !min-h-[2.25rem] !py-1.5" aria-label="Item name" placeholder="Item name" value={l.title} onChange={(e) => setLine(l.id, { title: e.target.value })} />
                        ) : <p className="font-semibold leading-snug">{l.title}{l.code && <span className="ml-1.5 text-sm font-normal text-ink-soft">{l.code}</span>}</p>}
                        <div className="mt-2 flex flex-wrap items-end gap-2">
                          {!l.extra && l.keep === undefined && (
                            <label className="text-xs font-medium">Size
                              <select className="input mt-1 !min-h-[2.25rem] !py-1.5" value={l.size} onChange={(e) => setLine(l.id, { size: e.target.value })}>
                                {(l.isCustom ? PHOTO_SIZES.map((size) => ({ size })) : l.options).map((o) => <option key={o.size} value={o.size}>{SIZE_NAMES[o.size]}{o.price ? `, ${rupees(o.price)}` : ''}</option>)}
                              </select>
                            </label>
                          )}
                          {l.keep !== undefined && !l.extra && <span className="pb-2 text-sm text-ink-soft">{sizeLabel({ size: l.size })}</span>}
                          <label className="w-20 text-xs font-medium">Qty<input type="number" min="1" max="500" inputMode="numeric" className="input mt-1 !min-h-[2.25rem] !py-1.5" value={l.qty} onChange={(e) => setLine(l.id, { qty: e.target.value })} /></label>
                          <label className="w-28 text-xs font-medium">Price each (₹)<input type="number" min="0" step="any" inputMode="decimal" className="input mt-1 !min-h-[2.25rem] !py-1.5" placeholder={shop && !l.extra ? String(shop.price) : l.extra ? '0' : 'Shop price'} value={l.price} onChange={(e) => setLine(l.id, { price: e.target.value })} /></label>
                        </div>
                      </div>
                      <div className="flex flex-col items-end justify-between">
                        <button type="button" className="icon-btn -mr-2 -mt-2" aria-label={`Remove ${l.title || 'item'}`} onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))}><Trash2 size={18} /></button>
                        {shop && <span className="font-semibold tabular-nums">{rupees(shop.price * shop.qty)}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              <PhotoButton onUploaded={(photo) => setLines((ls) => [...ls, line({ isCustom: true, title: 'Custom poster', image: photo.url, customImage: photo, size: 'a4' })])} />
              <button type="button" className="btn-outline btn-sm" onClick={() => setLines((ls) => [...ls, line({ extra: true, title: '', price: '' })])}><Plus size={16} aria-hidden="true" /> Other item</button>
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-6">
          <section className="card space-y-4 p-5">
            <h2 className="text-lg">Price</h2>
            <Check label="Type the discount instead of the offers" checked={money.byHand} onChange={(e) => setMoney({ ...money, byHand: e.target.checked, discount: e.target.checked ? String(totals?.autoDiscount ?? '') : '' })} />
            {money.byHand && <Field label="Discount (₹)" type="number" min="0" inputMode="decimal" value={money.discount} onChange={(e) => setMoney({ ...money, discount: e.target.value })} hint={totals ? `The offers would give ${rupees(totals.autoDiscount)}` : undefined} />}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Extra discount (₹)" type="number" min="0" inputMode="decimal" placeholder="0" value={money.extraDiscount} onChange={(e) => setMoney({ ...money, extraDiscount: e.target.value })} />
              <Field label="Delivery (₹)" type="number" min="0" inputMode="decimal" placeholder="0" value={money.shippingFee} onChange={(e) => setMoney({ ...money, shippingFee: e.target.value })} />
            </div>
            {priced?.error && <p className="notice-error">{priced.error}</p>}
            {totals && (
              <dl className="space-y-1.5 border-t border-line pt-4 tabular-nums">
                <Row label="Subtotal" value={rupees(totals.subtotal)} />
                {totals.discount > 0 && <Row label={totals.discountSetByHand ? 'Discount' : `Offer: ${(totals.appliedOffers ?? []).map((o) => `${o.label}${o.times > 1 ? ` × ${o.times}` : ''}`).join(', ')}`} value={`−${rupees(totals.discount)}`} />}
                {totals.extraDiscount > 0 && <Row label="Extra discount" value={`−${rupees(totals.extraDiscount)}`} />}
                <Row label="Delivery" value={totals.shippingFee ? rupees(totals.shippingFee) : 'Free'} />
                <Row className="text-lg font-bold" label="Total" value={rupees(totals.total)} />
              </dl>
            )}
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="text-lg">Where it came from</h2>
            <Field label="Source" as="select" value={meta.source} onChange={(e) => setMeta({ ...meta, source: e.target.value })}>
              {[...new Set([...(settings?.orderSources || ['Instagram']), meta.source])].map((s) => <option key={s}>{s}</option>)}
            </Field>
            <Field label="Instagram username" prefix="@" value={meta.instagramHandle} onChange={(e) => setMeta({ ...meta, instagramHandle: e.target.value.replace(/^@/, '') })} />
            <Field label="Notes for the team" as="textarea" rows={2} value={meta.notes} onChange={(e) => setMeta({ ...meta, notes: e.target.value })} />
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="text-lg">Payment</h2>
            <Field label="How they pay" as="select" value={meta.paymentMethod} onChange={(e) => setMeta({ ...meta, paymentMethod: e.target.value })}>
              {Object.entries(METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Field>
            {!id && (
              <>
                <fieldset>
                  <legend className="label">Paid so far</legend>
                  <div className="flex flex-wrap gap-2">
                    {[['unpaid', 'Not paid'], ['partial', 'Partly paid'], ['paid', 'Paid in full']].map(([v, l]) => (
                      <label key={v} className={`chip cursor-pointer ${payment.status === v ? 'chip-on' : ''}`}><input type="radio" name="paid" className="sr-only" checked={payment.status === v} onChange={() => setPayment({ ...payment, status: v })} />{l}</label>
                    ))}
                  </div>
                </fieldset>
                {payment.status === 'partial' && <Field label="Amount paid (₹)" type="number" min="1" inputMode="decimal" required value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} error={errors['payment.amount']} />}
                {payment.status !== 'unpaid' && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Date paid" type="date" max={today()} value={payment.date} onChange={(e) => setPayment({ ...payment, date: e.target.value })} />
                    <Field label="Reference or UTR" value={payment.reference} onChange={(e) => setPayment({ ...payment, reference: e.target.value })} />
                  </div>
                )}
              </>
            )}
            {id && <p className="text-sm text-ink-soft">Record payments and refunds on the order page.</p>}
          </section>

          {!id && <Check label="Email the order confirmation with the invoice" checked={sendEmail && Boolean(customer.email)} disabled={!customer.email} onChange={(e) => setSendEmail(e.target.checked)} />}
          <button className="btn-primary w-full" disabled={busy || !lines.length}>{busy ? 'Saving…' : id ? 'Save changes' : `Create order${totals ? ` for ${rupees(totals.total)}` : ''}`}</button>
        </div>
      </form>
    </>
  );
}

/** Find a customer who has an account or ordered before, by name, phone, email or Instagram. */
function CustomerSearch({ onPick }) {
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim(), 300);
  const { data } = useFetch(query.length >= 2 ? `/admin/customers?search=${encodeURIComponent(query)}` : null);
  const pick = useCallback((c) => { onPick(c); setQ(''); }, [onPick]);
  return (
    <div className="relative mt-3">
      <label htmlFor="customer-search" className="sr-only">Find a customer</label>
      <Search size={18} className="pointer-events-none absolute left-3.5 top-3.5 text-ink-soft" aria-hidden="true" />
      <input id="customer-search" type="search" className="input !pl-10" placeholder="Find a customer: name, phone, email, @instagram" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      {q.trim().length >= 2 && data && (
        <ul className="absolute inset-x-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line bg-white shadow-lg">
          {data.customers.length === 0 && <li className="p-3 text-sm text-ink-soft">No one found. Type their details below.</li>}
          {data.customers.map((c, i) => (
            <li key={i}><button type="button" className="block w-full px-4 py-2.5 text-left hover:bg-surface" onClick={() => pick(c)}>
              <span className="font-semibold">{c.name}</span> <span className="text-sm text-ink-soft">{[c.phone, c.email, c.city].filter(Boolean).join(' · ')}</span>
              <span className="block text-xs text-ink-soft">{c.note}</span>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Find a poster by name or code (142, TPA-0142). Drafts can be ordered too. */
function PosterSearch({ onPick }) {
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim(), 250);
  const { data } = useFetch(query ? `/admin/catalogue?search=${encodeURIComponent(query)}` : null);
  return (
    <div className="relative mt-3">
      <label htmlFor="poster-search" className="sr-only">Add a poster</label>
      <Search size={18} className="pointer-events-none absolute left-3.5 top-3.5 text-ink-soft" aria-hidden="true" />
      <input id="poster-search" type="search" className="input !pl-10" placeholder="Add a poster: name or code, like 142" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      {query && data && (
        <ul className="absolute inset-x-0 z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-line bg-white shadow-lg">
          {data.products.length === 0 && <li className="p-3 text-sm text-ink-soft">No poster matches.</li>}
          {data.products.map((p) => (
            <li key={p._id}><button type="button" className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface" onClick={() => { onPick(p); setQ(''); }}>
              {p.image ? <img src={imageUrl(p.image, 80)} alt="" className="h-12 w-9 rounded bg-surface object-cover" /> : <span className="h-12 w-9 rounded bg-surface" />}
              <span className="min-w-0"><span className="block truncate font-semibold">{p.title}</span><span className="text-sm text-ink-soft">{p.code}{p.isActive ? '' : ' · draft'} · from {rupees(Math.min(...p.options.map((o) => o.price)))}</span></span>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Upload the customer's photo for a photo poster. It is kept private, like the ones customers upload. */
function PhotoButton({ onUploaded }) {
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    const problem = checkImageFile(file);
    if (problem) return toast.error(problem);
    setBusy(true);
    try {
      onUploaded(await uploadImage('/admin/upload/custom', file));
    } catch (err) {
      toast.error(err.message);
    }
    setBusy(false);
  };
  return (
    <label className={`btn-outline btn-sm cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}>
      <ImagePlus size={16} aria-hidden="true" /> {busy ? 'Uploading…' : 'Photo poster'}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { if (e.target.files[0]) pick(e.target.files[0]); e.target.value = ''; }} />
    </label>
  );
}
