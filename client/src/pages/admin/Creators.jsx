import { Link, useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { API_URL } from '../../api/client';
import Pagination from '../../components/Pagination';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { CREATOR_STATUS, FOLLOWERS, PLATFORMS } from '../../utils/creators';
import { formatDate } from '../../utils/format';
import { Title } from './ui';
import { ADMIN } from '../../utils/adminHost';

const TONES = { new: 'bg-brand text-ink', contacted: 'bg-line text-ink', shortlisted: 'bg-ink text-white', approved: 'bg-success text-white', rejected: 'bg-white text-error ring-1 ring-inset ring-error' };
export const CreatorBadge = ({ status }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[status]}`}>{CREATOR_STATUS[status]}</span>;

const FILTERS = ['search', 'status', 'platform', 'followers', 'from', 'to'];

export default function Creators() {
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload } = useFetch(`/admin/creators?${params}`);
  const value = (k) => params.get(k) || '';
  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ page: '', ...changes })) v ? next.set(k, v) : next.delete(k);
    setParams(next);
  };
  const filtered = FILTERS.some(value);
  const pick = (k, label, list) => (
    <select aria-label={label} value={value(k)} onChange={(e) => update({ [k]: e.target.value })} className={`select-pill !text-sm ${value(k) ? '!border-ink' : ''}`}>
      <option value="">{label}</option>{list.map((x) => <option key={x} value={x}>{x}</option>)}
    </select>
  );
  const exported = new URLSearchParams(params);
  exported.delete('page');
  return (
    <>
      <Title action={<a href={`${API_URL}/admin/creators/export.csv?${exported}`} className="btn-outline btn-sm"><Download size={16} aria-hidden="true" /> Export to CSV</a>}>Creator applications</Title>
      <form role="search" className="mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); update({ search: new FormData(e.currentTarget).get('q').trim() }); }}>
        <input key={value('search')} name="q" type="search" defaultValue={value('search')} placeholder="Name, email, phone, city or link" aria-label="Search applications" className="input" />
        <button className="btn-dark">Search</button>
      </form>
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto" role="group" aria-label="Filter by status">
        {[['', 'All'], ...Object.entries(CREATOR_STATUS)].map(([v, label]) => <button key={label} className={`chip ${value('status') === v ? 'chip-on' : ''}`} aria-pressed={value('status') === v} onClick={() => update({ status: v })}>{label}</button>)}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
        {pick('platform', 'Any platform', PLATFORMS)}
        {pick('followers', 'Any followers', FOLLOWERS)}
        {[['from', 'From'], ['to', 'To']].map(([k, label]) => <label key={k} className="flex items-center gap-2 pl-1">{label} <input type="date" value={value(k)} onChange={(e) => update({ [k]: e.target.value })} className="input !min-h-[2.5rem] !w-auto !py-1 !text-sm" /></label>)}
        {filtered && <button type="button" className="link px-1" onClick={() => setParams({})}>Clear all</button>}
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Spinner />}
      {data && !data.applications.length && <p className="card p-5 text-ink-soft">{filtered ? 'No applications match.' : 'No applications yet. They come from the Creator collab page.'}</p>}
      {data?.applications.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[54rem] text-left text-sm">
            <thead className="border-b border-line bg-surface text-ink-soft"><tr>{['Date', 'Name', 'Main platform', 'Followers', 'City', 'Content', 'Status'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {data.applications.map((a) => (
                <tr key={a._id} className="relative transition hover:bg-surface">
                  <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatDate(a.createdAt)}</td>
                  {/* The link covers the whole row */}
                  <td className="px-4 py-3"><Link to={`${ADMIN}/creators/${a._id}`} className="text-base font-semibold after:absolute after:inset-0">{a.name}</Link></td>
                  <td className="px-4 py-3">{a.platform}</td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{a.followers}</td>
                  <td className="px-4 py-3">{a.city}</td>
                  <td className="px-4 py-3 text-ink-soft">{(a.contentTypes ?? []).slice(0, 3).join(', ')}{(a.contentTypes?.length ?? 0) > 3 && ` +${(a.contentTypes?.length ?? 0) - 3}`}</td>
                  <td className="px-4 py-3"><CreatorBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <p className="mt-3 text-sm text-ink-soft">{data.total} in total</p>}
      {data?.pages > 1 && <Pagination page={data.page} pages={data.pages} onPage={(p) => update({ page: String(p) })} />}
    </>
  );
}
