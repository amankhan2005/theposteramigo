import { useState } from 'react';
import api, { API_URL } from '../../api/client';
import Modal from '../../components/Modal';
import { plural, rupees } from '../../utils/format';
import { attempt, Check, METHODS } from './ui';

export const CANCEL_REASONS = ['Customer asked', 'Out of stock', 'Payment not received', 'Duplicate order', 'Address issue', 'Other'];

/**
 * Print files: the server makes a signed link that lasts 30 minutes, for this admin and these orders only.
 * One order gets its own ZIP; several get one ZIP with a folder per order.
 */
export async function downloadFiles(ids) {
  const res = await attempt(() => api.post('/admin/downloads', { ids }));
  if (!res) return;
  const url = ids.length === 1 ? `${API_URL}/admin/orders/${ids[0]}/files.zip?t=${res.token}` : `${API_URL}/admin/downloads.zip?t=${res.token}`;
  window.location.assign(url); // a download: the page stays
}

/** One file of one order. */
export async function downloadFile(orderId, key) {
  const res = await attempt(() => api.post('/admin/downloads', { ids: [orderId] }));
  if (res) window.location.assign(`${API_URL}/admin/orders/${orderId}/files/${encodeURIComponent(key)}?t=${res.token}`);
}

/**
 * Cancel one order (order) or several (count). One order that was paid can record the refund now or later.
 * onSave gets { reason, note, sendEmail, refund? }.
 */
export function CancelDialog({ order, count = 1, onClose, onSave }) {
  const paid = order?.balance?.net ?? order?.amountPaid ?? 0;
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [refundNow, setRefundNow] = useState(true);
  const [refund, setRefund] = useState({ amount: String(paid || ''), method: order?.paymentMethod === 'cod' ? 'cash' : order?.paymentMethod === 'razorpay' ? 'razorpay' : 'upi', reference: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const many = !order;
  const save = async () => {
    if (!reason) return setError('Choose a reason');
    if (reason === 'Other' && !note.trim()) return setError('Write why the order is cancelled');
    const body = { reason, note: note.trim(), sendEmail };
    if (!many && paid > 0 && refundNow) {
      const amount = Number(refund.amount);
      if (!(amount > 0) || amount > paid) return setError(`The refund must be between ₹1 and ${rupees(paid)}`);
      body.refund = { amount, method: refund.method, reference: refund.reference.trim() };
    }
    setError('');
    setBusy(true);
    await onSave(body);
    setBusy(false);
  };
  return (
    <Modal
      title={many ? `Cancel ${plural(count, 'order')}` : `Cancel order ${order.orderNumber}`}
      onClose={onClose}
      footer={<button type="button" className="btn-danger-solid w-full" disabled={busy} onClick={save}>{busy ? 'Cancelling…' : many ? `Cancel ${plural(count, 'order')}` : 'Cancel this order'}</button>}
    >
      <div className="space-y-4">
        <label className="block text-sm font-medium">Reason
          <select className="input mt-1.5" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Choose a reason</option>
            {CANCEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Note {reason === 'Other' ? '' : '(optional)'}
          <textarea className="input mt-1.5" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Goes in the timeline and the customer's email" />
        </label>
        <Check label="Email the customer" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
        {!many && paid > 0 && (
          <fieldset className="rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-semibold">{rupees(paid)} was paid</legend>
            <div className="space-y-2">
              <label className="flex items-center gap-2.5"><input type="radio" name="refund" checked={refundNow} onChange={() => setRefundNow(true)} className="h-4 w-4 accent-ink" /> Record refund now</label>
              {refundNow && (
                <div className="grid gap-3 pl-6 sm:grid-cols-3">
                  <label className="block text-sm">Amount<input className="input mt-1" inputMode="decimal" value={refund.amount} onChange={(e) => setRefund((r) => ({ ...r, amount: e.target.value }))} /></label>
                  <label className="block text-sm">Method
                    <select className="input mt-1" value={refund.method} onChange={(e) => setRefund((r) => ({ ...r, method: e.target.value }))}>
                      {Object.entries(METHODS).filter(([k]) => k !== 'cod').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm">Reference<input className="input mt-1" value={refund.reference} maxLength={100} onChange={(e) => setRefund((r) => ({ ...r, reference: e.target.value }))} placeholder="UTR" /></label>
                </div>
              )}
              <label className="flex items-center gap-2.5"><input type="radio" name="refund" checked={!refundNow} onChange={() => setRefundNow(false)} className="h-4 w-4 accent-ink" /> Refund later (Record payment &gt; Refund)</label>
            </div>
          </fieldset>
        )}
        {many && <p className="text-sm text-ink-soft">Paid orders are cancelled with &ldquo;refund later&rdquo;. Record each refund on its order page. Orders that have shipped are skipped: mark them as Returned.</p>}
        <p className="text-sm text-ink-soft">The invoice is marked Cancelled (its number is kept) and the order leaves the print queue. You can undo it for 24 hours if nothing was refunded.</p>
        {error && <p role="alert" className="notice-error">{error}</p>}
      </div>
    </Modal>
  );
}
