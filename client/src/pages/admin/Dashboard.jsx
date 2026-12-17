import { Link } from 'react-router-dom';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { plural, rupees } from '../../utils/format';
import { OrderRows, Title } from './ui';

const Stat = ({ label, value, note, to }) => {
  const body = <><p className="text-sm text-ink-soft">{label}</p><p className="mt-1 text-3xl font-bold tabular-nums">{value}</p><p className="mt-1 text-sm text-ink-soft">{note}</p></>;
  return to ? <Link to={to} className="card p-4 transition hover:border-ink">{body}</Link> : <div className="card p-4">{body}</div>;
};

export default function Dashboard() {
  const { data, error, reload } = useFetch('/admin/stats');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  return (
    <>
      <Title>Dashboard</Title>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Orders today" value={data.today.orders} note={rupees(data.today.revenue)} />
        <Stat label="To fulfil" value={data.pendingOrders} note="Placed or printing" to="/admin/orders?status=placed" />
        <Stat label="Revenue, last 30 days" value={rupees(data.last30Days.revenue)} note={plural(data.last30Days.orders, 'order')} />
        <Stat label="Revenue, all time" value={rupees(data.allTime.revenue)} note={plural(data.allTime.orders, 'order')} />
      </div>
      <p className="mt-2 text-sm text-ink-soft">Revenue counts paid and Cash on Delivery orders. Cancelled, refunded and unpaid orders are left out.</p>
      {data.pendingReviews > 0 && <p className="mt-5 rounded-xl border border-line bg-surface p-4 font-medium"><Link to="/admin/reviews" className="underline">{plural(data.pendingReviews, 'review')} waiting for approval</Link></p>}
      <div className="mb-3 mt-9 flex items-baseline justify-between"><h2 className="text-xl">Latest orders</h2><Link to="/admin/orders" className="link">All orders</Link></div>
      {data.recent.length ? <OrderRows orders={data.recent} /> : <p className="card p-5 text-ink-soft">No orders yet. They will show up here.</p>}
    </>
  );
}
