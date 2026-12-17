import { useEffect, useState } from 'react';
import api from '../../api/client';
import Field from '../../components/Field';
import RichText from '../../components/RichText';
import { useStore } from '../../context/StoreContext';
import { ErrorState, Spinner } from '../../components/States';
import { useFetch } from '../../hooks/useFetch';
import { fillIn } from '../../utils/tokens';
import { TokenList } from './Faqs';
import { attempt, Title } from './ui';

const PAGES = [['shipping', 'Shipping'], ['refunds', 'Refunds'], ['privacy', 'Privacy'], ['terms', 'Terms'], ['contact', 'Contact'], ['about', 'About']];

export default function Pages() {
  const [slug, setSlug] = useState('shipping');
  return (
    <>
      <Title>Pages</Title>
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto" role="group" aria-label="Choose a page">
        {PAGES.map(([v, l]) => <button key={v} className={`chip ${slug === v ? 'chip-on' : ''}`} aria-pressed={slug === v} onClick={() => setSlug(v)}>{l}</button>)}
      </div>
      <Editor key={slug} slug={slug} />
    </>
  );
}

function Editor({ slug }) {
  const { settings } = useStore();
  const { data, error, reload } = useFetch(`/pages/${slug}`);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm({ title: data.page.title, body: data.page.body }); }, [data]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!form) return <Spinner />;
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    await attempt(() => api.put(`/admin/pages/${slug}`, form), 'Page saved');
    setBusy(false);
  };
  return (
    <div className="grid gap-8 xl:grid-cols-2">
      <form onSubmit={save} className="space-y-4">
        <Field label="Title" required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Field label="Text" as="textarea" rows={22} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} hint="Start a line with ## for a heading or - for a bullet. Leave a blank line between paragraphs. Make a link with [words](/page)." />
        <TokenList />
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save page'}</button>
      </form>
      <section className="card p-5 sm:p-6" aria-label="Preview"><h2 className="text-3xl">{form.title}</h2><RichText text={fillIn(form.body, settings)} /></section>
    </div>
  );
}
