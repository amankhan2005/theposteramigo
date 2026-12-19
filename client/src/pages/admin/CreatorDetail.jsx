import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ExternalLink, Mail, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { WhatsAppIcon } from '../../components/BrandIcons';
import Field from '../../components/Field';
import { BackLink, ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { CREATOR_STATUS } from '../../utils/creators';
import { formatDateTime, whatsappLink } from '../../utils/format';
import { CreatorBadge } from './Creators';
import { attempt, Title } from './ui';
import { ADMIN } from '../../utils/adminHost';

const EMAILS = { confirmation: 'Confirmation to the creator', alert: 'Alert to you', approved: 'Approval to the creator', rejected: 'Rejection to the creator' };
const ProfileLink = ({ href }) => <a href={href} target="_blank" rel="noreferrer noopener" className="link break-all">{href.replace(/^https?:\/\/(www\.)?/, '')} <ExternalLink size={16} className="inline align-[-3px]" aria-hidden="true" /></a>;
const Fact = ({ name, children }) => children ? <div className="gap-4 py-2.5 sm:flex"><dt className="w-40 shrink-0 text-ink-soft">{name}</dt><dd className="min-w-0 break-words font-medium">{children}</dd></div> : null;

export default function CreatorDetail({ onChange }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, reload } = useFetch(`/admin/creators/${id}`);
  const [a, setA] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setA(data.application); }, [data]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!a) return <Spinner />;

  const run = async (action, message) => {
    setBusy(true);
    const res = await attempt(action, message);
    if (res?.application) setA(res.application);
    setBusy(false);
    onChange();
    return res;
  };
  const setStatus = (status) => run(() => api.patch(`/admin/creators/${id}`, { status }), `Moved to ${CREATOR_STATUS[status]}`);
  const addNote = async (e) => {
    e.preventDefault();
    if (note.trim() && (await run(() => api.post(`/admin/creators/${id}/notes`, { text: note }), 'Note saved'))) setNote('');
  };
  const remove = async () => {
    if (!window.confirm(`Delete the application of ${a.name} for good? This cannot be undone.`)) return;
    if (await attempt(() => api.delete(`/admin/creators/${id}`), 'Application deleted')) { onChange(); navigate(`${ADMIN}/creators`); }
  };
  const first = a.name.split(' ')[0];
  return (
    <>
      <BackLink to={`${ADMIN}/creators`}>Creator applications</BackLink>
      <div className="mt-2"><Title action={<CreatorBadge status={a.status} />}>{a.name}</Title></div>
      <p className="-mt-4 mb-6 text-ink-soft">Applied {formatDateTime(a.createdAt)}{a.sourcePage && `, from ${a.sourcePage}`}</p>
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <section className="card p-5" aria-label="Application">
            <div className="mb-3 flex flex-wrap gap-2">
              <a href={whatsappLink(`91${a.phone}`, `Hi ${first}, this is The Poster Amigo about your collab application.`)} target="_blank" rel="noreferrer" className="btn-primary btn-sm"><WhatsAppIcon size={20} /> WhatsApp</a>
              <a href={`mailto:${a.email}?subject=${encodeURIComponent('Your collab application at The Poster Amigo')}`} className="btn-outline btn-sm"><Mail size={16} aria-hidden="true" /> Email</a>
            </div>
            <dl className="divide-y divide-line">
              <Fact name="Main platform">{a.platform}, {a.followers} followers</Fact>
              <Fact name="Profile"><ProfileLink href={a.profile} /></Fact>
              <Fact name="Other platforms">{a.others.length > 0 && <ul className="space-y-2">{a.others.map((o, i) => <li key={i}>{o.platform}, {o.followers}<br /><ProfileLink href={o.profile} /></li>)}</ul>}</Fact>
              <Fact name="Average views">{a.averageViews}</Fact>
              <Fact name="Content">{(a.contentTypes ?? []).join(', ')}</Fact>
              <Fact name="Ideas">{a.idea && <span className="whitespace-pre-wrap font-normal">{a.idea}</span>}</Fact>
              <Fact name="City">{a.city}</Fact>
              <Fact name="WhatsApp"><span className="select-all">+91 {a.phone}</span></Fact>
              <Fact name="Email"><span className="select-all break-all">{a.email}</span></Fact>
              <Fact name="Agreed to contact">{formatDateTime(a.consentAt)}</Fact>
            </dl>
          </section>
          <section className="card p-5">
            <h2 className="text-lg">Notes</h2>
            <p className="text-sm text-ink-soft">Only admins see these.</p>
            <form onSubmit={addNote} className="mt-3">
              <Field label="New note" as="textarea" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
              <button className="btn-dark btn-sm mt-2.5" disabled={busy || !note.trim()}>Add note</button>
            </form>
            <ul className="mt-4 space-y-3">
              {[...(a.notes ?? [])].reverse().map((n) => <li key={n._id} className="rounded-lg bg-surface p-3"><p className="whitespace-pre-wrap break-words">{n.text}</p><p className="mt-1 text-sm text-ink-soft">{n.by}, {formatDateTime(n.at)}</p></li>)}
            </ul>
          </section>
        </div>
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-lg">Status</h2>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Change the status">
              {Object.entries(CREATOR_STATUS).map(([v, label]) => <button key={v} type="button" disabled={busy} aria-pressed={a.status === v} onClick={() => a.status !== v && setStatus(v)} className={`chip ${a.status === v ? 'chip-on' : ''}`}>{label}</button>)}
            </div>
            <p className="mt-3 text-sm text-ink-soft">Emails for Approved and Rejected are written, and switched on, in Settings.</p>
          </section>
          <section className="card p-5">
            <h2 className="text-lg">History</h2>
            <ol className="mt-3 space-y-3 border-l-2 border-line pl-4 text-sm">
              {[...a.history].reverse().map((h, i) => <li key={i}><strong>{CREATOR_STATUS[h.status]}</strong><span className="block text-ink-soft">{h.by}, {formatDateTime(h.at)}</span></li>)}
            </ol>
            {a.emails.length > 0 && (
              <>
                <h3 className="mt-5 text-base">Emails</h3>
                <ul className="mt-2 space-y-1.5 text-sm">{a.emails.map((m, i) => <li key={i}>{EMAILS[m.kind]}: {m.sent ? <span className="text-success">sent</span> : <span className="text-error">not sent</span>}</li>)}</ul>
                {data && !data.mailReady && <p className="mt-2 text-sm text-ink-soft">Email is not set up on the server yet. See the README.</p>}
              </>
            )}
          </section>
          <button type="button" className="inline-flex items-center gap-1.5 text-sm font-medium text-error underline underline-offset-4" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Delete this application</button>
          <p className="!mt-2 text-sm text-ink-soft">Do this when {first} asks you to remove their details.</p>
        </div>
      </div>
    </>
  );
}
