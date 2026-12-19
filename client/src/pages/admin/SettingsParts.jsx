import { Trash2 } from 'lucide-react';
import Field from '../../components/Field';
import Polaroid from '../../components/polaroids/Polaroid';
import { Check } from './ui';

const number = { type: 'number', inputMode: 'numeric', required: true, min: 1 };
const SHAPES = [['1', 'Square'], ['0.8', 'Upright, 4 : 5'], ['0.75', 'Upright, 3 : 4'], ['1.25', 'Wide, 5 : 4'], ['1.3333', 'Wide, 4 : 3']];

export function PolaroidFields({ value, onChange }) {
  const bind = (name) => ({ value: value[name] ?? '', onChange: (e) => onChange({ [name]: e.target.value }) });
  const format = { widthIn: Number(value.widthIn) || 3.5, heightIn: Number(value.heightIn) || 4.2, ratio: Number(value.ratio) || 1 };
  const shapes = SHAPES.some(([v]) => Math.abs(v - value.ratio) < 0.01) ? SHAPES : [[String(value.ratio), `Own shape, ${value.ratio}`], ...SHAPES];
  const shape = shapes.find(([v]) => Math.abs(v - value.ratio) < 0.01)[0];
  return (
    <section>
      <h2 className="text-xl">Custom polaroids</h2>
      <p className="mb-4 mt-1 text-ink-soft">A pack of the customer’s own photos. Packs count towards the minimum order, never get combo offers and are always paid online.</p>
      <div className="card grid gap-5 p-4 sm:grid-cols-[1fr_9rem]">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prints in a pack" {...number} max={200} {...bind('packSize')} />
          <Field label="Price of a pack in ₹" {...number} {...bind('price')} />
          <Field label="Width in inches" {...number} inputMode="decimal" step="0.01" max={7.8} {...bind('widthIn')} />
          <Field label="Height in inches" {...number} inputMode="decimal" step="0.01" max={11.2} {...bind('heightIn')} />
          <Field label="Shape of the photo" as="select" className="col-span-2" value={shape} onChange={(e) => onChange({ ratio: e.target.value })}>{shapes.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</Field>
          <div className="col-span-2"><Check label="Customers can add captions" checked={value.captions} onChange={(e) => onChange({ captions: e.target.checked })} /></div>
          {value.captions && <Field label="Longest caption, in characters" {...number} max={60} className="col-span-2 sm:max-w-[14rem]" {...bind('captionMax')} />}
        </div>
        <div className="mx-auto w-32 sm:w-full" aria-hidden="true"><Polaroid format={format} caption={value.captions ? 'your caption' : ''} /><p className="mt-2 text-center text-sm text-ink-soft">{format.widthIn} × {format.heightIn} in</p></div>
      </div>
      <p className="mt-2 text-sm text-ink-soft">Orders already placed keep the size they were ordered in. If you change the shape of the photo, packs that are still in a cart must be saved again.</p>
    </section>
  );
}

export function DeliveryFields({ value, onChange }) {
  const day = (name, label) => <Field label={label} type="number" inputMode="numeric" min={0} max={60} placeholder="Not set" value={value[name] ?? ''} onChange={(e) => onChange({ [name]: e.target.value })} />;
  return (
    <section>
      <h2 className="text-xl">Delivery times</h2>
      <p className="mb-4 mt-1 text-ink-soft">In working days, Monday to Saturday. The product pages, FAQ, shipping policy and order page use them. Leave them empty and no time is promised.</p>
      <div className="card grid grid-cols-2 gap-3 p-4 sm:max-w-md">
        {day('dispatchMin', 'Dispatch, from')}{day('dispatchMax', 'Dispatch, to')}
        {day('travelMin', 'Delivery, from')}{day('travelMax', 'Delivery, to')}
        {day('customExtra', 'Extra for own photos')}
      </div>
    </section>
  );
}

const EMAILS = [['approved', 'Email when you approve somebody'], ['rejected', 'Email when you reject somebody']];

export function CollabFields({ value, onChange, contactEmail }) {
  const setPerk = (i, changes) => onChange({ perks: (value.perks ?? []).map((p, n) => (n === i ? { ...p, ...changes } : p)) });
  return (
    <section className="space-y-4">
      <div><h2 className="text-xl">Creator collab</h2><p className="mt-1 text-ink-soft">“What you get” on the Creator collab page, and the emails to creators.</p></div>
      <ul className="space-y-3">
        {(value.perks ?? []).map((p, i) => (
          <li key={i} className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Title" required maxLength={60} value={p.title} onChange={(e) => setPerk(i, { title: e.target.value })} />
            <Field label="Text" maxLength={160} value={p.text || ''} onChange={(e) => setPerk(i, { text: e.target.value })} />
            <button type="button" className="icon-btn text-error disabled:opacity-30" disabled={(value.perks?.length ?? 0) < 2} onClick={() => onChange({ perks: (value.perks ?? []).filter((_, n) => n !== i) })} aria-label={`Remove ${p.title || 'this card'}`}><Trash2 size={20} /></button>
          </li>
        ))}
      </ul>
      {(value.perks?.length ?? 0) < 4 && <button type="button" className="btn-outline btn-sm" onClick={() => onChange({ perks: [...(value.perks ?? []), { title: '', text: '' }] })}>Add a card</button>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="You reply within, in working days" {...number} max={60} value={value.replyDays} onChange={(e) => onChange({ replyDays: e.target.value })} />
        <Field label="Send new applications to" type="email" placeholder={contactEmail} value={value.alertEmail || ''} onChange={(e) => onChange({ alertEmail: e.target.value })} hint="Empty: your contact email" />
      </div>
      {EMAILS.map(([key, label]) => (
        <div key={key} className="card space-y-3 p-4">
          <Check label={label} checked={value[key].on} onChange={(e) => onChange({ [key]: { ...value[key], on: e.target.checked } })} />
          {value[key].on && (
            <>
              <Field label="Subject" required maxLength={120} value={value[key].subject} onChange={(e) => onChange({ [key]: { ...value[key], subject: e.target.value } })} />
              <Field label="Text" as="textarea" rows={7} required maxLength={3000} value={value[key].body} onChange={(e) => onChange({ [key]: { ...value[key], body: e.target.value } })} hint="{{first name}} and {{name}} are filled in for you." />
            </>
          )}
        </div>
      ))}
    </section>
  );
}

/** On invoices, shipping labels and order emails. */
export function BusinessFields({ value, onChange, states }) {
  const v = value || {};
  const set = (k) => (e) => onChange({ [k]: e.target.value });
  return (
    <section className="space-y-4">
      <h2 className="text-xl">Business details</h2>
      <p className="-mt-3 text-ink-soft">Printed on invoices (the From of every shipping label too). Leave GSTIN empty if you are not registered: invoices then have no tax lines.</p>
      <Field label="Business name" required maxLength={80} value={v.name || ''} onChange={set('name')} />
      <Field label="Address" as="textarea" rows={3} maxLength={400} value={v.address || ''} onChange={set('address')} hint="One line per line, as it should be printed" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="State" as="select" value={v.state || ''} onChange={set('state')} hint="Decides CGST + SGST or IGST">
          <option value="">Choose</option>{states.map((s) => <option key={s}>{s}</option>)}
        </Field>
        <Field label="Phone" type="tel" maxLength={30} value={v.phone || ''} onChange={set('phone')} />
        <Field label="Email on invoices" type="email" value={v.email || ''} onChange={set('email')} hint="Empty = the contact email" />
        <Field label="GSTIN (optional)" maxLength={15} value={v.gstin || ''} onChange={(e) => onChange({ gstin: e.target.value.toUpperCase() })} />
        {v.gstin && <Field label="GST rate (%)" type="number" min={0} max={28} step="any" value={v.gstRate ?? 12} onChange={set('gstRate')} hint="Prices include it" />}
        {v.gstin && <Field label="HSN code" maxLength={10} value={v.hsn || ''} onChange={set('hsn')} />}
      </div>
    </section>
  );
}

/** The words in the order emails that are not taken from the order itself. */
export function OrderEmailFields({ value, onChange }) {
  const v = value || {};
  return (
    <section className="space-y-4">
      <h2 className="text-xl">Order emails</h2>
      <p className="-mt-3 text-ink-soft">Sent with Resend. The confirmation goes when an order is made, Shipped and Delivered when you mark an order so. Every email shows the contact email and the reply time above.</p>
      <Field label="What happens next (in the confirmation)" as="textarea" rows={3} maxLength={600} value={v.nextSteps || ''} onChange={(e) => onChange({ nextSteps: e.target.value })} hint="The dispatch time from Delivery is added after it." />
      <Field label="Care tips (in the Delivered email)" as="textarea" rows={4} maxLength={1000} value={v.careTips || ''} onChange={(e) => onChange({ careTips: e.target.value })} hint="One tip per line" />
      <Field label="Review link (in the Delivered email)" type="url" placeholder="https://" value={v.reviewUrl || ''} onChange={(e) => onChange({ reviewUrl: e.target.value })} hint="A Google review link, for example. Empty = the shop's home page." />
    </section>
  );
}

const LISTS = [
  ['orderSources', 'Order sources', 'Where orders come from. Website orders are always "Website".'],
  ['revenueSources', 'Other revenue sources', 'For revenue that is not an order.'],
  ['expenseCategories', 'Expense categories', ''],
  ['couriers', 'Couriers', 'Suggested when you mark an order as shipped.'],
];
const toList = (text) => [...new Set(text.split('\n').map((s) => s.trim().slice(0, 40)).filter(Boolean))];

/** Lists the team chooses from. One per line; renaming one does not change entries already saved. */
export function ListFields({ value, onChange }) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl">Lists</h2>
      <p className="-mt-3 text-ink-soft">One per line. Renaming an item does not change orders or entries already saved with the old name.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {LISTS.map(([key, label, hint]) => (
          <Field key={key} label={label} as="textarea" rows={6} hint={hint || undefined} defaultValue={(value[key] || []).join('\n')} onChange={(e) => onChange({ [key]: toList(e.target.value) })} />
        ))}
      </div>
    </section>
  );
}
