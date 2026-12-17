import { useEffect, useRef, useState } from 'react';
import { BadgePercent, Camera, Frame, Gift, Handshake, MessageCircle, SearchCheck, Send, Sparkles, Star } from 'lucide-react';
import { InstagramIcon } from '../components/BrandIcons';
import CreatorForm from '../components/collab/CreatorForm';
import DrawnTick from '../components/DrawnTick';
import { Item, Reveal } from '../components/Motion';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import Steps from '../components/Steps';
import TopicFaq from '../components/TopicFaq';
import { useStore } from '../context/StoreContext';
import { INSTAGRAM, plural } from '../utils/format';

const ICONS = [Frame, BadgePercent, Camera, Sparkles, Gift, Star]; // one for each "What you get" card, in order

function Received({ name, days }) {
  const box = useRef(null);
  useEffect(() => {
    box.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    box.current.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="card p-8 text-center shadow-card outline-none sm:p-12">
      <DrawnTick />
      <Reveal order={5}>
        <h3 className="display mt-6 text-[2rem] lg:text-4xl">Application received</h3>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">Thank you, {name}. We review every application and will contact you on WhatsApp or email within {plural(days, 'working day')}.</p>
        <a href={INSTAGRAM} target="_blank" rel="noreferrer" className="btn-primary mt-7"><InstagramIcon size={20} /> Follow us on Instagram</a>
      </Reveal>
    </div>
  );
}

export default function Collab() {
  const { settings } = useStore();
  const { perks = [], replyDays = 7 } = settings.collab || {};
  const [done, setDone] = useState(null); // first name
  const title = 'section-title mb-7';
  return (
    <PageLayout
      crumbs={[['Creator collab', '/collab']]} title="Creator collab" text="Love posters and making content? Let's work together." side={<HeaderIcon icon={Handshake} />}
      seo={{ description: 'Collab with The Poster Amigo: posters for your setup, a discount code for your followers and features on our Instagram. Apply in two minutes.' }}
    >
      {perks.length > 0 && (
        <section className="wrap pt-6 lg:pt-8">
          <h2 className={title}>What you get</h2>
          <Reveal as="ul" kind="stagger" className={`grid gap-4 sm:grid-cols-2 ${perks.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} lg:gap-6`}>
            {perks.map((p, i) => {
              const Icon = ICONS[i % ICONS.length];
              return (
                <Item as="li" key={p.title} className="card flex gap-4 p-5 sm:block lg:p-6">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand"><Icon size={20} aria-hidden="true" /></span>
                  <div className="sm:mt-4"><h3 className="text-lg leading-snug">{p.title}</h3>{p.text && <p className="mt-1.5 text-ink-soft">{p.text}</p>}</div>
                </Item>
              );
            })}
          </Reveal>
        </section>
      )}
      <section className="wrap pt-14 lg:pt-20">
        <h2 className={title}>How it works</h2>
        <Steps items={[
          [Send, 'Apply', 'Fill in the form below. It takes about two minutes.'],
          [SearchCheck, 'We review your profile', 'A person looks at every application.'],
          [MessageCircle, 'We contact you', `On WhatsApp or email, within ${plural(replyDays, 'working day')}.`],
        ]} />
      </section>
      <section id="apply" className="mt-14 scroll-mt-20 bg-surface py-12 lg:mt-20 lg:py-16">
        <div className="wrap"><div className="mx-auto max-w-3xl">
          <h2 className={title}>{done ? 'Thank you' : 'Apply now'}</h2>
          {done ? <Received name={done} days={replyDays} /> : <CreatorForm onDone={setDone} />}
        </div></div>
      </section>
      <TopicFaq topic="creators" title="Questions from creators" />
    </PageLayout>
  );
}
