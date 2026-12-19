import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RotateCw } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import Pagination from '../../components/Pagination';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { ADMIN } from '../../utils/adminHost';
import { formatDateTime } from '../../utils/format';
import { attempt, EMAIL_NAMES as NAMES, Title } from './ui';

const STATUS = { queued: 'Waiting', sending: 'Sending', retrying: 'Will retry', sent: 'Sent', failed: 'Failed', skipped: 'Not sent', delivered: 'Delivered', bounced: 'Bounced', complained: 'Marked as spam' };
const FILTERS = [['', 'All'], ['scheduled', 'Scheduled'], ['problem', 'Problems'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['bounced', 'Bounced'], ['skipped', 'Not sent']];
const JOB = { scheduled: 'Scheduled', sending: 'Sending', sent: 'Sent', skipped: 'Not sent', cancelled: 'Cancelled', failed: 'Failed' };

/** Every email the shop sent (orders, requests, creators), newest first. Ones that did not arrive can be sent again. */
export default function Emails() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;
  const scheduled = status === 'scheduled';
  const { data, error, loading, reload } = useFetch(scheduled ? null : `/admin/emails?${params}`);
  const retry = async (e) => {
    const res = await attempt(() => api.post(`/admin/emails/${e._id}/retry`));
    if (res) { toast[res.email.status === 'sent' ? 'success' : 'error'](res.email.status === 'sent' ? 'Sent' : `Still not sent: ${res.email.error}`); reload(); }
  };
  return (
    <>
      <Title>Emails</Title>
      <p className="-mt-4 mb-5 text-ink-soft">A failed email is tried again after 1, 5 and 15 minutes. After that it waits for you to press Retry.</p>
      <div className="scroll-row no-scrollbar mb-5 flex gap-2" role="group" aria-label="Filter">
        {FILTERS.map(([v, l]) => <button key={l} className={`chip ${status === v ? 'chip-on' : ''}`} aria-pressed={status === v} onClick={() => setParams(v ? { status: v } : {})}>{l}</button>)}
      </div>
      {scheduled && <Scheduled />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!scheduled && !data && loading && <Spinner />}
      {!scheduled && data && (data.emails.length ? (
        <ul className="card divide-y divide-line">
          {data.emails.map((e) => {
            const bad = ['failed', 'bounced', 'complained', 'retrying', 'skipped'].includes(e.status);
            return (
              <li key={e._id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p><strong>{NAMES[e.type]}</strong> · <span className={bad ? 'font-semibold text-error' : ''}>{STATUS[e.status]}</span>{e.order && <> · <Link className="link" to={`${ADMIN}/orders/${e.order._id}`}>{e.order.orderNumber}</Link></>}{e.request && <> · <Link className="link" to={`${ADMIN}/orders?tab=requests&request=${e.request._id}`}>{e.request.code}</Link></>}{e.creator && <> · <Link className="link" to={`${ADMIN}/creators/${e.creator._id}`}>{e.creator.name}</Link></>}{e.review && <> · <Link className="link" to={`${ADMIN}/reviews?status=all`}>Review by {e.review.name}</Link></>}</p>
                  <p className="break-all text-sm text-ink-soft">{e.to || 'no address'} · {formatDateTime(e.sentAt || e.createdAt)}{e.attempts > 1 ? ` · ${e.attempts} tries` : ''}{e.byName ? ` · ${e.byName}` : ''}</p>
                  {e.error && <p className="text-sm text-error">{e.error}</p>}
                </div>
                {['failed', 'retrying', 'bounced', 'skipped'].includes(e.status) && <button className="btn-outline btn-sm" onClick={() => retry(e)}><RotateCw size={16} aria-hidden="true" /> Retry</button>}
              </li>
            );
          })}
        </ul>
      ) : <p className="card p-5 text-ink-soft">No emails here.</p>)}
      {!scheduled && data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={(p) => setParams({ ...(status ? { status } : {}), page: String(p) })} />}
    </>
  );
}

/** Review requests and reminders waiting for their day (they go by themselves), and the ones that went or stopped. */
function Scheduled() {
  const [show, setShow] = useState('scheduled');
  const { data, error, reload } = useFetch(`/admin/emails/scheduled?status=${show}`);
  const act = async (job, action) => {
    const res = await attempt(() => api.post(`/admin/emails/scheduled/${job._id}/${action}`));
    if (!res) return;
    if (action === 'cancel') toast.success('Cancelled');
    else if (res.job.status === 'sent') toast.success('Sent');
    else toast.error(`Not sent: ${res.job.reason || res.job.status}`, { duration: 8000 });
    reload();
  };
  return (
    <>
      <p className="mb-4 text-ink-soft">Review requests go a few days after delivery and a reminder later (Settings &gt; Reviews). They are checked every 10 minutes and each goes once. Send now still skips customers who reviewed or turned review emails off.</p>
      <div className="mb-4 flex gap-2" role="group" aria-label="Show">
        {[['scheduled', 'Waiting'], ['done', 'Done']].map(([v, l]) => <button key={v} className={`chip ${show === v ? 'chip-on' : ''}`} aria-pressed={show === v} onClick={() => setShow(v)}>{l}</button>)}
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && !error && <Spinner />}
      {data && (data.jobs.length ? (
        <ul className="card divide-y divide-line">
          {data.jobs.map((j) => (
            <li key={j._id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p><strong>{NAMES[j.type] || j.type}</strong> · {JOB[j.status] || j.status}{j.order && <> · <Link className="link" to={`${ADMIN}/orders/${j.order._id}`}>{j.order.orderNumber}</Link></>}</p>
                <p className="break-all text-sm text-ink-soft">{j.order?.shippingAddress?.name}{j.order?.shippingAddress?.email ? ` · ${j.order.shippingAddress.email}` : ''} · {j.status === 'scheduled' ? `goes ${formatDateTime(j.dueAt)}` : formatDateTime(j.doneAt || j.updatedAt)}{j.byName ? ` · ${j.byName}` : ''}</p>
                {j.reason && <p className="text-sm text-ink-soft">{j.reason}</p>}
              </div>
              {j.status === 'scheduled' && (
                <div className="flex gap-2">
                  <button className="btn-primary btn-sm" onClick={() => act(j, 'send')}>Send now</button>
                  <button className="btn-outline btn-sm" onClick={() => window.confirm('Cancel this email? It will not be sent.') && act(j, 'cancel')}>Cancel</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="card p-5 text-ink-soft">{show === 'scheduled' ? 'Nothing is waiting. Review requests are planned when an order is marked delivered.' : 'Nothing yet.'}</p>)}
    </>
  );
}
