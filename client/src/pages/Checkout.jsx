import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { m, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, LoaderCircle, Lock, Pencil, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { CONTACT, ContactFields, EMPTY_ADDRESS, pickAddress, PLACE, PlaceFields, validateAddress } from '../components/AddressFields';
import BottomBar from '../components/BottomBar';
import { MinimumOrder, Suggestions } from '../components/CartParts';
import PaymentStep from '../components/checkout/PaymentStep';
import StepBar from '../components/checkout/StepBar';
import { SideSummary, TopSummary } from '../components/checkout/Summary';
import Seo from '../components/Seo';
import { EmptyState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { toServerItem, useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { clearDraft, readDraft, saveDraft } from '../utils/draft';
import { rupees, whatsappLink } from '../utils/format';
import { slideIn } from '../utils/motion';
import { payWithRazorpay } from '../utils/razorpay';
import { saveLastOrder } from './OrderSuccess';

const STEPS = ['Contact', 'Address', 'Payment'];
const FIELDS = [CONTACT, PLACE, []];

/** The customer has already paid by now, so try hard before giving up. */
async function confirmPayment(payment) {
  for (let attempt = 1; ; attempt++) {
    try {
      return (await api.post('/orders/verify', payment)).order;
    } catch (err) {
      const worthRetrying = !err.status || err.status >= 500;
      if (!worthRetrying || attempt === 4) throw err;
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}

export default function Checkout() {
  const { items, totals, pricing, priceError, hasCustom, clear, reprice } = useCart();
  const { settings, settingsReady } = useStore();
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const { state: from } = useLocation();
  const still = useReducedMotion();
  const [params, setParams] = useSearchParams();
  // What was typed is kept in this tab, so a refresh or a mistake never loses it
  const [address, setAddress] = useState(() => ({ ...EMPTY_ADDRESS, ...readDraft() }));
  const [errors, setErrors] = useState({});
  const [method, setMethod] = useState(null);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState('');
  const [stuckOrder, setStuckOrder] = useState(null); // paid, but we could not confirm it
  const paying = useRef(false); // set at once, so a double click cannot place two orders
  const form = useRef(null);
  const heading = useRef(null);

  // The step is in the address bar, so the phone's Back button goes one step back. Unfinished steps cannot be skipped.
  const firstOpen = FIELDS.findIndex((fields) => Object.keys(validateAddress(address, fields)).length);
  const reachable = firstOpen === -1 ? STEPS.length - 1 : firstOpen;
  const asked = Math.max(0, STEPS.findIndex((s) => s.toLowerCase() === params.get('step')));
  const [step, setStep] = useState(Math.min(asked, reachable));
  useEffect(() => { setStep(Math.min(asked, reachable)); }, [asked]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = useCallback((i) => {
    setStep(i);
    setParams(i ? { step: STEPS[i].toLowerCase() } : {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => heading.current?.focus({ preventScroll: true }), 50);
  }, [setParams]);

  useEffect(() => saveDraft(address), [address]);
  // Fill in what we know about a logged-in customer, without overwriting anything typed.
  useEffect(() => {
    if (!user) return;
    setAddress((a) => ({ ...a, name: a.name || user.name, email: a.email || user.email, phone: a.phone || user.phone || '' }));
  }, [user]);

  const online = settings.razorpayEnabled;
  const payBy = hasCustom ? 'razorpay' : method || (online ? 'razorpay' : 'cod');
  const below = totals?.minimum.add > 0;

  if (stuckOrder) {
    const wa = whatsappLink(settings.whatsappNumber, `Hi! I paid for order ${stuckOrder.orderNumber} but did not see a confirmation.`);
    return (
      <EmptyState title="We are still confirming your payment" action={wa ? <a href={wa} className="btn-primary" target="_blank" rel="noreferrer">Message us on WhatsApp</a> : <Link to="/contact" className="btn-primary">Contact us</Link>}>
        Please do not pay again. Your order ID is <strong className="text-ink">{stuckOrder.orderNumber}</strong>. Check Track Order in a few minutes, or message us and we will sort it out.
      </EmptyState>
    );
  }
  if (!items.length) {
    return (
      <>
        <Seo title="Checkout" noindex />
        <EmptyState icon={ShoppingBag} title="Your cart is empty" action={<Link to="/shop" className="btn-primary">Shop posters</Link>}>Add a few posters, then come back to check out.</EmptyState>
      </>
    );
  }
  // "Buy now" with too little in the cart: the cart page explains the minimum and suggests posters
  if (from?.buyNow && below && !pricing) return <Navigate to="/cart" replace state={{ explain: true }} />;

  const showErrors = (found) => {
    setErrors(found);
    const at = FIELDS.findIndex((fields) => fields.some((f) => found[f]));
    if (at >= 0 && at !== step) go(at);
    setTimeout(() => form.current?.querySelector('[aria-invalid="true"]')?.focus(), 80);
  };

  const finish = async (order) => {
    saveLastOrder(order);
    if (user && remember) {
      const isNew = !user.addresses.some((a) => a.address === address.address && a.pincode === address.pincode);
      if (isNew) await updateProfile({ addresses: [...user.addresses.map(pickAddress), address].slice(-10) }).catch(() => {});
    }
    clear();
    clearDraft();
    navigate('/order-success', { replace: true });
  };

  const pay = async () => {
    const ready = totals && !pricing && !priceError && settingsReady;
    if (paying.current) return;
    if (!ready) return toast(priceError ? priceError.message : 'One moment, we are checking your total.');
    if (totals.unavailable) return toast.error('Something in your cart is not available any more. Please edit your cart.');
    if (below) {
      toast.error(`Our minimum order is ${rupees(totals.minimum.amount)}. Add ${rupees(totals.minimum.add)} more.`);
      return form.current?.querySelector('[data-suggestions]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const problems = validateAddress(address);
    if (Object.keys(problems).length) return showErrors(problems);
    if (payBy === 'razorpay' && !online) return toast.error('Online payment is not available right now.');

    paying.current = true;
    setBusy('Processing…');
    let paid = null;
    let created = null;
    try {
      created = await api.post('/orders', { items: items.map(toServerItem), shippingAddress: address, paymentMethod: payBy, expectedTotal: totals.total });
      if (payBy === 'cod') return await finish(created.order);

      setBusy('Waiting for payment…');
      paid = await payWithRazorpay({ payment: created.razorpay, order: created.order });
      if (!paid) return toast('Payment was not completed. Your cart is still here.');
      setBusy('Confirming your payment…');
      await finish(await confirmPayment(paid));
    } catch (err) {
      if (paid) return setStuckOrder(created.order);
      const fields = Object.fromEntries(Object.entries(err.fields || {}).filter(([k]) => k.startsWith('shippingAddress.')).map(([k, v]) => [k.slice(16), v]));
      if (Object.keys(fields).length) showErrors(fields);
      if (err.status === 409 || err.code === 'BELOW_MINIMUM') reprice();
      toast.error(err.message, { duration: 6000 });
    } finally {
      paying.current = false;
      setBusy('');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (step === 2) return pay();
    const problems = validateAddress(address, FIELDS[step]);
    if (Object.keys(problems).length) return showErrors(problems);
    setErrors({});
    go(step + 1);
  };

  const fields = { value: address, onChange: setAddress, errors, setErrors };
  const button = (extra) => (
    <button type="submit" form="checkout" aria-disabled={Boolean(busy) || undefined} aria-busy={Boolean(busy)} className={`btn-primary group min-h-[3.25rem] text-lg ${extra}`}>
      {busy ? <><LoaderCircle size={20} className="animate-spin" aria-hidden="true" /> {busy}</>
        : step < 2 ? <>Continue to {STEPS[step + 1].toLowerCase()} <ArrowRight size={20} className="nudge" aria-hidden="true" /></>
          : <><Lock size={16} aria-hidden="true" /> {payBy === 'cod' ? 'Place order' : 'Pay'} {rupees(totals?.total)}</>}
    </button>
  );
  const saved = user?.addresses || [];

  return (
    <>
      <Seo title="Checkout" noindex />
      <TopSummary />
      <div className="wrap grid gap-10 pb-16 pt-7 lg:grid-cols-[3fr_2fr] lg:gap-16 lg:pt-8">
        <form id="checkout" ref={form} onSubmit={submit} noValidate className="min-w-0">
          <h1 className="sr-only">Checkout</h1>
          <StepBar steps={STEPS} current={step} reachable={reachable} onGo={go} />

          <div className="mt-8 space-y-3">
            {step > 0 && <Done title="Contact" onEdit={() => go(0)}>+91 {address.phone} · {address.email} · {address.name}</Done>}
            {step > 1 && <Done title="Address" onEdit={() => go(1)}>{[address.address, address.landmark, address.city, `${address.state} ${address.pincode}`].filter(Boolean).join(', ')}</Done>}
          </div>

          <m.section key={step} variants={slideIn} initial={still ? false : 'hidden'} animate="show" className={step ? 'mt-8' : ''} aria-label={STEPS[step]}>
            <h2 ref={heading} tabIndex={-1} className="display mb-5 text-[2rem] outline-none lg:text-4xl">{['How can we reach you?', 'Where should it go?', 'How would you like to pay?'][step]}</h2>

            {step === 0 && (
              <>
                <ContactFields {...fields} />
                {!user && <p className="mt-5 text-sm text-ink-soft">No account needed. <Link to="/login" state={{ from: '/checkout' }} className="link">Log in</Link> to use a saved address.</p>}
              </>
            )}

            {step === 1 && (
              <>
                {saved.length > 0 && (
                  <ul className="mb-6 grid gap-3 sm:grid-cols-2" aria-label="Saved addresses">
                    {saved.map((a) => {
                      const on = a.address === address.address && a.pincode === address.pincode;
                      return (
                        <li key={a._id}>
                          <button type="button" aria-pressed={on} onClick={() => { setAddress(pickAddress(a)); setErrors({}); }} className={`pressable relative h-full w-full rounded-xl border p-4 text-left leading-snug transition ${on ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/50'}`}>
                            <span className="block pr-6 font-bold">{a.name}</span>
                            <span className="mt-1 line-clamp-2 block text-sm text-ink-soft">{a.address}, {a.city} {a.pincode}</span>
                            {on && <span className="absolute right-3 top-3 flex h-6 w-6 animate-pop items-center justify-center rounded-full bg-brand" aria-hidden="true"><Check size={16} /></span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <PlaceFields {...fields} />
                {user && (
                  <label className="mt-5 flex items-center gap-2.5">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-5 w-5 accent-ink" /> Save this address for next time
                  </label>
                )}
              </>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <MinimumOrder />
                <Suggestions />
                <PaymentStep method={payBy} onChange={setMethod} />
                <p className="text-sm text-ink-soft">By ordering you agree to our <a href="/policies/terms" target="_blank" rel="noreferrer" className="underline">terms</a> and <a href="/policies/refunds" target="_blank" rel="noreferrer" className="underline">refund policy</a>.</p>
              </div>
            )}
          </m.section>
          <div className="mt-8 hidden lg:block">{button('w-full')}</div>
        </form>
        <SideSummary />
      </div>
      <BottomBar>{button('w-full')}</BottomBar>
    </>
  );
}

const Done = ({ title, onEdit, children }) => (
  <div className="flex animate-rise items-center gap-3 rounded-xl bg-surface px-4 py-3">
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand" aria-hidden="true"><Check size={16} /></span>
    <p className="min-w-0 flex-1 text-sm leading-snug"><span className="block font-bold">{title}</span><span className="block truncate text-ink-soft">{children}</span></p>
    <button type="button" onClick={onEdit} className="link inline-flex shrink-0 items-center gap-1.5 text-sm" aria-label={`Edit ${title.toLowerCase()}`}><Pencil size={16} aria-hidden="true" /> Edit</button>
  </div>
);
