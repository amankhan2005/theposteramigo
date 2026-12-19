import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, CreditCard, MapPin, Package, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import { WhatsAppIcon } from '../components/BrandIcons';
import DrawnTick from '../components/DrawnTick';
import { Item, Reveal } from '../components/Motion';
import { OrderItems } from '../components/OrderView';
import Seo from '../components/Seo';
import { EmptyState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { deliveryWindow } from '../utils/delivery';
import { PACK } from '../utils/polaroid';
import { paymentLabel, whatsappLink } from '../utils/format';

const KEY = 'tpa_last_order';

export function saveLastOrder(order) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    // Not critical: the customer can still use Track Order.
  }
}

function OrderId({ id }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Press and hold the order ID to copy it.');
    }
  };
  return (
    <div className="mx-auto mt-6 flex w-fit items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-5 pr-1.5">
      <span className="text-sm text-ink-soft">Order ID</span>
      <strong className="select-all whitespace-nowrap" data-testid="order-id">{id}</strong>
      <button type="button" onClick={copy} className="btn-dark btn-sm !px-3.5">{copied ? <><Check size={16} aria-hidden="true" /> Copied</> : <><Copy size={16} aria-hidden="true" /> Copy</>}</button>
    </div>
  );
}

const Fact = ({ icon: Icon, title, children }) => (
  <Item className="card p-5"><Icon size={20} aria-hidden="true" /><h2 className="mt-3 text-base">{title}</h2><p className="mt-1 text-sm leading-relaxed text-ink-soft">{children}</p></Item>
);

export default function OrderSuccess() {
  const { settings } = useStore();
  const [order] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY));
    } catch {
      return null;
    }
  });
  if (!order) {
    return (
      <>
        <Seo title="Find your order" noindex />
        <EmptyState icon={Package} title="Looking for an order?" action={<Link to="/track-order" className="btn-primary">Track an order</Link>}>Enter your order ID and phone number to see its status.</EmptyState>
      </>
    );
  }
  const a = order.shippingAddress;
  const arrives = deliveryWindow(order, settings.delivery);
  const wa = whatsappLink(settings.whatsappNumber, `Hi! I just placed order ${order.orderNumber}.`);
  return (
    <div className="wrap max-w-3xl py-10 sm:py-14">
      <Seo title="Order placed" noindex />
      <div className="text-center">
        <DrawnTick />
        <Reveal order={4}>
          <h1 className="page-title mt-6">Thanks, {a.name.split(' ')[0]}. Your order is in.</h1>
          <OrderId id={order.orderNumber} />
          <p className="mt-3 text-sm text-ink-soft">Keep this ID. With your phone number, it shows you where your order is.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/track-order" state={{ orderId: order.orderNumber, phone: a.phone }} className="btn-primary"><Package size={16} aria-hidden="true" /> Track order</Link>
            <Link to="/shop" className="btn-outline">Continue shopping</Link>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-dark"><WhatsAppIcon size={20} /> Chat on WhatsApp</a>}
          </div>
        </Reveal>
      </div>
      <Reveal kind="stagger" order={6} className="mt-10 grid gap-4 sm:grid-cols-3">
        <Fact icon={Truck} title="Expected delivery">{arrives && <><strong className="text-ink">{arrives}</strong><br /></>}Free, to your door</Fact>
        <Fact icon={MapPin} title="Delivering to">{a.name}<br />{[a.address, a.landmark].filter(Boolean).join(', ')}<br />{a.city}, {a.state} {a.pincode}</Fact>
        <Fact icon={CreditCard} title="Payment">{paymentLabel(order)}</Fact>
      </Reveal>
      <Reveal className="card mt-4 p-5 sm:p-6"><h2 className="mb-4 text-lg">{order.items?.some((i) => i.size === PACK) ? 'Your prints' : 'Your posters'}</h2><OrderItems order={order} /></Reveal>
    </div>
  );
}
