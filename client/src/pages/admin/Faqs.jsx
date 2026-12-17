import { useEffect, useState } from 'react';
import { GripVertical, House } from 'lucide-react';
import api from '../../api/client';
import Field from '../../components/Field';
import InlineText from '../../components/InlineText';
import { ErrorState, Spinner } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useDragOrder } from '../../hooks/useDragOrder';
import { useFetch } from '../../hooks/useFetch';
import { fillIn, missingIn, TOKENS } from '../../utils/tokens';
import { Arrows } from './shelves';
import { attempt, Check, Title } from './ui';

/** Every value that can be used in a text, and what it shows right now. */
export function TokenList() {
  const { settings } = useStore();
  return (
    <details className="rounded-xl bg-surface p-4 text-sm">
      <summary className="cursor-pointer font-medium">Values from Settings you can use</summary>
      <dl className="mt-3 space-y-1.5">
        {Object.entries(TOKENS).map(([name, value]) => (
          <div key={name} className="sm:flex sm:gap-3"><dt className="shrink-0 select-all font-medium sm:w-56">{`{{${name}}}`}</dt><dd className="min-w-0 text-ink-soft">{value(settings) ?? 'Not set'}</dd></div>
        ))}
      </dl>
    </details>
  );
}

function Editor({ draft, setDraft, topics, onSaved }) {
  const { settings } = useStore();
  const [busy, setBusy] = useState(false);
  const missing = missingIn(draft.question + draft.answer, settings);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { topic, question, answer, showOnHome } = draft;
    const body = { topic, question, answer, showOnHome };
    const ok = await attempt(() => (draft._id ? api.put(`/admin/faqs/${draft._id}`, body) : api.post('/admin/faqs', body)), 'Question saved');
    setBusy(false);
    if (ok) onSaved(topic);
  };
  return (
    <form onSubmit={save} className="card mb-6 max-w-3xl space-y-4 p-5">
      <h2 className="text-lg">{draft._id ? 'Edit question' : 'New question'}</h2>
      <Field label="Topic" as="select" value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })}>{topics.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</Field>
      <Field label="Question" required maxLength={160} value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} />
      <Field label="Answer" as="textarea" rows={4} required maxLength={2000} value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} hint="Keep it short. Make a link with [words](/page)." />
      <TokenList />
      <div className="rounded-xl border border-line p-4 text-sm">
        <p className="font-medium">Customers see</p>
        {missing.length > 0
          ? <p className="mt-1 text-error">Nothing yet: {missing.map((m) => `{{${m}}}`).join(', ')} {missing.length > 1 ? 'are' : 'is'} empty in Settings or misspelled, so this question stays hidden.</p>
          : <p className="mt-1 text-ink-soft"><InlineText text={fillIn(draft.answer, settings)} /></p>}
      </div>
      {draft.topic !== 'creators' && <Check label="Show on the home page (the first 6 of a topic fit)" checked={draft.showOnHome} onChange={(e) => setDraft({ ...draft, showOnHome: e.target.checked })} />}
      <div className="flex gap-3"><button className="btn-primary" disabled={busy}>Save question</button><button type="button" className="btn-outline" onClick={() => setDraft(null)}>Cancel</button></div>
    </form>
  );
}

export default function Faqs() {
  const { settings } = useStore();
  const { data, error, reload } = useFetch('/admin/faqs');
  const [topic, setTopic] = useState('orders');
  const [list, setList] = useState([]);
  const [draft, setDraft] = useState(null);
  useEffect(() => { if (data) setList(data.faqs.filter((q) => q.topic === topic)); }, [data, topic]);
  const saveOrder = async (next) => {
    await attempt(() => api.put('/admin/faqs/order', { topic, ids: next.map((q) => q._id) }), 'Order saved');
    reload();
  };
  const { dragged, move, row } = useDragOrder(list, setList, saveOrder);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const remove = async (q) => {
    if (window.confirm(`Delete the question “${q.question}”?`) && (await attempt(() => api.delete(`/admin/faqs/${q._id}`), 'Question deleted'))) reload();
  };
  const toggleHome = async ({ _id, question, answer, showOnHome }) => {
    if (await attempt(() => api.put(`/admin/faqs/${_id}`, { topic, question, answer, showOnHome: !showOnHome }), showOnHome ? 'Hidden on the home page' : 'Shown on the home page')) reload();
  };
  const edit = (q) => { setDraft(q); window.scrollTo({ top: 0 }); };
  return (
    <>
      <Title action={<button className="btn-primary" onClick={() => edit({ topic, question: '', answer: '', showOnHome: true })}>Add question</button>}>FAQ</Title>
      {draft && <Editor key={draft._id || 'new'} draft={draft} setDraft={setDraft} topics={data.topics} onSaved={(t) => { setDraft(null); setTopic(t); reload(); }} />}
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto" role="group" aria-label="Topic">
        {data.topics.map((t) => <button key={t.key} className={`chip gap-2 ${topic === t.key ? 'chip-on' : ''}`} aria-pressed={topic === t.key} onClick={() => setTopic(t.key)}>{t.name} <span className="text-xs font-normal">{data.faqs.filter((q) => q.topic === t.key).length}</span></button>)}
      </div>
      {topic === 'creators' && <p className="mb-3 text-sm text-ink-soft">These are shown at the end of the Creator collab page, not on the FAQ page.</p>}
      {!list.length && <p className="card max-w-3xl p-5 text-ink-soft">No questions here yet. The topic is hidden in the shop.</p>}
      {list.length > 0 && (
        <ul className="card max-w-3xl divide-y divide-line overflow-hidden">
          {list.map((q, i) => (
            <li key={q._id} {...row(q, i)} className={`flex flex-wrap items-center gap-x-3 gap-y-1 bg-white px-3 py-2.5 ${dragged === q._id ? 'opacity-40' : ''}`}>
              <GripVertical size={20} className="hidden cursor-grab text-ink-soft lg:block" aria-hidden="true" />
              <Arrows name={q.question} first={i === 0} last={i === list.length - 1} onMove={(way) => saveOrder(move(i, i + way))} />
              <span className="min-w-0 flex-1 basis-52 leading-snug">
                <span className="block font-semibold">{fillIn(q.question, settings)}</span>
                <span className="line-clamp-1 text-sm text-ink-soft">{missingIn(q.question + q.answer, settings).length ? <span className="text-error">Hidden: a value in it is not set</span> : fillIn(q.answer, settings)}</span>
              </span>
              {topic !== 'creators' && <button type="button" onClick={() => toggleHome(q)} aria-pressed={q.showOnHome} title={q.showOnHome ? 'On the home page' : 'Not on the home page'} aria-label={`${q.question}: on the home page`} className={`icon-btn ${q.showOnHome ? '' : 'opacity-30'}`}><House size={20} /></button>}
              <button className="p-1 text-sm font-medium underline" onClick={() => edit(q)} aria-label={`Edit ${q.question}`}>Edit</button>
              <button className="p-1 text-sm font-medium text-error underline" onClick={() => remove(q)} aria-label={`Delete ${q.question}`}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
