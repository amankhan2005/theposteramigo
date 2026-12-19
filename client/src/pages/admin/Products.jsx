import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { ErrorState, Spinner } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useFetch } from '../../hooks/useFetch';
import { rupees } from '../../utils/format';
import { imageUrl } from '../../utils/image';
import { priceFrom } from '../../utils/sizes';
import Pagination from '../../components/Pagination';
import { attempt, Title } from './ui';
import { ADMIN } from '../../utils/adminHost';

export default function Products() {
  const { settings } = useStore();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(`/admin/products?page=${page}&search=${encodeURIComponent(search)}`);
  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.title}” and its images? This cannot be undone. To hide it for now, edit it and untick “Visible in shop”.`)) return;
    if (await attempt(() => api.delete(`/admin/products/${p._id}`), 'Product deleted')) reload();
  };
  return (
    <>
      <Title action={<Link to={`${ADMIN}/products/new`} className="btn-primary">Add product</Link>}>Products</Title>
      <form role="search" className="mb-5 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(new FormData(e.currentTarget).get('q').trim()); }}>
        <input name="q" type="search" placeholder="Search by title" aria-label="Search products" className="input" />
        <button className="btn-dark">Search</button>
      </form>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Spinner />}
      {data && !data.products.length && <p className="card p-5 text-ink-soft">No products found.</p>}
      {data?.products.length > 0 && (
        <ul className="card divide-y divide-line">
          {data.products.map((p) => (
            <li key={p._id} className="flex items-center gap-4 px-4 py-3">
              <img src={imageUrl(p.images[0]?.url, 120)} alt="" className="h-16 w-14 shrink-0 rounded bg-surface object-contain" />
              <div className="min-w-0 flex-1">
                <Link to={`${ADMIN}/products/${p._id}`} className="font-semibold hover:underline">{p.title}</Link>
                <p className="text-sm text-ink-soft">
                  {p.type === 'split' ? 'Split' : 'All sizes'} · {p.category?.name} · {p.type === 'split' ? rupees(p.price ?? settings.prices.split) : `from ${rupees(priceFrom(settings.prices, settings))}`}
                  {p.isBestSeller && ' · Best seller'}
                </p>
                {(!p.isActive || p.stockStatus === 'out_of_stock') && <p className="text-sm font-semibold text-error">{!p.isActive ? 'Hidden' : 'Out of stock'}</p>}
              </div>
              <div className="flex shrink-0 flex-col gap-1 text-sm sm:flex-row sm:gap-4">
                <Link to={`${ADMIN}/products/${p._id}`} className="py-1 font-medium underline">Edit</Link>
                <button className="py-1 font-medium text-error underline" onClick={() => remove(p)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data?.pages > 1 && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </>
  );
}
