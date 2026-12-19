import { Link } from 'react-router-dom';
import { FileDown, Printer } from 'lucide-react';
import { API_URL } from '../../api/client';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { adminPath } from '../../utils/adminHost';
import { imageUrl } from '../../utils/image';
import { openFile } from './Orders';
import { Title } from './ui';

/**
 * Admin > Print queue: everything that still needs printing (orders that are new, confirmed or printing),
 * grouped by paper size. Walls are split into their spots and sets into their posters. Pocket prints come
 * four to an A4 sheet, with cut marks and the order ID on each.
 */
export default function PrintQueue() {
  const { data, error, reload } = useFetch('/admin/print-queue');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const pocket = (data.groups ?? []).find((g) => g.size === 'pocket');
  return (
    <>
      <Title action={pocket && (
        <div className="flex flex-wrap gap-2">
          <button className="btn-dark" onClick={() => openFile('/admin/print-queue/pocket.pdf')}><Printer size={16} aria-hidden="true" /> Pocket sheets</button>
          <a className="btn-outline" href={`${API_URL}/admin/print-queue/pocket.pdf?download=1`}><FileDown size={16} aria-hidden="true" /> Download PDF</a>
        </div>
      )}>Print queue</Title>
      <p className="mb-6 text-ink-soft">{data.orders ? `${data.orders} order${data.orders === 1 ? '' : 's'} waiting to be printed.` : 'Nothing is waiting to be printed.'}</p>
      {(data.groups ?? []).map((g) => (
        <section key={g.size} className="mb-8" aria-labelledby={`group-${g.size}`}>
          <h2 id={`group-${g.size}`} className="mb-3 flex items-baseline gap-3 text-xl">{g.name} <span className="text-base font-normal text-ink-soft">{g.count} print{g.count === 1 ? '' : 's'}{g.size === 'pocket' && ` · ${Math.ceil(g.count / 4)} A4 sheet${Math.ceil(g.count / 4) === 1 ? '' : 's'}`}</span></h2>
          <ul className="card divide-y divide-line">
            {(g.lines ?? []).map((l, i) => (
              <li key={`${l.orderId}-${l.line}-${i}`} className="flex items-center gap-3 p-3 text-sm">
                {(l.photo || l.image) && <img src={imageUrl(l.photo || l.image, 120)} alt="" className="h-12 w-9 rounded object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{l.isCustom ? 'Customer photo' : l.title}{l.code && <span className="ml-1.5 text-xs text-ink-soft">{l.code}</span>}</p>
                  <p className="text-ink-soft">{l.from ? `${l.from} · ` : ''}<Link to={adminPath(`orders/${l.orderId}`)} className="underline">{l.orderNumber}</Link>{l.customer && ` · ${l.customer}`}</p>
                </div>
                <span className="font-bold tabular-nums">× {l.qty}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
