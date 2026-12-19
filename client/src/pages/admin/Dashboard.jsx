import { Link } from 'react-router-dom';
import { MailWarning, Plus } from 'lucide-react';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { ADMIN } from '../../utils/adminHost';
import { plural, rupees } from '../../utils/format';
import { OrderRows, Title } from './ui';

const Stat = ({ label, value, note, to, alert }) => {
  const body = <><p className="text-sm text-ink-soft">{label}</p><p className={`mt-1 text-2xl font-bold tabular-nums sm:text-3xl ${alert ? 'text-error' : ''}`}>{value}</p>{note && <p className="mt-1 text-sm text-ink-soft">{note}</p>}</>;
  return to ? <Link to={to} className="card p-4 transition hover:border-ink">{body}</Link> : <div className="card p-4">{body}</div>;
};

export default function Dashboard() {
  const { data, error, reload } = useFetch('/admin/stats');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const month = new Date().toLocaleDateString('en-IN', { month: 'long' });
  return (
    <>
      <Title action={<Link to={`${ADMIN}/orders/new`} className="btn-primary"><Plus size={18} aria-hidden="true" /> New order</Link>}>Dashboard</Title>
      {data.emailProblems > 0 && (
        <Link to={`${ADMIN}/emails?status=problem`} className="mb-5 flex items-center gap-3 rounded-xl border border-error bg-white p-4 font-medium text-error">
          <MailWarning size={20} aria-hidden="true" /> {plural(data.emailProblems, 'email')} did not reach the customer. Open to retry.
        </Link>
      )}
      <h2 className="mb-3 text-lg">Orders</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="New orders" value={data.newOrders} note="Not confirmed yet" to={`${ADMIN}/orders?status=new`} />
        <Stat label="To ship" value={data.toShip} note="Confirmed, printing or packed" to={`${ADMIN}/orders?status=to_ship`} />
        <Stat label="Unpaid orders" value={data.unpaid} note={`${rupees(data.unpaidAmount)} still to collect`} to={`${ADMIN}/orders?payment=unpaid`} alert={data.unpaid > 0} />
        <Stat label="Orders today" value={data.ordersToday} />
      </div>
      <h2 className="mb-3 mt-8 text-lg">{month}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue" value={rupees(data.month.revenue)} note={data.month.otherRevenue ? `${rupees(data.month.otherRevenue)} not from orders` : 'Money received'} to={`${ADMIN}/finance`} />
        <Stat label="Expenses" value={rupees(data.month.expenses)} to={`${ADMIN}/finance?tab=expenses`} />
        <Stat label="Profit" value={rupees(data.month.profit)} alert={data.month.profit < 0} to={`${ADMIN}/finance`} />
        <Stat label="Failed emails" value={data.emailProblems} to={`${ADMIN}/emails?status=problem`} alert={data.emailProblems > 0} />
      </div>
      <p className="mt-2 text-sm text-ink-soft">Revenue is money received this month (payments minus refunds), plus revenue you added in Finance.</p>
      <div className="mb-3 mt-9 flex items-baseline justify-between"><h2 className="text-xl">Latest orders</h2><Link to={`${ADMIN}/orders`} className="link">All orders</Link></div>
      {data.recent?.length ? <OrderRows orders={data.recent} /> : <p className="card p-5 text-ink-soft">No orders yet. They will show up here.</p>}
    </>
  );
}
