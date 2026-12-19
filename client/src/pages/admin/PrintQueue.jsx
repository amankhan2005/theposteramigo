import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileDown, Images, Printer, X } from 'lucide-react';
import { API_URL } from '../../api/client';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { adminPath } from '../../utils/adminHost';
import { imageUrl } from '../../utils/image';
import { openFile } from './Orders';
import { downloadFiles } from './OrderTools';
import { Check, Title } from './ui';

/**
 * Admin > Print queue: everything that still needs printing (orders that are new, confirmed or printing),
 * grouped by paper size. Walls are split into their spots and sets into their posters. Pocket prints come
 * four to an A4 sheet, with cut marks and the order ID on each.
 */
export default function PrintQueue() {
  const { data, error, reload } = useFetch('/admin/print-queue');
  const [selected, setSelected] = useState(new Set());
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const pocket = (data.groups ?? []).find((g) => g.size === 'pocket');
  const all = [...new Set((data.groups ?? []).flatMap((g) => (g.lines ?? []).map((l) => l.orderId)))];
  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const ids = [...selected].filter((id) => all.includes(id));
  return (
    <>
      <Title action={pocket && (
        <div className="flex flex-wrap gap-2">
          <button className="btn-dark" onClick={() => openFile('/admin/print-queue/pocket.pdf')}><Printer size={16} aria-hidden="true" /> Pocket sheets</button>
          <a className="btn-outline" href={`${API_URL}/admin/print-queue/pocket.pdf?download=1`}><FileDown size={16} aria-hidden="true" /> Download PDF</a>
        </div>
      )}>Print queue</Title>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-soft">{data.orders ? `${data.orders} order${data.orders === 1 ? '' : 's'} waiting to be printed. Tick orders to download their print files.` : 'Nothing is waiting to be printed.'}</p>
        {all.length > 0 && <Check label={ids.length === all.length ? 'Unselect all orders' : 'Select all orders'} checked={ids.length === all.length} onChange={() => setSelected(ids.length === all.length ? new Set() : new Set(all))} />}
      </div>
      {(data.groups ?? []).map((g) => (
        <section key={g.size} className="mb-8" aria-labelledby={`group-${g.size}`}>
          <h2 id={`group-${g.size}`} className="mb-3 flex items-baseline gap-3 text-xl">{g.name} <span className="text-base font-normal text-ink-soft">{g.count} print{g.count === 1 ? '' : 's'}{g.size === 'pocket' && ` · ${Math.ceil(g.count / 4)} A4 sheet${Math.ceil(g.count / 4) === 1 ? '' : 's'}`}</span></h2>
          <ul className="card divide-y divide-line">
            {(g.lines ?? []).map((l, i) => (
              <li key={`${l.orderId}-${l.line}-${i}`} className="flex items-center gap-3 p-3 text-sm">
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-ink" aria-label={`Select order ${l.orderNumber}`} checked={selected.has(l.orderId)} onChange={() => toggle(l.orderId)} />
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
      {ids.length > 0 && (
        <div className="sticky bottom-3 z-10 mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-ink p-3 text-white shadow-lg" role="region" aria-label="Selected orders">
          <strong className="px-1">{ids.length} order{ids.length === 1 ? '' : 's'} selected</strong>
          <button className="btn-primary btn-sm" onClick={() => downloadFiles(ids.slice(0, 100))}><Images size={16} aria-hidden="true" /> Download print files (ZIP)</button>
          <button type="button" className="ml-auto inline-flex items-center gap-1 text-sm text-mist hover:text-white" onClick={() => setSelected(new Set())}><X size={16} aria-hidden="true" /> Clear</button>
        </div>
      )}
    </>
  );
}
