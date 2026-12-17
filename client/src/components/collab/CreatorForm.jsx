import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LoaderCircle, Plus, Send, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { CONTENT_TYPES, FOLLOWERS, PLATFORMS } from '../../utils/creators';
import { profileLink } from '../../utils/profileLink';
import { cleanPhone } from '../AddressFields';
import Field from '../Field';

const KEY = 'tpa_creator';
const MAX_IDEA = 500;
const MAX_OTHERS = 6;
const EMPTY = { name: '', email: '', phone: '', city: '', platform: '', profile: '', followers: '', others: [], averageViews: '', contentTypes: [], idea: '', agree: false };

/** What was typed is kept until the tab is closed. */
function readDraft() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    return { ...EMPTY, ...saved, others: saved?.others || [], contentTypes: saved?.contentTypes || [], agree: false };
  } catch {
    return EMPTY;
  }
}
function saveDraft(form) {
  try {
    if (form) sessionStorage.setItem(KEY, JSON.stringify(form));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked in private mode. The form works without it.
  }
}

const RULES = {
  name: (f) => !f.name.trim() && 'Enter your full name',
  email: (f) => !/^\S+@\S+\.\S+$/.test(f.email.trim()) && 'Enter a valid email address',
  phone: (f) => !/^[6-9]\d{9}$/.test(f.phone) && 'Enter a valid 10-digit WhatsApp number',
  city: (f) => !f.city.trim() && 'Enter your city',
  platform: (f) => !f.platform && 'Choose your main platform',
  profile: (f) => (f.profile.trim() ? profileLink(f.platform, f.profile).problem : 'Add the link to your profile'),
  followers: (f) => !f.followers && 'Choose a range',
  contentTypes: (f) => !f.contentTypes.length && 'Choose at least one',
  agree: (f) => !f.agree && 'Please tick this box to apply',
};
const OTHER_RULES = {
  platform: (o) => !o.platform && 'Choose a platform',
  profile: (o) => (o.profile.trim() ? profileLink(o.platform, o.profile).problem : 'Add the link'),
  followers: (o) => !o.followers && 'Choose a range',
};
/** { name: message }, also for the extra platforms: { "others.0.profile": message }. */
function check(form) {
  const found = Object.entries(RULES).map(([k, rule]) => [k, rule(form)]);
  form.others.forEach((o, i) => Object.entries(OTHER_RULES).forEach(([k, rule]) => found.push([`others.${i}.${k}`, rule(o)])));
  return Object.fromEntries(found.filter(([, message]) => message));
}

const Options = ({ list, empty }) => <><option value="">{empty}</option>{list.map((x) => <option key={x} value={x}>{x}</option>)}</>;
const linkHint = (platform) => (platform === 'Instagram' ? 'Your link, or just @username' : 'The full link to your profile');

/** onDone gets the first name once the application has been saved. */
export default function CreatorForm({ onDone }) {
  const [form, setForm] = useState(readDraft);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null); // { text, id }
  const [busy, setBusy] = useState(false);
  const root = useRef(null);
  useEffect(() => saveDraft(form), [form]);

  const clear = (name) => setErrors(({ [name]: _, ...rest }) => rest);
  const set = (changes) => {
    setForm((f) => ({ ...f, ...changes }));
    Object.keys(changes).forEach(clear);
  };
  const setOther = (i, changes) => {
    setForm((f) => ({ ...f, others: f.others.map((o, n) => (n === i ? { ...o, ...changes } : o)) }));
    Object.keys(changes).forEach((k) => clear(`others.${i}.${k}`));
  };
  const bind = (name) => ({
    name, value: form[name], error: errors[name], required: true,
    valid: Boolean(form[name]) && !RULES[name](form),
    onChange: (e) => set({ [name]: name === 'phone' ? cleanPhone(e.target.value) : e.target.value }),
    // A mistake shows as soon as the field is left, but an empty field waits for the button
    onBlur: () => { const message = form[name] && RULES[name](form); if (message) setErrors((e) => ({ ...e, [name]: message })); },
  });
  const bindOther = (i, name) => ({
    value: form.others[i][name], error: errors[`others.${i}.${name}`], required: true,
    onChange: (e) => setOther(i, { [name]: e.target.value }),
    onBlur: () => { const message = form.others[i][name] && OTHER_RULES[name](form.others[i]); if (message) setErrors((e) => ({ ...e, [`others.${i}.${name}`]: message })); },
  });
  const show = (found) => {
    setErrors(found);
    setTimeout(() => root.current?.querySelector('[aria-invalid="true"]')?.focus(), 50);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const website = new FormData(e.currentTarget).get('website') || '';
    const found = check(form);
    if (Object.keys(found).length) return show(found);
    setBusy(true);
    setProblem(null);
    try {
      await api.post('/creators', { ...form, website, sourcePage: window.location.pathname });
      saveDraft(null);
      onDone(form.name.trim().split(/\s+/)[0]);
    } catch (err) {
      if (Object.keys(err.fields || {}).length) show(err.fields);
      else setProblem((p) => ({ text: err.message, id: (p?.id || 0) + 1 }));
      setBusy(false);
    }
  };
  const toggle = (type) => {
    setForm((f) => ({ ...f, contentTypes: f.contentTypes.includes(type) ? f.contentTypes.filter((t) => t !== type) : [...f.contentTypes, type] }));
    clear('contentTypes');
  };

  return (
    <form ref={root} onSubmit={submit} noValidate className="card grid gap-x-5 gap-y-5 p-5 shadow-card sm:p-8 md:grid-cols-2">
      <Field label="Full name" autoComplete="name" maxLength={80} {...bind('name')} />
      <Field label="Email" type="email" inputMode="email" autoComplete="email" maxLength={120} {...bind('email')} />
      <Field label="WhatsApp number" prefix="+91" type="tel" inputMode="numeric" autoComplete="tel-national" {...bind('phone')} />
      <Field label="City" autoComplete="address-level2" maxLength={80} {...bind('city')} />

      <Field label="Main platform" as="select" {...bind('platform')}><Options list={PLATFORMS} empty="Choose one" /></Field>
      <Field label="Followers" as="select" {...bind('followers')}><Options list={FOLLOWERS} empty="Choose a range" /></Field>
      <Field label="Profile link" className="md:col-span-2" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={300} placeholder={form.platform === 'Instagram' ? '@username' : 'https://'} hint={linkHint(form.platform)} {...bind('profile')} />

      <div className="md:col-span-2">
        <p className="label">Other platforms (optional)</p>
        <ul className="space-y-3">
          {form.others.map((o, i) => (
            <li key={i} className="grid animate-rise items-start gap-3 rounded-xl bg-surface p-4 sm:grid-cols-[1fr_1.5fr_1fr_auto]">
              <Field label="Platform" as="select" {...bindOther(i, 'platform')}><Options list={PLATFORMS} empty="Choose" /></Field>
              <Field label="Link" inputMode="url" autoCapitalize="none" maxLength={300} placeholder={o.platform === 'Instagram' ? '@username' : 'https://'} {...bindOther(i, 'profile')} />
              <Field label="Followers" as="select" {...bindOther(i, 'followers')}><Options list={FOLLOWERS} empty="Choose" /></Field>
              <button type="button" className="icon-btn text-error sm:mt-[1.6rem]" onClick={() => { setErrors({}); setForm((f) => ({ ...f, others: f.others.filter((_, n) => n !== i) })); }} aria-label={`Remove platform ${i + 1}`}><Trash2 size={20} /></button>
            </li>
          ))}
        </ul>
        {form.others.length < MAX_OTHERS && <button type="button" className={`btn-outline btn-sm ${form.others.length ? 'mt-3' : ''}`} onClick={() => setForm((f) => ({ ...f, others: [...f.others, { platform: '', profile: '', followers: '' }] }))}><Plus size={16} aria-hidden="true" /> Add platform</button>}
      </div>

      <Field label="Average views per post (optional)" className="md:col-span-2" maxLength={40} placeholder="About 5,000" value={form.averageViews} error={errors.averageViews} onChange={(e) => set({ averageViews: e.target.value })} />

      <fieldset className="md:col-span-2" aria-invalid={errors.contentTypes ? 'true' : undefined} tabIndex={-1} aria-describedby="content-note">
        <legend className="label">What do you make? Choose all that fit</legend>
        <div className="flex flex-wrap gap-2">
          {CONTENT_TYPES.map((type) => {
            const on = form.contentTypes.includes(type);
            return <button key={type} type="button" aria-pressed={on} onClick={() => toggle(type)} className={`chip pressable ${on ? 'chip-on' : ''}`}>{type}</button>;
          })}
        </div>
        {errors.contentTypes && <p id="content-note" role="alert" className="mt-2 animate-shake text-sm text-error">{errors.contentTypes}</p>}
      </fieldset>

      <div className="md:col-span-2">
        <Field label="Why do you want to collab? Any ideas? (optional)" as="textarea" rows={4} maxLength={MAX_IDEA} value={form.idea} error={errors.idea} onChange={(e) => set({ idea: e.target.value })} />
        <p className="mt-1 text-right text-sm tabular-nums text-ink-soft">{form.idea.length}/{MAX_IDEA}</p>
      </div>

      {/* Nobody sees this field. Only robots fill it in */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true"><label>Website <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label></div>

      <div className="md:col-span-2">
        <label className="flex cursor-pointer items-start gap-3 leading-snug">
          <input type="checkbox" checked={form.agree} onChange={(e) => set({ agree: e.target.checked })} aria-invalid={errors.agree ? 'true' : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
          <span>I agree to be contacted about this collaboration and accept the <Link to="/policies/privacy" target="_blank" className="link">privacy policy</Link>.</span>
        </label>
        {errors.agree && <p role="alert" className="mt-2 animate-shake text-sm text-error">{errors.agree}</p>}
      </div>

      <div className="md:col-span-2">
        {problem && <p key={problem.id} role="alert" className="notice-error mb-4 animate-shake font-medium">{problem.text}</p>}
        <button className="btn-primary w-full sm:w-auto sm:min-w-[14rem]" aria-busy={busy}>{busy ? <><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Sending</> : <><Send size={16} aria-hidden="true" /> Send application</>}</button>
      </div>
    </form>
  );
}
