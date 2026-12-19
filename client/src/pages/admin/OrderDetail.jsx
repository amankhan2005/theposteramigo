import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronDown, Download, FileArchive, FileText, Mail, Pencil, Printer, RotateCw, Trash2, Undo2, XCircle } from 'lucide-react';
import { InstagramIcon } from '../../components/BrandIcons';
import toast from 'react-hot-toast';
import api, { API_URL } from '../../api/client';
import Field from '../../components/Field';
import { Row } from '../../components/CartParts';
import LineImage from '../../components/LineImage';
import { imageUrl } from '../../utils/image';
import Modal from '../../components/Modal';
import Polaroid from '../../components/polaroids/Polaroid';
import { BackLink, ErrorState, PartBoundary, Spinner } from '../../components/States';
import { isSplit } from '../../config/mockup';
import { useFetch } from '../../hooks/useFetch';
import { ADMIN } from '../../utils/adminHost';
import { formatDate, formatDateTime, rupees, whatsappLink } from '../../utils/format';
import { downloadUrl } from '../../utils/image';
import { normalizeOrderView } from '../../utils/orderShape';
import { FILTERS, PACK } from '../../utils/polaroid';
import { sizeLabel, sizeOf } from '../../utils/sizes';
import { openFile, PrintLabels } from './Orders';
import { CancelDialog, downloadFile, downloadFiles } from './OrderTools';
import { attempt, Check, courierNames, EMAIL_NAMES, markAs, METHODS, nextStatus, PaymentBadge, STATUS, STATUS_EMAIL, StatusBadge, Title } from './ui';

export const EMAILS = [['confirmed', 'Order confirmed'], ['invoice', 'Invoice'], ['printing', 'Printing'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['tracking', 'Tracking details'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'], ['review_request', 'Review request'], ['cancelled', 'Cancelled'], ['refunded', 'Refunded'], ['custom', 'Custom message']];
const EMAIL_STATUS = { queued: 'Waiting', sending: 'Sending', retrying: 'Will retry', sent: 'Sent', failed: 'Failed', skipped: 'Not sent', delivered: 'Delivered', bounced: 'Bounced', complained: 'Marked as spam' };
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/** One broken part of an old or odd order shows a short note instead of blanking the whole page. */
export default function OrderDetailPage() {
  const { id } = useParams();
  return <PartBoundary key={id} name="this order"><OrderDetail /></PartBoundary>;
}

function OrderDetail() {
  const { id } = useParams();
  const { data, error, reload } = useFetch(`/admin/orders/${id}`);
  const settings = useFetch('/admin/settings').data?.settings;
  const [view, setView] = useState(null);
  const [dialog, setDialog] = useState(null); // { kind: 'status' | 'payment' | 'email' | 'labels', ... }
  useEffect(() => { if (data) setView(normalizeOrderView(data)); }, [data]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!view) return <Spinner />;
  const { order, emails, invoices, files } = view;
  const a = order.shippingAddress ?? {};
  const close = () => setDialog(null);
  /** Run a change; the answer is the whole order again. */
  const run = async (action, success) => {
    const res = await attempt(action, success);
    if (res && res.order) {
      setView(normalizeOrderView(res));
      if (res.email?.status === 'failed' || res.email?.status === 'retrying') toast.error(`The email did not go yet: ${res.email.error}. It is retried by itself; see Emails below.`, { duration: 8000 });
      else if (res.email?.status === 'skipped') toast(`No email sent: ${res.email.error}`);
    }
    return res;
  };
  const next = nextStatus(order.orderStatus);
  const firstName = (a.name || '').split(' ')[0];
  const changeTo = (status) => {
    if (status === 'cancelled') return setDialog({ kind: 'cancel' });
    setDialog({ kind: 'status', status });
  };
  const waMessage = `Hi ${firstName}, an update on your Poster Amigo order ${order.orderNumber}: ${(STATUS[order.orderStatus] || order.orderStatus || '').toLowerCase()}.${order.trackingId ? ` Tracking ID: ${order.trackingId}` : ''}${order.trackingLink ? ` ${order.trackingLink}` : ''}`;

  return (
    <>
      <BackLink to={`${ADMIN}/orders`}>Orders</BackLink>
      <div className="mt-2"><Title action={<div className="flex flex-wrap gap-2"><StatusBadge status={order.orderStatus} /><PaymentBadge status={order.paymentStatus} /></div>}>{order.orderNumber}</Title></div>
      <p className="-mt-4 mb-5 text-ink-soft">
        {formatDateTime(order.createdAt)} · {order.source}
        {order.instagramHandle && <> · <a className="link" href={`https://www.instagram.com/${order.instagramHandle}/`} target="_blank" rel="noreferrer">@{order.instagramHandle}</a></>}
        {order.invoice?.number && <> · Invoice {order.invoice.number}{order.invoice.version > 1 ? ` (v${order.invoice.version})` : ''}</>}
      </p>
      {!order.confirmed && <p className="mb-5 rounded-xl border border-ink/30 bg-surface p-4 font-medium text-ink">This online payment was never finished. Do not print it. Record a payment if they paid another way, or cancel it.</p>}

      {/* What to do next */}
      <div className="card mb-6 flex flex-wrap items-center gap-2 p-3">
        {next && order.confirmed && <button className="btn-primary btn-sm w-full sm:w-auto" onClick={() => changeTo(next)}>Next step: {markAs(next)}</button>}
        <label className="sr-only" htmlFor="status">Change status</label>
        <select id="status" className="select-pill" value="" onChange={(e) => e.target.value && changeTo(e.target.value)}>
          <option value="">Change status…</option>
          {Object.entries(STATUS).filter(([v]) => v !== order.orderStatus && (v !== 'cancelled' || order.cancellable)).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <Menu label={<><Mail size={16} aria-hidden="true" /> Send email</>}>
          {EMAILS.map(([type, name]) => <button key={type} role="menuitem" className="block w-full px-4 py-2.5 text-left hover:bg-surface" onClick={() => setDialog({ kind: 'email', type })}>{name}</button>)}
        </Menu>
        <Menu label={<><FileText size={16} aria-hidden="true" /> Invoice</>} disabled={!order.confirmed}>
          <button role="menuitem" className="block w-full px-4 py-2.5 text-left hover:bg-surface" onClick={() => openFile(`/admin/orders/${id}/invoice.pdf`)}>Open to print</button>
          <a role="menuitem" className="block px-4 py-2.5 hover:bg-surface" href={`${API_URL}/admin/orders/${id}/invoice.pdf?download=1`}>Download PDF</a>
          {(invoices ?? []).slice(1).map((v) => <button key={v.version} role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm text-ink-soft hover:bg-surface" onClick={() => openFile(`/admin/orders/${id}/invoice.pdf?version=${v.version}`)}>Version {v.version}, {formatDate(v.createdAt)}</button>)}
        </Menu>
        <button className="btn-outline btn-sm" onClick={() => setDialog({ kind: 'labels' })}><Printer size={16} aria-hidden="true" /> Label</button>
        {order.editable && <Link to={`${ADMIN}/orders/${id}/edit`} className="btn-outline btn-sm"><Pencil size={16} aria-hidden="true" /> Edit order</Link>}
        {files.length > 0 && <button type="button" className="btn-outline btn-sm" onClick={() => downloadFiles([id])}><FileArchive size={16} aria-hidden="true" /> Download all (ZIP)</button>}
        {order.cancellable && <button type="button" className="btn-danger btn-sm sm:ml-auto" onClick={() => setDialog({ kind: 'cancel' })}><XCircle size={16} aria-hidden="true" /> Cancel order</button>}
        {order.undoCancel && <button type="button" className="btn-outline btn-sm sm:ml-auto" onClick={() => window.confirm('Bring this order back to the status it had? The invoice gets a new version without the Cancelled stamp.') && run(() => api.post(`/admin/orders/${id}/uncancel`), 'The order is back')}><Undo2 size={16} aria-hidden="true" /> Undo cancel</button>}
      </div>
      {order.orderStatus === 'cancelled' && order.cancellation?.at && (
        <p className="mb-6 rounded-xl border border-line bg-surface p-4">
          <strong>Cancelled</strong> {formatDateTime(order.cancellation.at)}{order.cancellation.byName && ` by ${order.cancellation.byName}`}: {order.cancellation.reason}{order.cancellation.note && ` (${order.cancellation.note})`}.
          {order.cancellation.refundLater && order.balance?.net > 0 && <> {rupees(order.balance.net)} is still to refund: use Record payment &gt; Refund.</>}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-6">
          <PartBoundary name="items"><Items order={order} files={files} /></PartBoundary>
          <PartBoundary name="payments"><Payments order={order} onAdd={(kind) => setDialog({ kind: 'payment', payment: kind })} onRemove={(p) => window.confirm(`Remove this ${p.kind} of ${rupees(p.amount)}? It is kept in the activity log.`) && run(() => api.delete(`/admin/orders/${id}/payments/${p._id}`), 'Removed')} /></PartBoundary>
          <PartBoundary name="emails"><Emails emails={emails} scheduled={view.scheduled} customerLink={order.customerLink} onScheduled={async (j, action) => { if (await attempt(() => api.post(`/admin/emails/scheduled/${j._id}/${action}`), action === 'send' ? 'Done' : 'Cancelled')) reload(); }} onRetry={(e) => attempt(() => api.post(`/admin/emails/${e._id}/retry`)).then((r) => { if (r) { toast[r.email.status === 'sent' ? 'success' : 'error'](r.email.status === 'sent' ? 'Email sent' : `Still failing: ${r.email.error}`); reload(); } })} /></PartBoundary>
          <PartBoundary name="timeline"><Timeline order={order} /></PartBoundary>
        </div>
        <div className="min-w-0 space-y-6">
          <PartBoundary name="customer"><section className="card p-5">
            <h2 className="text-lg">Customer</h2>
            <address className="mt-2 select-all break-words not-italic leading-relaxed">{a.name}<br />{a.address}<br />{a.landmark && <>Landmark: {a.landmark}<br /></>}{a.city}, {a.state} {a.pincode}<br />{a.phone}</address>
            {a.email ? <p className="mt-1 break-all text-ink-soft">{a.email}</p> : <p className="mt-1 text-sm text-ink-soft">No email, so no emails can be sent.</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={whatsappLink(`91${a.phone}`, waMessage)} target="_blank" rel="noreferrer" className="btn-outline btn-sm">WhatsApp</a>
              {order.instagramHandle && <a href="https://ig.me/m/theposteramigo" target="_blank" rel="noreferrer" className="btn-outline btn-sm"><InstagramIcon size={16} /> Instagram DMs</a>}
              <a href={`tel:+91${a.phone}`} className="btn-outline btn-sm">Call</a>
            </div>
          </section></PartBoundary>
          <PartBoundary name="shipping"><Shipping order={order} couriers={settings?.couriers || []} onSave={(body) => run(() => api.put(`/admin/orders/${id}/shipping`, body), 'Shipping details saved')} trackingOn={settings?.emails?.tracking !== false} /></PartBoundary>
          <PartBoundary name="notes"><Notes order={order} onSave={(notes) => run(() => api.put(`/admin/orders/${id}/notes`, { notes }), 'Notes saved')} /></PartBoundary>
        </div>
      </div>

      {dialog?.kind === 'status' && <StatusDialog order={order} status={dialog.status} couriers={settings?.couriers || []} settings={settings} emails={emails} onClose={close} onSave={async (body) => (await run(() => api.post(`/admin/orders/${id}/status`, body), `Marked as ${STATUS[body.status].toLowerCase()}`)) && close()} />}
      {dialog?.kind === 'payment' && <PaymentDialog order={order} kind={dialog.payment} onClose={close} onSave={async (body) => (await run(() => api.post(`/admin/orders/${id}/payments`, body), body.kind === 'refund' ? 'Refund recorded' : 'Payment recorded')) && close()} />}
      {dialog?.kind === 'email' && <EmailDialog order={order} type={dialog.type} onClose={close} onSent={(res) => { setView(normalizeOrderView(res)); close(); }} />}
      {dialog?.kind === 'cancel' && <CancelDialog order={order} onClose={close} onSave={async (body) => (await run(() => api.post(`/admin/orders/${id}/cancel`, body), 'Order cancelled')) && close()} />}
      {dialog?.kind === 'labels' && <PrintLabels ids={[id]} onClose={close} onPacked={() => setDialog({ kind: 'status', status: 'packed' })} />}
    </>
  );
}

/** A button that opens a small list. Closes on a click outside or Escape. */
function Menu({ label, children, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" className="btn-outline btn-sm" aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen((o) => !o)}>{label} <ChevronDown size={16} aria-hidden="true" /></button>
      {open && <div role="menu" className="absolute left-0 z-30 mt-1 min-w-[12rem] overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg" onClick={() => setOpen(false)}>{children}</div>}
    </div>
  );
}

function Items({ order, files = [] }) {
  return (
    <section className="card p-5" aria-label="Items">
      <ul className="divide-y divide-line">
        {(order.items ?? []).map((i, n) => (
          <li key={n} className="flex gap-4 py-4 first:pt-0">
            {i.extra ? <span className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg bg-surface text-xs text-ink-soft">Extra</span> : <LineImage line={i} alt={i.title} className="h-28 w-24" />}
            <div className="min-w-0">
              <p className="font-semibold">{i.title}{i.code && <span className="ml-2 text-sm font-normal text-ink-soft">{i.code}</span>}</p>
              <p className="text-sm text-ink-soft">{!i.extra && <><strong className="text-ink">{sizeLabel(i, { long: true })}</strong> · </>}{rupees(i.price)} × <strong className="text-ink">{i.qty}</strong> = {rupees(i.price * i.qty)}</p>
              {i.size === PACK ? <PackFiles item={i} line={n} order={order} /> : i.isCustom && <CustomImage item={i} orderNumber={order.orderNumber} />}
              <LineFiles files={files.filter((f) => f.line === n + 1)} orderId={order._id} />
              {i.wall && (
                <div className="mt-2">
                  <p className="text-sm text-ink-soft">{i.wall.name}{i.wall.fullPrice > i.price && <> · full price <s>{rupees(i.wall.fullPrice)}</s></>}</p>
                  <ol className="mt-2 grid gap-2 sm:grid-cols-2">
                    {(i.wall.slots ?? []).map((s) => (
                      <li key={s.n} className="flex items-start gap-2.5 rounded-lg border border-line p-2 text-sm">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold">{s.n}</span>
                        {!s.isCustom && s.image && <img src={imageUrl(s.image, 120)} alt="" className="h-12 w-9 rounded object-cover" />}
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{s.isCustom ? 'Customer photo' : s.title}{s.code && <span className="ml-1 text-xs text-ink-soft">{s.code}</span>}</span>
                          <span className="block text-ink-soft">{sizeLabel({ size: s.size }, { long: true })}</span>
                          {s.isCustom && s.customImage && <CustomImage item={{ ...s, size: s.size }} orderNumber={`${order.orderNumber}-spot-${s.n}`} />}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {(order.items ?? []).some((i) => i.size === PACK) && !order.photosRemovedAt && (
        <p className="border-t border-line py-4"><a href={`${API_URL}/admin/orders/${order._id}/photos.zip`} className="btn-outline btn-sm"><FileArchive size={16} aria-hidden="true" /> Download originals (ZIP)</a></p>
      )}
      <dl className="space-y-1.5 border-t border-line pt-4 tabular-nums">
        <Row label="Subtotal" value={rupees(order.subtotal)} />
        {order.discount > 0 && <Row label={order.discountSetByHand || !order.appliedOffers?.length ? 'Discount' : `Offer (${order.appliedOffers.map((o) => `${o.label}${o.times > 1 ? ` × ${o.times}` : ''}`).join(', ')})`} value={`−${rupees(order.discount)}`} />}
        {order.extraDiscount > 0 && <Row label="Extra discount" value={`−${rupees(order.extraDiscount)}`} />}
        <Row label="Delivery" value={order.shippingFee ? rupees(order.shippingFee) : 'Free'} />
        <Row className="text-lg font-bold" label="Total" value={rupees(order.total)} />
      </dl>
    </section>
  );
}

/** "Download print file": the full-size files of one line, each from a signed link that lasts 30 minutes. */
function LineFiles({ files, orderId }) {
  const [open, setOpen] = useState(false);
  if (!files.length) return null;
  const [first, ...more] = files;
  const button = (f) => <button key={f.key} type="button" className="btn-outline btn-sm" title={f.name} onClick={() => downloadFile(orderId, f.key)}><Download size={16} aria-hidden="true" /> {f === first && more.length === 0 ? 'Download print file' : f.label}</button>;
  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {button(first)}
      {more.length > 0 && (open ? more.map(button) : <button type="button" className="link text-sm" onClick={() => setOpen(true)}>{more.length} more file{more.length === 1 ? '' : 's'}</button>)}
    </div>
  );
}

function Payments({ order, onAdd, onRemove }) {
  const balance = order.balance ?? { net: 0, due: 0, overpaid: 0 };
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg">Payments</h2>
        <span className="text-sm text-ink-soft">{METHODS[order.paymentMethod]}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-surface p-3"><p className="text-sm text-ink-soft">Paid</p><p className="text-xl font-bold tabular-nums">{rupees(balance.net)}</p></div>
        <div className={`rounded-lg p-3 ${balance.due > 0 ? 'bg-brand' : 'bg-surface'}`}><p className="text-sm">Balance due</p><p className="text-xl font-bold tabular-nums">{rupees(balance.due)}</p></div>
      </div>
      {balance.overpaid > 0 && <p className="mt-2 text-sm font-medium">Paid {rupees(balance.overpaid)} more than the total.</p>}
      {order.payments?.length > 0 && (
        <ul className="mt-4 divide-y divide-line">
          {order.payments.map((p) => (
            <li key={p._id} className="flex items-start justify-between gap-3 py-2.5">
              <span className="min-w-0 text-sm">
                <strong className={p.kind === 'refund' ? 'text-error' : ''}>{p.kind === 'refund' ? 'Refund ' : ''}{p.kind === 'refund' ? '−' : ''}{rupees(p.amount)}</strong> · {METHODS[p.method]} · {formatDate(p.date)}
                {p.reference && <span className="block break-all text-ink-soft">Ref: {p.reference}</span>}
                {p.note && <span className="block text-ink-soft">{p.note}</span>}
              </span>
              <button type="button" className="icon-btn -mr-2 -mt-2 shrink-0" aria-label={`Remove ${p.kind} of ${rupees(p.amount)}`} onClick={() => onRemove(p)}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-dark btn-sm" onClick={() => onAdd('payment')}>Record payment</button>
        {balance.net > 0 && <button className="btn-outline btn-sm" onClick={() => onAdd('refund')}>Record refund</button>}
      </div>
    </section>
  );
}

const SCHEDULED = { scheduled: 'Scheduled', sending: 'Sending', sent: 'Sent', skipped: 'Not sent', cancelled: 'Cancelled', failed: 'Failed' };

function Emails({ emails, scheduled = [], customerLink, onRetry, onScheduled }) {
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">Emails</h2>
        {customerLink && <a className="link text-sm" href={customerLink} target="_blank" rel="noreferrer">The customer's order page</a>}
      </div>
      {scheduled.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-lg bg-surface px-3">
          {scheduled.map((j) => (
            <li key={j._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="min-w-0">
                <strong>{EMAIL_NAMES[j.type] || j.type}</strong> · {SCHEDULED[j.status] || j.status}
                <span className="block text-ink-soft">{j.status === 'scheduled' ? `Goes ${formatDateTime(j.dueAt)}` : `${formatDateTime(j.doneAt || j.updatedAt)}${j.reason ? `: ${j.reason}` : ''}`}</span>
              </span>
              {j.status === 'scheduled' && (
                <span className="flex gap-2">
                  <button type="button" className="btn-outline btn-sm" onClick={() => onScheduled(j, 'send')}>Send now</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => onScheduled(j, 'cancel')}>Cancel</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!emails?.length ? <p className="mt-2 text-sm text-ink-soft">No emails yet.</p> : (
        <ul className="mt-2 divide-y divide-line">
          {emails.map((e) => {
            const bad = ['failed', 'bounced', 'complained', 'retrying', 'skipped'].includes(e.status);
            return (
              <li key={e._id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <strong>{EMAIL_NAMES[e.type] || e.type}</strong>{e.auto ? '' : ' (sent by hand)'} · <span className={bad ? 'font-semibold text-error' : ''}>{EMAIL_STATUS[e.status]}</span>
                  <span className="block break-all text-ink-soft">{e.to || 'no address'} · {formatDateTime(e.sentAt || e.createdAt)}</span>
                  {e.error && <span className="block text-error">{e.error}</span>}
                </span>
                {['failed', 'retrying', 'bounced', 'skipped'].includes(e.status) && <button className="btn-outline btn-sm shrink-0" onClick={() => onRetry(e)}><RotateCw size={16} aria-hidden="true" /> Retry</button>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Timeline({ order }) {
  return (
    <section className="card p-5">
      <h2 className="text-lg">Timeline</h2>
      {!order.timeline?.length && <p className="mt-2 text-sm text-ink-soft">Nothing recorded yet. Older orders have no timeline.</p>}
      <ol className="mt-3 space-y-3 border-l-2 border-line pl-4 empty:hidden">
        {[...(order.timeline ?? [])].reverse().map((t, i) => (
          <li key={i} className="relative text-sm">
            <span className="absolute -left-[1.3rem] top-1.5 h-2.5 w-2.5 rounded-full bg-ink" aria-hidden="true" />
            <p className="font-medium">{t.text}</p>
            <p className="text-ink-soft">{formatDateTime(t.at)}{t.byName ? ` · ${t.byName}` : ''}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Shipping({ order, couriers, onSave, trackingOn }) {
  const [form, setForm] = useState({ courier: order.courier, trackingId: order.trackingId, trackingUrl: order.trackingUrl });
  useEffect(() => setForm({ courier: order.courier, trackingId: order.trackingId, trackingUrl: order.trackingUrl }), [order.courier, order.trackingId, order.trackingUrl]);
  const changed = form.courier !== order.courier || form.trackingId !== order.trackingId || form.trackingUrl !== order.trackingUrl;
  return (
    <form className="card space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
      <h2 className="text-lg">Shipping</h2>
      {order.shippedAt && <p className="text-sm text-ink-soft">Shipped {formatDateTime(order.shippedAt)}{order.deliveredAt ? `, delivered ${formatDateTime(order.deliveredAt)}` : ''}</p>}
      <Field label="Courier" list="order-couriers" value={form.courier} onChange={(e) => setForm({ ...form, courier: e.target.value })} />
      <datalist id="order-couriers">{courierNames(couriers).map((c) => <option key={c} value={c} />)}</datalist>
      <Field label="Tracking ID" value={form.trackingId} onChange={(e) => setForm({ ...form, trackingId: e.target.value })} />
      <Field label="Tracking link (optional)" type="url" placeholder="https://" hint="Empty: built from the courier's link in Settings > Couriers" value={form.trackingUrl} onChange={(e) => setForm({ ...form, trackingUrl: e.target.value })} />
      {order.trackingLink && <a className="link block break-all text-sm" href={order.trackingLink} target="_blank" rel="noreferrer">Open the courier's tracking page</a>}
      {changed && ['shipped', 'out_for_delivery'].includes(order.orderStatus) && form.trackingId && form.trackingId !== order.trackingId && (
        <p className="rounded-lg bg-surface p-3 text-sm">{trackingOn ? `Saving emails the customer "${order.trackingId ? 'Updated tracking details' : 'Your tracking details are here'}".` : 'The tracking email is switched off in Settings > Emails.'}</p>
      )}
      {changed && <button className="btn-dark btn-sm w-full">Save shipping details</button>}
    </form>
  );
}

function Notes({ order, onSave }) {
  const [notes, setNotes] = useState(order.notes || '');
  useEffect(() => setNotes(order.notes || ''), [order.notes]);
  return (
    <form className="card space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); onSave(notes); }}>
      <Field as="textarea" rows={3} label="Notes for the team" hint="Never shown to the customer" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {notes !== (order.notes || '') && <button className="btn-dark btn-sm w-full">Save notes</button>}
    </form>
  );
}

/**
 * Every status change: the courier and tracking for Shipped, then a preview of the email that goes out, with
 * "Email the customer" ticked. The email is sent once per order and status; its switch is in Settings > Emails.
 */
export function StatusDialog({ order, status, couriers, settings, emails = [], onClose, onSave }) {
  const type = STATUS_EMAIL[status];
  const ship = status === 'shipped';
  const names = courierNames(couriers);
  const [form, setForm] = useState({ courier: order.courier || '', trackingId: order.trackingId || '', trackingUrl: order.trackingUrl || '' });
  const [later, setLater] = useState(false);
  const switchedOff = type && settings?.emails?.[type] === false;
  const alreadySent = type && emails.some((e) => e.type === type && e.auto && ['sent', 'delivered', 'queued', 'sending', 'retrying'].includes(e.status));
  const canEmail = Boolean(type && order.shippingAddress?.email && !switchedOff && !alreadySent);
  const [sendEmail, setSendEmail] = useState(canEmail);
  const [preview, setPreview] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const shipping = ship ? (later ? { courier: form.courier } : form) : {};
  useEffect(() => {
    if (!type) return undefined;
    const timer = setTimeout(() => {
      const q = new URLSearchParams({ status, ...(ship && { courier: shipping.courier || '', trackingId: shipping.trackingId || '', trackingUrl: shipping.trackingUrl || '' }) });
      api.get(`/admin/orders/${order._id}/emails/${type}/preview?${q}`).then(setPreview, (err) => setPreview({ error: err.message }));
    }, 400);
    return () => clearTimeout(timer);
  }, [order._id, type, status, ship, later, shipping.courier, shipping.trackingId, shipping.trackingUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await onSave({ status, sendEmail: canEmail && sendEmail, ...(ship ? { ...shipping, later: later || !form.courier.trim() } : {}) });
    setBusy(false);
  };
  const title = markAs(status);
  return (
    <Modal place={type ? 'wide' : undefined} title={title} onClose={onClose} footer={<button form="status-form" className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : `${title}${canEmail && sendEmail ? ' and email' : ''}`}</button>}>
      <form id="status-form" onSubmit={submit} className={type ? 'grid gap-5 lg:grid-cols-[18rem_1fr]' : 'space-y-4'}>
        <div className="space-y-4">
          <p className="text-sm text-ink-soft">{STATUS[order.orderStatus]} → <strong className="text-ink">{STATUS[status]}</strong>. It is added to the order's activity.</p>
          {ship && (
            <>
              <Field label="Courier" list="status-couriers" value={form.courier} onChange={(e) => setForm({ ...form, courier: e.target.value })} placeholder="Choose or type" />
              <datalist id="status-couriers">{names.map((c) => <option key={c} value={c} />)}</datalist>
              <Check label="Add tracking later" checked={later} onChange={(e) => setLater(e.target.checked)} />
              {!later && (
                <>
                  <Field label="Tracking ID" value={form.trackingId} onChange={(e) => setForm({ ...form, trackingId: e.target.value })} />
                  <Field label="Tracking link (optional)" type="url" placeholder="https://" hint="Leave empty to build it from the courier's link in Settings > Couriers" value={form.trackingUrl} onChange={(e) => setForm({ ...form, trackingUrl: e.target.value })} />
                </>
              )}
              {later && <p className="rounded-lg bg-surface p-3 text-sm">When you add the tracking ID on this page, the customer gets a "Your tracking details are here" email.</p>}
            </>
          )}
          {status === 'delivered' && order.paymentMethod === 'cod' && order.balance?.due > 0 && <p className="rounded-lg bg-surface p-3 text-sm">{rupees(order.balance.due)} will be recorded as collected on delivery.</p>}
          {status === 'delivered' && <p className="rounded-lg bg-surface p-3 text-sm">The review request goes by itself a few days after delivery (Settings &gt; Reviews).</p>}
          {type ? (
            <>
              <Check label={`Email the customer: ${EMAIL_NAMES[type]}`} checked={canEmail && sendEmail} disabled={!canEmail} onChange={(e) => setSendEmail(e.target.checked)} />
              {!order.shippingAddress?.email && <p className="text-sm text-ink-soft">This order has no email address.</p>}
              {switchedOff && <p className="text-sm text-ink-soft">This email is switched off in Settings &gt; Emails. Use Send email to send it by hand.</p>}
              {alreadySent && <p className="text-sm text-ink-soft">This email already went for this order, so it is not sent again.</p>}
              {preview?.subject && <p className="text-sm"><span className="text-ink-soft">Subject:</span> {preview.subject}</p>}
              <button type="button" className="link text-sm lg:hidden" onClick={() => setShowPreview(!showPreview)}>{showPreview ? 'Hide the email' : 'Show the email'}</button>
            </>
          ) : <p className="text-sm text-ink-soft">No email goes out for this status.</p>}
        </div>
        {type && (
          <div className={`${showPreview ? '' : 'hidden'} min-h-[20rem] overflow-hidden rounded-xl border border-line bg-surface lg:block`}>
            {preview?.error && <p className="p-4 text-error">{preview.error}</p>}
            {preview?.html ? <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[55dvh] w-full bg-white" /> : !preview?.error && <Spinner label="Loading the preview" />}
          </div>
        )}
      </form>
    </Modal>
  );
}

function PaymentDialog({ order, kind, onClose, onSave }) {
  const refund = kind === 'refund';
  const [form, setForm] = useState({ amount: String(refund ? order.balance?.net : order.balance?.due || ''), date: today(), method: refund && order.paymentMethod === 'cod' ? 'upi' : order.paymentMethod, reference: '', note: '' });
  const [sendEmail, setSendEmail] = useState(Boolean(order.shippingAddress?.email));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await onSave({ kind, ...form, amount: Number(form.amount), sendEmail });
    setBusy(false);
  };
  return (
    <Modal title={refund ? 'Record a refund' : 'Record a payment'} onClose={onClose} footer={<button form="payment-form" className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>}>
      <form id="payment-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount (₹)" type="number" inputMode="decimal" min="1" step="any" required value={form.amount} onChange={set('amount')} />
        <Field label="Date" type="date" required max={today()} value={form.date} onChange={set('date')} />
        <Field label="Method" as="select" value={form.method} onChange={set('method')}>{Object.entries(METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Field>
        <Field label="Reference or UTR" value={form.reference} onChange={set('reference')} />
        <Field className="sm:col-span-2" label="Note" value={form.note} onChange={set('note')} />
        <div className="sm:col-span-2"><Check label={refund ? 'Send the Refund email to the customer' : 'Send the Payment received email to the customer'} checked={sendEmail} disabled={!order.shippingAddress.email} onChange={(e) => setSendEmail(e.target.checked)} /></div>
      </form>
    </Modal>
  );
}

/** Preview an email with this order's real details, then send it. */
function EmailDialog({ order, type, onClose, onSent }) {
  const custom = type === 'custom';
  const [to, setTo] = useState(order.shippingAddress?.email || '');
  const [subject, setSubject] = useState(`About your order ${order.orderNumber}`);
  const [message, setMessage] = useState(`Hi ${(order.shippingAddress?.name || '').split(' ')[0]},\n\n`);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      const q = custom ? `?${new URLSearchParams({ subject, message })}` : '';
      api.get(`/admin/orders/${order._id}/emails/${type}/preview${q}`).then(setPreview, (err) => setPreview({ error: err.message }));
    }, custom ? 500 : 0);
    return () => clearTimeout(timer);
  }, [order._id, type, custom, subject, message]);
  const send = async () => {
    setBusy(true);
    const res = await attempt(() => api.post(`/admin/orders/${order._id}/emails`, { type, to, ...(custom ? { subject, message } : {}) }));
    setBusy(false);
    if (!res) return;
    if (res.email.status === 'sent') toast.success(`Email sent to ${to}`);
    else toast.error(`Not sent yet: ${res.email.error}`, { duration: 8000 });
    onSent(res);
  };
  return (
    <Modal place="wide" title={`Send email: ${EMAILS.find(([t]) => t === type)[1]}`} onClose={onClose} footer={<button className="btn-primary w-full" disabled={busy || !to || (custom && !message.trim())} onClick={send}>{busy ? 'Sending…' : `Send to ${to || '…'}`}</button>}>
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <div className="space-y-4">
          <Field label="To" type="email" required value={to} onChange={(e) => setTo(e.target.value)} hint={order.shippingAddress.email ? undefined : 'This order has no email. Type one to send it.'} />
          {custom && <Field label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />}
          {custom && <Field as="textarea" rows={8} label="Message" value={message} onChange={(e) => setMessage(e.target.value)} hint="A blank line starts a new paragraph" />}
          {preview?.subject && !custom && <p className="text-sm"><span className="text-ink-soft">Subject:</span> {preview.subject}</p>}
          {preview?.attachments?.length > 0 && <p className="text-sm"><span className="text-ink-soft">Attached:</span> {(preview.attachments ?? []).join(', ')}</p>}
          <p className="text-sm text-ink-soft">This sends now, even if the same email went before. It is logged on the order.</p>
        </div>
        <div className="min-h-[24rem] overflow-hidden rounded-xl border border-line bg-surface">
          {preview?.error && <p className="p-4 text-error">{preview.error}</p>}
          {preview?.html ? <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[60dvh] w-full bg-white" /> : !preview?.error && <Spinner label="Loading the preview" />}
        </div>
      </div>
    </Modal>
  );
}

/** Every print of a polaroid pack, with its repeats, caption and original photo. The PDF has them all, ready to print and cut. */
function PackFiles({ item, line, order }) {
  const { pack } = item;
  if (!pack?.prints?.length) return <p className="mt-2 text-sm text-ink-soft">The photos of this order have been deleted, as promised in the privacy policy.</p>;
  return (
    <div className="mt-2 space-y-3 text-sm">
      <p>{pack.count} prints from {(pack.prints?.length ?? 0)} photos.{item.qty > 1 && <strong> Print the sheets {item.qty} times.</strong>}</p>
      <a href={`${API_URL}/admin/orders/${order._id}/packs/${line}/sheets.pdf`} className="btn-primary btn-sm"><Printer size={16} aria-hidden="true" /> Download print sheets</a>
      <details>
        <summary className="cursor-pointer font-medium underline underline-offset-4">Show all photos</summary>
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-4">
          {(pack.prints ?? []).map((p, i) => (
            <li key={i}>
              <Polaroid format={pack} src={p.photo?.url} crop={p.crop} filter={p.filter} caption={p.caption} alt={`Photo ${i + 1}`} />
              <p className="mt-1.5 flex items-center justify-between gap-2"><span className={p.copies > 1 ? 'badge !text-xs' : ''}>× {p.copies}</span><a href={downloadUrl(p.files?.original || p.photo?.url)} download={`${order.orderNumber}-${i + 1}`} className="link inline-flex items-center gap-1"><Download size={16} aria-hidden="true" /> Original</a></p>
              {p.filter !== 'original' && <p className="text-ink-soft">{FILTERS.find(([key]) => key === p.filter)?.[1]}</p>}
              {p.caption && <p className="break-words text-ink-soft">“{p.caption}”</p>}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** The customer's photo. "print" is already turned and cropped, "original" is exactly what they uploaded. */
function CustomImage({ item, orderNumber }) {
  const { crop } = item;
  const { original = item.customImage?.url, print } = item.files || {};
  const percent = (n) => `${Math.round(n * 100)}%`;
  return (
    <div className="mt-2 space-y-2 text-sm">
      {crop ? (
        <p>
          Print the part in the picture. Original: {crop.photoW} × {crop.photoH} px.{' '}
          {!print && <>{crop.rotate > 0 && `Turn it ${crop.rotate}° clockwise. `}Crop from {percent(crop.x)} left and {percent(crop.y)} top, {percent(crop.w)} wide and {percent(crop.h)} high.</>}
        </p>
      ) : <p>Crop from the centre to fill {isSplit(sizeOf(item)) ? 'three upright panels' : 'the sheet'}.</p>}
      <div className="flex flex-wrap gap-2">
        {print && <a href={print} download={`${orderNumber}-print`} className="btn-primary btn-sm"><Download size={16} aria-hidden="true" /> Print file</a>}
        <a href={downloadUrl(original)} download={`${orderNumber}-original`} className={`${print ? 'btn-outline' : 'btn-primary'} btn-sm`}><Download size={16} aria-hidden="true" /> Original photo</a>
      </div>
    </div>
  );
}
