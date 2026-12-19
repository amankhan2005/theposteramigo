import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import api from '../../api/client';
import Field from '../../components/Field';
import { ErrorState, Spinner } from '../../components/States';
import { inches, sheetOf, SIZE_KEYS, SIZES, SPLIT_SIZES } from '../../config/mockup';
import { useStore } from '../../context/StoreContext';
import { useFetch } from '../../hooks/useFetch';
import { STATES } from '../../utils/states';
import { BusinessFields, CollabFields, CourierFields, DeliveryFields, EmailSettings, ListFields, OrderEmailFields, PolaroidFields, ReviewFields } from './SettingsParts';
import { attempt, Check, Title } from './ui';
import SetPrices from './SetPrices';

const GROUPS = [
  ['Single posters', "The same for posters from the shop and for customers' own photos.", SIZE_KEYS.map((size) => [size, size === '13x19' ? inches(size) : `${SIZES[size].name}, ${inches(size)}`])],
  ['Split sets', 'The price of all three panels together. Leave a price empty and that size is not sold.', SPLIT_SIZES.map((size) => [size, `3 × ${sheetOf(size).name}`])],
];
const KINDS = [
  ['single', 'Combo offers for single posters', 'The cart picks the mix that frees the most posters. The lowest-priced ones are free.'],
  ['split', 'Combo offers for split sets', 'Split sets are counted on their own. Without an offer here, every set costs its full price.'],
];

export default function Settings() {
  const { reloadSettings } = useStore();
  const { data, error, reload } = useFetch('/admin/settings');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(data.settings); }, [data]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!form) return <Spinner />;

  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const setOffer = (i, changes) => set({ offers: (form.offers ?? []).map((o, n) => (n === i ? { ...o, ...changes } : changes.bestValue && o.kind === form.offers[i].kind ? { ...o, bestValue: false } : o)) });
  /** Swap with the next or previous offer of the same kind. */
  const moveOffer = (i, way) => {
    const offers = [...(form.offers ?? [])];
    let to = i + way;
    while (offers[to] && offers[to].kind !== offers[i].kind) to += way;
    if (!offers[to]) return;
    [offers[i], offers[to]] = [offers[to], offers[i]];
    set({ offers });
  };
  const number = { type: 'number', min: 0, inputMode: 'numeric', required: true };

  const submit = async (e) => {
    e.preventDefault();
    const { prices, compareAt, offers, minOrder, paper, announcementText, contactEmail, replyTime, delivery, polaroids, collab, websiteOrdersEnabled, polaroidsEnabled, business, orderEmails, emails, orderSources, revenueSources, expenseCategories, couriers, reviews, wallCollectionDiscount } = form;
    const pocket = { name: form.pocket?.name || 'Pocket', active: Boolean(form.pocket?.active), inCombo: Boolean(form.pocket?.inCombo) };
    setBusy(true);
    const res = await attempt(() => api.put('/admin/settings', { prices, compareAt, offers, minOrder, paper, announcementText, contactEmail, replyTime, delivery, polaroids, collab, websiteOrdersEnabled, polaroidsEnabled, business, orderEmails, emails, orderSources, revenueSources, expenseCategories, couriers: (couriers || []).filter((c) => c.name?.trim()), reviews, pocket, wallCollectionDiscount }), 'Settings saved');
    setBusy(false);
    if (res) { setForm(res.settings); reloadSettings(); }
  };
  return (
    <>
      <Title>Settings</Title>
      <form onSubmit={submit} className="max-w-2xl space-y-9">
        <section>
          <h2 className="text-xl">What the shop offers</h2>
          <p className="mt-1 text-ink-soft">Switching something off hides it everywhere. Nothing is deleted, so switching it back on brings it back as it was.</p>
          <div className="card mt-4 divide-y divide-line">
            <div className="p-4">
              <Check label="Take orders on the website" checked={Boolean(form.websiteOrdersEnabled)} onChange={(e) => set({ websiteOrdersEnabled: e.target.checked })} />
              <p className="mt-1 text-sm text-ink-soft">{form.websiteOrdersEnabled ? 'Customers check out and pay on the website.' : 'Off: the cart has an Order on Instagram button that copies the order, and checkout is closed, also to the API.'}</p>
            </div>
            <div className="p-4">
              <Check label="Sell custom polaroids" checked={Boolean(form.polaroidsEnabled)} onChange={(e) => set({ polaroidsEnabled: e.target.checked })} />
              <p className="mt-1 text-sm text-ink-soft">{form.polaroidsEnabled ? 'The polaroid page, menu links, questions and Polaroid samples are shown.' : 'Off: no page, link, question or home section about polaroids is shown, and packs cannot be ordered.'}</p>
            </div>
          </div>
        </section>
        <section>
          <h2 className="text-xl">Prices in ₹</h2>
          <p className="mt-1 text-ink-soft">Orders already placed keep their old price. The old price is shown struck through with a Sale badge, only when it is higher than the price. Use a price you really sold at.</p>
          {GROUPS.map(([title, note, sizes]) => (
            <div key={title} className="card mt-4 p-4">
              <h3>{title}</h3>
              <p className="text-sm text-ink-soft">{note}</p>
              <div className="mt-3 space-y-3">
                {sizes.map(([size, label]) => (
                  <fieldset key={size} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[11rem_1fr_1fr]">
                    <legend className="float-left col-span-2 font-medium sm:col-span-1 sm:pb-3">{label}</legend>
                    <Field label="Price" {...number} min={1} required={!['split-a3', 'split-13x19'].includes(size)} placeholder="Not sold" value={form.prices[size] ?? ''} onChange={(e) => set({ prices: { ...form.prices, [size]: e.target.value } })} />
                    <Field label="Old price (optional)" {...number} min={1} required={false} value={form.compareAt?.[size] ?? ''} onChange={(e) => set({ compareAt: { ...form.compareAt, [size]: e.target.value } })} />
                  </fieldset>
                ))}
              </div>
            </div>
          ))}
          <div className="card mt-4 p-4">
            <Field label="Split set of a customer's own photo, 3 × A4" {...number} min={1} className="max-w-sm" value={form.prices.customSplit} onChange={(e) => set({ prices: { ...form.prices, customSplit: e.target.value } })} />
          </div>
        </section>
        {KINDS.map(([kind, title, note]) => (
          <section key={kind}>
            <h2 className="text-xl">{title}</h2>
            <p className="mb-4 mt-1 text-ink-soft">{note}</p>
            <ul className="space-y-3">
              {(form.offers ?? []).map((o, i) => o.kind === kind && (
                <li key={i} className="card p-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-[5rem_5rem_1fr]">
                    <Field label="Buy" {...number} min={1} value={o.buy} onChange={(e) => setOffer(i, { buy: e.target.value })} />
                    <Field label="Get free" {...number} min={1} value={o.free} onChange={(e) => setOffer(i, { free: e.target.value })} />
                    <Field label="Name shown to customers" className="col-span-2 sm:col-span-1" maxLength={60} placeholder={`Buy ${o.buy} Get ${o.free} Free`} value={o.label || ''} onChange={(e) => setOffer(i, { label: e.target.value })} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                    <Check label="On" checked={o.isActive} onChange={(e) => setOffer(i, { isActive: e.target.checked })} />
                    <Check label="Best value" checked={Boolean(o.bestValue)} onChange={(e) => setOffer(i, { bestValue: e.target.checked })} />
                    <span className="ml-auto flex">
                      <button type="button" className="icon-btn" aria-label="Show this offer earlier" onClick={() => moveOffer(i, -1)}><ArrowUp size={20} /></button>
                      <button type="button" className="icon-btn" aria-label="Show this offer later" onClick={() => moveOffer(i, 1)}><ArrowDown size={20} /></button>
                      <button type="button" className="icon-btn text-error" aria-label={`Remove ${o.label || 'this offer'}`} onClick={() => set({ offers: (form.offers ?? []).filter((_, n) => n !== i) })}><Trash2 size={20} /></button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-outline btn-sm mt-3" onClick={() => set({ offers: [...(form.offers ?? []), { kind, buy: 2, free: 1, label: '', bestValue: false, isActive: true }] })}>Add an offer</button>
          </section>
        ))}
        <section>
          <h2 className="text-xl">Minimum order in ₹</h2>
          <p className="mb-4 mt-1 text-ink-soft">Counted after combo offers. Orders below it cannot be placed. 0 switches the rule off. Delivery is always free.</p>
          <Field label="Minimum order" {...number} className="max-w-[12rem]" value={form.minOrder} onChange={(e) => set({ minOrder: e.target.value })} />
        </section>
        <section>
          <h2 className="text-xl">Pocket posters</h2>
          <p className="mb-4 mt-1 text-ink-soft">Every poster and customer photo also comes in Pocket size, A6 (10.5 × 14.8 cm). Sets and walls do not. The price is under Prices above.</p>
          <div className="card space-y-3 p-4">
            <Check label="Sell pocket posters" checked={Boolean(form.pocket?.active)} onChange={(e) => set({ pocket: { ...form.pocket, active: e.target.checked } })} />
            <Field label="Name shown to customers" className="max-w-sm" maxLength={30} value={form.pocket?.name ?? 'Pocket'} onChange={(e) => set({ pocket: { ...form.pocket, name: e.target.value } })} />
            <Check label="Count pocket posters in the combo offers for single posters" checked={Boolean(form.pocket?.inCombo)} onChange={(e) => set({ pocket: { ...form.pocket, inCombo: e.target.checked } })} />
            <p className="text-sm text-ink-soft">{form.pocket?.inCombo ? 'On: a pocket poster counts like a single poster, and can be the free one.' : 'Off: pocket posters never count for offers, but they do count towards the minimum order.'}</p>
          </div>
        </section>
        <section>
          <h2 className="text-xl">Build your wall</h2>
          <p className="mb-4 mt-1 text-ink-soft">A wall costs the price of every poster in it, minus this discount, rounded to the nearest rupee. Combo offers do not apply on top, but walls count towards the minimum order. Layouts are in Wall layouts and Mockups.</p>
          <Field label="Wall discount in %" {...number} max={90} className="max-w-[12rem]" value={form.wallCollectionDiscount ?? 20} onChange={(e) => set({ wallCollectionDiscount: e.target.value })} />
        </section>
        <PolaroidFields value={form.polaroids} onChange={(changes) => set({ polaroids: { ...form.polaroids, ...changes } })} />
        <DeliveryFields value={form.delivery} onChange={(changes) => set({ delivery: { ...form.delivery, ...changes } })} />
        <CollabFields value={form.collab} onChange={(changes) => set({ collab: { ...form.collab, ...changes } })} contactEmail={form.contactEmail} />
        <BusinessFields value={form.business} states={STATES} onChange={(changes) => set({ business: { ...form.business, ...changes } })} />
        <OrderEmailFields value={form.orderEmails} onChange={(changes) => set({ orderEmails: { ...form.orderEmails, ...changes } })} />
        <EmailSettings value={form.emails} onChange={(changes) => set({ emails: { ...form.emails, ...changes } })} />
        <ReviewFields value={form.reviews} onChange={(changes) => set({ reviews: { ...form.reviews, ...changes } })} />
        <CourierFields value={form.couriers} onChange={(couriers) => set({ couriers })} />
        <ListFields value={form} onChange={set} />
        <section className="space-y-4">
          <h2 className="text-xl">Shop details</h2>
          <Field label="Announcement bar" maxLength={160} value={form.announcementText} onChange={(e) => set({ announcementText: e.target.value })} hint="Leave empty to hide the bar. {{minimum order}} shows the amount above." />
          <Field label="Paper" maxLength={120} placeholder="300 GSM matte" value={form.paper || ''} onChange={(e) => set({ paper: e.target.value })} hint="Shown in the details of every poster. Leave it empty to hide it." />
          <Field label="Contact email" type="email" required value={form.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} />
          <Field label="When you reply" maxLength={80} placeholder="Monday to Saturday, 10 am to 7 pm" value={form.replyTime || ''} onChange={(e) => set({ replyTime: e.target.value })} hint="Shown next to the contact buttons, after “We reply”. Leave it empty to hide it." />
        </section>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
      </form>
      <div className="mt-12 max-w-2xl"><SetPrices /></div>
    </>
  );
}
