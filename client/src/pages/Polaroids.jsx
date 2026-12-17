import { useState } from 'react';
import { Images, PackageCheck, SlidersHorizontal, Upload } from 'lucide-react';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import Builder from '../components/polaroids/Builder';
import Collage from '../components/polaroids/Collage';
import { usePacks } from '../components/polaroids/packStore';
import { Spinner } from '../components/States';
import Steps from '../components/Steps';
import TopicFaq from '../components/TopicFaq';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { useHashScroll } from '../hooks/useHashScroll';
import { rupees } from '../utils/format';
import { polaroidSize } from '../utils/polaroid';

export default function Polaroids() {
  const { settings, settingsReady } = useStore();
  const { data } = useFetch('/polaroid-samples');
  const { packSize = '…', price, captions } = settings.polaroids || {};
  // Someone who comes back to a started pack sees the pack first
  const { packs } = usePacks(settings);
  const [started] = useState(() => packs.some((p) => p.photos.length) || new URLSearchParams(window.location.search).has('edit'));
  useHashScroll(settingsReady);

  const intro = (
    <section className="wrap grid grid-cols-1 items-center gap-8 pt-4 lg:grid-cols-[3fr_2fr] lg:gap-16 lg:pt-6">
      <Collage samples={data?.samples} className="min-w-0" />
      <div>
        <h2 className="display mb-6 text-[1.75rem] lg:text-4xl">How it works</h2>
        <Steps stacked items={[
          [Upload, `Upload ${packSize} photos`, 'From your phone or computer. Fewer is fine, we can repeat them.'],
          [SlidersHorizontal, captions ? 'Adjust and add captions' : 'Adjust your photos', `Move, zoom and turn each one, pick a filter${captions ? ' and write on the white strip' : ''}.`],
          [PackageCheck, 'We print and deliver', `${settingsReady ? `${packSize} polaroids, ${polaroidSize(settings.polaroids)} each` : 'Your polaroids'}, with free delivery.`],
        ]} />
      </div>
    </section>
  );
  return (
    <PageLayout
      crumbs={[['Custom polaroids', '/polaroids']]} title="Custom polaroids" side={<HeaderIcon icon={Images} />}
      text={settingsReady ? `${packSize} polaroids of your own photos for ${rupees(price)}` : ' '}
      seo={{ description: `${packSize} polaroids of your own photos for ${rupees(price)}. Upload, crop, add captions and filters, and get them delivered free across India.` }}
    >
      {!started && intro}
      {settingsReady ? <Builder /> : <div className="min-h-[30rem]"><Spinner /></div>}
      {started && <div className="pt-16">{intro}</div>}
      <TopicFaq topic="polaroids" title="About the polaroids" />
    </PageLayout>
  );
}
