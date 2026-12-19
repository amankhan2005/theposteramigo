import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import Field from '../../components/Field';
import Polaroid from '../../components/polaroids/Polaroid';
import { useFetch } from '../../hooks/useFetch';
import { attempt, Check, EMAIL_NAMES } from './ui';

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
        <Field label="Send new applications to" type="email" placeholder={contactEmail} value={value.alertEmail || ''} onChange={(e) => onChange({ alertEmail: e.target.value })} hint="Empty: the admin email (ADMIN_EMAIL), like the other alerts" />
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
      <p className="-mt-3 text-ink-soft">Text in the order emails. Every email shows the contact email and the reply time below, and the business address in its footer.</p>
      <Field label="What happens next (in the confirmation)" as="textarea" rows={3} maxLength={600} value={v.nextSteps || ''} onChange={(e) => onChange({ nextSteps: e.target.value })} hint="The dispatch time from Delivery is added after it." />
      <Field label="Care tips (in the Delivered email)" as="textarea" rows={4} maxLength={1000} value={v.careTips || ''} onChange={(e) => onChange({ careTips: e.target.value })} hint="One tip per line" />
    </section>
  );
}

const LISTS = [
  ['orderSources', 'Order sources', 'Where orders come from. Website orders are always "Website".'],
  ['revenueSources', 'Other revenue sources', 'For revenue that is not an order.'],
  ['expenseCategories', 'Expense categories', ''],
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

/**
 * Couriers: a name, and the courier's tracking page with {id} where the tracking ID goes. The Track your order
 * button in the emails and on the order page is built from it, unless a full link is pasted on the order.
 */
export function CourierFields({ value, onChange }) {
  const list = (value || []).map((c) => (typeof c === 'string' ? { name: c, trackingUrl: '' } : c));
  const edit = (i, changes) => onChange(list.map((c, n) => (n === i ? { ...c, ...changes } : c)));
  return (
    <section id="couriers" className="space-y-4">
      <h2 className="text-xl">Couriers</h2>
      <p className="-mt-3 text-ink-soft">Suggested when you mark an order as shipped. Put <code className="rounded bg-surface px-1">{'{id}'}</code> in the tracking link where the tracking ID goes.</p>
      <ul className="space-y-3">
        {list.map((c, i) => (
          <li key={i} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
            <Field label="Name" required maxLength={40} value={c.name} onChange={(e) => edit(i, { name: e.target.value })} />
            <Field label="Tracking link" type="url" placeholder="https://www.example.com/track/{id}" value={c.trackingUrl || ''} onChange={(e) => edit(i, { trackingUrl: e.target.value })} />
            <button type="button" className="btn-outline btn-sm" onClick={() => onChange(list.filter((_, n) => n !== i))} aria-label={`Remove ${c.name || 'courier'}`}>Remove</button>
          </li>
        ))}
      </ul>
      {list.length < 20 && <button type="button" className="btn-outline btn-sm" onClick={() => onChange([...list, { name: '', trackingUrl: '' }])}>Add a courier</button>}
    </section>
  );
}

/** When the review emails go, and the optional thank-you code for every approved review. */
export function ReviewFields({ value, onChange }) {
  const v = value || {};
  const num = (k) => (e) => onChange({ [k]: e.target.value === '' ? '' : Number(e.target.value) });
  return (
    <section id="reviews" className="space-y-4">
      <h2 className="text-xl">Reviews</h2>
      <p className="-mt-3 text-ink-soft">After an order is delivered, the customer gets an email asking how the posters look, with stars to tap. Never for cancelled or returned orders, and never after they reviewed or turned review emails off.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ask for a review (days after delivery)" type="number" min={0} max={60} required value={v.requestDays ?? 3} onChange={num('requestDays')} />
        <Field label="Reminder (days after the request)" type="number" min={0} max={60} required value={v.reminderDays ?? 7} onChange={num('reminderDays')} hint="0 = no reminder" />
      </div>
      <Check label="Thank-you code for every approved review" checked={Boolean(v.reward)} onChange={(e) => onChange({ reward: e.target.checked })} />
      {v.reward && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discount code" required maxLength={30} value={v.rewardCode || ''} onChange={(e) => onChange({ rewardCode: e.target.value.toUpperCase() })} hint="Sent when you approve a review, whatever the rating" />
          <Field label="Discount (%)" type="number" min={1} max={90} required value={v.rewardPercent ?? 10} onChange={num('rewardPercent')} />
          <p className="text-sm text-ink-soft sm:col-span-2">There are no codes at checkout yet: the email asks the customer to put the code in their next order note or Instagram message, and you take it off by hand.</p>
        </div>
      )}
    </section>
  );
}

const AUDIENCE = { customer: 'To the customer', creator: 'To creators', admin: 'To you' };
const PROVIDER = { resend: 'Sending with Resend', outbox: 'Not sending: saved in server/outbox (development)', none: 'Not sending: RESEND_API_KEY or MAIL_FROM is missing on Render' };

/**
 * Settings > Emails: is sending set up, a switch for each automatic email, a sample of every email to look at,
 * and "Send test email", which sends every one of them to the admin email (ADMIN_EMAIL on Render).
 */
export function EmailSettings({ value, onChange }) {
  const { data } = useFetch('/admin/emails/setup');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const v = value || {};
  const setup = data;
  const test = async () => {
    setBusy(true);
    setResults(null);
    const res = await attempt(() => api.post('/admin/emails/test', {}, { timeout: 120000 }));
    setBusy(false);
    if (res) {
      setResults(res);
      const failed = res.results.filter((r) => !r.ok).length;
      if (failed) toast.error(`${failed} of ${res.results.length} test emails failed. See the list.`);
      else toast.success(`${res.results.length} test emails sent to ${res.to.join(', ')}`);
    }
  };
  const show = async (type) => {
    if (!type) return setPreview(null);
    setPreview({ loading: true });
    try {
      setPreview(await api.get(`/admin/emails/test/${type}`));
    } catch (err) {
      setPreview({ error: err.message });
    }
  };
  return (
    <section id="emails" className="space-y-4">
      <h2 className="text-xl">Emails</h2>
      {setup && (
        <div className={`rounded-xl border p-4 text-sm ${setup.provider === 'resend' && setup.adminEmail ? 'border-line' : 'border-error/50 bg-error/5'}`}>
          <p className="font-semibold">{PROVIDER[setup.provider] || setup.provider}</p>
          <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr]">
            <dt className="text-ink-soft">From</dt><dd className="break-all">{setup.from || 'MAIL_FROM is not set'}</dd>
            <dt className="text-ink-soft">Replies go to</dt><dd className="break-all">{setup.replyTo || 'the contact email below (MAIL_REPLY_TO is not set)'}</dd>
            <dt className="text-ink-soft">Alerts and tests go to</dt><dd className="break-all">{setup.adminEmails?.length ? setup.adminEmails.join(', ') : 'ADMIN_EMAIL is not set on Render'}</dd>
            <dt className="text-ink-soft">Delivery reports</dt><dd>{setup.webhook ? 'On (Resend webhook)' : 'Off (RESEND_WEBHOOK_SECRET is not set)'}</dd>
          </dl>
          <p className="mt-2 text-ink-soft">The sending domain must be verified in Resend, or Resend refuses every email. Send a test to check: the list below shows Resend&rsquo;s exact answer.</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-dark" disabled={busy || !setup?.adminEmail} onClick={test}>{busy ? 'Sending… (about 10 seconds)' : 'Send test email'}</button>
        <label className="sr-only" htmlFor="email-preview">Look at an email</label>
        <select id="email-preview" className="select-pill" defaultValue="" onChange={(e) => show(e.target.value)}>
          <option value="">Look at an email…</option>
          {Object.entries(EMAIL_NAMES).filter(([k]) => k !== 'invoice').map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
      </div>
      <p className="-mt-2 text-sm text-ink-soft">The test sends a sample of every email, with &ldquo;[Test]&rdquo; in the subject, to the address above. Nothing is sent to customers.</p>
      {results && (
        <ul className="divide-y divide-line rounded-xl border border-line text-sm">
          {results.results.map((r) => (
            <li key={r.type} className="flex flex-wrap justify-between gap-2 px-3 py-2"><span>{r.name}</span><span className={r.ok ? 'text-success' : 'font-semibold text-error'}>{r.ok ? 'Sent' : r.error}</span></li>
          ))}
        </ul>
      )}
      {preview && (
        <div className="rounded-xl border border-line">
          {preview.loading ? <p className="p-4 text-ink-soft">Loading…</p> : preview.error ? <p className="p-4 text-error">{preview.error}</p> : (
            <>
              <p className="border-b border-line px-3 py-2 text-sm"><strong>Subject:</strong> {preview.subject}</p>
              <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[36rem] w-full rounded-b-xl bg-white" />
            </>
          )}
        </div>
      )}
      <fieldset className="space-y-4">
        <legend className="mb-2 font-semibold">Automatic emails</legend>
        <p className="-mt-2 text-sm text-ink-soft">Each one goes once per event (an order, a payment, a cancellation), is retried if sending fails, and shows in Admin &gt; Emails. Untick one to stop it. The creator Approved and Not this time emails are switched in Collab above.</p>
        {Object.entries(AUDIENCE).map(([who, title]) => (
          <div key={who}>
            <p className="mb-1.5 text-sm font-semibold text-ink-soft">{title}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(setup?.switches || []).filter((s) => s.to === who).map((s) => (
                <Check key={s.key} label={s.name} checked={v[s.key] !== false} onChange={(e) => onChange({ [s.key]: e.target.checked })} />
              ))}
            </div>
          </div>
        ))}
      </fieldset>
    </section>
  );
}
