import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, FileArchive, Images, Plus, Printer, SlidersHorizontal, X, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_URL } from '../../api/client';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { ADMIN } from '../../utils/adminHost';
import { plural } from '../../utils/format';
import { attempt, Check, courierNames, EMAIL_NAMES, markAs, METHODS, OrderRows, PAYMENT, STATUS, STATUS_EMAIL, Title } from './ui';
import { CancelDialog, downloadFiles } from './OrderTools';
import Requests from './Requests';

const SORTS = [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['total_desc', 'Highest total'], ['total_asc', 'Lowest total'], ['due_desc', 'Most still owed']];
const FILTER_KEYS = ['payment', 'method', 'source', 'from', 'to'];

/** Opens a PDF or file from the API in a new tab. The login cookie goes with it. */
export const openFile = (path) => window.open(`${API_URL}${path}`, '_blank', 'noopener');

/** Orders, and the requests from Instagram and WhatsApp that are not orders yet. */
export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'requests' ? 'requests' : 'orders';
  const waiting = useFetch('/admin/badges').data?.requests || 0;
  const go = (t) => setParams(t === 'requests' ? { tab: 'requests' } : {});
  return (
    <>
      <Title action={<Link to={`${ADMIN}/orders/new`} className="btn-primary"><Plus size={18} aria-hidden="true" /> New order</Link>}>Orders</Title>
      <div className="mb-5 flex gap-1 border-b border-line" role="tablist" aria-label="Orders or requests">
        {[['orders', 'Orders'], ['requests', 'Requests']].map(([t, label]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`-mb-px border-b-2 px-4 py-2.5 font-semibold ${tab === t ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`} onClick={() => go(t)}>
            {label}{t === 'requests' && waiting > 0 && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-xs tabular-nums text-ink">{waiting}</span>}
          </button>
        ))}
      </div>
      {tab === 'requests' ? <Requests /> : <Orders />}
    </>
  );
}

function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;
  const { data, loading, error, reload } = useFetch(`/admin/orders?${params}`);
  const settings = useFetch('/admin/settings').data?.settings;
  const [selected, setSelected] = useState(new Set());
  const [dialog, setDialog] = useState(null); // 'ship' | 'labels'
  const [filtersOpen, setFiltersOpen] = useState(() => FILTER_KEYS.some((k) => params.get(k)));
  useEffect(() => setSelected(new Set()), [params]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ page: '', ...changes })) v ? next.set(k, v) : next.delete(k);
    setParams(next);
  };
  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const ids = [...selected];
  const allOnPage = data?.orders?.length > 0 && data.orders.every((o) => selected.has(o._id));
  const filtered = FILTER_KEYS.filter((k) => params.get(k)).length;
  const exportQuery = new URLSearchParams([...params].filter(([k]) => k !== 'page'));

  const bulk = async (body, message) => {
    const res = await attempt(() => api.post('/admin/orders/bulk/status', { ids, ...body }));
    if (!res) return;
    const failed = res.results.filter((r) => !r.ok);
    if (failed.length) toast.error(`${failed.map((r) => `${r.orderNumber}: ${r.error}`).join('; ')}`, { duration: 8000 });
    if (res.done) toast.success(`${plural(res.done, 'order')} ${message}`);
    setDialog(null);
    reload();
  };

  const chips = [['', 'All'], ...Object.entries(STATUS), ['abandoned', 'Unfinished online']];
  return (
    <>
      <form role="search" className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); update({ search: new FormData(e.currentTarget).get('q').trim() }); }}>
        <input name="q" type="search" defaultValue={params.get('search') || ''} placeholder="Order ID, name, phone, email, poster code" aria-label="Search orders" className="input max-w-md" />
        <button className="btn-dark shrink-0">Search</button>
      </form>

      <div className="scroll-row no-scrollbar mb-3 flex gap-2" role="group" aria-label="Filter by status">
        {chips.map(([v, label]) => (
          <button key={label} className={`chip ${status === v ? 'chip-on' : ''}`} aria-pressed={status === v} onClick={() => update({ status: v })}>
            {label}{v && v !== 'abandoned' && data?.counts?.[v] ? <span className="ml-1.5 tabular-nums opacity-70">{data.counts[v]}</span> : null}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" className={`chip ${filtered ? 'chip-on' : ''}`} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((o) => !o)}>
          <SlidersHorizontal size={16} className="mr-1.5" aria-hidden="true" /> Filters{filtered ? ` (${filtered})` : ''}
        </button>
        <label className="sr-only" htmlFor="sort">Sort</label>
        <select id="sort" className="select-pill" value={params.get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
          {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="ml-auto flex gap-2">
          <a className="btn-outline btn-sm" href={`${API_URL}/admin/orders/export?${exportQuery}&format=csv`}><Download size={16} aria-hidden="true" /> CSV</a>
          <a className="btn-outline btn-sm" href={`${API_URL}/admin/orders/export?${exportQuery}&format=xlsx`}><Download size={16} aria-hidden="true" /> Excel</a>
        </span>
      </div>
      {filtersOpen && (
        <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Select label="Payment" value={params.get('payment')} onChange={(v) => update({ payment: v })} options={Object.entries(PAYMENT)} />
          <Select label="Method" value={params.get('method')} onChange={(v) => update({ method: v })} options={Object.entries(METHODS)} />
          <Select label="Source" value={params.get('source')} onChange={(v) => update({ source: v })} options={(settings?.orderSources || []).map((x) => [x, x])} />
          <DateInput label="From" value={params.get('from')} onChange={(v) => update({ from: v })} />
          <DateInput label="To" value={params.get('to')} onChange={(v) => update({ to: v })} />
          {filtered > 0 && <button type="button" className="link justify-self-start text-sm" onClick={() => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])))}>Clear filters</button>}
        </div>
      )}

      {status === 'abandoned' && <p className="mb-4 rounded-xl border border-ink/30 bg-surface p-4 text-ink">These customers started an online payment on the website but did not finish it. Do not print these orders.</p>}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Spinner />}
      {data && (data.orders?.length ? (
        <>
          <div className="mb-2 flex items-center justify-between gap-3 px-1 text-sm">
            <Check label={allOnPage ? 'Unselect all' : `Select all on this page`} checked={allOnPage} onChange={() => setSelected(allOnPage ? new Set() : new Set(data.orders.map((o) => o._id)))} />
            <span className="text-ink-soft">{plural(data.total, 'order')}</span>
          </div>
          <OrderRows orders={data.orders} selected={selected} onSelect={toggle} />
        </>
      ) : <p className="card p-5 text-ink-soft">No orders match.</p>)}
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={(p) => update({ page: String(p) })} />}

      {ids.length > 0 && (
        <div className="sticky bottom-3 z-10 mt-5 rounded-xl bg-ink p-3 text-white shadow-lg" role="region" aria-label="Selected orders">
          <div className="mb-2 flex items-center justify-between px-1">
            <strong>{plural(ids.length, 'order')} selected</strong>
            <button type="button" className="inline-flex items-center gap-1 text-sm text-mist hover:text-white" onClick={() => setSelected(new Set())}><X size={16} aria-hidden="true" /> Clear</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary btn-sm" onClick={() => setDialog('packed')}>Mark packed</button>
            <button className="btn-on-dark btn-sm" onClick={() => setDialog('shipped')}>Mark shipped</button>
            <button className="btn-on-dark btn-sm" onClick={() => setDialog('delivered')}>Mark delivered</button>
            <label className="sr-only" htmlFor="bulk-status">Change status</label>
            <select id="bulk-status" className="select-pill bg-white text-ink" value="" onChange={(e) => e.target.value && setDialog(e.target.value)}>
              <option value="">Change status…</option>
              {Object.entries(STATUS).filter(([v]) => !['new', 'cancelled'].includes(v)).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button className="btn-on-dark btn-sm" onClick={() => setDialog('labels')}><Printer size={16} aria-hidden="true" /> Labels</button>
            <button className="btn-on-dark btn-sm" onClick={() => openFile(`/admin/orders/invoices.zip?ids=${ids.join(',')}`)}><FileArchive size={16} aria-hidden="true" /> Invoices (ZIP)</button>
            <button className="btn-on-dark btn-sm" onClick={() => (ids.length > 100 ? toast.error('Choose at most 100 orders for one ZIP.') : downloadFiles(ids))}><Images size={16} aria-hidden="true" /> Print files (ZIP)</button>
            <a className="btn-on-dark btn-sm" href={`${API_URL}/admin/orders/export?ids=${ids.join(',')}&format=csv`}><Download size={16} aria-hidden="true" /> CSV</a>
            <button className="btn-sm btn border-error bg-transparent text-white hover:bg-error" onClick={() => setDialog('cancel')}><XCircle size={16} aria-hidden="true" /> Cancel orders</button>
          </div>
        </div>
      )}
      {STATUS[dialog] && dialog !== 'cancelled' && <BulkStatus key={dialog} status={dialog} ids={ids} settings={settings} onClose={() => setDialog(null)} onSave={(body) => bulk({ status: dialog, ...body }, `marked as ${STATUS[dialog].toLowerCase()}`)} />}
      {dialog === 'cancel' && <CancelDialog count={ids.length} onClose={() => setDialog(null)} onSave={(body) => bulk({ status: 'cancelled', ...body }, 'cancelled')} />}
      {dialog === 'labels' && <PrintLabels ids={ids} onClose={() => setDialog(null)} onPacked={() => setDialog('packed')} />}
    </>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="block text-sm font-medium">{label}
      <select className="input mt-1.5" value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">Any</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
const DateInput = ({ label, value, onChange }) => (
  <label className="block text-sm font-medium">{label}<input type="date" className="input mt-1.5" value={value || ''} onChange={(e) => onChange(e.target.value)} /></label>
);

/** A status for many orders at once, with the email each customer gets (a preview from the first order). */
function BulkStatus({ status, ids, settings, onClose, onSave }) {
  const type = STATUS_EMAIL[status];
  const ship = status === 'shipped';
  const switchedOff = type && settings?.emails?.[type] === false;
  const [courier, setCourier] = useState('');
  const [sendEmail, setSendEmail] = useState(Boolean(type) && !switchedOff);
  const [preview, setPreview] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!type) return undefined;
    const timer = setTimeout(() => api.get(`/admin/orders/${ids[0]}/emails/${type}/preview?${new URLSearchParams({ status, ...(ship && { courier }) })}`).then(setPreview, (err) => setPreview({ error: err.message })), 400);
    return () => clearTimeout(timer);
  }, [ids, type, status, ship, courier]);
  const save = async () => {
    setBusy(true);
    await onSave({ sendEmail: sendEmail && !switchedOff, ...(ship && { courier: courier.trim() || undefined, later: true }) });
    setBusy(false);
  };
  return (
    <Modal place={type ? 'wide' : undefined} title={`${markAs(status)}: ${plural(ids.length, 'order')}`} onClose={onClose} footer={<button className="btn-primary w-full" disabled={busy} onClick={save}>{busy ? 'Saving…' : markAs(status)}</button>}>
      <div className={type ? 'grid gap-5 lg:grid-cols-[18rem_1fr]' : 'space-y-4'}>
        <div className="space-y-4">
          {ship && (
            <>
              <div>
                <label className="label" htmlFor="bulk-courier">Courier (optional)</label>
                <input id="bulk-courier" className="input" list="couriers" value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="Choose or type" />
                <datalist id="couriers">{courierNames(settings?.couriers).map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              <p className="text-sm text-ink-soft">Add each tracking ID on its order page: the customer then gets a "Your tracking details are here" email.</p>
            </>
          )}
          {status === 'delivered' && <p className="text-sm text-ink-soft">Review requests go by themselves a few days after delivery.</p>}
          {type ? (
            <>
              <Check label={`Email each customer: ${EMAIL_NAMES[type]}`} checked={sendEmail && !switchedOff} disabled={switchedOff} onChange={(e) => setSendEmail(e.target.checked)} />
              {switchedOff && <p className="text-sm text-ink-soft">This email is switched off in Settings &gt; Emails.</p>}
              <p className="text-sm text-ink-soft">Orders without an email address, or that already got this email, are skipped.</p>
              {preview?.subject && <p className="text-sm"><span className="text-ink-soft">Subject (first order):</span> {preview.subject}</p>}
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
      </div>
    </Modal>
  );
}

/** Labels for the chosen orders, then (if wanted) mark them packed. */
export function PrintLabels({ ids, onClose, onPacked }) {
  const [format, setFormat] = useState('4x6');
  const [slip, setSlip] = useState(true);
  const [printed, setPrinted] = useState(false);
  const print = () => {
    openFile(`/admin/orders/labels.pdf?ids=${ids.join(',')}&format=${format}&slip=${slip}`);
    setPrinted(true);
  };
  return (
    <Modal title="Print shipping labels" onClose={onClose} footer={printed ? (
      <div className="space-y-3">
        <p className="font-medium">Mark {ids.length === 1 ? 'this order' : `these ${ids.length} orders`} as Packed?</p>
        <div className="flex gap-2"><button className="btn-primary flex-1" onClick={onPacked}>Yes, mark packed</button><button className="btn-outline flex-1" onClick={onClose}>Not now</button></div>
      </div>
    ) : <button className="btn-primary w-full" onClick={print}><Printer size={18} aria-hidden="true" /> Open labels to print</button>}>
      <fieldset>
        <legend className="label">Label size</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[['4x6', '4 × 6 inch', 'One label per page, for thermal label printers'], ['a4', 'A4 sheet', 'Four labels per sheet, to cut out']].map(([v, l, hint]) => (
            <label key={v} className={`card flex cursor-pointer gap-3 p-3 ${format === v ? '!border-ink ring-1 ring-ink' : ''}`}>
              <input type="radio" name="format" value={v} checked={format === v} onChange={() => setFormat(v)} className="mt-1 h-4 w-4 accent-ink" />
              <span><span className="block font-semibold">{l}</span><span className="text-sm text-ink-soft">{hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4"><Check label="Add a packing slip with tick boxes" checked={slip} onChange={(e) => setSlip(e.target.checked)} /></div>
    </Modal>
  );
}
