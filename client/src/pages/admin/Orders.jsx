import { useSearchParams } from 'react-router-dom';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { STATUS_LABEL } from '../../utils/format';
import Pagination from '../../components/Pagination';
import { OrderRows, Title } from './ui';

const FILTERS = [['', 'All'], ...Object.entries(STATUS_LABEL), ['unpaid', 'Unpaid online']];

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;
  const { data, loading, error, reload } = useFetch(`/admin/orders?${params}`);
  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ page: '', ...changes })) v ? next.set(k, v) : next.delete(k);
    setParams(next);
  };
  return (
    <>
      <Title>Orders</Title>
      <form role="search" className="mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); update({ search: new FormData(e.currentTarget).get('q').trim() }); }}>
        <input name="q" type="search" defaultValue={params.get('search') || ''} placeholder="Order ID, name or phone" aria-label="Search orders" className="input" />
        <button className="btn-dark">Search</button>
      </form>
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto" role="group" aria-label="Filter by status">
        {FILTERS.map(([v, label]) => <button key={label} className={`chip ${status === v ? 'chip-on' : ''}`} aria-pressed={status === v} onClick={() => update({ status: v })}>{label}</button>)}
      </div>
      {status === 'unpaid' && <p className="mb-4 rounded-xl border border-ink/30 bg-surface p-4 text-ink">These customers started an online payment but did not finish it. Do not print these orders.</p>}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Spinner />}
      {data && (data.orders.length ? <OrderRows orders={data.orders} /> : <p className="card p-5 text-ink-soft">No orders match.</p>)}
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={(p) => update({ page: String(p) })} />}
    </>
  );
}
