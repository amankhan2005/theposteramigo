import { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { STATES } from '../utils/states';
import Field from './Field';

export const EMPTY_ADDRESS = { name: '', phone: '', email: '', address: '', landmark: '', city: '', state: '', pincode: '' };
export const CONTACT = ['phone', 'email', 'name'];
export const PLACE = ['pincode', 'city', 'state', 'address', 'landmark'];

/**
 * Digits only, without +91 or a leading 0. The prefix is only dropped once a full number follows it:
 * while "+91 98765 43210" is being typed, "9198765432" must not be mistaken for a finished number.
 */
export const cleanPhone = (v) => v.replace(/\D/g, '').slice(0, 13).replace(/^(?:0?91|0)(?=\d{10}$)/, '');

const RULES = {
  name: (v) => !v.trim() && 'Enter your full name',
  phone: (v) => !/^[6-9]\d{9}$/.test(cleanPhone(v)) && 'Enter a valid 10-digit mobile number',
  email: (v) => !/^\S+@\S+\.\S+$/.test(v.trim()) && 'Enter a valid email address',
  pincode: (v) => !/^[1-9]\d{5}$/.test(v.trim()) && 'Enter a valid 6-digit pincode',
  city: (v) => !v.trim() && 'Enter your city',
  state: (v) => !v && 'Choose your state',
  address: (v) => v.trim().length < 5 && 'Enter your house number, street and area',
};

/** { field: message } for everything that is wrong. fields limits the check to one step. */
export function validateAddress(a, fields = Object.keys(RULES)) {
  return Object.fromEntries(fields.map((f) => [f, RULES[f]?.(a[f] || '')]).filter(([, message]) => message));
}

export const pickAddress = (a) => a && Object.fromEntries(Object.keys(EMPTY_ADDRESS).map((k) => [k, a[k] || '']));

/** setErrors lets a field's error disappear as soon as the customer edits it, and appear when they leave it half done. */
function useFields({ value, onChange, errors, setErrors }) {
  const setError = (name, message) => setErrors((e) => ({ ...e, [name]: message || undefined }));
  return (name) => ({
    name,
    value: value[name],
    error: errors[name],
    valid: Boolean(value[name]) && !RULES[name]?.(value[name]),
    onChange: (e) => {
      const next = name === 'phone' ? cleanPhone(e.target.value) : name === 'pincode' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value;
      onChange((a) => ({ ...a, [name]: next }));
      if (errors[name]) setError(name);
    },
    onBlur: () => value[name] && setError(name, RULES[name]?.(value[name])),
  });
}

export function ContactFields(props) {
  const bind = useFields(props);
  return (
    <div className="grid gap-4">
      <Field label="Mobile number" prefix="+91" type="tel" inputMode="numeric" autoComplete="tel-national" hint="For delivery updates" {...bind('phone')} />
      <Field label="Email" type="email" inputMode="email" autoComplete="email" {...bind('email')} />
      <Field label="Full name" autoComplete="name" maxLength={80} {...bind('name')} />
    </div>
  );
}

/** Looks the pincode up on our own server and fills in the city and state. If that fails, the customer types them. */
function usePincode({ value, onChange, setErrors }) {
  const [status, setStatus] = useState('');
  const last = useRef(value.pincode); // do not replace what is already filled in
  const { pincode } = value;
  useEffect(() => {
    if (pincode === last.current) return undefined;
    last.current = pincode;
    setStatus('');
    if (RULES.pincode(pincode)) return undefined;
    const controller = new AbortController();
    setStatus('Finding your city…');
    api.get(`/pincodes/${pincode}`, { signal: controller.signal, timeout: 6000 }).then(
      ({ city, state }) => {
        onChange((a) => ({ ...a, city, state }));
        setErrors((e) => ({ ...e, city: undefined, state: undefined }));
        setStatus(`${city}, ${state}`);
      },
      () => !controller.signal.aborted && setStatus('Please type your city and state below.')
    );
    return () => controller.abort();
  }, [pincode, onChange, setErrors]);
  return status;
}

export function PlaceFields(props) {
  const bind = useFields(props);
  const found = usePincode(props);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Pincode" inputMode="numeric" autoComplete="postal-code" className="sm:col-span-2" hint={found || 'We fill in your city and state'} {...bind('pincode')} />
      <Field label="City" autoComplete="address-level2" maxLength={80} {...bind('city')} />
      <Field label="State" as="select" autoComplete="address-level1" {...bind('state')}>
        <option value="">Choose your state</option>
        {STATES.map((s) => <option key={s}>{s}</option>)}
      </Field>
      <Field label="House number, street and area" as="textarea" rows={2} autoComplete="street-address" maxLength={300} className="sm:col-span-2" {...bind('address')} />
      <Field label="Landmark (optional)" maxLength={120} placeholder="Near the metro station" className="sm:col-span-2" {...bind('landmark')} />
    </div>
  );
}

/** Everything in one form, for the account page. */
export default function AddressFields(props) {
  return <div className="grid gap-4"><ContactFields {...props} /><PlaceFields {...props} /></div>;
}
