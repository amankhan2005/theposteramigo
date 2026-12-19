import { useState } from 'react';
import { MapPin, Package, ShoppingBag, Truck } from 'lucide-react';
import api from '../../api/client';
import { useStore } from '../../context/StoreContext';
import { deliveryTimeline, deliveryWindow } from '../../utils/delivery';

/** When an order placed now should arrive. The pincode only looks up the place, on our own server. */
export default function DeliveryCheck() {
  const { settings } = useStore();
  const when = deliveryWindow({ createdAt: new Date(), items: [] }, settings.delivery);
  const steps = deliveryTimeline(settings.delivery);
  const [pincode, setPincode] = useState('');
  const [result, setResult] = useState(null); // { place } | { error }
  const [busy, setBusy] = useState(false);
  const check = async (e) => {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pincode)) return setResult({ error: 'Enter a valid 6-digit pincode' });
    setBusy(true);
    try {
      const { city, state } = await api.get(`/pincodes/${pincode}`);
      setResult({ place: city === state ? city : `${city}, ${state}` });
    } catch (err) {
      setResult(err.status === 404 ? { place: pincode, unknown: true } : { error: err.message });
    } finally {
      setBusy(false);
    }
  };
  if (!when) return null; // no delivery times in Admin > Settings
  return (
    <section className="box mt-8 p-4 sm:p-5" aria-labelledby="delivery-title">
      <h2 id="delivery-title" className="text-base">Order today, on your wall soon</h2>
      <ol className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[[ShoppingBag, 'Ordered', steps.ordered], [Package, 'Sent out by', steps.sent], [Truck, 'Arrives', steps.arrives]].map(([Icon, name, date], i) => (
          <li key={name} className="relative flex flex-col items-center">
            {i > 0 && <span className="absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2 bg-ink/15" aria-hidden="true" />}
            <span className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-brand"><Icon size={18} aria-hidden="true" /></span>
            <span className="mt-2 text-xs text-ink-soft">{name}</span>
            <span className="text-sm font-bold leading-tight">{date}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-center text-xs text-ink-soft">Sundays are not counted. Free delivery across India.</p>
      <h3 className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-sm font-bold"><MapPin size={18} aria-hidden="true" /> Check your pincode</h3>
      <form onSubmit={check} noValidate className="mt-3 flex gap-2">
        <input value={pincode} onChange={(e) => { setPincode(e.target.value.replace(/\D/g, '').slice(0, 6)); setResult(null); }} inputMode="numeric" autoComplete="postal-code" placeholder="Your pincode" aria-label="Your pincode" aria-invalid={Boolean(result?.error) || undefined} className="input min-w-0 flex-1" />
        <button className="btn-outline shrink-0" disabled={busy}>{busy ? 'Checking…' : 'Check'}</button>
      </form>
      <div role="status">
        {result?.error && <p className="mt-2.5 animate-shake text-sm font-medium text-error">{result.error}</p>}
        {result?.place && (
          <p className="mt-3 flex animate-rise items-start gap-2 text-sm leading-relaxed">
            <Truck size={20} className="shrink-0" aria-hidden="true" />
            <span><strong>{when}</strong> to {result.place}, if you order today. Free delivery.{result.unknown ? ' We do not know this pincode, so it can take a little longer.' : ' Remote areas can take a little longer.'}</span>
          </p>
        )}
      </div>
    </section>
  );
}
