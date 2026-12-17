import { useState } from 'react';
import { MapPin, Truck } from 'lucide-react';
import api from '../../api/client';
import { useStore } from '../../context/StoreContext';
import { deliveryWindow } from '../../utils/delivery';

/** When an order placed now should arrive. The pincode only looks up the place, on our own server. */
export default function DeliveryCheck() {
  const { settings } = useStore();
  const when = deliveryWindow({ createdAt: new Date(), items: [] }, settings.delivery);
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
    <section className="mt-8 rounded-2xl border border-line p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-base"><MapPin size={20} aria-hidden="true" /> When will it arrive?</h2>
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
