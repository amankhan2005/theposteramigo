import { CreditCard, Wallet } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { whatsappLink } from '../../utils/format';

const Method = ({ value, current, onChange, icon: Icon, title, note }) => (
  <label className={`pressable focus-ring-within flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition ${current === value ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/50'}`}>
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${current === value ? 'bg-brand' : 'bg-surface'}`}><Icon size={20} aria-hidden="true" /></span>
    <span className="flex-1"><span className="block font-bold">{title}</span><span className="block text-sm text-ink-soft">{note}</span></span>
    <input type="radio" name="payment" value={value} checked={current === value} onChange={() => onChange(value)} className="h-5 w-5 accent-ink" />
  </label>
);

export default function PaymentStep({ method, onChange }) {
  const { hasCustom } = useCart();
  const { settings } = useStore();
  const online = settings.razorpayEnabled;
  if (hasCustom && !online) {
    const wa = whatsappLink(settings.whatsappNumber, 'Hi! I would like to order a poster of my own photo.');
    return (
      <p className="notice-error">
        Posters of your own photo need online payment, and it is not available right now.{' '}
        {wa ? <a href={wa} target="_blank" rel="noreferrer" className="font-semibold underline">Message us on WhatsApp</a> : 'Please try again later'} or remove the photo from your cart.
      </p>
    );
  }
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Payment method</legend>
      {online && <Method value="razorpay" current={method} onChange={onChange} icon={CreditCard} title="UPI, cards, netbanking" note="Paid securely through Razorpay" />}
      {hasCustom
        ? <p className="flex items-center gap-2 text-sm text-ink-soft"><Wallet size={16} className="shrink-0" aria-hidden="true" /> No cash on delivery for this order: posters of your own photo are made just for you.</p>
        : <Method value="cod" current={method} onChange={onChange} icon={Wallet} title="Cash on delivery" note="Pay when your posters arrive" />}
    </fieldset>
  );
}
