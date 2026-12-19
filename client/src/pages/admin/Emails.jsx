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
const FILTERS = [['', 'All'], ['problem', 'Problems'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['bounced', 'Bounced'], ['skipped', 'Not sent']];

/** Every email the shop sent (orders, requests, creators), newest first. Ones that did not arrive can be sent again. */
export default function Emails() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;
  const { data, error, loading, reload } = useFetch(`/admin/emails?${params}`);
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
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Spinner />}
      {data && (data.emails.length ? (
        <ul className="card divide-y divide-line">
          {data.emails.map((e) => {
            const bad = ['failed', 'bounced', 'complained', 'retrying', 'skipped'].includes(e.status);
            return (
              <li key={e._id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p><strong>{NAMES[e.type]}</strong> · <span className={bad ? 'font-semibold text-error' : ''}>{STATUS[e.status]}</span>{e.order && <> · <Link className="link" to={`${ADMIN}/orders/${e.order._id}`}>{e.order.orderNumber}</Link></>}{e.request && <> · <Link className="link" to={`${ADMIN}/orders?tab=requests&request=${e.request._id}`}>{e.request.code}</Link></>}{e.creator && <> · <Link className="link" to={`${ADMIN}/creators/${e.creator._id}`}>{e.creator.name}</Link></>}</p>
                  <p className="break-all text-sm text-ink-soft">{e.to || 'no address'} · {formatDateTime(e.sentAt || e.createdAt)}{e.attempts > 1 ? ` · ${e.attempts} tries` : ''}{e.byName ? ` · ${e.byName}` : ''}</p>
                  {e.error && <p className="text-sm text-error">{e.error}</p>}
                </div>
                {['failed', 'retrying', 'bounced', 'skipped'].includes(e.status) && <button className="btn-outline btn-sm" onClick={() => retry(e)}><RotateCw size={16} aria-hidden="true" /> Retry</button>}
              </li>
            );
          })}
        </ul>
      ) : <p className="card p-5 text-ink-soft">No emails here.</p>)}
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={(p) => setParams({ ...(status ? { status } : {}), page: String(p) })} />}
    </>
  );
}
