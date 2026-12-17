import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { readyQuestions } from '../utils/tokens';
import Accordion from './Accordion';
import InlineText from './InlineText';
import { Reveal } from './Motion';

/** The questions of one topic, at the end of a page. Written in Admin > FAQ. */
export default function TopicFaq({ topic, title }) {
  const { settings, settingsReady } = useStore();
  const { data } = useFetch('/faqs');
  const questions = settingsReady ? readyQuestions(data?.topics.find((t) => t.key === topic)?.questions || [], settings) : [];
  if (!questions.length) return null;
  return (
    <section className="wrap pt-16 lg:pt-24">
      <Reveal as="h2" className="section-title mb-7">{title}</Reveal>
      <div className="max-w-3xl"><Accordion items={questions.map((q) => ({ id: q._id, question: q.question, answer: <InlineText text={q.answer} /> }))} /></div>
    </section>
  );
}
