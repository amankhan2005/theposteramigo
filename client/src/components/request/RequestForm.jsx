import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toServerItem, useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { rupees, whatsappLink } from '../../utils/format';
import { copyText, INSTAGRAM_DM } from '../../utils/instagramOrder';
import { InstagramIcon, WhatsAppIcon } from '../BrandIcons';
import Field from '../Field';
import Modal from '../Modal';
import { saveSentRequest } from '../../utils/requestSent';

const SAVED = 'tpa_request_details';
const remembered = () => {
  try {
    return JSON.parse(localStorage.getItem(SAVED)) || {};
  } catch {
    return {};
  }
};

/**
 * Copies text while the tap still counts as the customer's own. A clipboard item can wait for text that comes
 * later (Safari and Chrome), so the copy starts now and finishes when the server answers.
 */
function copyLater(textPromise) {
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      return navigator.clipboard.write([new window.ClipboardItem({ 'text/plain': textPromise.then((t) => new Blob([t], { type: 'text/plain' })) })]).then(() => true, () => false);
    }
  } catch {
    // older browsers: copied after the answer instead
  }
  return null;
}

/**
 * The short form before an Instagram or WhatsApp order: name, phone, Instagram username, city and a note.
 * The cart is saved on the server as a request with a code (REQ-4821). Instagram gets a short message with the
 * code (it cannot be filled in for them, so it is copied); WhatsApp gets the whole order filled in.
 */
export default function RequestForm({ channel, onClose }) {
  const { user } = useAuth();
  const { items, totals, clear } = useCart();
  const { settings } = useStore();
  const navigate = useNavigate();
  const last = remembered();
  const address = user?.addresses?.[user.addresses.length - 1];
  const [form, setForm] = useState({
    name: last.name || address?.name || user?.name || '',
    phone: last.phone || address?.phone || user?.phone || '',
    instagramHandle: last.instagramHandle || '',
    city: last.city || address?.city || '',
    pincode: last.pincode || address?.pincode || '',
    note: '',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const insta = channel === 'instagram';

  const check = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Enter your name';
    if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''))) e.phone = 'Enter your 10-digit mobile number';
    const handle = form.instagramHandle.trim().replace(/^@/, '');
    if (insta && !handle) e.instagramHandle = 'Enter your Instagram username';
    else if (handle && !/^[A-Za-z0-9._]{1,30}$/.test(handle)) e.instagramHandle = 'Use letters, numbers, dots and underscores, like @theposteramigo';
    if (form.pincode && !/^[1-9]\d{5}$/.test(form.pincode.trim())) e.pincode = 'Enter a 6-digit pincode, or leave it empty';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    const { note, ...details } = form;
    try {
      localStorage.setItem(SAVED, JSON.stringify(details));
    } catch {
      // not needed to order
    }
    const saving = api.post('/requests', {
      channel,
      items: items.map(toServerItem),
      customer: { ...details, name: details.name.trim(), city: details.city.trim(), pincode: details.pincode.trim() },
      note: note.trim(),
      expectedTotal: totals?.total,
    });
    // Instagram: copy the short message now, while the tap counts, and finish it when the code arrives
    const copying = insta ? copyLater(saving.then((d) => d.dm)) : null;
    try {
      const data = await saving;
      const copied = insta ? (copying ? await copying : await copyText(data.dm)) || (await copyText(data.dm)) : false;
      // Opens straight away when the browser still allows it; the next page has a button for when it does not
      const target = insta ? INSTAGRAM_DM : whatsappLink(settings.whatsappNumber, data.whatsapp);
      const tab = window.open(target, '_blank');
      if (tab) tab.opener = null;
      const opened = Boolean(tab);
      const sent = { ...data, channel, copied, opened, target, at: Date.now() };
      saveSentRequest(sent);
      clear();
      navigate('/request-sent', { state: sent });
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message, { id: 'request' });
      setBusy(false);
    }
  };

  return (
    <Modal title={insta ? 'Order on Instagram' : 'Order on WhatsApp'} onClose={busy ? () => {} : onClose} place="bottom">
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-ink-soft">
          {insta
            ? 'We save your order with a short code. Then Instagram opens: paste the message in our DM and we confirm your order there.'
            : 'We save your order with a short code, then WhatsApp opens with the whole order written for you. Just press send.'}
        </p>
        <Field label="Your name" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name || errors['customer.name']} />
        <Field label="Phone number" prefix="+91" inputMode="numeric" autoComplete="tel-national" maxLength={14} value={form.phone} onChange={set('phone')} error={errors.phone || errors['customer.phone']} />
        <Field label={insta ? 'Instagram username' : 'Instagram username (optional)'} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@yourname" value={form.instagramHandle} onChange={set('instagramHandle')} error={errors.instagramHandle || errors['customer.instagramHandle']} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="City (optional)" autoComplete="address-level2" value={form.city} onChange={set('city')} />
          <Field label="Pincode (optional)" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pincode} onChange={set('pincode')} error={errors.pincode || errors['customer.pincode']} />
        </div>
        <Field as="textarea" rows={2} label="Note (optional)" maxLength={500} value={form.note} onChange={set('note')} placeholder="Anything we should know" />
        <button type="submit" className="btn-primary min-h-[3.25rem] w-full text-lg" disabled={busy}>
          {insta ? <InstagramIcon size={20} /> : <WhatsAppIcon size={20} />}
          {busy ? 'Saving your order…' : `Send order${totals ? ` (${rupees(totals.total)})` : ''}`}
        </button>
        <p className="text-center text-xs text-ink-soft">Nothing is charged now. We confirm the price and delivery with you in the chat.</p>
      </form>
    </Modal>
  );
}
