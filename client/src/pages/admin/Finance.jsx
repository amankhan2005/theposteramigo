import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Paperclip, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import api, { API_URL } from '../../api/client';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { useDebounced } from '../../hooks/useDebounced';
import { ADMIN } from '../../utils/adminHost';
import { formatDate, rupees } from '../../utils/format';
import { attempt, Check, METHODS, Title } from './ui';

// Two series, revenue and expenses: checked with the dataviz palette validator (CVD-safe, both light-mode slots).
// Gold is below 3:1 on white, so every value is also in the table under the chart.
const REVENUE = '#f2a600';
const EXPENSES = '#257de0';

const IST = 5.5 * 3600e3;
const day = (d) => new Date(d.getTime() + IST).toISOString().slice(0, 10);
const nowIST = () => new Date(Date.now() + IST);
/** [from, to] as YYYY-MM-DD, in India. */
function presetRange(key) {
  const n = nowIST();
  const y = n.getUTCFullYear();
  const m = n.getUTCMonth();
  const d = (Y, M, D) => new Date(Date.UTC(Y, M, D)).toISOString().slice(0, 10);
  const todayKey = n.toISOString().slice(0, 10);
  if (key === 'today') return [todayKey, todayKey];
  if (key === 'week') { const back = (n.getUTCDay() + 6) % 7; return [d(y, m, n.getUTCDate() - back), todayKey]; }
  if (key === 'last-month') return [d(y, m - 1, 1), d(y, m, 0)];
  if (key === 'year') { const start = m >= 3 ? y : y - 1; return [d(start, 3, 1), todayKey]; }
  return [d(y, m, 1), todayKey]; // this month
}
const PRESETS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['last-month', 'Last month'], ['year', 'This financial year'], ['custom', 'Custom']];
const monthName = (key) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const short = (n) => (Math.abs(n) >= 100000 ? `₹${(n / 100000).toFixed(1).replace(/\.0$/, '')}L` : Math.abs(n) >= 1000 ? `₹${(n / 1000).toFixed(1).replace(/\.0$/, '')}K` : `₹${n}`);

export default function Finance() {
  const [params, setParams] = useSearchParams();
  const preset = params.get('period') || 'month';
  const [from, to] = preset === 'custom' ? [params.get('from') || presetRange('month')[0], params.get('to') || day(new Date())] : presetRange(preset);
  const tab = params.get('tab') || 'revenue';
  const period = `from=${from}&to=${to}`;
  const report = useFetch(`/admin/finance/report?${period}`);
  const settings = useFetch('/admin/settings').data?.settings;
  const [editing, setEditing] = useState(null); // { kind, entry? }
  const set = (changes) => { const next = new URLSearchParams(params); for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k); setParams(next, { replace: true }); };
  const [version, setVersion] = useState(0);
  const changed = () => { setVersion((v) => v + 1); report.reload(); };

  return (
    <>
      <Title action={<div className="flex flex-wrap gap-2"><button className="btn-primary btn-sm" onClick={() => setEditing({ kind: 'expense' })}><Plus size={16} aria-hidden="true" /> Add expense</button><button className="btn-dark btn-sm" onClick={() => setEditing({ kind: 'revenue' })}><Plus size={16} aria-hidden="true" /> Add revenue</button></div>}>Finance</Title>

      {/* One row of period controls above everything it changes */}
      <div className="scroll-row no-scrollbar mb-3 flex gap-2" role="group" aria-label="Period">
        {PRESETS.map(([v, l]) => <button key={v} className={`chip ${preset === v ? 'chip-on' : ''}`} aria-pressed={preset === v} onClick={() => set({ period: v === 'month' ? '' : v, ...(v === 'custom' ? { from, to } : { from: '', to: '' }) })}>{l}</button>)}
      </div>
      {preset === 'custom' && (
        <div className="mb-3 flex flex-wrap gap-3">
          <label className="text-sm font-medium">From<input type="date" className="input mt-1" value={from} max={to} onChange={(e) => set({ from: e.target.value })} /></label>
          <label className="text-sm font-medium">To<input type="date" className="input mt-1" value={to} min={from} onChange={(e) => set({ to: e.target.value })} /></label>
        </div>
      )}
      <p className="mb-5 text-sm text-ink-soft">{formatDate(from)} to {formatDate(to)}. Order revenue counts money on the day it was received; refunds count against it.</p>

      {report.error && <ErrorState error={report.error} onRetry={report.reload} />}
      {!report.data && !report.error && <Spinner />}
      {report.data && <Report data={report.data} />}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist">
          {[['revenue', 'Revenue'], ['expenses', 'Expenses']].map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} className={`chip ${tab === v ? 'chip-on' : ''}`} onClick={() => set({ tab: v === 'revenue' ? '' : v })}>{l}</button>)}
        </div>
        <Exports period={period} />
      </div>
      {tab === 'revenue'
        ? <RevenueTable key={`r${version}`} period={period} sources={[...new Set([...(settings?.orderSources || []), ...(settings?.revenueSources || [])])]} onEdit={(entry) => setEditing({ kind: 'revenue', entry })} />
        : <ExpenseTable key={`e${version}`} period={period} categories={settings?.expenseCategories || []} onEdit={(entry) => setEditing({ kind: 'expense', entry })} />}
      <p className="mt-6 text-sm"><Link to={`${ADMIN}/activity?entity=finance`} className="link">Activity log</Link>: every change to money, orders and emails, with who made it.</p>

      {editing && <EntryForm {...editing} lists={settings} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); changed(); }} />}
    </>
  );
}

function Exports({ period }) {
  return (
    <details className="relative">
      <summary className="btn-outline btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden"><Download size={16} aria-hidden="true" /> Export for the CA</summary>
      <div className="absolute right-0 z-20 mt-1 w-64 rounded-xl border border-line bg-white p-2 shadow-lg">
        {[['revenue', 'Revenue'], ['expenses', 'Expenses'], ['orders', 'Orders']].map(([type, name]) => (
          <div key={type} className="flex items-center justify-between gap-2 px-2 py-1.5">
            <span className="font-medium">{name}</span>
            <span className="flex gap-1.5">
              <a className="chip !min-h-[2rem] !px-3" href={`${API_URL}/admin/finance/export?type=${type}&format=csv&${period}`}>CSV</a>
              <a className="chip !min-h-[2rem] !px-3" href={`${API_URL}/admin/finance/export?type=${type}&format=xlsx&${period}`}>Excel</a>
            </span>
          </div>
        ))}
      </div>
    </details>
  );
}

const Card = ({ label, value, note, tone }) => (
  <div className={`card p-4 ${tone === 'good' ? '' : ''}`}>
    <p className="text-sm text-ink-soft">{label}</p>
    <p className={`mt-1 text-2xl font-bold tabular-nums sm:text-3xl ${tone === 'bad' ? 'text-error' : ''}`}>{value}</p>
    {note && <p className="mt-1 text-sm text-ink-soft">{note}</p>}
  </div>
);

function Report({ data }) {
  const c = data.cards;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Card label="Revenue" value={rupees(c.revenue)} note={c.otherRevenue ? `${rupees(c.orderRevenue)} orders + ${rupees(c.otherRevenue)} other` : 'From orders'} />
        <Card label="Expenses" value={rupees(c.expenses)} />
        <Card label="Profit" value={rupees(c.profit)} tone={c.profit < 0 ? 'bad' : 'good'} note={c.revenue ? `${Math.round((c.profit / c.revenue) * 100)}% of revenue` : undefined} />
        <Card label="Orders" value={c.orders} note="Placed in this period" />
        <Card label="Average order" value={rupees(c.averageOrder)} />
        <Card label="Unpaid" value={rupees(c.unpaid)} tone={c.unpaid > 0 ? 'bad' : undefined} note="Still owed on these orders" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="card p-5 xl:col-span-2" aria-labelledby="by-month">
          <h2 id="by-month" className="text-lg">Revenue and expenses by month</h2>
          <MonthChart months={data.byMonth} />
        </section>
        <Bars title="Revenue by source" rows={data.revenueBySource.map((r) => ({ label: r.key, value: r.amount }))} empty="No revenue in this period." />
        <Bars title="Expenses by category" rows={data.expensesByCategory.map((r) => ({ label: r.key, value: r.amount }))} empty="No expenses in this period." />
        <Bars title="Top posters by revenue" rows={data.topByRevenue.map((p) => ({ label: p.title, note: p.code, value: p.revenue }))} empty="No orders in this period." />
        <Bars title="Top posters by quantity" rows={data.topByQty.map((p) => ({ label: p.title, note: p.code, value: p.qty }))} format={(n) => `${n} sold`} empty="No orders in this period." />
      </div>
    </>
  );
}

/**
 * Grouped columns: revenue and expenses side by side for each month, one shared axis from zero.
 * Legend above, a tooltip on hover or focus, and the same numbers in a table below.
 */
function MonthChart({ months }) {
  const [tip, setTip] = useState(null);
  const max = Math.max(1, ...months.flatMap((m) => [m.revenue, m.expenses]));
  const step = 10 ** Math.floor(Math.log10(max));
  const top = Math.ceil(max / step) * step;
  const ticks = [0, top / 2, top];
  const H = 180;
  const y = (v) => H - (Math.max(0, v) / top) * H;
  const W = 100 / months.length; // % per month
  return (
    <div className="mt-4">
      <div className="mb-3 flex gap-5 text-sm" aria-hidden="true">
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: REVENUE }} />Revenue</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: EXPENSES }} />Expenses</span>
      </div>
      <div className="relative flex">
        <div className="relative w-12 shrink-0 text-right text-xs text-ink-soft tabular-nums" style={{ height: H }} aria-hidden="true">
          {ticks.map((t) => <span key={t} className="absolute right-2 -translate-y-1/2" style={{ top: y(t) }}>{short(t)}</span>)}
        </div>
        <div className="relative min-w-0 flex-1" style={{ height: H }}>
          {ticks.map((t) => <span key={t} className="absolute inset-x-0 h-px bg-line" style={{ top: y(t) }} aria-hidden="true" />)}
          <div className="absolute inset-0 flex">
            {months.map((m) => (
              <button
                key={m.month} type="button" className="group relative flex h-full items-end justify-center gap-0.5 outline-none focus-visible:bg-surface" style={{ width: `${W}%` }}
                aria-label={`${monthName(m.month)}: revenue ${rupees(m.revenue)}, expenses ${rupees(m.expenses)}, profit ${rupees(m.profit)}`}
                onPointerEnter={() => setTip(m)} onPointerLeave={() => setTip(null)} onFocus={() => setTip(m)} onBlur={() => setTip(null)}
              >
                {[[m.revenue, REVENUE], [m.expenses, EXPENSES]].map(([v, color], i) => (
                  <span key={i} className="block w-full max-w-[1.5rem] rounded-t" style={{ height: Math.max(v > 0 ? 2 : 0, H - y(v)), background: color }} />
                ))}
              </button>
            ))}
          </div>
          {tip && (
            <div role="status" className="pointer-events-none absolute top-0 z-10 rounded-lg bg-ink px-3 py-2 text-sm text-white shadow-lg" style={{ left: `min(calc(${months.indexOf(tip) * W}% + 4px), calc(100% - 11rem))` }}>
              <p className="font-semibold">{monthName(tip.month)}</p>
              <p className="tabular-nums"><strong>{rupees(tip.revenue)}</strong> revenue</p>
              <p className="tabular-nums"><strong>{rupees(tip.expenses)}</strong> expenses</p>
              <p className="tabular-nums"><strong>{rupees(tip.profit)}</strong> profit</p>
            </div>
          )}
        </div>
      </div>
      <div className="ml-12 flex text-xs text-ink-soft" aria-hidden="true">
        {months.map((m) => <span key={m.month} className="truncate text-center" style={{ width: `${W}%` }}>{monthName(m.month)}</span>)}
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-medium underline underline-offset-4">Show as a table</summary>
        <div className="scroll-row mt-3">
          <table className="w-full text-sm tabular-nums">
            <thead><tr className="text-left text-ink-soft"><th className="py-1.5 pr-4 font-medium">Month</th><th className="py-1.5 pr-4 text-right font-medium">Revenue</th><th className="py-1.5 pr-4 text-right font-medium">Expenses</th><th className="py-1.5 text-right font-medium">Profit</th></tr></thead>
            <tbody className="divide-y divide-line">{months.map((m) => <tr key={m.month}><td className="py-1.5 pr-4">{monthName(m.month)}</td><td className="py-1.5 pr-4 text-right">{rupees(m.revenue)}</td><td className="py-1.5 pr-4 text-right">{rupees(m.expenses)}</td><td className={`py-1.5 text-right ${m.profit < 0 ? 'text-error' : ''}`}>{rupees(m.profit)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** One series as horizontal bars from a shared zero, largest first, with the value at each tip. */
function Bars({ title, rows, format = rupees, empty }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card p-5">
      <h2 className="text-lg">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-ink-soft">{empty}</p> : (
        <ul className="mt-4 space-y-3">
          {rows.slice(0, 8).map((r) => (
            <li key={`${r.label}${r.note || ''}`}>
              <p className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{r.label}{r.note && <span className="ml-1.5 text-ink-soft">{r.note}</span>}</span><strong className="shrink-0 tabular-nums">{format(r.value)}</strong></p>
              <span className="mt-1 block h-2.5 rounded-r bg-ink" style={{ width: `${Math.max(0.5, (Math.max(0, r.value) / max) * 100)}%` }} aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TableTools({ search, setSearch, category, setCategory, categories, total, amount }) {
  return (
    <div className="mb-3 mt-4 flex flex-wrap items-center gap-2">
      <input type="search" className="input max-w-xs" placeholder="Search" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
      <select className="select-pill" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">All</option>{categories.map((c) => <option key={c}>{c}</option>)}
      </select>
      {total !== undefined && <span className="ml-auto text-sm text-ink-soft">{total} entries · <strong className="text-ink">{rupees(amount)}</strong></span>}
    </div>
  );
}


function RevenueTable({ period, sources, onEdit }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const q = useDebounced(search);
  const { data, error, reload } = useFetch(`/admin/finance/revenue?${period}&search=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`);
  return (
    <>
      <TableTools search={search} setSearch={setSearch} category={category} setCategory={setCategory} categories={sources} total={data?.total} amount={data?.amount} />
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && !error && <Spinner />}
      {data && (data.rows.length ? (
        <ul className="card divide-y divide-line">
          {data.rows.map((r) => (
            <li key={`${r.type}${r._id}`} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.type === 'order' ? <Link className="hover:underline" to={`${ADMIN}/orders/${r.order}`}>{r.description}</Link> : [r.vendor, r.description].filter(Boolean).join(': ') || r.category}</p>
                <p className="text-sm text-ink-soft">{formatDate(r.date)} · {r.category} · {METHODS[r.method]}{r.reference ? ` · ${r.reference}` : ''}{r.type === 'entry' ? ' · added by hand' : ''}</p>
              </div>
              <strong className={`shrink-0 tabular-nums ${r.amount < 0 ? 'text-error' : ''}`}>{r.amount < 0 ? `−${rupees(-r.amount)}` : rupees(r.amount)}</strong>
              {r.type === 'entry' && <EntryActions entry={r} onEdit={onEdit} onDeleted={reload} />}
            </li>
          ))}
        </ul>
      ) : <p className="card p-5 text-ink-soft">No revenue in this period.</p>)}
    </>
  );
}

function ExpenseTable({ period, categories, onEdit }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const q = useDebounced(search);
  const { data, error, reload } = useFetch(`/admin/finance/entries?kind=expense&${period}&limit=100&search=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`);
  return (
    <>
      <TableTools search={search} setSearch={setSearch} category={category} setCategory={setCategory} categories={categories} total={data?.total} amount={data?.amount} />
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && !error && <Spinner />}
      {data && (data.entries.length ? (
        <ul className="card divide-y divide-line">
          {data.entries.map((e) => (
            <li key={e._id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{[e.vendor, e.description].filter(Boolean).join(': ') || e.category}</p>
                <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-ink-soft">
                  {formatDate(e.date)} · {e.category} · {METHODS[e.method]}
                  {(e.repeat?.active || e.repeatOf) && <span className="inline-flex items-center gap-1"> · <Repeat size={14} aria-hidden="true" /> monthly</span>}
                  {e.attachment && <a className="link inline-flex items-center gap-1" href={`${API_URL}/admin/finance/entries/${e._id}/receipt`} target="_blank" rel="noreferrer"> <Paperclip size={14} aria-hidden="true" /> receipt</a>}
                </p>
              </div>
              <strong className="shrink-0 tabular-nums">{rupees(e.amount)}</strong>
              <EntryActions entry={e} onEdit={onEdit} onDeleted={reload} />
            </li>
          ))}
        </ul>
      ) : <p className="card p-5 text-ink-soft">No expenses in this period.</p>)}
    </>
  );
}

function EntryActions({ entry, onEdit, onDeleted }) {
  const remove = async () => {
    if (!window.confirm(`Delete this entry of ${rupees(entry.amount)}? It stays in the activity log.`)) return;
    if (await attempt(() => api.delete(`/admin/finance/entries/${entry._id}`), 'Deleted')) onDeleted();
  };
  return (
    <span className="-my-2 -mr-2 flex shrink-0">
      <button type="button" className="icon-btn" aria-label="Edit" onClick={() => onEdit(entry)}><Pencil size={16} /></button>
      <button type="button" className="icon-btn" aria-label="Delete" onClick={remove}><Trash2 size={16} /></button>
    </span>
  );
}

function EntryForm({ kind, entry, lists, onClose, onSaved }) {
  const expense = kind === 'expense';
  const options = (expense ? lists?.expenseCategories : lists?.revenueSources) || [];
  const [form, setForm] = useState(() => ({
    amount: entry ? String(entry.amount) : '', date: entry ? day(new Date(entry.date)) : day(new Date()), category: entry?.category || options[0] || '',
    vendor: entry?.vendor || '', method: entry?.method || 'upi', description: entry?.description || '', attachment: entry?.attachment || null, monthly: Boolean(entry?.repeat?.active),
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const upload = async (file) => {
    if (file.size > 10 * 1024 * 1024) return setErrors({ attachment: 'The file is larger than 10 MB' });
    setUploading(true);
    const body = new FormData();
    body.append('file', file);
    const res = await attempt(() => api.post('/admin/finance/receipt', body, { timeout: 120000 }));
    setUploading(false);
    if (res) setForm((f) => ({ ...f, attachment: res.attachment }));
  };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { kind, ...form, amount: Number(form.amount) };
      await (entry ? api.put(`/admin/finance/entries/${entry._id}`, body) : api.post('/admin/finance/entries', body));
      onSaved();
    } catch (err) {
      setErrors({ ...err.fields, form: Object.keys(err.fields || {}).length ? undefined : err.message });
      setBusy(false);
    }
  };
  return (
    <Modal title={`${entry ? 'Edit' : 'Add'} ${expense ? 'expense' : 'revenue'}`} onClose={onClose} footer={<button form="entry-form" className="btn-primary w-full" disabled={busy || uploading}>{busy ? 'Saving…' : 'Save'}</button>}>
      <form id="entry-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount (₹)" type="number" min="1" step="any" inputMode="decimal" required value={form.amount} onChange={set('amount')} error={errors.amount} />
        <Field label="Date" type="date" required value={form.date} onChange={set('date')} error={errors.date} />
        <Field label={expense ? 'Category' : 'Source'} as="select" value={form.category} onChange={set('category')} error={errors.category}>
          {[...new Set([...options, form.category].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}
        </Field>
        <Field label="Payment method" as="select" value={form.method} onChange={set('method')}>{Object.entries(METHODS).filter(([v]) => v !== 'cod').map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Field>
        <Field className="sm:col-span-2" label={expense ? 'Vendor' : 'From (customer, event, brand)'} value={form.vendor} onChange={set('vendor')} />
        <Field className="sm:col-span-2" as="textarea" rows={2} label={expense ? 'Note' : 'Description'} value={form.description} onChange={set('description')} />
        <div className="sm:col-span-2">
          <p className="label">{expense ? 'Receipt or bill' : 'Attachment'} (optional)</p>
          {form.attachment ? (
            <p className="flex items-center gap-2 text-sm"><Paperclip size={16} aria-hidden="true" /> {form.attachment.name || 'File attached'} <button type="button" className="link" onClick={() => setForm({ ...form, attachment: null })}>Remove</button></p>
          ) : (
            <label className={`btn-outline btn-sm cursor-pointer ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
              <Paperclip size={16} aria-hidden="true" /> {uploading ? 'Uploading…' : 'Attach a photo or PDF'}
              <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ''; }} />
            </label>
          )}
          {errors.attachment && <p className="mt-1.5 text-sm text-error">{errors.attachment}</p>}
          <p className="mt-1.5 text-xs text-ink-soft">Kept private. Only admins can open it.</p>
        </div>
        {!entry?.repeatOf && <div className="sm:col-span-2"><Check label="Repeats every month on this day (hosting, a subscription)" checked={form.monthly} onChange={(e) => setForm({ ...form, monthly: e.target.checked })} /></div>}
        {errors.form && <p role="alert" className="notice-error sm:col-span-2">{errors.form}</p>}
      </form>
    </Modal>
  );
}
