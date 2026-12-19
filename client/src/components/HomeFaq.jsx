import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { readyQuestions } from '../utils/tokens';
import Accordion from './Accordion';
import HelpCard from './HelpCard';
import InlineText from './InlineText';
import { Reveal } from './Motion';

/** The questions of one topic at a time. Admin > FAQ decides which ones are shown here. */
export default function HomeFaq() {
  const { settings, settingsReady } = useStore();
  const { data } = useFetch('/faqs');
  const [chosen, setChosen] = useState(null);
  const topics = (data?.topics || [])
    .filter((t) => t.key !== 'creators')
    .map((t) => ({ ...t, questions: settingsReady ? readyQuestions(t.questions.filter((q) => q.showOnHome), settings).slice(0, 6) : [] }))
    .filter((t) => t.questions.length);
  const topic = topics.find((t) => t.key === chosen) || topics[0];
  if (data && settingsReady && !topic) return null;
  return (
    <section className="wrap section lg:grid lg:grid-cols-[35fr_65fr] lg:gap-16">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <Reveal>
          <span className="eyebrow">Good to know</span>
          <h2 className="section-title">Questions? <span className="mark">Answered.</span></h2>
          <p className="mt-3 text-ink-soft">Pick a topic. Most answers are one line long.</p>
        </Reveal>
        <div className="no-scrollbar -mx-4 mt-6 flex gap-2 scroll-row px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Topics">
          {topics.map((t) => <button key={t.key} type="button" aria-pressed={t === topic} onClick={() => setChosen(t.key)} className={`chip ${t === topic ? 'chip-on' : ''}`}>{t.short}</button>)}
        </div>
        <HelpCard className="mt-8 hidden lg:block" />
      </div>
      <div className="mt-5 min-h-[28rem] lg:mt-0">
        {topic && (
          <div key={topic.key} className="animate-rise">
            <Accordion items={topic.questions.map((q) => ({ id: q._id, question: q.question, answer: <InlineText text={q.answer} /> }))} />
            <p className="mt-6"><Link to="/faq" className="link group inline-flex items-center gap-1.5">View all FAQs <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link></p>
          </div>
        )}
      </div>
      <HelpCard className="mt-8 lg:hidden" />
    </section>
  );
}
