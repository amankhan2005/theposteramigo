import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check as Tick, Copy, Pencil, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import AddressFields, { EMPTY_ADDRESS, validateAddress } from '../../components/AddressFields';
import { InstagramIcon, WhatsAppIcon } from '../../components/BrandIcons';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { ADMIN } from '../../utils/adminHost';
import { formatDateTime, rupees } from '../../utils/format';
import { copyText } from '../../utils/instagramOrder';
import { attempt, Check, METHODS } from './ui';

const STATUSES = [['request', 'Waiting'], ['confirmed', 'Confirmed'], ['rejected', 'Rejected'], ['expired', 'Expired'], ['', 'All']];
const TONE = { request: 'bg-brand text-ink', confirmed: 'bg-ink text-white', rejected: 'bg-white text-ink-soft ring-1 ring-inset ring-line line-through', expired: 'bg-white text-ink-soft ring-1 ring-inset ring-line' };
const NAME = Object.fromEntries(STATUSES);

/**
 * Admin > Orders > Requests: orders sent from the cart through Instagram or WhatsApp, with their code (REQ-4821).
 * Confirm one when the customer has messaged you their address: it becomes a real order.
 */
export default function Requests() {
  const [params, setParams] = useSearchParams();
  const status = params.has('rstatus') ? params.get('rstatus') : 'request';
  const page = Number(params.get('rpage')) || 1;
  const query = new URLSearchParams({ ...(status && { status }), ...(params.get('rsearch') && { search: params.get('rsearch') }), page: String(page) });
  const { data, loading, error, reload } = useFetch(`/admin/requests?${query}`);
  const [dialog, setDialog] = useState(null); // { kind: 'confirm' | 'edit' | 'reject', request }
  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ rpage: '', ...changes })) v !== undefined && v !== null && (v !== '' || k === 'rstatus') ? next.set(k, v) : next.delete(k);
    setParams(next);
  };
  // From the email alert: open that request
  const asked = params.get('request');
  const [highlight, setHighlight] = useState(asked);
  useEffect(() => {
    if (!asked) return;
    setHighlight(asked);
    api.get(`/admin/requests/${asked}`).then(({ request }) => request.status === 'request' && setDialog({ kind: 'view', request }), () => {});
  }, [asked]);
  const done = (message) => { toast.success(message); setDialog(null); reload(); };

  return (
    <>
      <p className="-mt-2 mb-4 text-ink-soft">Customers send these from the cart. They message you the code (like REQ-4821) on Instagram or WhatsApp. Confirm a request once you have their address: it becomes an order with an invoice. Requests not confirmed in 7 days are marked Expired and kept.</p>
      <form role="search" className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); update({ rsearch: new FormData(e.currentTarget).get('q').trim() }); }}>
        <input name="q" type="search" defaultValue={params.get('rsearch') || ''} placeholder="Code, name, phone or @username" aria-label="Search requests" className="input max-w-md" />
        <button className="btn-dark shrink-0">Search</button>
      </form>
      <div className="scroll-row no-scrollbar mb-4 flex gap-2" role="group" aria-label="Filter requests">
        {STATUSES.map(([v, label]) => (
          <button key={label} className={`chip ${status === v ? 'chip-on' : ''}`} aria-pressed={status === v} onClick={() => update({ rstatus: v })}>
            {label}{v && data?.counts?.[v] ? <span className="ml-1.5 tabular-nums opacity-70">{data.counts[v]}</span> : null}
          </button>
        ))}
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Spinner />}
      {data && (data.requests.length ? (
        <ul className="space-y-3">
          {data.requests.map((r) => <RequestCard key={r._id} r={r} highlight={highlight === r._id} onAction={(kind) => setDialog({ kind, request: r })} />)}
        </ul>
      ) : <p className="card p-5 text-ink-soft">No requests here.</p>)}
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={(p) => update({ rpage: String(p) })} />}

      {dialog?.kind === 'view' && <Modal title={`Request ${dialog.request.code}`} onClose={() => setDialog(null)}><RequestCard r={dialog.request} onAction={(kind) => setDialog({ kind, request: dialog.request })} plain /></Modal>}
      {dialog?.kind === 'confirm' && <ConfirmRequest r={dialog.request} onClose={() => setDialog(null)} onDone={(res) => { done(`Confirmed as order ${res.order.orderNumber}${res.emailed ? ', email sent' : ''}`); }} />}
      {dialog?.kind === 'edit' && <EditRequest r={dialog.request} onClose={() => setDialog(null)} onDone={() => done('Request saved')} />}
      {dialog?.kind === 'reject' && <RejectRequest r={dialog.request} onClose={() => setDialog(null)} onDone={() => done('Request rejected')} />}
    </>
  );
}

function RequestCard({ r, onAction, highlight, plain }) {
  const c = r.customer;
  const open = r.status === 'request' || r.status === 'expired';
  const Icon = r.channel === 'whatsapp' ? WhatsAppIcon : InstagramIcon;
  return (
    <li className={`${plain ? '' : 'card p-4 sm:p-5'} list-none ${highlight ? 'ring-2 ring-ink' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-2"><strong className="text-lg">{r.code}</strong><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[r.status]}`}>{NAME[r.status]}</span><span className="inline-flex items-center gap-1 text-sm text-ink-soft"><Icon size={16} /> {r.channel === 'whatsapp' ? 'WhatsApp' : 'Instagram'}</span></p>
          <p className="text-sm text-ink-soft">{formatDateTime(r.createdAt)}</p>
        </div>
        <strong className="text-lg tabular-nums">{rupees(r.total)}</strong>
      </div>
      <p className="mt-2">
        {c.name} · <a className="link" href={`tel:+91${c.phone}`}>{c.phone}</a>
        {c.instagramHandle && <> · <a className="link" href={r.instagramUrl} target="_blank" rel="noreferrer">@{c.instagramHandle}</a></>}
        {c.email && <> · {c.email}</>}
        {(c.city || c.pincode) && <> · {[c.city, c.pincode].filter(Boolean).join(' ')}</>}
      </p>
      {r.note && <p className="mt-1 text-sm"><strong>Note:</strong> {r.note}</p>}
      <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm">
        {r.summary.items.map((l, i) => (
          <li key={i} className="flex justify-between gap-3 px-3 py-2">
            <span>{l.title}{l.code && <span className="text-ink-soft"> {l.code}</span>} <span className="text-ink-soft">· {l.sizeName} × {l.qty}</span>
              {l.slots?.length > 0 && <span className="block text-xs text-ink-soft">{l.slots.map((s) => `${s.n}. ${s.title}${s.code ? ` (${s.code})` : ''}`).join(', ')}</span>}
            </span>
            <span className="whitespace-nowrap tabular-nums">{rupees(l.price * l.qty)}</span>
          </li>
        ))}
        {r.discount > 0 && <li className="flex justify-between px-3 py-2"><span>Offers{r.appliedOffers?.length ? ` (${r.appliedOffers.map((o) => o.label).join(', ')})` : ''}</span><span>−{rupees(r.discount)}</span></li>}
      </ul>
      {r.status === 'confirmed' && r.order && <p className="mt-3 text-sm">Order <Link className="link font-semibold" to={`${ADMIN}/orders/${r.order}`}>{r.orderNumber}</Link>{r.byName && ` · confirmed by ${r.byName}`}</p>}
      {r.status === 'rejected' && <p className="mt-3 text-sm text-ink-soft">Rejected{r.byName && ` by ${r.byName}`}{r.answer && <>: &ldquo;{r.answer}&rdquo; <button type="button" className="link" onClick={() => copyText(r.answer).then((ok) => ok && toast.success('Copied'))}>Copy</button></>}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {open && <button type="button" className="btn-primary btn-sm" onClick={() => onAction('confirm')}><Tick size={16} aria-hidden="true" /> Confirm</button>}
        {r.status !== 'confirmed' && <button type="button" className="btn-outline btn-sm" onClick={() => onAction('edit')}><Pencil size={16} aria-hidden="true" /> Edit</button>}
        {open && <button type="button" className="btn-outline btn-sm" onClick={() => onAction('reject')}><X size={16} aria-hidden="true" /> Reject</button>}
        <button type="button" className="btn-outline btn-sm" onClick={() => copyText(r.whatsapp).then((ok) => toast[ok ? 'success' : 'error'](ok ? 'Order details copied' : 'Could not copy'))}><Copy size={16} aria-hidden="true" /> Copy details</button>
      </div>
    </li>
  );
}

function ConfirmRequest({ r, onClose, onDone }) {
  const c = r.customer;
  const [address, setAddress] = useState({ ...EMPTY_ADDRESS, name: c.name, phone: c.phone, email: c.email || '', city: c.city || '', pincode: c.pincode || '' });
  const [errors, setErrors] = useState({});
  const [paymentMethod, setMethod] = useState('upi');
  const [payment, setPayment] = useState({ status: 'unpaid', amount: '', reference: '' });
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const problems = validateAddress(address, ['name', 'phone', 'address', 'city', 'state', 'pincode', ...(address.email ? ['email'] : [])]);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    const res = await attempt(() => api.post(`/admin/requests/${r._id}/confirm`, {
      shippingAddress: address, paymentMethod, sendEmail: sendEmail && Boolean(address.email),
      payment: { status: payment.status, reference: payment.reference, ...(payment.status === 'partial' && { amount: Number(payment.amount) }) },
    }));
    setBusy(false);
    if (res) onDone(res);
  };
  return (
    <Modal title={`Confirm ${r.code} (${rupees(r.total)})`} onClose={onClose} footer={<button type="button" className="btn-primary w-full" disabled={busy} onClick={save}>{busy ? 'Making the order…' : 'Confirm and make the order'}</button>}>
      <p className="mb-4 text-sm text-ink-soft">The order gets the items and prices of the request, an order ID and an invoice. Fill in the address they sent you. With an email address, they get the order confirmation email.</p>
      <AddressFields value={address} onChange={setAddress} errors={errors} setErrors={setErrors} />
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Field label="Payment method" as="select" value={paymentMethod} onChange={(e) => setMethod(e.target.value)}>{Object.entries(METHODS).filter(([k]) => k !== 'razorpay').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
        <Field label="Paid so far" as="select" value={payment.status} onChange={(e) => setPayment((p) => ({ ...p, status: e.target.value }))}>
          <option value="unpaid">Nothing yet</option><option value="partial">Part of it</option><option value="paid">All of it ({rupees(r.total)})</option>
        </Field>
        {payment.status === 'partial' && <Field label="Amount paid (₹)" inputMode="decimal" value={payment.amount} onChange={(e) => setPayment((p) => ({ ...p, amount: e.target.value }))} />}
        {payment.status !== 'unpaid' && <Field label="Reference or UTR" value={payment.reference} onChange={(e) => setPayment((p) => ({ ...p, reference: e.target.value }))} />}
      </div>
      <div className="mt-4"><Check label={address.email ? 'Email the order confirmation' : 'Email the order confirmation (add an email address first)'} checked={sendEmail && Boolean(address.email)} disabled={!address.email} onChange={(e) => setSendEmail(e.target.checked)} /></div>
    </Modal>
  );
}

function EditRequest({ r, onClose, onDone }) {
  const [form, setForm] = useState({ ...r.customer, instagramHandle: r.customer.instagramHandle || '', email: r.customer.email || '', city: r.customer.city || '', pincode: r.customer.pincode || '', note: r.note || '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    const { note, ...customer } = form;
    try {
      await api.put(`/admin/requests/${r._id}`, { customer: { name: customer.name, phone: customer.phone, instagramHandle: customer.instagramHandle, email: customer.email, city: customer.city, pincode: customer.pincode }, note });
      onDone();
    } catch (err) {
      setErrors(Object.fromEntries(Object.entries(err.fields || {}).map(([k, v]) => [k.replace(/^customer\./, ''), v])));
      toast.error(err.message);
    }
  };
  return (
    <Modal title={`Edit ${r.code}`} onClose={onClose} footer={<button type="button" className="btn-primary w-full" onClick={save}>Save</button>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" value={form.name} onChange={set('name')} error={errors.name} />
        <Field label="Phone" prefix="+91" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <Field label="Instagram username" value={form.instagramHandle} onChange={set('instagramHandle')} error={errors.instagramHandle} />
        <Field label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Field label="City" value={form.city} onChange={set('city')} />
        <Field label="Pincode" value={form.pincode} onChange={set('pincode')} error={errors.pincode} />
        <Field className="sm:col-span-2" as="textarea" rows={2} label="Note" value={form.note} onChange={set('note')} />
      </div>
      <p className="mt-3 text-sm text-ink-soft">To change items or prices, confirm the request and then edit the order.</p>
    </Modal>
  );
}

function RejectRequest({ r, onClose, onDone }) {
  const [message, setMessage] = useState('');
  const save = async () => {
    const res = await attempt(() => api.post(`/admin/requests/${r._id}/reject`, { message: message.trim() }));
    if (res) {
      if (message.trim() && (await copyText(message.trim()))) toast('Message copied: paste it in their DM.');
      onDone();
    }
  };
  return (
    <Modal title={`Reject ${r.code}`} onClose={onClose} footer={<button type="button" className="btn-danger-solid w-full" onClick={save}>Reject request</button>}>
      <Field as="textarea" rows={3} label="Message for the customer (optional)" maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Sorry, this poster is out of stock right now." />
      <p className="mt-2 text-sm text-ink-soft">The request is kept as Rejected. The message is copied so you can paste it in their {r.channel === 'whatsapp' ? 'WhatsApp chat' : 'Instagram DM'}.</p>
    </Modal>
  );
}

