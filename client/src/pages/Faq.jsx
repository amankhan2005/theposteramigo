import { useLayoutEffect, useRef, useState } from 'react';
import { CircleHelp, Search, SearchX, X } from 'lucide-react';
import Accordion from '../components/Accordion';
import HelpCard from '../components/HelpCard';
import InlineText, { wordPattern } from '../components/InlineText';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import SectionChips from '../components/SectionChips';
import { EmptyState, ErrorState } from '../components/States';
import { inches, SIZE_KEYS, SIZES } from '../config/mockup';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { useHashScroll } from '../hooks/useHashScroll';
import { plural, rupees } from '../utils/format';
import { plainText, readyQuestions } from '../utils/tokens';

/** Sizes and prices from Settings, in a table. */
function SizeGuide() {
  const { settings } = useStore();
  const cell = 'px-4 py-3 sm:px-5';
  return (
    <div id="size-guide" className="card mt-8 scroll-mt-36 overflow-hidden">
      <h3 className="px-4 pt-5 text-lg sm:px-5">Size guide</h3>
      <table className="mt-3 w-full text-left text-sm sm:text-base">
        <thead className="bg-surface text-sm text-ink-soft"><tr>{['Size', 'Inches', 'Centimetres', 'Price'].map((h, i) => <th key={h} scope="col" className={`${cell} font-medium ${i === 2 ? 'max-sm:hidden' : ''}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line tabular-nums">
          {SIZE_KEYS.map((size) => (
            <tr key={size}>
              <th scope="row" className={`${cell} font-bold`}>{SIZES[size].name}</th><td className={cell}>{inches(size)}</td><td className={`${cell} max-sm:hidden`}>{SIZES[size].cm}</td><td className={`${cell} font-bold`}>{rupees(settings.prices[size])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Faq() {
  const { settings, settingsReady } = useStore();
  const { data, error, reload } = useFetch('/faqs');
  const [query, setQuery] = useState('');
  const ready = Boolean(data && settingsReady);
  useHashScroll(ready);
  // Fewer results make the page shorter: keep the search box in view, below the sticky chips
  const box = useRef(null);
  useLayoutEffect(() => {
    if (query && box.current.getBoundingClientRect().top < 140) box.current.scrollIntoView({ behavior: 'instant' });
  }, [query]);

  const topics = ready ? data.topics.filter((t) => t.key !== 'creators').map((t) => ({ ...t, questions: readyQuestions(t.questions, settings) })) : [];
  // Every word has to be in the question or its answer
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const pattern = wordPattern(query);
  const found = topics
    .map((t) => ({ ...t, questions: t.questions.filter((q) => words.every((w) => `${q.question} ${plainText(q.answer)}`.toLowerCase().includes(w))) }))
    .filter((t) => t.questions.length);
  const count = found.reduce((n, t) => n + t.questions.length, 0);
  const jsonLd = ready && {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: topics.flatMap((t) => t.questions).map((q) => ({ '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: plainText(q.answer) } })),
  };

  return (
    <PageLayout
      crumbs={[['FAQ', '/faq']]} title="Questions and answers" text="Orders, delivery, sizes, your own photos, offers and returns." side={<HeaderIcon icon={CircleHelp} />}
      seo={{ title: 'FAQ', description: `Answers about orders, payment, delivery, poster sizes, custom photo posters, ${settings.polaroidsEnabled ? 'polaroids, ' : ''}offers and returns at The Poster Amigo.`, jsonLd }}
      chips={found.length > 0 ? <SectionChips label="Topics" items={found.map((t) => [t.key, t.name])} /> : <div className="min-h-[4rem]" />}
    >
      <div className="wrap grid gap-10 pt-7 lg:grid-cols-[1fr_20rem] lg:gap-16 lg:pt-10">
        <div className="min-h-[70vh] min-w-0">
          <div ref={box} role="search" className="relative scroll-mt-36">
            <label htmlFor="faq-search" className="sr-only">Search questions</label>
            <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
            <input id="faq-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions" className="input !min-h-[3.25rem] !rounded-full !pl-12 !pr-12 [&::-webkit-search-cancel-button]:hidden" />
            {query && <button type="button" onClick={() => setQuery('')} className="icon-btn absolute right-1 top-1" aria-label="Clear search"><X size={20} /></button>}
          </div>
          <p className="sr-only" role="status">{words.length > 0 && `${plural(count, 'question')} found`}</p>

          {error && <ErrorState error={error} onRetry={reload} />}
          {!ready && !error && <div className="mt-10 space-y-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-16" />)}</div>}
          {ready && !found.length && <EmptyState icon={SearchX} title="No answer for that yet" action={<button type="button" className="btn-dark" onClick={() => setQuery('')}>Show all questions</button>}>Try another word, or message us. We are happy to help.</EmptyState>}
          {found.map((t) => (
            <section key={t.key} id={t.key} className="scroll-mt-32 pt-10 lg:scroll-mt-36 lg:pt-12" aria-labelledby={`${t.key}-title`}>
              <h2 id={`${t.key}-title`} className="display mb-5 text-[1.75rem] lg:text-4xl">{t.name}</h2>
              <Accordion key={words.length ? 'search' : 'all'} openAll={words.length > 0} items={t.questions.map((q) => ({ id: q._id, question: <InlineText text={q.question} pattern={pattern} />, answer: <InlineText text={q.answer} pattern={pattern} /> }))} />
              {t.key === 'sizes' && !words.length && <SizeGuide />}
            </section>
          ))}
        </div>
        <HelpCard className="lg:sticky lg:top-40 lg:self-start" />
      </div>
    </PageLayout>
  );
}
