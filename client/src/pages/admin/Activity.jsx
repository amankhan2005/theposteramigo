import { useSearchParams } from 'react-router-dom';
import Pagination from '../../components/Pagination';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime } from '../../utils/format';
import { Title } from './ui';

const ENTITIES = [['', 'Everything'], ['order', 'Orders'], ['finance', 'Finance'], ['email', 'Emails'], ['settings', 'Settings']];
const ACTIONS = {
  'order.create': 'Order created', 'order.edit': 'Order edited', 'order.status': 'Status changed', 'order.shipping': 'Shipping details changed', 'order.notes': 'Notes changed',
  'order.payment': 'Payment recorded', 'order.refund': 'Refund recorded', 'order.payment.remove': 'Payment removed',
  'finance.create': 'Entry added', 'finance.update': 'Entry changed', 'finance.delete': 'Entry deleted', 'email.send': 'Email sent by hand', 'email.retry': 'Email retried', 'settings.update': 'Settings changed',
};
const show = (v) => (v === null || v === undefined || v === '' ? '–' : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Who changed money, orders, emails and settings, with what it was before and after. Nothing here can be edited. */
export default function Activity() {
  const [params, setParams] = useSearchParams();
  const entity = params.get('entity') || '';
  const page = Number(params.get('page')) || 1;
  const { data, error, loading, reload } = useFetch(`/admin/audit?${params}`);
  return (
    <>
      <Title>Activity log</Title>
      <div className="scroll-row no-scrollbar mb-5 flex gap-2" role="group" aria-label="Filter">
        {ENTITIES.map(([v, l]) => <button key={l} className={`chip ${entity === v ? 'chip-on' : ''}`} aria-pressed={entity === v} onClick={() => setParams(v ? { entity: v } : {})}>{l}</button>)}
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Spinner />}
      {data && (data.entries.length ? (
        <ul className="card divide-y divide-line">
          {data.entries.map((e) => {
            const keys = [...new Set([...Object.keys(e.before || {}), ...Object.keys(e.after || {})])].filter((k) => show(e.before?.[k]) !== show(e.after?.[k]));
            return (
              <li key={e._id} className="px-4 py-3">
                <p><strong>{ACTIONS[e.action] || e.action}</strong>{e.label && <> · {e.label}</>}</p>
                <p className="text-sm text-ink-soft">{formatDateTime(e.at)} · {e.byName || 'The shop'}</p>
                {keys.length > 0 && (
                  <details className="mt-1 text-sm">
                    <summary className="cursor-pointer text-ink-soft underline underline-offset-4">What changed</summary>
                    <dl className="mt-2 grid gap-1 sm:grid-cols-[10rem_1fr]">
                      {keys.map((k) => <div key={k} className="contents"><dt className="font-medium">{k}</dt><dd className="break-words text-ink-soft">{e.before ? `${show(e.before[k])} → ` : ''}<span className="text-ink">{show(e.after?.[k])}</span></dd></div>)}
                    </dl>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="card p-5 text-ink-soft">Nothing yet.</p>)}
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={(p) => setParams({ ...(entity ? { entity } : {}), page: String(p) })} />}
    </>
  );
}
